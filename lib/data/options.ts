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

/** Processos (para vincular compromissos, prazos e tarefas) e pessoas do escritório. */
export async function agendaOptions(officeId: string) {
  const supabase = await createClient();
  const [{ data: cases }, { data: members }] = await Promise.all([
    supabase.from("cases").select("id, title, client_id").eq("office_id", officeId).is("deleted_at", null).neq("status", "encerrado").order("title").limit(2000),
    supabase.from("office_members").select("user_id, profiles!office_members_profile_fk(full_name)").eq("office_id", officeId).eq("active", true),
  ]);
  return {
    cases: (cases ?? []).map((c) => ({ value: c.id, label: c.title, client_id: c.client_id as string })),
    members: (members ?? []).map((m) => ({
      value: m.user_id as string,
      label: (m as unknown as { profiles: { full_name: string | null } | null }).profiles?.full_name || "Sem nome",
    })),
  };
}

export async function officeHolidays(officeId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("office_holidays").select("id, date, name").eq("office_id", officeId).order("date");
  return data ?? [];
}

/** Advogados(as) inscritos(as) do escritório, para assinar documentos. */
export async function officeLawyers(officeId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("office_members").select("user_id, profiles!office_members_profile_fk(full_name, oab_number, oab_uf, oab_status)").eq("office_id", officeId).eq("active", true);
  return (data ?? []).flatMap((m) => {
    const p = (m as unknown as { profiles: { full_name: string | null; oab_number: string | null; oab_uf: string | null; oab_status: string | null } | null }).profiles;
    return p?.oab_number && p.oab_status === "inscrito" ? [{ value: m.user_id as string, label: `${p.full_name ?? "Sem nome"} · OAB/${p.oab_uf} ${p.oab_number}` }] : [];
  });
}
