import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getOffice } from "@/lib/tenant/server";
import { canDelete, canWrite, type DeadlineRow } from "@/lib/supabase/types";
import { agendaOptions, officeHolidays } from "@/lib/data/options";
import { PageBody, PageHeader } from "@/components/ui/page";
import { ListToolbar } from "@/components/ui/list-toolbar";
import { DeadlinesList, type DeadlineItem } from "@/components/prazos/deadlines-list";

export const metadata: Metadata = { title: "Prazos" };

export default async function DeadlinesPage({ params, searchParams }: { params: Promise<{ escritorio: string }>; searchParams: Promise<{ situacao?: string; novo?: string }> }) {
  const ctx = await getOffice((await params).escritorio);
  if (!ctx) notFound();
  const sp = await searchParams;
  const done = sp.situacao === "cumpridos";
  const supabase = await createClient();
  const [{ data }, opts, holidays] = await Promise.all([
    supabase
      .from("deadlines")
      .select("*, case:cases(title), responsible:profiles!deadlines_responsible_id_fkey(full_name)")
      .eq("office_id", ctx.office.id)
      .is("deleted_at", null)
      .eq("status", done ? "cumprido" : "pendente")
      .order(done ? "done_at" : "due_date", { ascending: !done })
      .limit(500),
    agendaOptions(ctx.office.id),
    officeHolidays(ctx.office.id),
  ]);
  const items: DeadlineItem[] = (data ?? []).map((d) => ({
    ...(d as DeadlineRow),
    case_title: (d.case as unknown as { title: string } | null)?.title ?? null,
    responsible_name: (d.responsible as unknown as { full_name: string | null } | null)?.full_name ?? null,
  }));

  return (
    <PageBody className="max-w-[960px]">
      <PageHeader title="Prazos" subtitle="Vencimentos calculados em dias úteis, com avisos e integração à agenda." />
      <ListToolbar placeholder="" filterKey="situacao" filters={[{ value: "pendentes", label: "Em aberto" }, { value: "cumpridos", label: "Cumpridos" }]} hideSearch />
      <DeadlinesList
        officeId={ctx.office.id}
        officeSlug={ctx.office.slug}
        items={items}
        cases={opts.cases}
        members={opts.members}
        holidays={holidays.map((h) => ({ date: h.date, name: h.name }))}
        canWrite={canWrite(ctx.office.role)}
        canDelete={canDelete(ctx.office.role)}
        showDone={done}
        openNew={sp.novo === "1"}
      />
    </PageBody>
  );
}
