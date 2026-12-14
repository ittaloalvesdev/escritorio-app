import { createClient } from "@supabase/supabase-js";
import { buildIcs, localDate } from "@/lib/utils/ics";

/**
 * Calendário assinado pelo celular (iPhone, Google Agenda, Outlook).
 * Não usa login: o link secreto identifica a pessoa, e o banco só devolve
 * compromissos e prazos dos escritórios de que ela participa.
 */
export const dynamic = "force-dynamic";

type Row = {
  uid: string; kind: string; title: string; starts_at: string; ends_at: string | null; all_day: boolean;
  location: string | null; description: string | null; office_name: string; updated_at: string;
};

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const token = (await params).token.replace(/\.ics$/, "");
  if (!/^[a-f0-9]{64}$/.test(token)) return new Response("Link inválido", { status: 404 });

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.rpc("calendar_feed", { p_token: token });
  if (error) return new Response("Calendário indisponível", { status: 503 });
  const rows = (data ?? []) as Row[];

  const offices = new Set(rows.map((r) => r.office_name));
  const ics = buildIcs(
    rows.map((r) => {
      const start = new Date(r.starts_at);
      const prefix = offices.size > 1 ? `[${r.office_name}] ` : "";
      return {
        uid: r.uid,
        title: prefix + r.title,
        start,
        allDay: r.all_day,
        date: r.all_day ? localDate(start) : undefined,
        location: r.location,
        description: r.description,
        updated: new Date(r.updated_at),
        // Prazo: aviso às 9h do dia anterior. Compromisso: 1 hora antes.
        alarmMinutesBefore: r.kind === "prazo" ? 15 * 60 : r.kind === "tarefa" ? 0 : r.all_day ? undefined : 60,
        end: r.kind === "tarefa" ? new Date(start.getTime() + 15 * 60000) : r.ends_at ? new Date(r.ends_at) : null,
      };
    }),
  );

  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="nosso-juridico.ics"',
      "Cache-Control": "private, max-age=300",
      "X-Robots-Tag": "noindex",
    },
  });
}
