"use client";

import { usePeople } from "@/components/shell/office-context";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, CalendarDays, Flag, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import type { TaskPriority, TaskRow, TaskStatus } from "@/lib/supabase/types";
import { PRIORITY_LABEL, TASK_STATUS_LABEL } from "@/lib/supabase/types";
import { daysUntil } from "@/lib/utils/prazos";
import { formatDate } from "@/lib/utils/format";
import { deleteTask, moveTask, saveTask } from "@/modules/agenda/actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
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

function TaskDialog({ open, onOpenChange, officeId, task, cases, members, status }: {
  open: boolean; onOpenChange: (o: boolean) => void; officeId: string; task: TaskItem | null; cases: Opt[]; members: Opt[]; status: TaskStatus;
}) {
  const router = useRouter();
  const blank = () => ({
    title: task?.title ?? "", notes: task?.notes ?? "", due_date: task?.due_date ?? "", priority: (task?.priority ?? "normal") as TaskPriority,
    assignee_id: task?.assignee_id ?? "", case_id: task?.case_id ?? "", status: task?.status ?? status,
  });
  const [v, setV] = useState(blank);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) { setV(blank()); setError(undefined); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, task?.id]);
  const set = (p: Partial<typeof v>) => setV((x) => ({ ...x, ...p }));
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={task ? "Editar tarefa" : "Nova tarefa"} className="w-[min(94vw,520px)]">
        <form
          className="flex flex-col gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            const r = await saveTask({ ...v, id: task?.id, officeId });
            setBusy(false);
            if (!r.ok) return setError(r.fieldErrors?.title ?? r.error);
            toast.success(task ? "Tarefa atualizada" : "Tarefa criada");
            onOpenChange(false);
            router.refresh();
          }}
        >
          <FormError message={error} />
          <Field label="Tarefa" value={v.title} onChange={(e) => set({ title: e.target.value })} autoFocus />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Para quando" type="date" value={v.due_date} onChange={(e) => set({ due_date: e.target.value })} />
            <SelectField label="Prioridade" value={v.priority} onChange={(e) => set({ priority: e.target.value as TaskPriority })} options={Object.entries(PRIORITY_LABEL).map(([value, label]) => ({ value, label }))} />
          </div>
          <SelectField label="Responsável" value={v.assignee_id} onChange={(e) => set({ assignee_id: e.target.value })} options={members} placeholder="—" />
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

