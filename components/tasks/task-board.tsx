"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlarmClock, Bell, BellRing, CalendarDays, Check, Columns3, Flag, List, MoreHorizontal, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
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

function Ring({ done, total }: { done: number; total: number }) {
  const p = total ? done / total : 0; const r = 26; const c = 2 * Math.PI * r;
  return (
    <svg width="68" height="68" viewBox="0 0 68 68" aria-hidden>
      <circle cx="34" cy="34" r={r} fill="none" stroke="var(--field)" strokeWidth="8" />
      <circle cx="34" cy="34" r={r} fill="none" stroke="var(--accent)" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${c * p} ${c}`} transform="rotate(-90 34 34)" style={{ transition: "stroke-dasharray .8s cubic-bezier(.2,.9,.25,1.1)" }} />
    </svg>
  );
}

export function TaskBoard({ officeId, officeSlug, tasks, cases, members, canWrite, canDelete, meId }: {
  officeId: string; officeSlug: string; tasks: TaskItem[]; cases: Opt[]; members: Opt[]; canWrite: boolean; canDelete: boolean; meId: string;
}) {
  const router = useRouter();
  const people = usePeople();
  const [items, setItems] = useState(tasks);
  useEffect(() => setItems(tasks), [tasks]);
  const [view, setView] = useState<"lista" | "quadro">("lista");
  const [mine, setMine] = useState(true);
  const [filter, setFilter] = useState<"todas" | "atrasadas" | "hoje" | "semana">("todas");
  const [dialog, setDialog] = useState<{ open: boolean; task: TaskItem | null; status: TaskStatus }>({ open: false, task: null, status: "a_fazer" });
  const [quick, setQuick] = useState("");
  const [justDone, setJustDone] = useState<Set<string>>(new Set());
  const [drag, setDrag] = useState<string | null>(null);
  const [notif, setNotif] = useState<NotificationPermission | "indisponivel">("default");
  useEffect(() => { setNotif(typeof Notification === "undefined" ? "indisponivel" : Notification.permission); }, []);

  const parsed = useMemo(() => parseQuickTask(quick), [quick]);
  const scope = mine ? items.filter((t) => t.assignee_id === meId || !t.assignee_id) : items;
  const open = scope.filter((t) => t.status !== "feita");
  const late = open.filter((t) => t.due_date && dayDiff(t.due_date) < 0);
  const today = open.filter((t) => t.due_date && dayDiff(t.due_date) === 0);
  const week = open.filter((t) => t.due_date && dayDiff(t.due_date) >= 0 && dayDiff(t.due_date) < 7);
  const doneToday = scope.filter((t) => t.status === "feita" && t.done_at && isoDate(new Date(new Date(t.done_at).toLocaleString("en-US", { timeZone: "America/Fortaleza" }))) === isoDate(todayLocal()));
  const todayTotal = today.length + late.length + doneToday.length;

  const filtered = scope.filter((t) => filter === "todas" ? true : t.status !== "feita" && !!t.due_date && (filter === "atrasadas" ? dayDiff(t.due_date) < 0 : filter === "hoje" ? dayDiff(t.due_date) <= 0 : dayDiff(t.due_date) < 7));
  const groups: [string, TaskItem[], string?][] = [
    ["Atrasadas", filtered.filter((t) => t.status !== "feita" && t.due_date && dayDiff(t.due_date) < 0), "text-critical"],
    ["Hoje", filtered.filter((t) => t.status !== "feita" && t.due_date && dayDiff(t.due_date) === 0)],
    ["Amanhã", filtered.filter((t) => t.status !== "feita" && t.due_date && dayDiff(t.due_date) === 1)],
    ["Próximos dias", filtered.filter((t) => t.status !== "feita" && t.due_date && dayDiff(t.due_date) > 1 && dayDiff(t.due_date) < 7)],
    ["Mais adiante", filtered.filter((t) => t.status !== "feita" && t.due_date && dayDiff(t.due_date) >= 7)],
    ["Sem prazo", filtered.filter((t) => t.status !== "feita" && !t.due_date)],
    ["Concluídas", filtered.filter((t) => t.status === "feita").slice(0, 15)],
  ];

  async function setStatus(t: TaskItem, status: TaskStatus) {
    const prev = items;
    setItems((l) => l.map((x) => (x.id === t.id ? { ...x, status, done_at: status === "feita" ? new Date().toISOString() : null } : x)));
    const r = await moveTask({ id: t.id, status });
    if (!r.ok) { setItems(prev); return toast.error(r.error ?? "Não foi possível mover."); }
    router.refresh();
  }
  async function complete(t: TaskItem) {
    setJustDone((s) => new Set(s).add(t.id));
    setTimeout(() => setJustDone((s) => { const n = new Set(s); n.delete(t.id); return n; }), 900);
    await setStatus(t, "feita");
    const left = open.length - 1;
    toast.success(left === 0 ? "Tudo feito! 🎉" : "Tarefa concluída", { action: { label: "Desfazer", onClick: () => void setStatus(t, "a_fazer") } });
  }
  async function snooze(t: TaskItem, patch: { due_date?: string | null; remind_at?: string | null }, msg: string) {
    setItems((l) => l.map((x) => (x.id === t.id ? { ...x, ...patch } : x)));
    const r = await snoozeTask({ id: t.id, ...patch });
    if (!r.ok) return toast.error(r.error ?? "Não foi possível alterar.");
    toast.success(msg); router.refresh();
  }
  async function addQuick(e: React.FormEvent) {
    e.preventDefault();
    if (parsed.title.length < 2) return;
    const r = await saveTask({ officeId, title: parsed.title, priority: parsed.priority, status: "a_fazer", assignee_id: meId, due_date: parsed.due_date, remind_at: parsed.remind_at });
    if (!r.ok) return toast.error(r.error ?? "Não foi possível criar.");
    setQuick(""); toast.success("Tarefa criada"); router.refresh();
  }
  const tomorrow = () => { const t = todayLocal(); return isoDate(new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1)); };

  const Card = ({ t }: { t: TaskItem }) => {
    const done = t.status === "feita"; const pop = justDone.has(t.id);
    const lateT = !done && t.due_date && dayDiff(t.due_date) < 0;
    const person = people.find((x) => x.id === t.assignee_id);
    return (
      <article draggable={canWrite && view === "quadro"} onDragStart={() => setDrag(t.id)} onDragEnd={() => setDrag(null)}
        className={cn("group anim-fade flex items-start gap-3 rounded-[14px] border border-line bg-surface p-3.5 shadow-[0_1px_2px_rgb(0_0_0/0.03)] transition-[transform,opacity,box-shadow] duration-300 hover:shadow-[0_8px_24px_rgb(0_0_0/0.06)]",
          view === "quadro" && canWrite && "cursor-grab active:cursor-grabbing", drag === t.id && "opacity-40", pop && "scale-[0.98]")}>
        <button type="button" disabled={!canWrite} onClick={() => (done ? setStatus(t, "a_fazer") : complete(t))} aria-label={done ? `Reabrir ${t.title}` : `Concluir ${t.title}`}
          className={cn("mt-0.5 grid size-[22px] shrink-0 place-items-center rounded-full border-2 transition-all duration-300",
            done ? "border-success bg-success text-white" : t.priority === "alta" ? "border-critical/70 hover:bg-critical/10" : "border-line hover:border-accent hover:bg-accent-soft", pop && "scale-125")}>
          {done ? <Check className="size-3.5" strokeWidth={3} /> : null}
        </button>
        <div className="min-w-0 flex-1">
          <button type="button" disabled={!canWrite} onClick={() => setDialog({ open: true, task: t, status: t.status })}
            className={cn("block w-full text-left text-[15px] font-medium leading-snug transition-colors", done && "text-text-2 line-through")}>{t.title}</button>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-text-2">
            {t.due_date ? <span className={cn("flex items-center gap-1", lateT && "font-semibold text-critical", !done && dayDiff(t.due_date) === 0 && "font-semibold text-accent-text")}><CalendarDays className="size-3.5" />{whenLabel(t.due_date)}</span> : null}
            {t.remind_at && !done ? <span className="flex items-center gap-1"><Bell className="size-3.5" />{dayDiff(isoDate(new Date(new Date(t.remind_at).toLocaleString("en-US", { timeZone: "America/Fortaleza" })))) === 0 ? hhmm(t.remind_at) : `${new Date(t.remind_at).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Fortaleza" })} ${hhmm(t.remind_at)}`}</span> : null}
            {t.priority !== "normal" ? <span className={cn("flex items-center gap-1", t.priority === "alta" && "text-critical")}><Flag className="size-3.5" />{PRIORITY_LABEL[t.priority]}</span> : null}
            {view === "quadro" ? null : t.status === "fazendo" ? <span className="rounded-full bg-accent-soft px-2 py-0.5 font-medium text-accent-text">Fazendo</span> : null}
            {t.case_title && t.case_id ? <Link href={`/${officeSlug}/processos/${t.case_id}`} className="max-w-[220px] truncate text-accent-text hover:underline">{t.case_title}</Link> : null}
          </div>
        </div>
        {t.assignee_name ? <Avatar name={t.assignee_name} src={person?.avatarUrl} size={26} className="mt-0.5" /> : null}
        {canWrite ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" aria-label={`Opções de ${t.title}`} className="-mr-1 grid size-8 shrink-0 place-items-center rounded-lg text-text-2 opacity-60 hover:bg-field group-hover:opacity-100"><MoreHorizontal className="size-4" /></button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-56">
              {!done && t.status !== "fazendo" ? <DropdownMenuItem onSelect={() => setStatus(t, "fazendo")}><Sparkles />Comecei a fazer</DropdownMenuItem> : null}
              {!done ? <DropdownMenuItem onSelect={() => snooze(t, { due_date: tomorrow() }, "Adiada para amanhã")}><CalendarDays />Adiar para amanhã</DropdownMenuItem> : null}
              {!done ? <DropdownMenuItem onSelect={() => snooze(t, { remind_at: new Date(Date.now() + 3600e3).toISOString() }, "Vou lembrar daqui a 1 hora")}><AlarmClock />Lembrar daqui a 1 hora</DropdownMenuItem> : null}
              {!done ? <DropdownMenuItem onSelect={() => snooze(t, { remind_at: atLocal(tomorrow(), 9) }, "Vou lembrar amanhã às 9h")}><Bell />Lembrar amanhã às 9h</DropdownMenuItem> : null}
              {t.remind_at && !done ? <DropdownMenuItem onSelect={() => snooze(t, { remind_at: null }, "Lembrete removido")}><Bell />Tirar lembrete</DropdownMenuItem> : null}
              <DropdownMenuItem onSelect={() => setDialog({ open: true, task: t, status: t.status })}><Pencil />Editar</DropdownMenuItem>
              {canDelete ? <><DropdownMenuSeparator /><DropdownMenuItem className="text-critical" onSelect={async () => { const r = await deleteTask({ id: t.id }); if (r.ok) { setItems((l) => l.filter((x) => x.id !== t.id)); router.refresh(); } else toast.error(r.error ?? "Não foi possível excluir."); }}><Trash2 />Excluir</DropdownMenuItem></> : null}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </article>
    );
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Resumo do dia */}
      <section className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="flex items-center gap-5 rounded-[var(--radius-card)] border border-line bg-surface p-5">
          <div className="relative"><Ring done={doneToday.length} total={todayTotal} /><span className="absolute inset-0 grid place-items-center text-[15px] font-bold tabular-nums">{doneToday.length}/{todayTotal}</span></div>
          <div className="min-w-0">
            <p className="text-[18px] font-semibold tracking-[-0.01em]">{todayTotal === 0 ? "Nada marcado para hoje" : doneToday.length === todayTotal ? "Tudo feito por hoje! 🎉" : `${todayTotal - doneToday.length} ${todayTotal - doneToday.length === 1 ? "tarefa pede" : "tarefas pedem"} sua atenção hoje`}</p>
            <p className="mt-0.5 text-[13px] text-text-2">{late.length ? `${late.length} atrasada${late.length > 1 ? "s" : ""} · ` : ""}{week.length} na semana</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 rounded-[var(--radius-card)] border border-line bg-surface p-4">
          {([["todas", "Todas", scope.filter((t) => t.status !== "feita").length], ["atrasadas", "Atrasadas", late.length], ["hoje", "Hoje", today.length + late.length], ["semana", "Semana", week.length]] as const).map(([k, l, n]) => (
            <button key={k} type="button" onClick={() => setFilter(k)}
              className={cn("flex items-center gap-2 rounded-full px-3.5 py-2 text-[14px] font-medium transition-colors", filter === k ? "bg-text text-bg" : "bg-field text-text hover:bg-surface-2", k === "atrasadas" && n > 0 && filter !== k && "text-critical")}>
              {l}<span className={cn("rounded-full px-1.5 text-[12px] tabular-nums", filter === k ? "bg-bg/20" : "bg-surface")}>{n}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Criar rápido com linguagem natural */}
      {canWrite ? (
        <form onSubmit={addQuick} className="rounded-[var(--radius-card)] border border-line bg-surface p-3 focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/10">
          <div className="flex items-center gap-2">
            <Plus className="ml-1 size-5 text-text-2" />
            <input value={quick} onChange={(e) => setQuick(e.target.value)} aria-label="Nova tarefa rápida" placeholder="Ex.: Ligar para a cliente amanhã 14h !  (Enter para criar)"
              className="h-10 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-text-2/70" />
            <Button type="button" variant="ghost" size="sm" onClick={() => setDialog({ open: true, task: null, status: "a_fazer" })}>Detalhes</Button>
          </div>
          {quick && parsed.labels.length ? (
            <div className="flex flex-wrap gap-1.5 px-1 pb-1 pt-2">
              {parsed.labels.map((l) => <span key={l} className="anim-fade rounded-full bg-accent-soft px-2.5 py-1 text-[12px] font-medium text-accent-text">{l}</span>)}
            </div>
          ) : null}
        </form>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Visualização" className="inline-flex rounded-[10px] bg-field p-0.5">
          {([["lista", "Lista", List], ["quadro", "Quadro", Columns3]] as const).map(([k, l, I]) => (
            <button key={k} role="tab" aria-selected={view === k} onClick={() => setView(k)} className={cn("flex h-8 items-center gap-1.5 rounded-[8px] px-3 text-[13px] font-medium", view === k ? "bg-surface shadow-[0_1px_2px_rgb(0_0_0/0.08)]" : "text-text-2")}><I className="size-4" />{l}</button>
          ))}
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-[14px] text-text-2">
          <input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} className="size-4 accent-[var(--accent)]" />Só as minhas
        </label>
        {notif === "default" ? (
          <Button variant="secondary" size="sm" className="ml-auto" onClick={async () => { const p = await Notification.requestPermission(); setNotif(p); if (p === "granted") new Notification("Lembretes ativados", { body: "Vou avisar no horário de cada tarefa enquanto o Nosso Jurídico estiver aberto." }); }}>
            <BellRing />Ativar lembretes no navegador
          </Button>
        ) : notif === "granted" ? <span className="ml-auto flex items-center gap-1.5 text-[13px] text-success"><BellRing className="size-4" />Lembretes ativos</span> : null}
      </div>

      {view === "lista" ? (
        <div className="flex flex-col gap-6">
          {groups.filter(([, l]) => l.length).map(([label, list, tone]) => (
            <section key={label} className="flex flex-col gap-2">
              <h2 className={cn("flex items-center gap-2 px-1 text-[13px] font-semibold uppercase tracking-wider text-text-2", tone)}>{label}<span className="font-normal normal-case tracking-normal">{list.length}</span></h2>
              {list.map((t) => <Card key={t.id} t={t} />)}
            </section>
          ))}
          {!groups.some(([, l]) => l.length) ? (
            <div className="grid place-items-center rounded-[var(--radius-card)] border border-dashed border-line py-16 text-center">
              <Sparkles className="size-8 text-accent" strokeWidth={1.5} />
              <p className="mt-3 text-[16px] font-semibold">Nenhuma tarefa por aqui</p>
              <p className="mt-1 text-[14px] text-text-2">Escreva acima, como “Protocolar recurso sexta 10h”.</p>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {COLS.map((col) => {
            const list = filtered.filter((t) => t.status === col);
            return (
              <section key={col} aria-label={TASK_STATUS_LABEL[col]}
                onDragOver={(e) => { if (drag) e.preventDefault(); }}
                onDrop={() => { const t = items.find((x) => x.id === drag); if (t && t.status !== col) void (col === "feita" ? complete(t) : setStatus(t, col)); setDrag(null); }}
                className={cn("flex min-h-[200px] flex-col gap-2 rounded-[var(--radius-card)] bg-surface-2/70 p-2.5 transition-colors", drag && "outline-2 outline-dashed outline-accent/30")}>
                <h2 className="flex items-center justify-between px-1.5 pb-1 pt-0.5 text-[13px] font-semibold text-text-2">{TASK_STATUS_LABEL[col]} <span className="font-normal">{list.length}</span></h2>
                {list.length === 0 ? <p className="px-2 py-6 text-center text-[13px] text-text-2">{drag ? "Solte aqui" : "Nada aqui."}</p> : null}
                {list.map((t) => <Card key={t.id} t={t} />)}
              </section>
            );
          })}
        </div>
      )}

      <TaskDialog open={dialog.open} onOpenChange={(o) => setDialog((d) => ({ ...d, open: o }))} officeId={officeId} task={dialog.task} cases={cases} members={members} status={dialog.status} />
    </div>
  );
}
