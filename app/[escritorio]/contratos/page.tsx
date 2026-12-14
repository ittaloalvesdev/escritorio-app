import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMe, getOffice } from "@/lib/tenant/server";
import { canEditFinance, canSeeFinance, canWrite, type ContractStatus, type FeeType } from "@/lib/supabase/types";
import { agendaOptions } from "@/lib/data/options";
import { PageBody, PageHeader } from "@/components/ui/page";
import { NoAccess } from "@/components/ui/no-access";
import { ContractsView } from "@/components/contracts/contracts-view";

export const metadata: Metadata = { title: "Contratos" };

export default async function ContractsPage({ params }: { params: Promise<{ escritorio: string }> }) {
  const [ctx, session] = await Promise.all([getOffice((await params).escritorio), getMe()]);
  if (!ctx || !session) notFound();
  if (!canSeeFinance(ctx.office.role)) return <NoAccess what="os contratos" />;
  const supabase = await createClient();
  const [{ data }, { data: txs }, { data: clients }, opts, { data: members }] = await Promise.all([
    supabase.from("contracts").select("*, client:clients(name)").eq("office_id", ctx.office.id).is("deleted_at", null).order("created_at", { ascending: false }),
    supabase.from("transactions").select("contract_id, amount_cents, paid_on").eq("office_id", ctx.office.id).is("deleted_at", null).not("contract_id", "is", null),
    supabase.from("clients").select("id, name").eq("office_id", ctx.office.id).is("deleted_at", null).order("name").limit(2000),
    agendaOptions(ctx.office.id),
    supabase.from("office_members").select("user_id, profiles!office_members_profile_fk(full_name, oab_number, oab_uf, oab_status)").eq("office_id", ctx.office.id).eq("active", true),
  ]);
  const lawyers = (members ?? []).flatMap((m) => {
    const p = (m as unknown as { profiles: { full_name: string | null; oab_number: string | null; oab_uf: string | null; oab_status: string | null } | null }).profiles;
    return p?.oab_number && p.oab_status === "inscrito" ? [{ value: m.user_id as string, label: `${p.full_name ?? "Sem nome"} · OAB/${p.oab_uf} ${p.oab_number}` }] : [];
  });
  const items = (data ?? []).map((c) => {
    const mine = (txs ?? []).filter((t) => t.contract_id === c.id);
    return {
      id: c.id as string, client_id: c.client_id as string, case_id: c.case_id as string | null, title: c.title as string, fee_type: c.fee_type as FeeType,
      total_cents: c.total_cents == null ? null : Number(c.total_cents), success_percent: c.success_percent == null ? null : Number(c.success_percent),
      starts_on: c.starts_on as string | null, ends_on: c.ends_on as string | null, status: c.status as ContractStatus, notes: c.notes as string | null,
      client_name: (c.client as unknown as { name: string } | null)?.name ?? "",
      received: mine.filter((t) => t.paid_on).reduce((a, t) => a + Number(t.amount_cents), 0),
      open: mine.filter((t) => !t.paid_on).reduce((a, t) => a + Number(t.amount_cents), 0),
    };
  });
  return (
    <PageBody className="max-w-[1000px]">
      <PageHeader title="Contratos" subtitle="Contratos de honorários, ligados aos clientes e ao financeiro." />
      <ContractsView officeId={ctx.office.id} officeSlug={ctx.office.slug} items={items} clients={(clients ?? []).map((c) => ({ value: c.id, label: c.name }))} cases={opts.cases} canEdit={canEditFinance(ctx.office.role)} canGenerate={canWrite(ctx.office.role)} lawyers={lawyers} meId={session.me.id} />
    </PageBody>
  );
}
