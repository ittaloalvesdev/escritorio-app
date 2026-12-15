"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Bell, CalendarClock, Check, Flag, Plus, Sparkles } from "lucide-react";
import { moveTask, saveTask, snoozeTask } from "@/modules/agenda/actions";
import { isoDate, parseQuickTask, todayLocal } from "@/lib/utils/quick-task";
import { toast } from "@/components/feedback/toaster";
import { cn } from "@/lib/utils/cn";

export type DashTask = { id: string; title: string; due_date: string | null; status: "a_fazer" | "fazendo" | "feita"; priority: "baixa" | "normal" | "alta"; remind_at: string | null; case_title: string | null; case_id: string | null };

const diff = (iso: string) => { const t = todayLocal(); const [y, m, d] = iso.split("-").map(Number); return Math.round((new Date(y, m - 1, d).getTime() - new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime()) / 864e5); };
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Fortaleza" });

/** Foco do dia: tarefas atrasadas, de hoje e de amanhã, com conclusão e criação rápidas. */
export function TodayTasks({ officeId, slug, meId, tasks, canWrite }: { officeId: string; slug: string; meId: string; tasks: DashTask[]; canWrite: boolean }) {
  const router = useRouter();
  const [items, setItems] = useState(tasks);
  useEffect(() => setItems(tasks), [tasks]);
  const [quick, setQuick] = useState("");
  const [pop, setPop] = useState<string | null>(null);
  const parsed = useMemo(() => parseQuickTask(quick), [quick]);

  const open = items.filter((t) => t.status !== "feita");
  const done = items.filter((t) => t.status === "feita");
  const todayOpen = open.filter((t) => !t.due_date || diff(t.due_date) <= 0);
  const total = todayOpen.length + done.length;
  const pct = total ? Math.round((done.length / total) * 100) : 0;
  const sorted = [...open].sort((a, b) => (a.due_date ?? "9") < (b.due_date ?? "9") ? -1 : (a.due_date ?? "9") > (b.due_date ?? "9") ? 1 : (a.priority === "alta" ? -1 : 1));

  async function toggle(t: DashTask) {
    const next = t.status === "feita" ? "a_fazer" : "feita";
    if (next === "feita") { setPop(t.id); setTimeout(() => setPop(null), 700); }
    setItems((l) => l.map((x) => (x.id === t.id ? { ...x, status: next } : x)));
    const r = await moveTask({ id: t.id, status: next });
    if (!r.ok) { setItems((l) => l.map((x) => (x.id === t.id ? t : x))); return toast.error(r.error ?? "Não foi possível alterar."); }
    if (next === "feita") toast.success(open.length - 1 === 0 ? "Tudo feito por hoje! 🎉" : "Tarefa concluída", { action: { label: "Desfazer", onClick: () => void toggle({ ...t, status: "feita" }) } });
    router.refresh();
  }
  async function tomorrow(t: DashTask) {
    const tm = todayLocal(); const d = isoDate(new Date(tm.getFullYear(), tm.getMonth(), tm.getDate() + 1));
    setItems((l) => l.map((x) => (x.id === t.id ? { ...x, due_date: d } : x)));
    const r = await snoozeTask({ id: t.id, due_date: d });
    if (r.ok) { toast.success("Adiada para amanhã"); router.refresh(); }
  }
  async function add(e: React.FormEvent) {
    e.preventDefault(); if (parsed.title.length < 2) return;
    const r = await saveTask({ officeId, title: parsed.title, priority: parsed.priority, status: "a_fazer", assignee_id: meId, due_date: parsed.due_date ?? isoDate(todayLocal()), remind_at: parsed.remind_at });
    if (!r.ok) return toast.error(r.error ?? "Não foi possível criar.");
    setQuick(""); toast.success("Tarefa criada"); router.refresh();
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-[13px] font-semibold uppercase tracking-[.12em] text-accent-text">Foco de hoje</p>
          <h2 className="mt-1 text-[22px] font-bold tracking-[-0.02em]">{total === 0 ? "Dia livre de tarefas" : pct === 100 ? "Tudo feito por hoje 🎉" : `${todayOpen.length} ${todayOpen.length === 1 ? "tarefa" : "tarefas"} para hoje`}</h2>
        </div>
        <Link href={`/${slug}/tarefas`} className="flex shrink-0 items-center gap-1 text-[13px] font-medium text-accent-text hover:underline">Todas<ArrowRight className="size-3.5" /></Link>
      </div>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-field" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Tarefas de hoje concluídas">
        <div className="h-full rounded-full bg-accent transition-[width] duration-700 ease-[cubic-bezier(.2,.9,.25,1.1)]" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1.5 text-[12px] text-text-2">{done.length} de {total} concluídas hoje</p>

      {canWrite ? (
        <form onSubmit={add} className="mt-4 rounded-[14px] border border-line bg-bg/60 px-3 focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/10">
          <div className="flex items-center gap-2">
            <Plus className="size-4 text-text-2" />
            <input value={quick} onChange={(e) => setQuick(e.target.value)} aria-label="Nova tarefa" placeholder="Nova tarefa… ex.: protocolar recurso sexta 10h" className="h-11 min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-text-2/70" />
          </div>
          {quick && parsed.labels.length ? <div className="flex flex-wrap gap-1.5 pb-2.5">{parsed.labels.map((l) => <span key={l} className="anim-fade rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-accent-text">{l}</span>)}</div> : null}
        </form>
      ) : null}

      <ul className="mt-3 flex flex-1 flex-col gap-1.5">
        {sorted.slice(0, 7).map((t, i) => {
          const n = t.due_date ? diff(t.due_date) : null;
          return (
            <li key={t.id} className="nj-card group flex items-center gap-3 rounded-[12px] px-2 py-2 hover:bg-surface-2" style={{ animationDelay: `${i * 60}ms` }}>
              <button type="button" disabled={!canWrite} onClick={() => toggle(t)} aria-label={`Concluir ${t.title}`}
                className={cn("grid size-[22px] shrink-0 place-items-center rounded-full border-2 transition-all", t.priority === "alta" ? "border-critical/70" : "border-line", "hover:border-accent hover:bg-accent-soft", pop === t.id && "scale-125 border-success bg-success text-white")}>
                {pop === t.id ? <Check className="size-3.5" strokeWidth={3} /> : null}
              </button>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-medium">{t.title}</p>
                <p className="flex flex-wrap items-center gap-x-2.5 text-[12px] text-text-2">
                  {n !== null ? <span className={cn("flex items-center gap-1", n < 0 && "font-semibold text-critical", n === 0 && "font-medium text-accent-text")}><CalendarClock className="size-3" />{n < 0 ? `atrasada ${-n === 1 ? "desde ontem" : `há ${-n} dias`}` : n === 0 ? "hoje" : "amanhã"}</span> : <span>sem prazo</span>}
                  {t.remind_at ? <span className="flex items-center gap-1"><Bell className="size-3" />{hhmm(t.remind_at)}</span> : null}
                  {t.priority === "alta" ? <span className="flex items-center gap-1 text-critical"><Flag className="size-3" />Alta</span> : null}
                  {t.status === "fazendo" ? <span className="rounded-full bg-accent-soft px-1.5 font-medium text-accent-text">Fazendo</span> : null}
                  {t.case_title && t.case_id ? <Link href={`/${slug}/processos/${t.case_id}`} className="max-w-[160px] truncate text-accent-text hover:underline">{t.case_title}</Link> : null}
                </p>
              </div>
              {canWrite && (n === null || n <= 0) ? <button type="button" onClick={() => tomorrow(t)} className="hidden shrink-0 rounded-full bg-field px-2.5 py-1 text-[11px] font-medium text-text-2 hover:text-text group-hover:block">Amanhã</button> : null}
            </li>
          );
        })}
        {sorted.length === 0 ? (
          <li className="grid flex-1 place-items-center rounded-[14px] border border-dashed border-line py-8 text-center">
            <Sparkles className="size-7 text-accent" strokeWidth={1.5} />
            <p className="mt-2 text-[14px] font-semibold">Nada pendente com você</p>
            <p className="text-[13px] text-text-2">Aproveite para organizar a semana.</p>
          </li>
        ) : null}
        {sorted.length > 7 ? <li className="px-2 pt-1 text-[13px] text-text-2"><Link href={`/${slug}/tarefas`} className="text-accent-text hover:underline">+{sorted.length - 7} tarefas</Link></li> : null}
      </ul>
    </div>
  );
}
