import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getOffice } from "@/lib/tenant/server";
import { canEditFinance, canSeeFinance } from "@/lib/supabase/types";
import { localDate } from "@/lib/utils/ics";
import { PageBody, PageHeader } from "@/components/ui/page";
import { NoAccess } from "@/components/ui/no-access";
import { FinanceView, type Tx } from "@/components/finance/finance-view";

export const metadata: Metadata = { title: "Financeiro" };

export default async function FinancePage({ params, searchParams }: { params: Promise<{ escritorio: string }>; searchParams: Promise<{ mes?: string; novo?: string }> }) {
  const ctx = await getOffice((await params).escritorio);
  if (!ctx) notFound();
  if (!canSeeFinance(ctx.office.role)) return <NoAccess what="o financeiro" />;
  const sp = await searchParams;
  const month = /^\d{4}-\d{2}$/.test(sp.mes ?? "") ? sp.mes! : localDate(new Date()).slice(0, 7);
  const [y, m] = month.split("-").map(Number);
  const start = `${month}-01`;
  const end = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
  const histStart = new Date(Date.UTC(y, m - 6, 1)).toISOString().slice(0, 10);
  const supabase = await createClient();
  const [{ data: txs }, { data: hist }, { data: clients }] = await Promise.all([
    supabase.from("transactions").select("*, client:clients(name)").eq("office_id", ctx.office.id).is("deleted_at", null).gte("due_date", start).lt("due_date", end).order("due_date"),
    supabase.from("transactions").select("kind, amount_cents, paid_on").eq("office_id", ctx.office.id).is("deleted_at", null).not("paid_on", "is", null).gte("paid_on", histStart).lt("paid_on", end),
    supabase.from("clients").select("id, name").eq("office_id", ctx.office.id).is("deleted_at", null).order("name").limit(2000),
  ]);
  const months = Array.from({ length: 6 }, (_, i) => new Date(Date.UTC(y, m - 6 + i, 1)).toISOString().slice(0, 7));
  const history = months.map((mm) => ({
    month: mm,
    in: (hist ?? []).filter((h) => h.kind === "receita" && h.paid_on!.startsWith(mm)).reduce((a, h) => a + Number(h.amount_cents), 0),
    out: (hist ?? []).filter((h) => h.kind === "despesa" && h.paid_on!.startsWith(mm)).reduce((a, h) => a + Number(h.amount_cents), 0),
  }));
  return (
    <PageBody>
      <PageHeader title="Financeiro" subtitle="Receitas, despesas e honorários do escritório." />
      <FinanceView
        officeId={ctx.office.id}
        officeSlug={ctx.office.slug}
        month={month}
        txs={(txs ?? []).map((t) => ({ ...t, amount_cents: Number(t.amount_cents), client_name: (t.client as unknown as { name: string } | null)?.name ?? null })) as Tx[]}
        history={history}
        clients={(clients ?? []).map((c) => ({ value: c.id, label: c.name }))}
        canEdit={canEditFinance(ctx.office.role)}
        openNew={sp.novo === "1"}
      />
    </PageBody>
  );
}
