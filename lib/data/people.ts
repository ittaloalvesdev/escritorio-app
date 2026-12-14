import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { OfficeRole } from "@/lib/supabase/types";

export type Person = { id: string; name: string; avatarUrl: string | null; role: OfficeRole; active: boolean };

/** Pessoas do escritório com a foto (link assinado por 6 horas). */
export const officePeople = cache(async (officeId: string): Promise<Person[]> => {
  const supabase = await createClient();
  const { data } = await supabase.from("office_members").select("user_id, role, active, profiles!office_members_profile_fk(full_name, avatar_path)").eq("office_id", officeId);
  const rows = (data ?? []).map((m) => {
    const p = (m as unknown as { profiles: { full_name: string | null; avatar_path: string | null } | null }).profiles;
    return { id: m.user_id as string, name: p?.full_name || "Sem nome", path: p?.avatar_path ?? null, role: m.role as OfficeRole, active: m.active as boolean };
  });
  const paths = rows.map((r) => r.path).filter((x): x is string => !!x);
  const urls = new Map<string, string>();
  if (paths.length) {
    const { data: signed } = await supabase.storage.from("user-assets").createSignedUrls(paths, 6 * 3600);
    for (const s of signed ?? []) if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl);
  }
  return rows.map(({ path, ...r }) => ({ ...r, avatarUrl: path ? urls.get(path) ?? null : null }));
});