export function TaskBoard({ officeId, officeSlug, tasks, cases, members, canWrite, canDelete, meId }: {
  officeId: string; officeSlug: string; tasks: TaskItem[]; cases: Opt[]; members: Opt[]; canWrite: boolean; canDelete: boolean; meId: string;
}) {
  const router = useRouter();
  const [mine, setMine] = useState(false);
  const [mobileCol, setMobileCol] = useState<TaskStatus>("a_fazer");
  const [dialog, setDialog] = useState<{ open: boolean; task: TaskItem | null; status: TaskStatus }>({ open: false, task: null, status: "a_fazer" });
  const [quick, setQuick] = useState("");
  const people = usePeople();
  const visible = mine ? tasks.filter((t) => t.assignee_id === meId) : tasks;

  async function move(t: TaskItem, status: TaskStatus) {
    const r = await moveTask({ id: t.id, status });
    if (!r.ok) return toast.error(r.error ?? "Não foi possível mover.");
    router.refresh();
  }

  async function addQuick(e: React.FormEvent) {
    e.preventDefault();
    if (quick.trim().length < 2) return;
    const r = await saveTask({ officeId, title: quick, priority: "normal", status: "a_fazer", assignee_id: meId });
    if (!r.ok) return toast.error(r.error ?? "Não foi possível criar.");
    setQuick("");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        {canWrite ? (
          <form onSubmit={addQuick} className="flex min-w-0 flex-1 gap-2 sm:max-w-md">
            <Input value={quick} onChange={(e) => setQuick(e.target.value)} placeholder="Nova tarefa para mim… (Enter)" aria-label="Nova tarefa rápida" />
            <Button type="button" variant="secondary" onClick={() => setDialog({ open: true, task: null, status: "a_fazer" })} aria-label="Nova tarefa com detalhes"><Plus /></Button>
          </form>
        ) : null}
        <label className="flex cursor-pointer items-center gap-2 text-[14px] text-text-2">
          <input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} className="size-4 accent-[var(--accent)]" />
          Só as minhas
        </label>
      </div>

      {/* No celular, uma coluna por vez */}
      <div role="tablist" aria-label="Situação" className="inline-flex w-fit rounded-[10px] bg-field p-0.5 md:hidden">
        {COLS.map((c) => (
          <button key={c} role="tab" aria-selected={mobileCol === c} onClick={() => setMobileCol(c)}
            className={cn("h-8 rounded-[8px] px-3 text-[13px] font-medium", mobileCol === c ? "bg-surface shadow-[0_1px_2px_rgb(0_0_0/0.08)]" : "text-text-2")}>
            {TASK_STATUS_LABEL[c]} · {visible.filter((t) => t.status === c).length}
          </button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {COLS.map((col, ci) => {
          const list = visible.filter((t) => t.status === col);
          return (
            <section key={col} className={cn("flex flex-col gap-2 rounded-[var(--radius-card)] bg-surface-2/70 p-2.5", mobileCol !== col && "max-md:hidden")} aria-label={TASK_STATUS_LABEL[col]}>
              <h2 className="flex items-center justify-between px-1.5 pb-1 pt-0.5 text-[13px] font-semibold text-text-2 max-md:hidden">
                {TASK_STATUS_LABEL[col]} <span className="font-normal">{list.length}</span>
              </h2>
              {list.length === 0 ? <p className="px-2 py-6 text-center text-[13px] text-text-2">Nada aqui.</p> : null}
              {list.map((t) => {
                const late = t.due_date && t.status !== "feita" && daysUntil(t.due_date) < 0;
                return (
                  <article key={t.id} className="anim-fade flex flex-col gap-2 rounded-[12px] border border-line bg-surface p-3 shadow-[0_1px_2px_rgb(0_0_0/0.03)]">
                    <div className="flex items-start gap-2">
                      <button type="button" disabled={!canWrite} onClick={() => setDialog({ open: true, task: t, status: t.status })}
                        className={cn("min-w-0 flex-1 text-left text-[14px] font-medium leading-snug", t.status === "feita" && "text-text-2 line-through")}>
                        {t.title}
                      </button>
                      {canWrite ? (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button type="button" aria-label={`Opções de ${t.title}`} className="-mr-1 -mt-1 grid size-7 shrink-0 place-items-center rounded-md text-text-2 hover:bg-field"><MoreHorizontal className="size-4" /></button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent className="min-w-48">
                            {ci > 0 ? <DropdownMenuItem onSelect={() => move(t, COLS[ci - 1])}><ArrowLeft />{TASK_STATUS_LABEL[COLS[ci - 1]]}</DropdownMenuItem> : null}
                            {ci < 2 ? <DropdownMenuItem onSelect={() => move(t, COLS[ci + 1])}><ArrowRight />{TASK_STATUS_LABEL[COLS[ci + 1]]}</DropdownMenuItem> : null}
                            <DropdownMenuItem onSelect={() => setDialog({ open: true, task: t, status: t.status })}><Pencil />Editar</DropdownMenuItem>
                            {canDelete ? (
                              <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onSelect={async () => { const r = await deleteTask({ id: t.id }); if (r.ok) router.refresh(); else toast.error(r.error ?? "Não foi possível excluir."); }}>
                                  <Trash2 />Excluir
                                </DropdownMenuItem>
                              </>
                            ) : null}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      ) : null}
                    </div>
                    {t.case_title && t.case_id ? <Link href={`/${officeSlug}/processos/${t.case_id}`} className="truncate text-[12px] text-accent-text hover:underline">{t.case_title}</Link> : null}
                    <div className="flex flex-wrap items-center gap-2 text-[12px] text-text-2">
                      {t.due_date ? (
                        <span className={cn("flex items-center gap-1", late && "font-medium text-critical")}>
                          <CalendarDays className="size-3.5" aria-hidden />{formatDate(t.due_date, { day: "2-digit", month: "short" })}
                        </span>
                      ) : null}
                      {t.priority !== "normal" ? (
                        <span className={cn("flex items-center gap-1", t.priority === "alta" && "text-warning")}>
                          <Flag className="size-3.5" aria-hidden />{PRIORITY_LABEL[t.priority]}
                        </span>
                      ) : null}
                      {t.assignee_name ? <span className="ml-auto flex items-center gap-1.5"><Avatar name={t.assignee_name} src={people.find((x) => x.id === t.assignee_id)?.avatarUrl} size={20} />{t.assignee_name.split(" ")[0]}</span> : null}
                    </div>
                    {canWrite && t.status !== "feita" ? (
                      <button type="button" onClick={() => move(t, COLS[ci + 1])} className="w-fit text-[12px] font-medium text-accent-text hover:underline md:hidden">
                        Mover para {TASK_STATUS_LABEL[COLS[ci + 1]].toLowerCase()}
                      </button>
                    ) : null}
                  </article>
                );
              })}
            </section>
          );
        })}
      </div>

      <TaskDialog open={dialog.open} onOpenChange={(o) => setDialog((d) => ({ ...d, open: o }))} officeId={officeId} task={dialog.task} cases={cases} members={members} status={dialog.status} />
    </div>
  );
}
