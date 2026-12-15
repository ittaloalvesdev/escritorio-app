"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlarmClock, AlignLeft, ArrowLeft, Bell, BellRing, CalendarDays, Check, Clock, Columns3, MoreHorizontal, Pencil, Plus, Scale, Search, Sparkles, Trash2, User, X } from "lucide-react";
import type { TaskPriority, TaskRow, TaskStatus } from "@/lib/supabase/types";
import { PRIORITY_LABEL, TASK_STATUS_LABEL } from "@/lib/supabase/types";
import { deleteTask, moveTask, saveTask, snoozeTask } from "@/modules/agenda/actions";
import { atLocal, isoDate, parseQuickTask, todayLocal } from "@/lib/utils/quick-task";
import { usePeople } from "@/components/shell/office-context";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select";
import { TextareaField } from "@/components/ui/textarea";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Avatar } from "@/components/ui/page";
import { FormError } from "@/components/auth/form-bits";
import { toast } from "@/components/feedback/toaster";
import { cn } from "@/lib/utils/cn";

export type TaskItem = TaskRow & { case_title: string | null; assignee_name: string | null };
type Opt = { value: string; label: string };
const COLS: TaskStatus[] = ["a_fazer", "fazendo", "feita"];

const dayDiff = (iso: string) => {
  const t = todayLocal(); const a = new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime();
  const [y, m, d] = iso.split("-").map(Number); return Math.round((new Date(y, m - 1, d).getTime() - a) / 864e5);
};
const whenLabel = (iso: string) => { const n = dayDiff(iso); return n < -1 ? `atrasada há ${-n} dias` : n === -1 ? "atrasada desde ontem" : n === 0 ? "hoje" : n === 1 ? "amanhã" : n < 7 ? new Date(iso + "T12:00").toLocaleDateString("pt-BR", { weekday: "long" }) : new Date(iso + "T12:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }); };
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Fortaleza" });
const localInput = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString("sv-SE", { timeZone: "America/Fortaleza" }).slice(0, 16).replace(" ", "T") : "");

function TaskDialog({ open, onOpenChange, officeId, task, cases, members, status }: {
  open: boolean; onOpenChange: (o: boolean) => void; officeId: string; task: TaskItem | null; cases: Opt[]; members: Opt[]; status: TaskStatus;
}) {
  const router = useRouter();
  const blank = () => ({
    title: task?.title ?? "", notes: task?.notes ?? "", due_date: task?.due_date ?? "", priority: (task?.priority ?? "normal") as TaskPriority,
    assignee_id: task?.assignee_id ?? "", case_id: task?.case_id ?? "", status: task?.status ?? status, remind: localInput(task?.remind_at),
  });
  const [v, setV] = useState(blank);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setV(blank()); setError(undefined); } /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [open, task?.id]);
  const set = (p: Partial<typeof v>) => setV((x) => ({ ...x, ...p }));
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={task ? "Editar tarefa" : "Nova tarefa"} className="w-[min(94vw,540px)]">
        <form className="flex flex-col gap-4" onSubmit={async (e) => {
          e.preventDefault(); setBusy(true);
          const { remind, ...rest } = v;
          const r = await saveTask({ ...rest, id: task?.id, officeId, remind_at: remind ? `${remind}:00-03:00` : null });
          setBusy(false);
          if (!r.ok) return setError(r.fieldErrors?.title ?? r.error);
          toast.success(task ? "Tarefa atualizada" : "Tarefa criada"); onOpenChange(false); router.refresh();
        }}>
          <FormError message={error} />
          <Field label="Tarefa" value={v.title} onChange={(e) => set({ title: e.target.value })} autoFocus />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Para quando" type="date" value={v.due_date} onChange={(e) => set({ due_date: e.target.value })} />
            <Field label="Lembrar em" type="datetime-local" value={v.remind} onChange={(e) => set({ remind: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <SelectField label="Prioridade" value={v.priority} onChange={(e) => set({ priority: e.target.value as TaskPriority })} options={Object.entries(PRIORITY_LABEL).map(([value, label]) => ({ value, label }))} />
            <SelectField label="Responsável" value={v.assignee_id} onChange={(e) => set({ assignee_id: e.target.value })} options={members} placeholder="—" />
          </div>
          <SelectField label="Processo" value={v.case_id} onChange={(e) => set({ case_id: e.target.value })} options={cases} placeholder="Nenhum" />
          <TextareaField label="Detalhes" value={v.notes} onChange={(e) => set({ notes: e.target.value })} rows={3} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" loading={busy}>{task ? "Salvar" : "Criar tarefa"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------- Etiquetas tiradas do título: "[Judicial] Fulano x INSS" ------
const TAG_COLORS: Record<string, string> = { judicial: "#2f6bff", administrativo: "#8b5cf6", admistrativo: "#8b5cf6", externo: "#16a34a", "extra judicial": "#ea7a1a", extrajudicial: "#ea7a1a", prazo: "#e5484d", audiencia: "#e5484d", financeiro: "#0f9d8a" };
const HASH = ["#2f6bff", "#8b5cf6", "#16a34a", "#ea7a1a", "#0f9d8a", "#d946ef", "#a16207"];
const n = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
function splitTag(title: string): { tag: string | null; text: string } {
  const m = title.match(/^\s*\[([^\]]{2,24})\]\s*[-–:]?\s*/);
  return m ? { tag: m[1].trim(), text: title.slice(m[0].length) || title } : { tag: null, text: title };
}
const tagColor = (tag: string) => TAG_COLORS[n(tag)] ?? HASH[[...n(tag)].reduce((a, c) => a + c.charCodeAt(0), 0) % HASH.length];

type Mode = "situacao" | "prazo";
type Col = { key: string; label: string; color: string; match: (t: TaskItem) => boolean; drop: { status?: TaskStatus; due?: string | null }; hint: string };

export function TaskBoard({ officeId, officeSlug, tasks, cases, members, canWrite, canDelete, meId }: {
  officeId: string; officeSlug: string; tasks: TaskItem[]; cases: Opt[]; members: Opt[]; canWrite: boolean; canDelete: boolean; meId: string;
}) {
  const router = useRouter();
  const people = usePeople();
  const [items, setItems] = useState(tasks);
  useEffect(() => setItems(tasks), [tasks]);
  const [mode, setMode] = useState<Mode>("situacao");
  const [mine, setMine] = useState(false);
  const [q, setQ] = useState("");
  const [tagF, setTagF] = useState<string | null>(null);
  const [dialog, setDialog] = useState<{ open: boolean; task: TaskItem | null; status: TaskStatus }>({ open: false, task: null, status: "a_fazer" });
  const [adding, setAdding] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(8);
  const [notif, setNotif] = useState<NotificationPermission | "indisponivel">("default");
  useEffect(() => { setNotif(typeof Notification === "undefined" ? "indisponivel" : Notification.permission); }, []);
  useEffect(() => { try { const m = localStorage.getItem("tarefas-modo"); if (m === "prazo" || m === "situacao") setMode(m); } catch {} }, []);
  const pickMode = (m: Mode) => { setMode(m); try { localStorage.setItem("tarefas-modo", m); } catch {} };

  const tomorrow = () => { const t = todayLocal(); return isoDate(new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1)); };
  const todayIso = isoDate(todayLocal());

  const tags = useMemo(() => [...new Set(items.map((t) => splitTag(t.title).tag).filter(Boolean) as string[])].sort(), [items]);
  const scope = items.filter((t) => (!mine || t.assignee_id === meId || !t.assignee_id)
    && (!q || n(t.title + " " + (t.case_title ?? "")).includes(n(q)))
    && (!tagF || n(splitTag(t.title).tag ?? "") === n(tagF)));
  const open = scope.filter((t) => t.status !== "feita");
  const late = open.filter((t) => t.due_date && dayDiff(t.due_date) < 0).length;
  const doneToday = scope.filter((t) => t.status === "feita" && t.done_at && isoDate(new Date(new Date(t.done_at).toLocaleString("en-US", { timeZone: "America/Fortaleza" }))) === todayIso).length;
  const forToday = open.filter((t) => t.due_date && dayDiff(t.due_date) <= 0).length + doneToday;

  const cols: Col[] = mode === "situacao" ? [
    { key: "a_fazer", label: "A fazer", color: "#8a94a6", match: (t) => t.status === "a_fazer", drop: { status: "a_fazer" }, hint: "Adicionar um cartão" },
    { key: "fazendo", label: "Fazendo", color: "var(--accent)", match: (t) => t.status === "fazendo", drop: { status: "fazendo" }, hint: "Adicionar um cartão" },
    { key: "feita", label: "Feitas", color: "#1a9f5c", match: (t) => t.status === "feita", drop: { status: "feita" }, hint: "" },
  ] : [
    { key: "atrasadas", label: "Atrasadas", color: "#e5484d", match: (t) => t.status !== "feita" && !!t.due_date && dayDiff(t.due_date) < 0, drop: {}, hint: "" },
    { key: "hoje", label: "Hoje", color: "#f59e0b", match: (t) => t.status !== "feita" && !!t.due_date && dayDiff(t.due_date) === 0, drop: { due: todayIso }, hint: "Para hoje" },
    { key: "amanha", label: "Amanhã", color: "var(--accent)", match: (t) => t.status !== "feita" && !!t.due_date && dayDiff(t.due_date) === 1, drop: { due: tomorrow() }, hint: "Para amanhã" },
    { key: "semana", label: "Próximos dias", color: "#8b5cf6", match: (t) => t.status !== "feita" && !!t.due_date && dayDiff(t.due_date) > 1, drop: {}, hint: "" },
    { key: "sem", label: "Sem prazo", color: "#8a94a6", match: (t) => t.status !== "feita" && !t.due_date, drop: { due: null }, hint: "Adicionar um cartão" },
  ];

  async function setStatus(t: TaskItem, status: TaskStatus) {
    const prev = items;
    setItems((l) => l.map((x) => (x.id === t.id ? { ...x, status, done_at: status === "feita" ? new Date().toISOString() : null } : x)));
    const r = await moveTask({ id: t.id, status });
    if (!r.ok) { setItems(prev); return toast.error(r.error ?? "Não foi possível mover."); }
    if (status === "feita") toast.success(open.length - 1 <= 0 ? "Tudo feito! 🎉" : "Concluída ✓", { action: { label: "Desfazer", onClick: () => void setStatus({ ...t, status: "feita" }, t.status === "feita" ? "a_fazer" : t.status) } });
    router.refresh();
  }
  async function patch(t: TaskItem, p: { due_date?: string | null; remind_at?: string | null }, msg?: string) {
    setItems((l) => l.map((x) => (x.id === t.id ? { ...x, ...p } : x)));
    const r = await snoozeTask({ id: t.id, ...p });
    if (!r.ok) return toast.error(r.error ?? "Não foi possível alterar.");
    if (msg) toast.success(msg);
    router.refresh();
  }
  async function dropOn(col: Col) {
    const t = items.find((x) => x.id === drag); setDrag(null); setOver(null);
    if (!t || col.match(t)) return;
    if (col.drop.status) return setStatus(t, col.drop.status);
    if ("due" in col.drop) return patch(t, { due_date: col.drop.due ?? null }, col.drop.due ? `Movida para ${col.label.toLowerCase()}` : "Prazo removido");
    toast.info("Para esta coluna, abra a tarefa e escolha a data.");
  }
  async function add(col: Col) {
    const p = parseQuickTask(draft);
    if (p.title.length < 2) return;
    const due = p.due_date ?? ("due" in col.drop ? col.drop.due ?? null : null);
    const r = await saveTask({ officeId, title: p.title, priority: p.priority, status: col.drop.status ?? "a_fazer", assignee_id: meId, due_date: due, remind_at: p.remind_at });
    if (!r.ok) return toast.error(r.error ?? "Não foi possível criar.");
    setDraft(""); router.refresh();
  }

  const Card = ({ t }: { t: TaskItem }) => {
    const done = t.status === "feita";
    const { tag, text } = splitTag(t.title);
    const d = t.due_date ? dayDiff(t.due_date) : null;
    const person = people.find((x) => x.id === t.assignee_id);
    return (
      <article draggable={canWrite} onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; setDrag(t.id); }} onDragEnd={() => { setDrag(null); setOver(null); }}
        onClick={() => canWrite && setDialog({ open: true, task: t, status: t.status })}
        className={cn("group relative cursor-pointer rounded-[12px] bg-surface p-3 shadow-[0_1px_0_rgb(0_0_0/0.08),0_1px_3px_rgb(0_0_0/0.06)] ring-1 ring-line/60 transition-all duration-200 hover:-translate-y-px hover:shadow-[0_8px_20px_rgb(0_0_0/0.08)] hover:ring-accent/40",
          drag === t.id && "rotate-2 opacity-40")}>
        {tag || t.priority !== "normal" ? (
          <div className="mb-1.5 flex flex-wrap gap-1">
            {tag ? <span className="rounded-[5px] px-1.5 py-px text-[11px] font-semibold text-white" style={{ background: tagColor(tag) }}>{tag[0].toUpperCase() + tag.slice(1).toLowerCase()}</span> : null}
            {t.priority === "alta" ? <span className="rounded-[5px] bg-critical px-1.5 py-px text-[11px] font-semibold text-on-critical">Urgente</span> : t.priority === "baixa" ? <span className="rounded-[5px] bg-field px-1.5 py-px text-[11px] font-semibold text-text-2">Baixa</span> : null}
          </div>
        ) : null}
        <div className="flex items-start gap-2">
          {canWrite ? (
            <button type="button" onClick={(e) => { e.stopPropagation(); void setStatus(t, done ? "a_fazer" : "feita"); }} aria-label={done ? `Reabrir ${t.title}` : `Concluir ${t.title}`}
              className={cn("mt-[3px] grid size-[18px] shrink-0 place-items-center rounded-full border-[1.5px] transition-all", done ? "border-success bg-success text-white" : "border-text-2/50 hover:border-success hover:bg-success/10 sm:w-0 sm:border-0 sm:group-hover:w-[18px] sm:group-hover:border-[1.5px]")}>
              {done ? <Check className="size-3" strokeWidth={3} /> : null}
            </button>
          ) : null}
          <p className={cn("min-w-0 flex-1 text-[14px] leading-snug", done && "text-text-2 line-through")}>{text}</p>
        </div>
        {(t.due_date || t.remind_at || t.case_title || t.notes || person || t.assignee_name) ? (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[12px] text-text-2">
            {t.due_date ? (
              <span className={cn("inline-flex items-center gap-1 rounded-[5px] px-1.5 py-0.5", done ? "bg-success text-white" : d! < 0 ? "bg-critical text-on-critical" : d === 0 ? "bg-[#f59e0b] text-[#2b1a00]" : d === 1 ? "bg-accent-soft text-accent-text" : "")}>
                <Clock className="size-3" />{new Date(t.due_date + "T12:00").toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(".", "")}
              </span>
            ) : null}
            {t.remind_at && !done ? <span className="inline-flex items-center gap-1"><Bell className="size-3" />{hhmm(t.remind_at)}</span> : null}
            {t.notes ? <AlignLeft className="size-3.5" aria-label="Tem detalhes" /> : null}
            {t.case_title && t.case_id ? <Link onClick={(e) => e.stopPropagation()} href={`/${officeSlug}/processos/${t.case_id}`} className="inline-flex max-w-[160px] items-center gap-1 truncate hover:text-accent-text"><Scale className="size-3 shrink-0" /><span className="truncate">{t.case_title}</span></Link> : null}
            {t.assignee_name ? <Avatar name={t.assignee_name} src={person?.avatarUrl} size={22} className="ml-auto" /> : null}
          </div>
        ) : null}
        {canWrite ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" onClick={(e) => e.stopPropagation()} aria-label={`Opções de ${t.title}`} className="absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-md bg-surface/90 text-text-2 opacity-0 shadow-sm ring-1 ring-line transition-opacity hover:bg-field focus:opacity-100 group-hover:opacity-100 max-sm:opacity-70"><MoreHorizontal className="size-4" /></button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-56" onClick={(e) => e.stopPropagation()}>
              {!done && t.status !== "fazendo" ? <DropdownMenuItem onSelect={() => setStatus(t, "fazendo")}><Sparkles />Mover para Fazendo</DropdownMenuItem> : null}
              {t.status !== "a_fazer" ? <DropdownMenuItem onSelect={() => setStatus(t, "a_fazer")}><ArrowLeft />Voltar para A fazer</DropdownMenuItem> : null}
              {!done ? <DropdownMenuItem onSelect={() => setStatus(t, "feita")}><Check />Concluir</DropdownMenuItem> : null}
              <DropdownMenuSeparator />
              {!done ? <DropdownMenuItem onSelect={() => patch(t, { due_date: todayIso }, "Para hoje")}><CalendarDays />Fazer hoje</DropdownMenuItem> : null}
              {!done ? <DropdownMenuItem onSelect={() => patch(t, { due_date: tomorrow() }, "Adiada para amanhã")}><CalendarDays />Adiar para amanhã</DropdownMenuItem> : null}
              {!done ? <DropdownMenuItem onSelect={() => patch(t, { remind_at: new Date(Date.now() + 3600e3).toISOString() }, "Vou lembrar daqui a 1 hora")}><AlarmClock />Lembrar daqui a 1 hora</DropdownMenuItem> : null}
              {!done ? <DropdownMenuItem onSelect={() => patch(t, { remind_at: atLocal(tomorrow(), 9) }, "Vou lembrar amanhã às 9h")}><Bell />Lembrar amanhã às 9h</DropdownMenuItem> : null}
              <DropdownMenuItem onSelect={() => setDialog({ open: true, task: t, status: t.status })}><Pencil />Editar</DropdownMenuItem>
              {canDelete ? <><DropdownMenuSeparator /><DropdownMenuItem className="text-critical" onSelect={async () => { const r = await deleteTask({ id: t.id }); if (r.ok) { setItems((l) => l.filter((x) => x.id !== t.id)); router.refresh(); } else toast.error(r.error ?? "Não foi possível excluir."); }}><Trash2 />Excluir</DropdownMenuItem></> : null}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </article>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Barra única */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2.5 rounded-full border border-line bg-surface py-1.5 pl-1.5 pr-3.5">
          <span className="relative grid size-8 place-items-center">
            <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90" aria-hidden><circle cx="18" cy="18" r="15" fill="none" stroke="var(--field)" strokeWidth="5" /><circle cx="18" cy="18" r="15" fill="none" stroke="var(--success)" strokeWidth="5" strokeLinecap="round" strokeDasharray={`${(forToday ? doneToday / forToday : 0) * 94.2} 94.2`} style={{ transition: "stroke-dasharray .8s" }} /></svg>
            <span className="text-[10px] font-bold tabular-nums">{doneToday}</span>
          </span>
          <span className="text-[13px]"><b>{forToday - doneToday > 0 ? `${forToday - doneToday} para hoje` : forToday ? "Hoje está feito 🎉" : "Nada para hoje"}</b>{late ? <span className="text-critical"> · {late} atrasada{late > 1 ? "s" : ""}</span> : null}</span>
        </div>
        <div role="tablist" aria-label="Organizar por" className="inline-flex rounded-full bg-field p-0.5">
          {([["situacao", "Por situação", Columns3], ["prazo", "Por prazo", CalendarDays]] as const).map(([k, l, I]) => (
            <button key={k} role="tab" aria-selected={mode === k} onClick={() => pickMode(k)} className={cn("flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium transition-colors", mode === k ? "bg-surface shadow-[0_1px_2px_rgb(0_0_0/0.1)]" : "text-text-2")}><I className="size-4" />{l}</button>
          ))}
        </div>
        <label className="flex h-9 min-w-[160px] flex-1 items-center gap-2 rounded-full border border-line bg-surface px-3 sm:max-w-[240px]">
          <Search className="size-4 text-text-2" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filtrar cartões" aria-label="Filtrar cartões" className="min-w-0 flex-1 bg-transparent text-[14px] outline-none" />
        </label>
        <button type="button" onClick={() => setMine((m) => !m)} className={cn("flex h-9 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium", mine ? "border-accent bg-accent-soft text-accent-text" : "border-line bg-surface text-text-2")}><User className="size-4" />Só as minhas</button>
        {notif === "default" ? (
          <button type="button" onClick={async () => { const p = await Notification.requestPermission(); setNotif(p); if (p === "granted") new Notification("Lembretes ativados", { body: "Vou avisar no horário de cada tarefa enquanto o Nosso Jurídico estiver aberto." }); }} className="flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-[13px] text-text-2" title="Ativar lembretes no navegador"><BellRing className="size-4" /><span className="max-sm:hidden">Lembretes</span></button>
        ) : null}
      </div>
      {tags.length ? (
        <div className="-mt-1 flex flex-wrap gap-1.5">
          {tags.map((tg) => (
            <button key={tg} type="button" onClick={() => setTagF((c) => (c && n(c) === n(tg) ? null : tg))}
              className={cn("rounded-full px-2.5 py-1 text-[12px] font-semibold transition-all", tagF && n(tagF) === n(tg) ? "text-white shadow-sm" : "bg-surface text-text-2 ring-1 ring-line hover:text-text")}
              style={tagF && n(tagF) === n(tg) ? { background: tagColor(tg) } : undefined}>
              <span className="mr-1.5 inline-block size-2 rounded-full" style={{ background: tagColor(tg) }} />{tg[0].toUpperCase() + tg.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      ) : null}

      {/* Quadro */}
      <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
        {cols.map((col) => {
          const all = scope.filter(col.match).sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") || (a.priority === "alta" ? -1 : 0) - (b.priority === "alta" ? -1 : 0));
          const list = col.key === "feita" ? all.sort((a, b) => (b.done_at ?? "").localeCompare(a.done_at ?? "")).slice(0, showDone) : all;
          const isOver = over === col.key && drag;
          return (
            <section key={col.key} aria-label={col.label}
              onDragOver={(e) => { if (drag) { e.preventDefault(); setOver(col.key); } }} onDragLeave={() => setOver((o) => (o === col.key ? null : o))} onDrop={() => void dropOn(col)}
              className={cn("flex max-h-[calc(100dvh-230px)] w-[82vw] max-w-[300px] shrink-0 snap-start flex-col rounded-[16px] bg-surface-2 ring-1 ring-line/70 transition-all sm:w-[290px]", isOver && "ring-2 ring-accent bg-accent-soft/40")}>
              <header className="flex items-center gap-2 px-3 pb-2 pt-3">
                <span className="h-4 w-1 rounded-full" style={{ background: col.color }} />
                <h2 className="text-[14px] font-semibold">{col.label}</h2>
                <span className="rounded-full bg-field px-2 text-[12px] font-medium tabular-nums text-text-2">{all.length}</span>
              </header>
              <div className="flex min-h-[40px] flex-1 flex-col gap-2 overflow-y-auto px-2 pb-2">
                {list.map((t) => <Card key={t.id} t={t} />)}
                {!all.length && !isOver ? <p className="px-2 py-4 text-center text-[12px] text-text-2">{col.key === "feita" ? "Arraste para cá o que terminar." : "Nenhum cartão."}</p> : null}
                {isOver ? <div className="h-14 rounded-[12px] border-2 border-dashed border-accent/50" /> : null}
                {col.key === "feita" && all.length > list.length ? <button type="button" onClick={() => setShowDone((s) => s + 10)} className="py-1 text-[12px] font-medium text-accent-text hover:underline">Mostrar mais {all.length - list.length}</button> : null}
              </div>
              {canWrite && col.hint ? (
                adding === col.key ? (
                  <form className="px-2 pb-2" onSubmit={(e) => { e.preventDefault(); void add(col); }}>
                    <textarea autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} rows={2} placeholder="Ex.: [Judicial] Protocolar recurso sexta 10h"
                      onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void add(col); } if (e.key === "Escape") { setAdding(null); setDraft(""); } }}
                      className="w-full resize-none rounded-[12px] bg-surface p-3 text-[14px] shadow-[0_1px_3px_rgb(0_0_0/0.08)] outline-none ring-2 ring-accent/60" />
                    {draft && parseQuickTask(draft).labels.length ? <div className="mt-1 flex flex-wrap gap-1">{parseQuickTask(draft).labels.map((l) => <span key={l} className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-accent-text">{l}</span>)}</div> : null}
                    <div className="mt-1.5 flex items-center gap-1.5">
                      <Button type="submit" size="sm">Adicionar cartão</Button>
                      <button type="button" onClick={() => { setAdding(null); setDraft(""); }} aria-label="Cancelar" className="grid size-8 place-items-center rounded-lg text-text-2 hover:bg-field"><X className="size-4" /></button>
                      <button type="button" onClick={() => { setAdding(null); setDialog({ open: true, task: null, status: col.drop.status ?? "a_fazer" }); }} className="ml-auto text-[12px] text-text-2 hover:text-text">Mais detalhes</button>
                    </div>
                  </form>
                ) : (
                  <button type="button" onClick={() => { setAdding(col.key); setDraft(""); }} className="mx-2 mb-2 flex items-center gap-1.5 rounded-[10px] px-2 py-2 text-[14px] text-text-2 transition-colors hover:bg-field hover:text-text"><Plus className="size-4" />{col.hint}</button>
                )
              ) : null}
            </section>
          );
        })}
      </div>

      <TaskDialog open={dialog.open} onOpenChange={(o) => setDialog((d) => ({ ...d, open: o }))} officeId={officeId} task={dialog.task} cases={cases} members={members} status={dialog.status} />
    </div>
  );
}
