"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FilePen, FileSignature, Pencil, Plus, Trash2 } from "lucide-react";
import { DocumentGenerator, type GenPreset } from "@/components/docs/document-generator";
import type { ContractStatus, FeeType } from "@/lib/supabase/types";
import { CONTRACT_STATUS_LABEL, FEE_LABEL } from "@/lib/supabase/types";
import { formatDate, formatMoney, maskMoney, parseMoney } from "@/lib/utils/format";
import { localDate } from "@/lib/utils/ics";
import { deleteContract, saveContract } from "@/modules/finance/actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select";
import { TextareaField } from "@/components/ui/textarea";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/page";
import { EmptyState } from "@/components/feedback/empty-state";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { FormError } from "@/components/auth/form-bits";
import { toast } from "@/components/feedback/toaster";

export type ContractItem = {
  id: string; client_id: string; case_id: string | null; title: string; fee_type: FeeType; total_cents: number | null; success_percent: number | null;
  starts_on: string | null; ends_on: string | null; status: ContractStatus; notes: string | null; client_name: string; received: number; open: number;
};
type Opt = { value: string; label: string };

function ContractDialog({ open, onOpenChange, officeId, item, clients, cases }: { open: boolean; onOpenChange: (o: boolean) => void; officeId: string; item: ContractItem | null; clients: Opt[]; cases: Opt[] }) {
  const router = useRouter();
  const init = () => ({
    client_id: item?.client_id ?? "", case_id: item?.case_id ?? "", title: item?.title ?? "Contrato de honorários", fee_type: item?.fee_type ?? ("fixo" as FeeType),
    total: item?.total_cents != null ? String(item.total_cents) : "", success: item?.success_percent != null ? String(item.success_percent) : "",
    starts_on: item?.starts_on ?? localDate(new Date()), status: item?.status ?? ("ativo" as ContractStatus), notes: item?.notes ?? "",
    installments: "1", first_due: localDate(new Date(Date.now() + 7 * 86400000)),
  });
  const [v, setV] = useState(init);
  const [seen, setSeen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  if (open && !seen) { setSeen(true); setV(init()); setErrors(undefined); setError(undefined); }
  if (!open && seen) setSeen(false);
  const set = (p: Partial<typeof v>) => setV((x) => ({ ...x, ...p }));
  const withFixed = v.fee_type !== "exito";
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={item ? "Editar contrato" : "Novo contrato"} className="max-h-[90dvh] w-[min(94vw,560px)] overflow-y-auto">
        <form className="flex flex-col gap-4" noValidate onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const r = await saveContract({
            id: item?.id, officeId, client_id: v.client_id, case_id: v.case_id, title: v.title, fee_type: v.fee_type,
            total_cents: withFixed ? parseMoney(v.total) : null, success_percent: v.fee_type === "exito" || v.fee_type === "misto" ? (v.success ? Number(v.success.replace(",", ".")) : null) : null,
            starts_on: v.starts_on, status: v.status, notes: v.notes,
            installments: !item && withFixed ? Number(v.installments) || 0 : 0, first_due: v.first_due,
          });
          setBusy(false);
          if (!r.ok) { setErrors(r.fieldErrors); setError(r.error); return; }
          toast.success(item ? "Contrato atualizado" : "Contrato cadastrado");
          onOpenChange(false);
          router.refresh();
        }}>
          <FormError message={error} />
          <SelectField label="Cliente" value={v.client_id} onChange={(e) => set({ client_id: e.target.value })} options={clients} placeholder="Escolha o cliente" error={errors?.client_id} />
          <SelectField label="Processo (opcional)" value={v.case_id} onChange={(e) => set({ case_id: e.target.value })} options={cases} placeholder="Nenhum" />
          <Field label="Nome do contrato" value={v.title} onChange={(e) => set({ title: e.target.value })} error={errors?.title} />
          <div className="grid grid-cols-2 gap-3">
            <SelectField label="Honorários" value={v.fee_type} onChange={(e) => set({ fee_type: e.target.value as FeeType })} options={Object.entries(FEE_LABEL).map(([value, label]) => ({ value, label }))} />
            <SelectField label="Situação" value={v.status} onChange={(e) => set({ status: e.target.value as ContractStatus })} options={Object.entries(CONTRACT_STATUS_LABEL).map(([value, label]) => ({ value, label }))} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            {withFixed ? <Field label={v.fee_type === "mensal" ? "Valor total do período" : "Valor total"} inputMode="numeric" value={maskMoney(v.total)} onChange={(e) => set({ total: e.target.value.replace(/\D/g, "") })} placeholder="R$ 0,00" /> : null}
            {v.fee_type === "exito" || v.fee_type === "misto" ? <Field label="Êxito (%)" inputMode="decimal" value={v.success} onChange={(e) => set({ success: e.target.value })} placeholder="Ex.: 20" /> : null}
            <Field label="Início" type="date" value={v.starts_on} onChange={(e) => set({ starts_on: e.target.value })} />
          </div>
          {!item && withFixed ? (
            <div className="grid grid-cols-2 gap-3 rounded-[12px] bg-surface-2 p-4">
              <p className="col-span-2 text-[13px] text-text-2">Lançar as parcelas no financeiro (dá para editar depois).</p>
              <Field label="Parcelas" type="number" min={0} max={60} value={v.installments} onChange={(e) => set({ installments: e.target.value })} hint="0 = não lançar" />
              <Field label="1º vencimento" type="date" value={v.first_due} onChange={(e) => set({ first_due: e.target.value })} />
            </div>
          ) : null}
          <TextareaField label="Observações" value={v.notes} onChange={(e) => set({ notes: e.target.value })} rows={2} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" loading={busy}>Salvar</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ContractsView({ officeId, officeSlug, items, clients, cases, canEdit, canGenerate, lawyers, meId }: { officeId: string; officeSlug: string; items: ContractItem[]; clients: Opt[]; cases: Opt[]; canEdit: boolean; canGenerate: boolean; lawyers: Opt[]; meId: string }) {
  const [gen, setGen] = useState<{ open: boolean; preset?: GenPreset }>({ open: false });
  const router = useRouter();
  const [dialog, setDialog] = useState<{ open: boolean; item: ContractItem | null }>({ open: false, item: null });
  const [removing, setRemoving] = useState<ContractItem | null>(null);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap justify-end gap-2">
        {canGenerate ? <Button variant="secondary" onClick={() => setGen({ open: true })}><FilePen />Gerar documento</Button> : null}
        {canEdit ? <Button onClick={() => setDialog({ open: true, item: null })}><Plus />Novo contrato</Button> : null}
      </div>
      {items.length === 0 ? (
        <div className="rounded-[var(--radius-card)] border border-line bg-surface">
          <EmptyState icon={FileSignature} title="Nenhum contrato" description="Cadastre o contrato de honorários e lance as parcelas no financeiro de uma vez. Depois, gere o contrato no timbrado com um clique." />
        </div>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
          {items.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-3 px-4 py-3.5 sm:px-5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-medium">{c.title}</p>
                <p className="truncate text-[13px] text-text-2">
                  <Link href={`/${officeSlug}/clientes/${c.client_id}`} className="hover:underline">{c.client_name}</Link>
                  {` · ${FEE_LABEL[c.fee_type]}`}{c.success_percent ? ` · ${String(c.success_percent).replace(".", ",")}% de êxito` : ""}{c.starts_on ? ` · desde ${formatDate(c.starts_on)}` : ""}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[15px] font-semibold tabular-nums">{c.total_cents != null ? formatMoney(c.total_cents) : "Êxito"}</p>
                {c.received || c.open ? <p className="text-[12px] text-text-2">Recebido {formatMoney(c.received)}{c.open ? ` · a receber ${formatMoney(c.open)}` : ""}</p> : null}
              </div>
              <Badge tone={c.status === "ativo" ? "success" : "neutral"}>{CONTRACT_STATUS_LABEL[c.status]}</Badge>
              {canEdit || canGenerate ? (
                <span className="flex">
                  {canGenerate ? <Button variant="ghost" size="icon" aria-label="Gerar contrato no timbrado" onClick={() => setGen({ open: true, preset: { template: "contrato", clientId: c.client_id, caseId: c.case_id, contractId: c.id } })}><FilePen /></Button> : null}
                  {canEdit ? <Button variant="ghost" size="icon" aria-label="Editar" onClick={() => setDialog({ open: true, item: c })}><Pencil /></Button> : null}
                  {canEdit ? <Button variant="ghost" size="icon" aria-label="Excluir" className="hover:text-critical" onClick={() => setRemoving(c)}><Trash2 /></Button> : null}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <DocumentGenerator open={gen.open} onOpenChange={(o) => setGen((g) => ({ ...g, open: o }))} officeId={officeId} clients={clients} cases={cases} lawyers={lawyers} defaultLawyer={lawyers.some((l) => l.value === meId) ? meId : undefined} preset={gen.preset} />
      <ContractDialog open={dialog.open} onOpenChange={(o) => setDialog((d) => ({ ...d, open: o }))} officeId={officeId} item={dialog.item} clients={clients} cases={cases} />
      <ConfirmDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)} title="Excluir este contrato?" description="As parcelas ainda não recebidas também saem do financeiro. As já recebidas continuam." confirmLabel="Excluir" destructive
        onConfirm={async () => { if (!removing) return; const r = await deleteContract({ id: removing.id }); if (!r.ok) return void toast.error(r.error ?? "Não foi possível excluir."); toast.success("Contrato excluído"); router.refresh(); }} />
    </div>
  );
}
