import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getOffice } from "@/lib/tenant/server";
import { canWrite, type CaseRow } from "@/lib/supabase/types";
import { caseFormOptions } from "@/lib/data/options";
import { PageBody, PageHeader } from "@/components/ui/page";
import { BackLink } from "@/components/ui/back-link";
import { CaseForm } from "@/components/cases/case-form";

export const metadata: Metadata = { title: "Editar processo" };

export default async function EditCasePage({ params }: { params: Promise<{ escritorio: string; id: string }> }) {
  const { escritorio, id } = await params;
  const ctx = await getOffice(escritorio);
  if (!ctx || !canWrite(ctx.office.role) || !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const supabase = await createClient();
  const { data: k } = await supabase.from("cases").select("*").eq("id", id).eq("office_id", ctx.office.id).is("deleted_at", null).maybeSingle<CaseRow>();
  if (!k) notFound();
  const opts = await caseFormOptions(ctx.office.id, ctx.row.practice_areas);
  return (
    <PageBody className="max-w-[880px]">
      <PageHeader title="Editar processo" back={<BackLink href={`/${ctx.office.slug}/processos/${id}`} label={k.title} />} />
      <CaseForm officeId={ctx.office.id} officeSlug={ctx.office.slug} clients={opts.clients} members={opts.members} areas={opts.areas} initial={k} />
    </PageBody>
  );
}
