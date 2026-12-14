import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, Plus, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOffice } from "@/lib/tenant/server";
import { canWrite } from "@/lib/supabase/types";
import { onlyDigits } from "@/lib/utils/br";
import { formatDocument, relativeTime } from "@/lib/utils/format";
import { PAGE_SIZE, cleanQuery, pageFrom } from "@/lib/utils/query";
import { Avatar, Card, PageBody, PageHeader } from "@/components/ui/page";
import { ListToolbar } from "@/components/ui/list-toolbar";
import { EmptyState } from "@/components/feedback/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";

export const metadata: Metadata = { title: "Clientes" };

type SP = Promise<{ q?: string; tipo?: string; pagina?: string }>;

export default async function ClientsPage({ params, searchParams }: { params: Promise<{ escritorio: string }>; searchParams: SP }) {
  const ctx = await getOffice((await params).escritorio);
  if (!ctx) notFound();
  const sp = await searchParams;
  const q = cleanQuery(sp.q);
  const page = pageFrom(sp.pagina);
  const supabase = await createClient();

  let query = supabase
    .from("clients")
    .select("id, name, kind, document, phone, email, city, uf, updated_at", { count: "exact" })
    .eq("office_id", ctx.office.id)
    .is("deleted_at", null)
    .order("name")
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (sp.tipo === "pf" || sp.tipo === "pj") query = query.eq("kind", sp.tipo);
  if (q) {
    const digits = onlyDigits(q);
    query = digits.length >= 4 ? query.or(`name.ilike.%${q}%,document.like.%${digits}%`) : query.ilike("name", `%${q}%`);
  }
  const { data: clients, count } = await query;
  const base = `/${ctx.office.slug}/clientes`;
  const writable = canWrite(ctx.office.role);

  return (
    <PageBody>
      <PageHeader
        title="Clientes"
        subtitle={count ? `${count} ${count === 1 ? "cliente" : "clientes"}` : undefined}
        actions={writable ? <Link href={`${base}/novo`} className={buttonVariants()}><Plus />Novo cliente</Link> : null}
      />
      <ListToolbar
        placeholder="Buscar por nome ou CPF/CNPJ"
        filterKey="tipo"
        filters={[{ value: "todos", label: "Todos" }, { value: "pf", label: "Pessoa física" }, { value: "pj", label: "Pessoa jurídica" }]}
      />

      {!clients?.length ? (
        <Card>
          {q || sp.tipo ? (
            <EmptyState icon={Users} title="Nenhum cliente encontrado" description="Tente outro nome, CPF ou CNPJ, ou tire o filtro." />
          ) : (
            <EmptyState
              icon={Users}
              title="Nenhum cliente cadastrado"
              description="Cadastre o primeiro cliente para começar a organizar processos e documentos."
              action={writable ? <Link href={`${base}/novo`} className={buttonVariants()}><Plus />Novo cliente</Link> : undefined}
            />
          )}
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="hidden grid-cols-[minmax(0,2.2fr)_minmax(0,1.4fr)_minmax(0,1fr)_120px_20px] gap-4 border-b border-line px-5 py-3 text-[12px] font-medium text-text-2 md:grid">
            <span>Nome</span><span>Contato</span><span>Cidade</span><span>Atualizado</span><span />
          </div>
          <ul className="divide-y divide-line">
            {clients.map((c) => (
              <li key={c.id}>
                <Link
                  href={`${base}/${c.id}`}
                  className="grid grid-cols-[minmax(0,1fr)_20px] items-center gap-4 px-5 py-3.5 transition-colors hover:bg-surface-2 md:grid-cols-[minmax(0,2.2fr)_minmax(0,1.4fr)_minmax(0,1fr)_120px_20px]"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <Avatar name={c.name} />
                    <span className="min-w-0">
                      <span className="block truncate text-[15px] font-medium">{c.name}</span>
                      <span className="block truncate text-[13px] text-text-2">
                        {formatDocument(c.document) || (c.kind === "pf" ? "Pessoa física" : "Pessoa jurídica")}
                      </span>
                    </span>
                  </span>
                  <span className="hidden min-w-0 truncate text-[14px] text-text-2 md:block">{c.email || c.phone || "—"}</span>
                  <span className="hidden truncate text-[14px] text-text-2 md:block">{c.city ? `${c.city}${c.uf ? `/${c.uf}` : ""}` : "—"}</span>
                  <span className="hidden text-[13px] text-text-2 md:block">{relativeTime(c.updated_at)}</span>
                  <ChevronRight className="size-4 text-text-2" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Pagination total={count ?? 0} page={page} />
    </PageBody>
  );
}
