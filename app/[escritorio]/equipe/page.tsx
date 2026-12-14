import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMe, getOffice } from "@/lib/tenant/server";
import { canManage, type OfficeRole } from "@/lib/supabase/types";
import { PageBody, PageHeader } from "@/components/ui/page";
import { officePeople } from "@/lib/data/people";
import { TeamView } from "@/components/team/team-view";

export const metadata: Metadata = { title: "Equipe" };

export default async function TeamPage({ params }: { params: Promise<{ escritorio: string }> }) {
  const [ctx, session] = await Promise.all([getOffice((await params).escritorio), getMe()]);
  if (!ctx || !session) notFound();
  const supabase = await createClient();
  const { data } = await supabase
    .from("office_members")
    .select("user_id, role, active, profiles!office_members_profile_fk(full_name, oab_number, oab_uf, oab_status)")
    .eq("office_id", ctx.office.id)
    .order("created_at");
  const people = await officePeople(ctx.office.id);
  const members = (data ?? []).map((m) => {
    const p = (m as unknown as { profiles: { full_name: string | null; oab_number: string | null; oab_uf: string | null; oab_status: string | null } | null }).profiles;
    return {
      user_id: m.user_id as string, avatarUrl: people.find((x) => x.id === m.user_id)?.avatarUrl ?? null, role: m.role as OfficeRole, active: m.active as boolean, name: p?.full_name || "Sem nome",
      oab: p?.oab_number ? `OAB/${p.oab_uf} ${p.oab_number}${p.oab_status === "estagiario" ? "-E" : ""}` : p?.oab_status === "em_andamento" ? "Inscrição na OAB em andamento" : null,
    };
  });
  return (
    <PageBody>
      <PageHeader title="Equipe" subtitle={`${members.filter((m) => m.active).length} pessoas com acesso`} />
      <TeamView officeId={ctx.office.id} members={members} meId={session.me.id} canManage={canManage(ctx.office.role)} isTitular={ctx.office.role === "titular"} />
    </PageBody>
  );
}
