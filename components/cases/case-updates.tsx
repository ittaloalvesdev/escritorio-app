"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { History, Trash2 } from "lucide-react";
import { addCaseUpdate, deleteCaseUpdate } from "@/modules/cases/actions";
import { formatDate } from "@/lib/utils/format";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { TextareaField } from "@/components/ui/textarea";
import { EmptyState } from "@/components/feedback/empty-state";
import { toast } from "@/components/feedback/toaster";
import { SyncCaseButton } from "@/components/datajud/sync-button";

type U = { id: string; happened_on: string; description: string; author: string | null; source?: string };

function today() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

/** Linha do tempo de andamentos, do mais recente ao mais antigo. */
export function CaseUpdates({ officeId, caseId, updates, canWrite, canDelete, hasNumber, syncInfo }: { officeId: string; caseId: string; updates: U[]; canWrite: boolean; canDelete: boolean; hasNumber?: boolean; syncInfo?: string | null }) {
  const router = useRouter();
  const [date, setDate] = useState(today);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    const r = await addCaseUpdate({ officeId, caseId, happened_on: date, description: text });
    setBusy(false);
    if (!r.ok) return setError(r.fieldErrors?.description ?? r.error ?? "Não foi possível salvar.");
    setText("");
    toast.success("Andamento registrado");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-5">
      {canWrite && hasNumber ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-line bg-surface px-4 py-3 sm:px-5">
          <p className="min-w-0 flex-1 text-[13px] text-text-2">{syncInfo ?? "Puxe as movimentações oficiais do tribunal pela API pública do CNJ (DataJud)."}</p>
          <SyncCaseButton caseId={caseId} />
        </div>
      ) : null}
      {canWrite ? (
        <form onSubmit={add} className="grid gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-4 sm:grid-cols-[160px_1fr] sm:p-5">
          <Field label="Data" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <TextareaField label="Andamento" value={text} onChange={(e) => setText(e.target.value)} rows={2} placeholder="Ex.: Juntada de contestação; audiência designada para…" error={error} />
          <div className="flex justify-end sm:col-span-2">
            <Button type="submit" loading={busy} disabled={text.trim().length < 2}>Registrar andamento</Button>
          </div>
        </form>
      ) : null}

      {updates.length === 0 ? (
        <div className="rounded-[var(--radius-card)] border border-line bg-surface">
          <EmptyState icon={History} title="Nenhum andamento registrado" description="Registre aqui cada movimentação do processo para ter o histórico completo." />
        </div>
      ) : (
        <ol className="relative ml-2 flex flex-col gap-5 border-l border-line pl-6">
          {updates.map((u) => (
            <li key={u.id} className="relative">
              <span className="absolute -left-[31px] top-1.5 size-2.5 rounded-full border-2 border-bg bg-accent" aria-hidden />
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-medium text-text-2">
                    {formatDate(u.happened_on, { day: "2-digit", month: "long", year: "numeric" })}
                    {u.source === "datajud" ? " · DataJud" : u.source === "djen" ? " · Publicação no DJEN" : u.author ? ` · ${u.author}` : ""}
                  </p>
                  {u.source === "djen" ? (
                    <details className="mt-1 text-[15px] leading-relaxed"><summary className="cursor-pointer">{u.description.split("\n")[0]}</summary><p className="mt-2 whitespace-pre-line text-[14px] text-text-2">{u.description.split("\n").slice(1).join("\n")}</p></details>
                  ) : <p className="mt-1 whitespace-pre-line text-[15px] leading-relaxed">{u.description}</p>}
                </div>
                {canDelete ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Apagar andamento"
                    className="hover:text-critical"
                    onClick={async () => {
                      const r = await deleteCaseUpdate({ id: u.id });
                      if (r.ok) {
                        toast.success("Andamento apagado");
                        router.refresh();
                      } else toast.error(r.error ?? "Não foi possível apagar.");
                    }}
                  >
                    <Trash2 />
                  </Button>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
