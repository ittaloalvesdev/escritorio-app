"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { EventKind, EventRow } from "@/lib/supabase/types";
import { EVENT_LABEL } from "@/lib/supabase/types";
import { localDate } from "@/lib/utils/ics";
import { saveEvent } from "@/modules/agenda/actions";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select";
import { TextareaField } from "@/components/ui/textarea";
import { FormError } from "@/components/auth/form-bits";
import { toast } from "@/components/feedback/toaster";

type Opt = { value: string; label: string; client_id?: string };

const hhmm = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Fortaleza", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));

/** Criar ou editar compromisso (audiência, reunião, diligência…). */
export function EventDialog({
  open,
  onOpenChange,
  officeId,
  cases,
  members,
  event,
  defaultDate,
  defaultCaseId,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  officeId: string;
  cases: Opt[];
  members: Opt[];
  event?: EventRow | null;
  defaultDate?: string;
  defaultCaseId?: string;
}) {
  const router = useRouter();
  const blank = () => ({
    kind: (event?.kind ?? "audiencia") as EventKind,
    title: event?.title ?? "",
    date: event ? localDate(new Date(event.starts_at)) : defaultDate ?? localDate(new Date()),
    all_day: event?.all_day ?? false,
    start: event && !event.all_day ? hhmm(event.starts_at) : "09:00",
    end: event?.ends_at ? hhmm(event.ends_at) : "",
    location: event?.location ?? "",
    video_url: event?.video_url ?? "",
    case_id: event?.case_id ?? defaultCaseId ?? "",
    responsible_id: event?.responsible_id ?? "",
    notes: event?.notes ?? "",
  });
  const [v, setV] = useState(blank);
  const [errors, setErrors] = useState<Record<string, string>>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setV(blank());
      setErrors(undefined);
      setError(undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, event?.id, defaultDate]);

  const set = (p: Partial<typeof v>) => setV((x) => ({ ...x, ...p }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const caseOpt = cases.find((c) => c.value === v.case_id);
    const r = await saveEvent({ ...v, id: event?.id, officeId, client_id: caseOpt?.client_id ?? null });
    setBusy(false);
    if (!r.ok) {
      setErrors(r.fieldErrors);
      setError(r.error);
      return;
    }
    toast.success(event ? "Compromisso atualizado" : "Compromisso marcado");
    onOpenChange(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={event ? "Editar compromisso" : "Novo compromisso"} className="max-h-[90dvh] w-[min(94vw,560px)] overflow-y-auto">
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <FormError message={error} />
          <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
            <SelectField label="Tipo" value={v.kind} onChange={(e) => set({ kind: e.target.value as EventKind })} options={Object.entries(EVENT_LABEL).map(([value, label]) => ({ value, label }))} />
            <Field label="Título" value={v.title} onChange={(e) => set({ title: e.target.value })} placeholder="Ex.: Audiência de conciliação" error={errors?.title} autoFocus />
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-[1fr_110px_110px]">
            <Field className="col-span-2 sm:col-span-1" label="Data" type="date" value={v.date} onChange={(e) => set({ date: e.target.value })} error={errors?.date} />
            {!v.all_day ? (
              <>
                <Field label="Início" type="time" value={v.start} onChange={(e) => set({ start: e.target.value })} error={errors?.start} />
                <Field label="Fim" type="time" value={v.end} onChange={(e) => set({ end: e.target.value })} error={errors?.end} />
              </>
            ) : null}
          </div>
          <label className="flex w-fit cursor-pointer items-center gap-2.5 text-[14px]">
            <input type="checkbox" checked={v.all_day} onChange={(e) => set({ all_day: e.target.checked })} className="size-4 accent-[var(--accent)]" />
            Dia inteiro
          </label>
          <SelectField label="Processo (opcional)" value={v.case_id} onChange={(e) => set({ case_id: e.target.value })} options={cases} placeholder="Nenhum" />
          <Field label="Local" value={v.location} onChange={(e) => set({ location: e.target.value })} placeholder="Ex.: Fórum de Juazeiro do Norte, sala 3" error={errors?.location} />
          <Field label="Link da videochamada" type="url" value={v.video_url} onChange={(e) => set({ video_url: e.target.value })} placeholder="https://…" error={errors?.video_url} />
          <SelectField label="Responsável" value={v.responsible_id} onChange={(e) => set({ responsible_id: e.target.value })} options={members} placeholder="—" />
          <TextareaField label="Observações" value={v.notes} onChange={(e) => set({ notes: e.target.value })} rows={3} />
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" loading={busy}>{event ? "Salvar" : "Marcar compromisso"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
