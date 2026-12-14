"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, UserRound, X } from "lucide-react";
import { PARTY_LABEL, type PartyRole } from "@/lib/supabase/types";
import { addParty, removeParty } from "@/modules/cases/actions";
import { formatDocument } from "@/lib/utils/format";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select";
import { toast } from "@/components/feedback/toaster";

type P = { id: string; name: string; role: PartyRole; document: string | null; lawyer: string | null };

export function CaseParties({ officeId, caseId, parties, canWrite }: { officeId: string; caseId: string; parties: P[]; canWrite: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ name: "", role: "reu", document: "", lawyer: "" });
  const [errors, setErrors] = useState<Record<string, string>>();
  const [busy, setBusy] = useState(false);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await addParty({ officeId, caseId, ...v });
    setBusy(false);
    if (!r.ok) return setErrors(r.fieldErrors ?? { name: r.error ?? "Não foi possível salvar." });
    setV({ name: "", role: "reu", document: "", lawyer: "" });
    setErrors(undefined);
    setOpen(false);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-3">
      {parties.length ? (
        <ul className="flex flex-col divide-y divide-line">
          {parties.map((p) => (
            <li key={p.id} className="flex items-center gap-3 py-2.5">
              <UserRound className="size-4 shrink-0 text-text-2" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-medium">{p.name}</p>
                <p className="truncate text-[12px] text-text-2">
                  {PARTY_LABEL[p.role]}
                  {p.document ? ` · ${formatDocument(p.document)}` : ""}
                  {p.lawyer ? ` · Adv.: ${p.lawyer}` : ""}
                </p>
              </div>
              {canWrite ? (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Remover ${p.name}`}
                  onClick={async () => {
                    const r = await removeParty({ id: p.id });
                    if (r.ok) router.refresh();
                    else toast.error(r.error ?? "Não foi possível remover.");
                  }}
                >
                  <X />
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[14px] text-text-2">Nenhuma parte além do cliente.</p>
      )}

      {canWrite && !open ? (
        <Button variant="secondary" size="sm" className="w-fit" onClick={() => setOpen(true)}><Plus />Adicionar parte</Button>
      ) : null}
      {open ? (
        <form onSubmit={add} className="anim-fade flex flex-col gap-3 rounded-[12px] bg-surface-2 p-3">
          <Field label="Nome" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} error={errors?.name} autoFocus />
          <SelectField label="Posição" value={v.role} onChange={(e) => setV({ ...v, role: e.target.value })} options={Object.entries(PARTY_LABEL).map(([value, label]) => ({ value, label }))} />
          <Field label="CPF ou CNPJ (opcional)" inputMode="numeric" value={v.document} onChange={(e) => setV({ ...v, document: e.target.value })} error={errors?.document} />
          <Field label="Advogado da parte (opcional)" value={v.lawyer} onChange={(e) => setV({ ...v, lawyer: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" size="sm" loading={busy}>Adicionar</Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
