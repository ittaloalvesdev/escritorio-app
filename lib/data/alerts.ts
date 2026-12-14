import "server-only";
import { createClient } from "@/lib/supabase/server";
import { localDate } from "@/lib/utils/ics";

export type Alert = { id: string; kind: "prazo" | "compromisso"; title: string; when: string; href: string; urgent: boolean };

/** Avisos do sino: prazos vencidos ou perto de vencer e compromissos de hoje e amanhã. */
export async function officeAlerts(officeId: string, slug: string, reminderDays: number): Promise<Alert[]> {
  const supabase = await createClient();
  const today = localDate(new Date());
  const limit = new Date(Date.now() + Math.max(reminderDays, 1) * 86400000);
  const [{ data: deadlines }, { data: events }] = await Promise.all([
    supabase.from("deadlines").select("id, title, due_date").eq("office_id", officeId).eq("status", "pendente").is("deleted_at", null)
      .lte("due_date", localDate(limit)).order("due_date").limit(20),
    supabase.from("events").select("id, title, starts_at, all_day").eq("office_id", officeId).is("deleted_at", null)
      .gte("starts_at", new Date(Date.now() - 3 * 3600000).toISOString()).lte("starts_at", new Date(Date.now() + 36 * 3600000).toISOString())
      .order("starts_at").limit(10),
  ]);
  return [
    ...(deadlines ?? []).map((d) => ({
      id: `p-${d.id}`,
      kind: "prazo" as const,
      title: d.title,
      when: d.due_date < today ? "Vencido" : d.due_date === today ? "Vence hoje" : `Vence em ${d.due_date.split("-").reverse().slice(0, 2).join("/")}`,
      href: `/${slug}/prazos`,
      urgent: d.due_date <= today,
    })),
    ...(events ?? []).map((e) => ({
      id: `e-${e.id}`,
      kind: "compromisso" as const,
      title: e.title,
      when: (localDate(new Date(e.starts_at)) === today ? "Hoje" : "Amanhã") +
        (e.all_day ? "" : `, ${new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Fortaleza", hour: "2-digit", minute: "2-digit" }).format(new Date(e.starts_at))}`),
      href: `/${slug}/agenda`,
      urgent: false,
    })),
  ];
}
