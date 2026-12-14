import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMe, getOffice } from "@/lib/tenant/server";
import { canDelete, canWrite, type EventRow } from "@/lib/supabase/types";
import { agendaOptions } from "@/lib/data/options";
import { localDate } from "@/lib/utils/ics";
import { PageBody, PageHeader } from "@/components/ui/page";
import { AgendaView, type AgendaDeadline, type AgendaEvent } from "@/components/agenda/agenda-view";
import { CalendarConnect } from "@/components/agenda/calendar-connect";

export const metadata: Metadata = { title: "Agenda" };

export default async function AgendaPage({ params, searchParams }: { params: Promise<{ escritorio: string }>; searchParams: Promise<{ mes?: string; novo?: string }> }) {
  const [ctx, session] = await Promise.all([getOffice((await params).escritorio), getMe()]);
  if (!ctx || !session) notFound();
  const sp = await searchParams;
  const month = /^\d{4}-\d{2}$/.test(sp.mes ?? "") ? sp.mes! : localDate(new Date()).slice(0, 7);
  const [y, m] = month.split("-").map(Number);
  // Faixa visível na grade (até 6 semanas), com folga de um dia para o fuso.
  const from = new Date(Date.UTC(y, m - 1, 1 - 7)).toISOString();
  const to = new Date(Date.UTC(y, m, 1 + 14)).toISOString();

  const supabase = await createClient();
  const [{ data: events }, { data: deadlines }, opts, { data: token }] = await Promise.all([
    supabase.from("events").select("*, case:cases(title)").eq("office_id", ctx.office.id).is("deleted_at", null).gte("starts_at", from).lt("starts_at", to).order("starts_at"),
    supabase.from("deadlines").select("id, title, due_date, case_id, case:cases(title)").eq("office_id", ctx.office.id).is("deleted_at", null).eq("status", "pendente")
      .gte("due_date", from.slice(0, 10)).lt("due_date", to.slice(0, 10)).order("due_date"),
    agendaOptions(ctx.office.id),
    supabase.from("calendar_tokens").select("created_at").eq("user_id", session.me.id).maybeSingle(),
  ]);

  return (
    <PageBody>
      <PageHeader title="Agenda" subtitle="Audiências, reuniões e prazos do escritório." actions={<CalendarConnect connectedSince={token?.created_at ?? null} />} />
      <AgendaView
        officeId={ctx.office.id}
        officeSlug={ctx.office.slug}
        month={month}
        events={(events ?? []).map((e) => ({ ...(e as EventRow), case_title: (e.case as unknown as { title: string } | null)?.title ?? null })) as AgendaEvent[]}
        deadlines={(deadlines ?? []).map((d) => ({ ...d, case_title: (d.case as unknown as { title: string } | null)?.title ?? null })) as AgendaDeadline[]}
        cases={opts.cases}
        members={opts.members}
        canWrite={canWrite(ctx.office.role)}
        canDelete={canDelete(ctx.office.role)}
        openNew={sp.novo === "1"}
      />
    </PageBody>
  );
}
