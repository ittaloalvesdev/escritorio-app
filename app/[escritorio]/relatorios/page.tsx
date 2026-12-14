import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Download } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOffice } from "@/lib/tenant/server";
import { canSeeFinance, STATUS_LABEL, type CaseStatus } from "@/lib/supabase/types";
import { formatMoney } from "@/lib/utils/format";
import { localDate } from "@/lib/utils/ics";
import { PageBody, PageHeader } from "@/components/ui/page";
import { Panel } from "@/components/dashboard/panel";
import { PrintButton } from "@/components/reports/print-button";

export const metadata: Metadata = { title: "Relatórios" };

function Bars({ rows }: { rows: { label: string; value: number; display?: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="py-4 text-[14px] text-text-2">Sem dados ainda.</p>;
  return (
    <ul className="flex flex-col gap-2.5">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(0,10rem)_1fr_auto] items-center gap-3 text-[14px]">
          <span className="truncate text-text-2">{r.label}</span>
          <span className="h-2.5 rounded-full bg-field"><span className="block h-full rounded-full bg-accent" style={{ width: `${(r.value / max) * 100}%` }} /></span>
          <span className="tabular-nums font-medium">{r.display ?? r.value}</span>
        </li>
      ))}
    </ul>
  );
}

export default async function ReportsPage({ params }: { params: Promise<{ escritorio: string }> }) {
  const ctx = await getOffice((await params).escritorio);
  if (!ctx) notFound();
  const supabase = await createClient();
  const office = ctx.office.id;
  const fin = canSeeFinance(ctx.office.role);
  const today = localDate(new Date());
  const yearStart = `${today.slice(0, 4)}-01-01`;
  const [{ data: cases }, { data: deadlines }, { data: leads }, { data: txs }] = await Promise.all([
    supabase.from("cases").select("status, area").eq("office_id", office).is("deleted_at", null).limit(20000),
    supabase.from("deadlines").select("status, due_date, done_at").eq("office_id", office).is("deleted_at", null).gte("due_date", yearStart).limit(20000),
    supabase.from("leads").select("status, channel").eq("office_id", office).is("deleted_at", null).limit(20000),
    fin ? supabase.from("transactions").select("kind, amount_cents, paid_on, category").eq("office_id", office).is("deleted_at", null).gte("paid_on", yearStart).limit(20000) : Promise.resolve({ data: [] as { kind: string; amount_cents: number; paid_on: string; category: string | null }[] }),
  ]);
  const count = <T,>(xs: T[], key: (x: T) => string | null | undefined) => {
    const m = new Map<string, number>();
    for (const x of xs) { const k = key(x) || "Sem informação"; m.set(k, (m.get(k) ?? 0) + 1); }
    return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value }));
  };
  const dl = deadlines ?? [];
  const done = dl.filter((d) => d.status === "cumprido");
  const onTime = done.filter((d) => !d.done_at || String(d.done_at).slice(0, 10) <= d.due_date).length;
  const missed = dl.filter((d) => d.status === "pendente" && d.due_date < today).length;
  const ld = leads ?? [];
  const closed = ld.filter((l) => l.status === "convertido" || l.status === "perdido");
  const conv = closed.length ? Math.round((ld.filter((l) => l.status === "convertido").length / closed.length) * 100) : null;
  const t = (txs ?? []) as { kind: string; amount_cents: number; category: string | null }[];
  const rec = t.filter((x) => x.kind === "receita").reduce((a, x) => a + Number(x.amount_cents), 0);
  const desp = t.filter((x) => x.kind === "despesa").reduce((a, x) => a + Number(x.amount_cents), 0);
  const byCat = (() => {
    const m = new Map<string, number>();
    for (const x of t.filter((x) => x.kind === "receita")) m.set(x.category || "Sem categoria", (m.get(x.category || "Sem categoria") ?? 0) + Number(x.amount_cents));
    return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value, display: formatMoney(value) }));
  })();
  const exp = (tipo: string) => `/api/relatorios/${tipo}?escritorio=${ctx.office.slug}`;
  const exports = [["clientes", "Clientes"], ["processos", "Processos"], ["prazos", "Prazos"], ...(fin ? [["financeiro", "Financeiro"]] : [])];

  return (
    <PageBody>
      <PageHeader title="Relatórios" subtitle={`Números de ${today.slice(0, 4)} até hoje.`} actions={<PrintButton />} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {([
          ["Processos ativos", String((cases ?? []).filter((c) => c.status === "ativo").length)],
          ["Prazos cumpridos no prazo", done.length ? `${Math.round((onTime / done.length) * 100)}%` : "—"],
          ["Prazos vencidos sem cumprir", String(missed)],
          ["Atendimentos que viraram cliente", conv == null ? "—" : `${conv}%`],
        ] as const).map(([l, v]) => (
          <div key={l} className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
            <p className="text-[13px] text-text-2">{l}</p>
            <p className={`mt-1 text-[26px] font-semibold tabular-nums ${l.includes("vencidos") && missed ? "text-critical" : ""}`}>{v}</p>
          </div>
        ))}
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel title="Processos por área"><Bars rows={count(cases ?? [], (c) => c.area)} /></Panel>
        <Panel title="Processos por situação"><Bars rows={count(cases ?? [], (c) => STATUS_LABEL[c.status as CaseStatus])} /></Panel>
        {fin ? (
          <Panel title="Financeiro do ano (pago)">
            <dl className="mb-5 grid grid-cols-3 gap-3">
              <div><dt className="text-[13px] text-text-2">Receitas</dt><dd className="text-[18px] font-semibold tabular-nums text-success">{formatMoney(rec)}</dd></div>
              <div><dt className="text-[13px] text-text-2">Despesas</dt><dd className="text-[18px] font-semibold tabular-nums">{formatMoney(desp)}</dd></div>
              <div><dt className="text-[13px] text-text-2">Resultado</dt><dd className={`text-[18px] font-semibold tabular-nums ${rec - desp < 0 ? "text-critical" : ""}`}>{formatMoney(rec - desp)}</dd></div>
            </dl>
            <Bars rows={byCat} />
          </Panel>
        ) : null}
        <Panel title="Atendimentos por canal"><Bars rows={count(ld, (l) => ({ whatsapp: "WhatsApp", instagram: "Instagram", indicacao: "Indicação", site: "Site", telefone: "Telefone", presencial: "Presencial", outro: "Outro" } as Record<string, string>)[l.channel as string])} /></Panel>
        <Panel title="Exportar planilhas" className="print:hidden">
          <p className="mb-3 text-[14px] text-text-2">Arquivos CSV que abrem no Excel e no Google Planilhas.</p>
          <div className="flex flex-wrap gap-2">
            {exports.map(([k, l]) => (
              <a key={k} href={exp(k)} className="inline-flex h-9 items-center gap-2 rounded-[var(--radius-control)] border border-line bg-surface px-3.5 text-[14px] font-medium hover:bg-surface-2">
                <Download className="size-4" aria-hidden />{l}
              </a>
            ))}
          </div>
        </Panel>
      </div>
    </PageBody>
  );
}
