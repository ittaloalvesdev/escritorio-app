"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarPlus, ChevronLeft, ChevronRight, Clock, MapPin, Pencil, Plus, Trash2, Video } from "lucide-react";
import type { EventRow } from "@/lib/supabase/types";
import { EVENT_LABEL } from "@/lib/supabase/types";
import { buildIcs, localDate } from "@/lib/utils/ics";
import { deleteEvent } from "@/modules/agenda/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { toast } from "@/components/feedback/toaster";
import { cn } from "@/lib/utils/cn";
import { EventDialog } from "./event-dialog";

export type AgendaEvent = EventRow & { case_title?: string | null };
export type AgendaDeadline = { id: string; title: string; due_date: string; case_id: string | null; case_title?: string | null };
type Opt = { value: string; label: string; client_id?: string };

const WEEK = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const hhmm = (iso: string) => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Fortaleza", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

function downloadIcs(e: AgendaEvent) {
  const ics = buildIcs([
    {
      uid: `evento-${e.id}`,
      title: e.title,
      start: new Date(e.starts_at),
      end: e.ends_at ? new Date(e.ends_at) : null,
      allDay: e.all_day,
      date: e.all_day ? localDate(new Date(e.starts_at)) : undefined,
      location: [e.location, e.video_url].filter(Boolean).join(" · ") || null,
      description: [e.case_title, e.notes].filter(Boolean).join("\n") || null,
      alarmMinutesBefore: e.all_day ? undefined : 60,
    },
  ]);
  const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${e.title.replace(/[^\p{L}\p{N} -]/gu, "").slice(0, 60) || "compromisso"}.ics`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function AgendaView({
  officeId,
  officeSlug,
  month,
  events,
  deadlines,
  cases,
  members,
  canWrite,
  canDelete,
  openNew,
}: {
  officeId: string;
  officeSlug: string;
  month: string; // AAAA-MM
  events: AgendaEvent[];
  deadlines: AgendaDeadline[];
  cases: Opt[];
  members: Opt[];
  canWrite: boolean;
  canDelete: boolean;
  openNew?: boolean;
}) {
  const router = useRouter();
  const today = localDate(new Date());
  const [selected, setSelected] = useState(() => (today.startsWith(month) ? today : `${month}-01`));
  const [dialog, setDialog] = useState<{ open: boolean; event?: AgendaEvent | null }>({ open: !!openNew && canWrite });
  const [removing, setRemoving] = useState<AgendaEvent | null>(null);

  const [y, m] = month.split("-").map(Number);
  const cells = useMemo(() => {
    const first = new Date(Date.UTC(y, m - 1, 1, 12));
    const start = new Date(first);
    start.setUTCDate(1 - first.getUTCDay());
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start);
      d.setUTCDate(start.getUTCDate() + i);
      const s = d.toISOString().slice(0, 10);
      return { s, n: d.getUTCDate(), inMonth: d.getUTCMonth() === m - 1 };
    });
  }, [y, m]);

  const byDay = useMemo(() => {
    const map = new Map<string, { events: AgendaEvent[]; deadlines: AgendaDeadline[] }>();
    const get = (k: string) => map.get(k) ?? (map.set(k, { events: [], deadlines: [] }), map.get(k)!);
    for (const e of events) get(localDate(new Date(e.starts_at))).events.push(e);
    for (const d of deadlines) get(d.due_date).deadlines.push(d);
    return map;
  }, [events, deadlines]);

  const monthLabel = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 15)));
  const prev = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
  const next = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7);
  const day = byDay.get(selected) ?? { events: [], deadlines: [] };
  const dayLabel = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(selected + "T12:00:00Z"));

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-3 sm:p-5" aria-label="Calendário do mês">
        <div className="mb-3 flex items-center justify-between px-1">
          <h2 className="text-[18px] font-semibold first-letter:uppercase">{monthLabel}</h2>
          <div className="flex items-center gap-1">
            <Link href={`?mes=${today.slice(0, 7)}`} scroll={false} className={buttonVariants({ variant: "ghost", size: "sm" })}>Hoje</Link>
            <Link href={`?mes=${prev}`} scroll={false} aria-label="Mês anterior" className={buttonVariants({ variant: "ghost", size: "icon" })}><ChevronLeft /></Link>
            <Link href={`?mes=${next}`} scroll={false} aria-label="Próximo mês" className={buttonVariants({ variant: "ghost", size: "icon" })}><ChevronRight /></Link>
          </div>
        </div>
        <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-text-2" aria-hidden>
          {WEEK.map((w) => <span key={w} className="pb-2">{w}</span>)}
        </div>
        <div className="grid grid-cols-7 overflow-hidden rounded-[10px] border border-line" role="grid">
          {cells.map((c, i) => {
            const items = byDay.get(c.s);
            const count = (items?.events.length ?? 0) + (items?.deadlines.length ?? 0);
            const isSel = c.s === selected;
            const isToday = c.s === today;
            return (
              <button
                key={c.s}
                type="button"
                onClick={() => setSelected(c.s)}
                aria-pressed={isSel}
                aria-label={`${c.n}${count ? `, ${count} ${count === 1 ? "item" : "itens"}` : ""}`}
                className={cn(
                  "flex min-h-[64px] flex-col items-stretch gap-1 border-line p-1 text-left transition-colors sm:min-h-[92px] sm:p-1.5",
                  i % 7 !== 0 && "border-l",
                  i >= 7 && "border-t",
                  isSel ? "bg-accent-soft" : "hover:bg-surface-2",
                  !c.inMonth && "bg-surface-2/60",
                )}
              >
                <span
                  className={cn(
                    "grid size-6 place-items-center self-end rounded-full text-[12px] tabular-nums sm:self-start",
                    isToday ? "bg-accent font-semibold text-on-accent" : c.inMonth ? "text-text" : "text-text-2/60",
                  )}
                >
                  {c.n}
                </span>
                {/* Celular: pontos; computador: títulos */}
                <span className="flex flex-wrap gap-0.5 sm:hidden">
                  {items?.deadlines.length ? <span className="size-1.5 rounded-full bg-critical" /> : null}
                  {items?.events.length ? <span className="size-1.5 rounded-full bg-accent" /> : null}
                </span>
                <span className="hidden flex-col gap-0.5 sm:flex">
                  {items?.deadlines.slice(0, 2).map((d) => (
                    <span key={d.id} className="truncate rounded-[5px] bg-critical-soft px-1.5 py-px text-[11px] font-medium text-critical">{d.title}</span>
                  ))}
                  {items?.events.slice(0, 3 - Math.min(2, items.deadlines.length)).map((e) => (
                    <span key={e.id} className="truncate rounded-[5px] bg-accent-soft px-1.5 py-px text-[11px] text-accent-text">
                      {e.all_day ? "" : `${hhmm(e.starts_at)} `}{e.title}
                    </span>
                  ))}
                  {count > 3 ? <span className="px-1 text-[11px] text-text-2">+{count - 3}</span> : null}
                </span>
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex gap-4 px-1 text-[12px] text-text-2">
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-accent" />Compromissos</span>
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-critical" />Prazos</span>
        </div>
      </section>

      <section aria-label="Dia selecionado" className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[17px] font-semibold first-letter:uppercase">{dayLabel}</h2>
          {canWrite ? (
            <Button size="sm" variant="secondary" onClick={() => setDialog({ open: true, event: null })}><Plus />Marcar</Button>
          ) : null}
        </div>
        {day.deadlines.length === 0 && day.events.length === 0 ? (
          <div className="rounded-[var(--radius-card)] border border-line bg-surface px-5 py-8 text-center text-[14px] text-text-2">
            Nada marcado neste dia.
          </div>
        ) : null}
        {day.deadlines.map((d) => (
          <Link key={d.id} href={`/${officeSlug}/prazos`} className="flex items-start gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-4 hover:bg-surface-2">
            <Clock className="mt-0.5 size-4 shrink-0 text-critical" aria-hidden />
            <span className="min-w-0">
              <span className="block text-[12px] font-medium text-critical">Prazo vence</span>
              <span className="block text-[15px] font-medium">{d.title}</span>
              {d.case_title ? <span className="block truncate text-[13px] text-text-2">{d.case_title}</span> : null}
            </span>
          </Link>
        ))}
        {day.events.map((e) => (
          <article key={e.id} className="flex flex-col gap-2 rounded-[var(--radius-card)] border border-line bg-surface p-4">
            <div className="flex items-start gap-3">
              <span className="mt-1 h-9 w-1 shrink-0 rounded-full bg-accent" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-medium text-text-2">
                  {EVENT_LABEL[e.kind]} · {e.all_day ? "Dia inteiro" : `${hhmm(e.starts_at)}${e.ends_at ? ` às ${hhmm(e.ends_at)}` : ""}`}
                </p>
                <p className="text-[15px] font-medium">{e.title}</p>
                {e.case_title && e.case_id ? (
                  <Link href={`/${officeSlug}/processos/${e.case_id}`} className="block truncate text-[13px] text-accent-text hover:underline">{e.case_title}</Link>
                ) : null}
              </div>
            </div>
            {e.location ? <p className="flex items-center gap-2 pl-4 text-[13px] text-text-2"><MapPin className="size-3.5 shrink-0" aria-hidden />{e.location}</p> : null}
            {e.video_url ? (
              <a href={e.video_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 pl-4 text-[13px] text-accent-text hover:underline">
                <Video className="size-3.5 shrink-0" aria-hidden />Entrar na videochamada
              </a>
            ) : null}
            {e.notes ? <p className="whitespace-pre-line pl-4 text-[13px] text-text-2">{e.notes}</p> : null}
            <div className="flex flex-wrap justify-end gap-1 border-t border-line pt-2">
              <Button variant="ghost" size="sm" onClick={() => downloadIcs(e)} title="Baixar para adicionar ao calendário"><CalendarPlus />Adicionar ao calendário</Button>
              {canWrite ? <Button variant="ghost" size="sm" onClick={() => setDialog({ open: true, event: e })}><Pencil />Editar</Button> : null}
              {canDelete ? <Button variant="ghost" size="sm" className="hover:text-critical" aria-label="Excluir compromisso" onClick={() => setRemoving(e)}><Trash2 /></Button> : null}
            </div>
          </article>
        ))}
      </section>

      <EventDialog
        open={dialog.open}
        onOpenChange={(o) => setDialog((d) => ({ ...d, open: o }))}
        officeId={officeId}
        cases={cases}
        members={members}
        event={dialog.event}
        defaultDate={selected}
      />
      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title="Excluir este compromisso?"
        description={removing ? `“${removing.title}” sai da agenda e do calendário do celular.` : ""}
        confirmLabel="Excluir"
        destructive
        onConfirm={async () => {
          if (!removing) return;
          const r = await deleteEvent({ id: removing.id });
          if (!r.ok) return void toast.error(r.error ?? "Não foi possível excluir.");
          toast.success("Compromisso excluído");
          router.refresh();
        }}
      />
    </div>
  );
}

