import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getOffice } from "@/lib/tenant/server";
import { canDelete, canWrite } from "@/lib/supabase/types";
import { PageBody, PageHeader } from "@/components/ui/page";
import { LeadsView, type Lead } from "@/components/leads/leads-view";

export const metadata: Metadata = { title: "Atendimento" };

export default async function LeadsPage({ params, searchParams }: { params: Promise<{ escritorio: string }>; searchParams: Promise<{ novo?: string }> }) {
  const ctx = await getOffice((await params).escritorio);
  if (!ctx) notFound();
  const supabase = await createClient();
  const { data } = await supabase.from("leads").select("*").eq("office_id", ctx.office.id).is("deleted_at", null).order("created_at", { ascending: false }).limit(500);
  return (
    <PageBody className="max-w-[1000px]">
      <PageHeader title="Atendimento" subtitle="Quem procurou o escritório, do primeiro contato até virar cliente." />
      <LeadsView officeId={ctx.office.id} officeSlug={ctx.office.slug} leads={(data ?? []) as Lead[]} canWrite={canWrite(ctx.office.role)} canDelete={canDelete(ctx.office.role)} openNew={(await searchParams).novo === "1"} />
    </PageBody>
  );
}
