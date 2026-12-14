import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getOffice } from "@/lib/tenant/server";
import { canDelete, canWrite } from "@/lib/supabase/types";
import { PAGE_SIZE, cleanQuery, pageFrom } from "@/lib/utils/query";
import { PageBody, PageHeader } from "@/components/ui/page";
import { ListToolbar } from "@/components/ui/list-toolbar";
import { Pagination } from "@/components/ui/pagination";
import { DocumentsPanel, type DocItem } from "@/components/documents/documents-panel";

export const metadata: Metadata = { title: "Documentos" };

export default async function DocumentsPage({ params, searchParams }: { params: Promise<{ escritorio: string }>; searchParams: Promise<{ q?: string; pagina?: string }> }) {
  const ctx = await getOffice((await params).escritorio);
  if (!ctx) notFound();
  const sp = await searchParams;
  const q = cleanQuery(sp.q);
  const page = pageFrom(sp.pagina);
  const supabase = await createClient();
  let query = supabase
    .from("documents")
    .select("id, name, size_bytes, mime_type, created_at, client:clients(id, name), case:cases(id, title)", { count: "exact" })
    .eq("office_id", ctx.office.id)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (q) query = query.ilike("name", `%${q}%`);
  const { data, count } = await query;

  return (
    <PageBody>
      <PageHeader
        title="Documentos"
        subtitle={count ? `${count} ${count === 1 ? "documento" : "documentos"}` : "Envie aqui documentos gerais; os de um cliente ou processo ficam na ficha dele."}
      />
      <ListToolbar placeholder="Buscar pelo nome do arquivo" />
      <DocumentsPanel
        officeId={ctx.office.id}
        officeSlug={ctx.office.slug}
        docs={(data ?? []) as unknown as DocItem[]}
        canWrite={canWrite(ctx.office.role) && !q}
        canDelete={canDelete(ctx.office.role)}
        showLinks
      />
      <Pagination total={count ?? 0} page={page} />
    </PageBody>
  );
}
