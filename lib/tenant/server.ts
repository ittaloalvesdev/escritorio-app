import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { OfficeRole, OfficeRow, Profile } from "@/lib/supabase/types";
import { initials } from "@/lib/utils/br";
import { parsePalette } from "@/lib/theme/palette";
import { brandStyleFor, type Me, type Office, type OfficeLink } from "./offices";

const LOGO_TTL = 60 * 60; // links assinados valem 1 hora

/** Perfil + e-mail do usuário conectado. */
export const getMe = cache(async (): Promise<{ me: Me; profile: Profile } | null> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", auth.user.id).single<Profile>();
  if (!profile) return null;
  const full = profile.full_name?.trim() || auth.user.email || "";
  const first = profile.preferred_name?.trim() || full.split(/\s+/)[0] || "";
  return {
    me: { id: auth.user.id, email: auth.user.email ?? "", fullName: full, firstName: first, initials: initials(full), palette: parsePalette(auth.user.user_metadata?.palette) },
    profile,
  };
});

/** Escritórios de que o usuário participa (o RLS garante o filtro). */
export const getMyOffices = cache(async (): Promise<(OfficeLink & { role: OfficeRole })[]> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return [];
  const { data } = await supabase
    .from("office_members")
    .select("role, offices!inner(slug, name)")
    .eq("user_id", auth.user.id)
    .eq("active", true)
    .order("created_at");
  return (data ?? []).map((r) => {
    const o = r.offices as unknown as { slug: string; name: string };
    return { slug: o.slug, name: o.name, role: r.role as OfficeRole };
  });
});

/** Escritório pelo endereço; null se não existir ou se o usuário não for membro. */
export const getOffice = cache(async (slug: string): Promise<{ office: Office; row: OfficeRow } | null> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const { data: row } = await supabase.from("offices").select("*").eq("slug", slug).maybeSingle<OfficeRow>();
  if (!row) return null;
  const { data: member } = await supabase
    .from("office_members")
    .select("role")
    .eq("office_id", row.id)
    .eq("user_id", auth.user.id)
    .eq("active", true)
    .maybeSingle();
  if (!member) return null;

  const paths = [row.logo_path, row.logo_dark_path].filter((p): p is string => !!p);
  const signed: Record<string, string> = {};
  if (paths.length) {
    const { data } = await supabase.storage.from("office-assets").createSignedUrls(paths, LOGO_TTL);
    data?.forEach((s) => {
      if (s.path && s.signedUrl) signed[s.path] = s.signedUrl;
    });
  }
  const logoUrl = row.logo_path ? signed[row.logo_path] ?? null : null;
  const logoDarkUrl = row.logo_dark_path ? signed[row.logo_dark_path] ?? null : logoUrl;

  return {
    row,
    office: {
      id: row.id,
      slug: row.slug,
      name: row.name,
      tagline: row.tagline,
      theme: row.theme_preset,
      brandStyle: brandStyleFor(row.theme_preset),
      logoUrl,
      logoDarkUrl,
      role: member.role as OfficeRole,
    },
  };
});
