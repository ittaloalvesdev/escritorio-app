"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Clock, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import type { DeadlineRow } from "@/lib/supabase/types";
import type { Holiday } from "@/lib/utils/prazos";
import { daysUntil } from "@/lib/utils/prazos";
import { formatDate } from "@/lib/utils/format";
import { deleteDeadline, setDeadlineStatus } from "@/modules/agenda/actions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/page";
import { EmptyState } from "@/components/feedback/empty-state";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { toast } from "@/components/feedback/toaster";
import { cn } from "@/lib/utils/cn";
import { DeadlineDialog } from "./deadline-dialog";

export type DeadlineItem = DeadlineRow & { case_title: string | null; responsible_name: string | null };
type Opt = { value: string; label: string };

function when(due: string) {
  const n = daysUntil(due);
  if (n < 0) return { label: n === -1 ? "Venceu ontem" : `Venceu há ${-n} dias`, tone: "critical" as const };
  if (n === 0) return { label: "Vence hoje", tone: "critical" as const };
  if (n === 1) return { label: "Vence amanhã", tone: "warning" as const };
  if (n <= 7) return { label: `Em ${n} dias`, tone: "warning" as const };
  return { label: `Em ${n} dias`, tone: "neutral" as const };
}

export function DeadlinesList({
  officeId,
  officeSlug,
  items,
  cases,
  members,
  holidays,
  canWrite,
  canDelete,
  showDone,
  openNew,
}: {
  officeId: string;
  officeSlug: string;
  items: DeadlineItem[];
  cases: Opt[];
  members: Opt[];
  holidays: Holiday[];
  canWrite: boolean;
  canDelete: boolean;
  showDone: boolean;
  openNew?: boolean;
}) {
  const router = useRouter();
  const [dialog, setDialog] = useState<{ open: boolean; item?: DeadlineItem | null }>({ open: !!openNew && canWrite });
  const [removing, setRemoving] = useState<DeadlineItem | null>(null);
  const [pending, setPending] = useState<string | null>(null);

  async function toggle(d: DeadlineItem) {
    setPending(d.id);
    const r = await setDeadlineStatus({ id: d.id, status: d.status === "cumprido" ? "pendente" : "cumprido" });
    setPending(null);
    if (!r.ok) return toast.error(r.error ?? "Não foi possível atualizar.");
    toast.success(d.status === "cumprido" ? "Prazo reaberto" : "Prazo cumprido");
    router.refresh();
  }

  const groups: { title: string; items: DeadlineItem[] }[] = showDone
    ? [{ title: "Cumpridos", items }]
    : [
        { title: "Vencidos", items: items.filter((d) => daysUntil(d.due_date) < 0) },
        { title: "Hoje", items: items.filter((d) => daysUntil(d.due_date) === 0) },
        { title: "Próximos 7 dias", items: items.filter((d) => daysUntil(d.due_date) >= 1 && daysUntil(d.due_date) <= 7) },
        { title: "Depois", items: items.filter((d) => daysUntil(d.due_date) > 7) },
      ];

  return (
    <div className="flex flex-col gap-6">
      {canWrite ? (
        <div className="flex justify-end">
          <Button onClick={() => setDialog({ open: true, item: null })}><Plus />Novo prazo</Button>
        </div>
      ) : null}

      {items.length === 0 ? (
        <div className="rounded-[var(--radius-card)] border border-line bg-surface">
          <EmptyState
            icon={Clock}
            title={showDone ? "Nenhum prazo cumprido ainda" : "Nenhum prazo em aberto"}
            description={showDone ? "Os prazos marcados como cumpridos ficam aqui." : "Cadastre os prazos para ver o vencimento calculado e receber avisos."}
          />
        </div>
      ) : null}

      {groups.filter((g) => g.items.length).map((g) => (
        <section key={g.title} className="flex flex-col gap-2">
          <h2 className={cn("px-1 text-[13px] font-semibold", g.title === "Vencidos" || g.title === "Hoje" ? "text-critical" : "text-text-2")}>
            {g.title} · {g.items.length}
          </h2>
          <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
            {g.items.map((d) => {
              const w = when(d.due_date);
              const done = d.status === "cumprido";
              return (
                <li key={d.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  {canWrite ? (
                    <button
                      type="button"
                      onClick={() => toggle(d)}
                      disabled={pending === d.id}
                      aria-label={done ? `Reabrir ${d.title}` : `Marcar ${d.title} como cumprido`}
                      className={cn(
                        "grid size-6 shrink-0 place-items-center rounded-full border-2 transition-colors",
                        done ? "border-success bg-success text-white" : "border-line hover:border-success",
                      )}
                    >
                      {done ? <Check className="size-3.5" strokeWidth={3} /> : null}
                    </button>
                  ) : null}
                  <div className="min-w-0 flex-1">
                    <p className={cn("truncate text-[15px] font-medium", done && "text-text-2 line-through")}>{d.title}</p>
                    <p className="truncate text-[13px] text-text-2">
                      {formatDate(d.due_date, { weekday: "short", day: "2-digit", month: "short" })}
                      {d.case_title && d.case_id ? <> · <Link href={`/${officeSlug}/processos/${d.case_id}`} className="hover:underline">{d.case_title}</Link></> : null}
                      {d.responsible_name ? ` · ${d.responsible_name}` : ""}
                    </p>
                  </div>
                  {!done ? <Badge tone={w.tone}>{w.label}</Badge> : null}
                  {canWrite && !done ? (
                    <Button variant="ghost" size="icon" aria-label={`Editar ${d.title}`} onClick={() => setDialog({ open: true, item: d })}><Pencil /></Button>
                  ) : null}
                  {done && canWrite ? <Button variant="ghost" size="icon" aria-label="Reabrir" onClick={() => toggle(d)}><RotateCcw /></Button> : null}
                  {canDelete ? (
                    <Button variant="ghost" size="icon" aria-label={`Excluir ${d.title}`} className="hover:text-critical max-sm:hidden" onClick={() => setRemoving(d)}><Trash2 /></Button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <DeadlineDialog
        open={dialog.open}
        onOpenChange={(o) => setDialog((x) => ({ ...x, open: o }))}
        officeId={officeId}
        cases={cases}
        members={members}
        holidays={holidays}
        deadline={dialog.item}
      />
      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title="Excluir este prazo?"
        description={removing ? `“${removing.title}” sai da lista, da agenda e do calendário do celular.` : ""}
        confirmLabel="Excluir"
        destructive
        onConfirm={async () => {
          if (!removing) return;
          const r = await deleteDeadline({ id: removing.id });
          if (!r.ok) return void toast.error(r.error ?? "Não foi possível excluir.");
          toast.success("Prazo excluído");
          router.refresh();
        }}
      />
    </div>
  );
}
