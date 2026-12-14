"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Calculator, Info } from "lucide-react";
import type { DeadlineRow } from "@/lib/supabase/types";
import { computeDeadline, type Holiday } from "@/lib/utils/prazos";
import { formatDate } from "@/lib/utils/format";
import { localDate } from "@/lib/utils/ics";
import { saveDeadline } from "@/modules/agenda/actions";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select";
import { TextareaField } from "@/components/ui/textarea";
import { Segmented } from "@/components/ui/segmented";
import { FormError } from "@/components/auth/form-bits";
import { toast } from "@/components/feedback/toaster";

type Opt = { value: string; label: string };

/** Cadastro de prazo com cálculo automático do vencimento (editável). */
export function DeadlineDialog({
  open,
  onOpenChange,
  officeId,
  cases,
  members,
  holidays,
  deadline,
  defaultCaseId,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  officeId: string;
  cases: Opt[];
  members: Opt[];
  holidays: Holiday[];
  deadline?: DeadlineRow | null;
  defaultCaseId?: string;
}) {
  const router = useRouter();
  const blank = () => ({
    title: deadline?.title ?? "",
    case_id: deadline?.case_id ?? defaultCaseId ?? "",
    start_date: deadline?.start_date ?? localDate(new Date()),
    days: deadline?.days ? String(deadline.days) : "15",
    count_mode: deadline?.count_mode ?? ("uteis" as "uteis" | "corridos"),
    due_date: deadline?.due_date ?? "",
    manual: !!deadline && !deadline.days,
    responsible_id: deadline?.responsible_id ?? "",
    notes: deadline?.notes ?? "",
  });
  const [v, setV] = useState(blank);
  const [errors, setErrors] = useState<Record<string, string>>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<typeof v>) => setV((x) => ({ ...x, ...p }));

  useEffect(() => {
    if (open) {
      setV(blank());
      setErrors(undefined);
      setError(undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, deadline?.id]);

  const calc = useMemo(() => {
    const n = Number(v.days);
    if (v.manual || !v.start_date || !Number.isInteger(n) || n < 1 || n > 365) return null;
    return computeDeadline(v.start_date, n, v.count_mode, holidays);
  }, [v.manual, v.start_date, v.days, v.count_mode, holidays]);

  const due = v.manual ? v.due_date : calc?.due ?? "";
  const skippedNotable = (calc?.skipped ?? []).filter((s) => !["Sábado", "Domingo"].includes(s.reason));
  const recess = skippedNotable.some((s) => s.reason.startsWith("Recesso"));
  const holidaysHit = [...new Map(skippedNotable.filter((s) => !s.reason.startsWith("Recesso")).map((s) => [s.date, s])).values()];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await saveDeadline({
      id: deadline?.id,
      officeId,
      title: v.title,
      case_id: v.case_id,
      start_date: v.manual ? null : v.start_date,
      days: v.manual ? null : Number(v.days),
      count_mode: v.count_mode,
      due_date: due,
      responsible_id: v.responsible_id,
      notes: v.notes,
    });
    setBusy(false);
    if (!r.ok) {
      setErrors(r.fieldErrors);
      setError(r.error);
      return;
    }
    toast.success(deadline ? "Prazo atualizado" : "Prazo cadastrado");
    onOpenChange(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={deadline ? "Editar prazo" : "Novo prazo"} className="max-h-[90dvh] w-[min(94vw,560px)] overflow-y-auto">
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <FormError message={error} />
          <Field label="Prazo" value={v.title} onChange={(e) => set({ title: e.target.value })} placeholder="Ex.: Contestação" error={errors?.title} autoFocus />
          <SelectField label="Processo" value={v.case_id} onChange={(e) => set({ case_id: e.target.value })} options={cases} placeholder="Nenhum" />

          <Segmented<"calc" | "manual">
            label="Como definir o vencimento"
            value={v.manual ? "manual" : "calc"}
            onChange={(x) => set({ manual: x === "manual", due_date: x === "manual" ? due : v.due_date })}
            options={[{ value: "calc", label: "Calcular", icon: <Calculator /> }, { value: "manual", label: "Informar a data" }]}
          />

          {v.manual ? (
            <Field label="Vencimento" type="date" value={v.due_date} onChange={(e) => set({ due_date: e.target.value })} error={errors?.due_date} />
          ) : (
            <div className="flex flex-col gap-3 rounded-[12px] bg-surface-2 p-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-[1fr_90px_auto]">
                <Field className="col-span-2 sm:col-span-1" label="Intimação ou publicação" type="date" value={v.start_date} onChange={(e) => set({ start_date: e.target.value })} />
                <Field label="Dias" type="number" min={1} max={365} inputMode="numeric" value={v.days} onChange={(e) => set({ days: e.target.value })} />
                <SelectField label="Contagem" value={v.count_mode} onChange={(e) => set({ count_mode: e.target.value as "uteis" | "corridos" })} options={[{ value: "uteis", label: "Dias úteis" }, { value: "corridos", label: "Corridos" }]} />
              </div>
              {calc ? (
                <div aria-live="polite" className="flex flex-col gap-1.5">
                  <p className="text-[13px] text-text-2">Vence em</p>
                  <p className="text-[22px] font-semibold tracking-[-0.01em] first-letter:uppercase">
                    {formatDate(calc.due, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                  </p>
                  {holidaysHit.length || recess ? (
                    <p className="text-[12.5px] leading-relaxed text-text-2">
                      Desconsiderados: {[...holidaysHit.map((h) => `${h.reason} (${formatDate(h.date, { day: "2-digit", month: "2-digit" })})`), ...(recess ? ["recesso forense de 20/12 a 20/01"] : [])].join(", ")}.
                    </p>
                  ) : null}
                </div>
              ) : null}
              <p className="flex gap-2 text-[12px] leading-relaxed text-text-2">
                <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                Exclui o dia do começo e inclui o do vencimento (CPC, art. 224). Considera feriados nacionais, o recesso forense e os feriados cadastrados em Configurações. Confira sempre no tribunal.
              </p>
            </div>
          )}

          <SelectField label="Responsável" value={v.responsible_id} onChange={(e) => set({ responsible_id: e.target.value })} options={members} placeholder="—" />
          <TextareaField label="Observações" value={v.notes} onChange={(e) => set({ notes: e.target.value })} rows={2} />
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" loading={busy} disabled={!due}>{deadline ? "Salvar" : "Cadastrar prazo"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
