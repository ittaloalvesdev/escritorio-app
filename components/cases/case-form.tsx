"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { CaseRow } from "@/lib/supabase/types";
import { formatCNJ, isValidCNJ, maskMoney, parseMoney } from "@/lib/utils/format";
import { onlyDigits } from "@/lib/utils/br";
import { saveCase } from "@/modules/cases/actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select";
import { TextareaField } from "@/components/ui/textarea";
import { Card } from "@/components/ui/page";
import { FormError } from "@/components/auth/form-bits";
import { toast } from "@/components/feedback/toaster";

const COURTS = ["TJCE", "TJPB", "TJPE", "TJRN", "TJPI", "TRF5", "TRT7", "TRT13", "JFCE", "STJ", "STF", "TST", "JEC", "Administrativo"];

type Opt = { value: string; label: string };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card className="p-5 sm:p-6">
      <h2 className="mb-4 text-[15px] font-semibold">{title}</h2>
      <div className="grid gap-4 sm:grid-cols-6">{children}</div>
    </Card>
  );
}

export function CaseForm({
  officeId,
  officeSlug,
  clients,
  members,
  areas,
  initial,
  defaultClientId,
}: {
  officeId: string;
  officeSlug: string;
  clients: Opt[];
  members: Opt[];
  areas: Opt[];
  initial?: CaseRow;
  defaultClientId?: string;
}) {
  const router = useRouter();
  const [v, setV] = useState({
    client_id: initial?.client_id ?? defaultClientId ?? "",
    title: initial?.title ?? "",
    number: initial?.number ?? "",
    court: initial?.court ?? "",
    court_unit: initial?.court_unit ?? "",
    area: initial?.area ?? "",
    action_class: initial?.action_class ?? "",
    side: initial?.side ?? "",
    opposing_party: initial?.opposing_party ?? "",
    value: initial?.value_cents != null ? String(initial.value_cents) : "",
    status: initial?.status ?? "ativo",
    started_on: initial?.started_on ?? "",
    responsible_id: initial?.responsible_id ?? "",
    notes: initial?.notes ?? "",
  });
  const [errors, setErrors] = useState<Record<string, string>>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<typeof v>) => setV((x) => ({ ...x, ...p }));
  const err = (k: string) => errors?.[k];

  const digits = onlyDigits(v.number);
  const cnjHint = digits.length === 20 ? (isValidCNJ(digits) ? "Número conferido." : undefined) : "Deixe em branco se ainda não foi distribuído.";
  const cnjError = digits.length === 20 && !isValidCNJ(digits) ? "Os dígitos verificadores não conferem." : err("number");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrors(undefined);
    setError(undefined);
    const r = await saveCase({
      id: initial?.id,
      officeId,
      ...v,
      side: v.side || null,
      value_cents: parseMoney(v.value),
    });
    setBusy(false);
    if (!r.ok) {
      setErrors(r.fieldErrors);
      setError(r.error);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    toast.success(initial ? "Processo atualizado" : "Processo cadastrado");
    router.push(`/${officeSlug}/processos/${r.data!.id}`);
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <FormError message={error} />
      <Section title="Identificação">
        <SelectField className="sm:col-span-3" label="Cliente" value={v.client_id} onChange={(e) => set({ client_id: e.target.value })} options={clients} placeholder="Escolha o cliente" error={err("client_id")} />
        <SelectField
          className="sm:col-span-3"
          label="Status"
          value={v.status}
          onChange={(e) => set({ status: e.target.value as typeof v.status })}
          options={[{ value: "ativo", label: "Ativo" }, { value: "suspenso", label: "Suspenso" }, { value: "arquivado", label: "Arquivado" }, { value: "encerrado", label: "Encerrado" }]}
        />
        <Field className="sm:col-span-6" label="Nome do processo" value={v.title} onChange={(e) => set({ title: e.target.value })} placeholder="Ex.: Inventário de Maria Souza" hint="Um nome curto para achar fácil na lista e na busca." error={err("title")} />
        <Field className="sm:col-span-4" label="Número (CNJ)" inputMode="numeric" value={formatCNJ(v.number)} onChange={(e) => set({ number: e.target.value })} placeholder="0000000-00.0000.0.00.0000" hint={cnjHint} error={cnjError} />
        <Field className="sm:col-span-2" label="Início" type="date" value={v.started_on} onChange={(e) => set({ started_on: e.target.value })} error={err("started_on")} />
      </Section>

      <Section title="Juízo e partes">
        <div className="sm:col-span-2">
          <Field label="Tribunal" list="tribunais" value={v.court} onChange={(e) => set({ court: e.target.value })} error={err("court")} />
          <datalist id="tribunais">{COURTS.map((c) => <option key={c} value={c} />)}</datalist>
        </div>
        <Field className="sm:col-span-4" label="Vara ou órgão" value={v.court_unit} onChange={(e) => set({ court_unit: e.target.value })} placeholder="Ex.: 2ª Vara de Família de Juazeiro do Norte" error={err("court_unit")} />
        <SelectField className="sm:col-span-3" label="Área" value={v.area} onChange={(e) => set({ area: e.target.value })} options={areas} placeholder="—" />
        <Field className="sm:col-span-3" label="Classe ou tipo de ação" value={v.action_class} onChange={(e) => set({ action_class: e.target.value })} placeholder="Ex.: Inventário" error={err("action_class")} />
        <SelectField
          className="sm:col-span-2"
          label="O cliente está no"
          value={v.side}
          onChange={(e) => set({ side: e.target.value })}
          options={[{ value: "ativo", label: "Polo ativo" }, { value: "passivo", label: "Polo passivo" }, { value: "terceiro", label: "Terceiro" }, { value: "interessado", label: "Interessado" }]}
          placeholder="—"
        />
        <Field className="sm:col-span-4" label="Parte contrária" value={v.opposing_party} onChange={(e) => set({ opposing_party: e.target.value })} error={err("opposing_party")} />
        <Field className="sm:col-span-2" label="Valor da causa" inputMode="numeric" value={maskMoney(v.value)} onChange={(e) => set({ value: onlyDigits(e.target.value) })} placeholder="R$ 0,00" />
        <SelectField className="sm:col-span-4" label="Responsável" value={v.responsible_id} onChange={(e) => set({ responsible_id: e.target.value })} options={members} placeholder="—" />
      </Section>

      <Section title="Observações">
        <TextareaField className="sm:col-span-6" label="Anotações internas" value={v.notes} onChange={(e) => set({ notes: e.target.value })} rows={4} error={err("notes")} />
      </Section>

      <div className="sticky bottom-[calc(58px+env(safe-area-inset-bottom))] z-10 -mx-4 flex justify-end gap-2 border-t border-line bg-bar px-4 py-3 backdrop-blur-xl sm:-mx-6 sm:px-6 lg:bottom-0 lg:-mx-10 lg:px-10">
        <Button type="button" variant="ghost" onClick={() => router.back()} disabled={busy}>Cancelar</Button>
        <Button type="submit" loading={busy}>{initial ? "Salvar alterações" : "Cadastrar processo"}</Button>
      </div>
    </form>
  );
}
