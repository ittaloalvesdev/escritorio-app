"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MessageCircle, MessagesSquare, Pencil, Phone, Plus, Trash2, UserPlus } from "lucide-react";
import type { LeadChannel, LeadStatus } from "@/lib/supabase/types";
import { CHANNEL_LABEL, LEAD_STATUS_LABEL } from "@/lib/supabase/types";
import { formatPhone } from "@/lib/utils/br";
import { relativeTime } from "@/lib/utils/format";
import { convertLead, deleteLead, saveLead, setLeadStatus } from "@/modules/leads/actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select";
import { TextareaField } from "@/components/ui/textarea";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Segmented } from "@/components/ui/segmented";
import { EmptyState } from "@/components/feedback/empty-state";
import { FormError } from "@/components/auth/form-bits";
import { toast } from "@/components/feedback/toaster";

export type Lead = { id: string; name: string; phone: string | null; email: string | null; channel: LeadChannel; subject: string | null; status: LeadStatus; notes: string | null; client_id: string | null; created_at: string };
const OPEN: LeadStatus[] = ["novo", "em_contato", "proposta"];

function LeadDialog({ open, onOpenChange, officeId, lead }: { open: boolean; onOpenChange: (o: boolean) => void; officeId: string; lead: Lead | null }) {
  const router = useRouter();
  const init = () => ({ name: lead?.name ?? "", phone: lead?.phone ?? "", email: lead?.email ?? "", channel: lead?.channel ?? ("whatsapp" as LeadChannel), subject: lead?.subject ?? "", status: lead?.status ?? ("novo" as LeadStatus), notes: lead?.notes ?? "" });
  const [v, setV] = useState(init);
  const [seen, setSeen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>();
  const [busy, setBusy] = useState(false);
  if (open && !seen) { setSeen(true); setV(init()); setErrors(undefined); }
  if (!open && seen) setSeen(false);
  const set = (p: Partial<typeof v>) => setV((x) => ({ ...x, ...p }));
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={lead ? "Editar atendimento" : "Novo atendimento"} className="w-[min(94vw,520px)]">
        <form className="flex flex-col gap-4" noValidate onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const r = await saveLead({ ...v, id: lead?.id, officeId });
          setBusy(false);
          if (!r.ok) return setErrors(r.fieldErrors ?? { name: r.error ?? "Não foi possível salvar." });
          toast.success(lead ? "Atendimento atualizado" : "Atendimento registrado");
          onOpenChange(false);
          router.refresh();
        }}>
          <FormError message={errors && !errors.name && !errors.phone && !errors.email ? "Confira os dados." : undefined} />
          <Field label="Nome" value={v.name} onChange={(e) => set({ name: e.target.value })} error={errors?.name} autoFocus />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Celular" inputMode="tel" value={formatPhone(v.phone)} onChange={(e) => set({ phone: e.target.value })} error={errors?.phone} />
            <SelectField label="Chegou por" value={v.channel} onChange={(e) => set({ channel: e.target.value as LeadChannel })} options={Object.entries(CHANNEL_LABEL).map(([value, label]) => ({ value, label }))} />
          </div>
          <Field label="E-mail" type="email" value={v.email} onChange={(e) => set({ email: e.target.value })} error={errors?.email} />
          <TextareaField label="Assunto" value={v.subject} onChange={(e) => set({ subject: e.target.value })} rows={2} placeholder="Ex.: Quer dar entrada na aposentadoria" />
          <SelectField label="Situação" value={v.status} onChange={(e) => set({ status: e.target.value as LeadStatus })} options={Object.entries(LEAD_STATUS_LABEL).filter(([k]) => k !== "convertido").map(([value, label]) => ({ value, label }))} />
          <TextareaField label="Anotações" value={v.notes} onChange={(e) => set({ notes: e.target.value })} rows={3} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" loading={busy}>Salvar</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function LeadsView({ officeId, officeSlug, leads, canWrite, canDelete, openNew }: { officeId: string; officeSlug: string; leads: Lead[]; canWrite: boolean; canDelete: boolean; openNew?: boolean }) {
  const router = useRouter();
  const [view, setView] = useState<"abertos" | "fechados">("abertos");
  const [dialog, setDialog] = useState<{ open: boolean; lead: Lead | null }>({ open: !!openNew && canWrite, lead: null });
  const list = leads.filter((l) => (view === "abertos" ? OPEN.includes(l.status) : !OPEN.includes(l.status)));
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented<typeof view> label="Situação" value={view} onChange={setView} options={[{ value: "abertos", label: `Em andamento · ${leads.filter((l) => OPEN.includes(l.status)).length}` }, { value: "fechados", label: "Encerrados" }]} />
        {canWrite ? <Button onClick={() => setDialog({ open: true, lead: null })}><Plus />Novo atendimento</Button> : null}
      </div>
      {list.length === 0 ? (
        <div className="rounded-[var(--radius-card)] border border-line bg-surface">
          <EmptyState icon={MessagesSquare} title={view === "abertos" ? "Nenhum atendimento em andamento" : "Nenhum atendimento encerrado"} description="Registre aqui quem procurou o escritório, até virar cliente." />
        </div>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
          {list.map((l) => (
            <li key={l.id} className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-medium">{l.name}</p>
                <p className="truncate text-[13px] text-text-2">{CHANNEL_LABEL[l.channel]} · {relativeTime(l.created_at)}{l.subject ? ` · ${l.subject}` : ""}</p>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {l.phone ? <a href={`https://wa.me/55${l.phone}`} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" className="grid size-9 place-items-center rounded-[10px] text-text-2 hover:bg-field"><MessageCircle className="size-[18px]" /></a> : null}
                {l.phone ? <a href={`tel:+55${l.phone}`} aria-label="Ligar" className="grid size-9 place-items-center rounded-[10px] text-text-2 hover:bg-field"><Phone className="size-[18px]" /></a> : null}
                {canWrite && OPEN.includes(l.status) ? (
                  <select aria-label={`Situação de ${l.name}`} value={l.status} onChange={async (e) => { const r = await setLeadStatus({ id: l.id, status: e.target.value }); if (r.ok) router.refresh(); }}
                    className="h-9 rounded-[var(--radius-control)] border border-line bg-surface px-2 text-[13px]">
                    {(["novo", "em_contato", "proposta", "perdido"] as LeadStatus[]).map((s) => <option key={s} value={s}>{LEAD_STATUS_LABEL[s]}</option>)}
                  </select>
                ) : <span className="px-2 text-[13px] text-text-2">{LEAD_STATUS_LABEL[l.status]}</span>}
                {canWrite && !l.client_id ? (
                  <Button size="sm" variant="secondary" onClick={async () => {
                    const r = await convertLead({ id: l.id });
                    if (!r.ok || !r.data) return toast.error(r.ok ? "Erro" : r.error ?? "Não foi possível converter.");
                    toast.success("Cliente criado. Complete o cadastro.");
                    router.push(`/${officeSlug}/clientes/${r.data.clientId}/editar`);
                  }}><UserPlus />Virar cliente</Button>
                ) : l.client_id ? <Button size="sm" variant="ghost" onClick={() => router.push(`/${officeSlug}/clientes/${l.client_id}`)}>Ver cliente</Button> : null}
                {canWrite ? <Button variant="ghost" size="icon" aria-label="Editar" onClick={() => setDialog({ open: true, lead: l })}><Pencil /></Button> : null}
                {canDelete ? <Button variant="ghost" size="icon" aria-label="Excluir" className="hover:text-critical" onClick={async () => { const r = await deleteLead({ id: l.id }); if (r.ok) router.refresh(); else toast.error(r.error ?? "Não foi possível excluir."); }}><Trash2 /></Button> : null}
              </div>
            </li>
          ))}
        </ul>
      )}
      <LeadDialog open={dialog.open} onOpenChange={(o) => setDialog((d) => ({ ...d, open: o }))} officeId={officeId} lead={dialog.lead} />
    </div>
  );
}
