import { SyncOfficeButton } from "@/components/datajud/sync-button";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, Plus, Scale } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOffice } from "@/lib/tenant/server";
import { STATUS_LABEL, canWrite, statusTone, type CaseStatus } from "@/lib/supabase/types";
import { onlyDigits } from "@/lib/utils/br";
import { formatCNJ, relativeTime } from "@/lib/utils/format";
import { PAGE_SIZE, cleanQuery, pageFrom } from "@/lib/utils/query";
import { Badge, Card, PageBody, PageHeader } from "@/components/ui/page";
import { ListToolbar } from "@/components/ui/list-toolbar";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState } from "@/components/feedback/empty-state";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Processos" };

const FILTERS = [
  { value: "ativo", label: "Ativos" },
  { value: "suspenso", label: "Suspensos" },
  { value: "arquivado", label: "Arquivados" },
  { value: "encerrado", label: "Encerrados" },
  { value: "todos", label: "Todos" },
];

export default async function CasesPage({ params, searchParams }: { params: Promise<{ escritorio: string }>; searchParams: Promise<{ q?: string; status?: string; pagina?: string }> }) {
  const ctx = await getOffice((await params).escritorio);
  if (!ctx) notFound();
  const sp = await searchParams;
  const q = cleanQuery(sp.q);
  const status = sp.status ?? "ativo";
  const page = pageFrom(sp.pagina);
  const supabase = await createClient();

  let query = supabase
    .from("cases")
    .select("id, title, number, status, court, updated_at, client:clients(name)", { count: "exact" })
    .eq("office_id", ctx.office.id)
    .is("deleted_at", null)
    .order("updated_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (status !== "todos") query = query.eq("status", status);
  if (q) {
    const digits = onlyDigits(q);
    query = digits.length >= 4
      ? query.or(`title.ilike.%${q}%,number.like.%${digits}%,opposing_party.ilike.%${q}%`)
      : query.or(`title.ilike.%${q}%,opposing_party.ilike.%${q}%`);
  }
  const { data: cases, count } = await query;
  const base = `/${ctx.office.slug}/processos`;
  const writable = canWrite(ctx.office.role);

  return (
    <PageBody>
      <PageHeader
        title="Processos"
        subtitle={count ? `${count} ${count === 1 ? "processo" : "processos"}${status !== "todos" ? ` ${FILTERS.find((f) => f.value === status)?.label.toLowerCase()}` : ""}` : undefined}
        actions={writable ? <><Link href={`${base}/importar`} className={buttonVariants({ variant: "secondary" })}>Importar pela OAB</Link><SyncOfficeButton officeId={ctx.office.id} /><Link href={`${base}/novo`} className={buttonVariants()}><Plus />Novo processo</Link></> : null}
      />
      <ListToolbar placeholder="Buscar por nome, número ou parte contrária" filterKey="status" filters={FILTERS} />

      {!cases?.length ? (
        <Card>
          {q || status !== "ativo" ? (
            <EmptyState icon={Scale} title="Nenhum processo encontrado" description="Tente outra busca ou outro filtro." />
          ) : (
            <EmptyState
              icon={Scale}
              title="Nenhum processo ativo"
              description="Cadastre um processo a partir da ficha do cliente ou pelo botão Novo processo."
              action={writable ? <Link href={`${base}/novo`} className={buttonVariants()}><Plus />Novo processo</Link> : undefined}
            />
          )}
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="hidden grid-cols-[minmax(0,2.4fr)_minmax(0,1.6fr)_110px_120px_20px] gap-4 border-b border-line px-5 py-3 text-[12px] font-medium text-text-2 md:grid">
            <span>Processo</span><span>Número</span><span>Status</span><span>Atualizado</span><span />
          </div>
          <ul className="divide-y divide-line">
            {cases.map((k) => {
              const client = k.client as unknown as { name: string } | null;
              return (
                <li key={k.id}>
                  <Link href={`${base}/${k.id}`} className="grid grid-cols-[minmax(0,1fr)_auto_20px] items-center gap-4 px-5 py-3.5 hover:bg-surface-2 md:grid-cols-[minmax(0,2.4fr)_minmax(0,1.6fr)_110px_120px_20px]">
                    <span className="min-w-0">
                      <span className="block truncate text-[15px] font-medium">{k.title}</span>
                      <span className="block truncate text-[13px] text-text-2">{client?.name}{k.court ? ` · ${k.court}` : ""}</span>
                    </span>
                    <span className="hidden truncate font-mono text-[13px] text-text-2 md:block">{k.number ? formatCNJ(k.number) : "Sem número"}</span>
                    <span><Badge tone={statusTone(k.status as CaseStatus)}>{STATUS_LABEL[k.status as CaseStatus]}</Badge></span>
                    <span className="hidden text-[13px] text-text-2 md:block">{relativeTime(k.updated_at)}</span>
                    <ChevronRight className="size-4 text-text-2" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
      <Pagination total={count ?? 0} page={page} />
    </PageBody>
  );
}
