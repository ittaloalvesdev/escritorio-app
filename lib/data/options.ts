import "server-only";
import { createClient } from "@/lib/supabase/server";

/** Opções para o formulário de processo: clientes, pessoas do escritório e áreas. */
export async function caseFormOptions(officeId: string, practiceAreas: string[]) {
  const supabase = await createClient();
  const [{ data: clients }, { data: members }, { data: catalog }] = await Promise.all([
    supabase.from("clients").select("id, name").eq("office_id", officeId).is("deleted_at", null).order("name").limit(2000),
    supabase.from("office_members").select("user_id, profiles!office_members_profile_fk(full_name)").eq("office_id", officeId).eq("active", true),
    supabase.from("practice_area_catalog").select("key, label").order("sort"),
  ]);
  const all = catalog ?? [];
  const areas = (practiceAreas.length ? all.filter((a) => practiceAreas.includes(a.key)) : all).map((a) => ({ value: a.key, label: a.label }));
  return {
    clients: (clients ?? []).map((c) => ({ value: c.id, label: c.name })),
    members: (members ?? []).map((m) => ({
      value: m.user_id as string,
      label: (m as unknown as { profiles: { full_name: string | null } | null }).profiles?.full_name || "Sem nome",
    })),
    areas,
    areaLabel: Object.fromEntries(all.map((a) => [a.key, a.label])) as Record<string, string>,
  };
}
