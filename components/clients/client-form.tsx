"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import type { ClientRow } from "@/lib/supabase/types";
import { UFS, formatCNPJ, formatCPF, formatPhone, onlyDigits } from "@/lib/utils/br";
import { formatCEP } from "@/lib/utils/format";
import { saveClient } from "@/modules/clients/actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select";
import { TextareaField } from "@/components/ui/textarea";
import { Segmented } from "@/components/ui/segmented";
import { Card } from "@/components/ui/page";
import { FormError } from "@/components/auth/form-bits";
import { toast } from "@/components/feedback/toaster";

const UF_OPTIONS = UFS.map((u) => ({ value: u, label: u }));
const MARITAL = ["Solteiro(a)", "Casado(a)", "União estável", "Divorciado(a)", "Separado(a)", "Viúvo(a)"].map((v) => ({ value: v, label: v }));

type V = {
  kind: "pf" | "pj"; name: string; document: string; email: string; phone: string; phone2: string; birth_date: string;
  profession: string; marital_status: string; rg: string; contact_name: string; cep: string; street: string; number: string;
  complement: string; district: string; city: string; uf: string; origin: string; notes: string; lgpd: boolean;
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card className="p-5 sm:p-6">
      <h2 className="mb-4 text-[15px] font-semibold">{title}</h2>
      <div className="grid gap-4 sm:grid-cols-6">{children}</div>
    </Card>
  );
}

export function ClientForm({ officeId, officeSlug, client }: { officeId: string; officeSlug: string; client?: ClientRow }) {
  const router = useRouter();
  const [v, setV] = useState<V>({
    kind: client?.kind ?? "pf",
    name: client?.name ?? "",
    document: client?.document ?? "",
    email: client?.email ?? "",
    phone: client?.phone ?? "",
    phone2: client?.phone2 ?? "",
    birth_date: client?.birth_date ?? "",
    profession: client?.profession ?? "",
    marital_status: client?.marital_status ?? "",
    rg: client?.rg ?? "",
    contact_name: client?.contact_name ?? "",
    cep: client?.cep ?? "",
    street: client?.street ?? "",
    number: client?.number ?? "",
    complement: client?.complement ?? "",
    district: client?.district ?? "",
    city: client?.city ?? "",
    uf: client?.uf ?? "",
    origin: client?.origin ?? "",
    notes: client?.notes ?? "",
    lgpd: !!client?.lgpd_consent_at,
  });
  const [errors, setErrors] = useState<Record<string, string>>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [cepBusy, setCepBusy] = useState(false);
  const set = (p: Partial<V>) => setV((x) => ({ ...x, ...p }));
  const pf = v.kind === "pf";

  // Endereço automático pelo CEP (ViaCEP, serviço público e gratuito).
  async function lookupCep(raw: string) {
    const cep = onlyDigits(raw);
    if (cep.length !== 8) return;
    setCepBusy(true);
    try {
      const r = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const j = await r.json();
      if (j.erro) {
        setErrors((e) => ({ ...e, cep: "CEP não encontrado." }));
      } else {
        set({ street: j.logradouro || v.street, district: j.bairro || v.district, city: j.localidade || v.city, uf: j.uf || v.uf });
        setErrors((e) => {
          const n = { ...e };
          delete n.cep;
          return n;
        });
      }
    } catch {
      // sem internet ou serviço fora do ar: a pessoa preenche à mão
    } finally {
      setCepBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrors(undefined);
    setError(undefined);
    const r = await saveClient({ ...v, id: client?.id, officeId });
    setBusy(false);
    if (!r.ok) {
      setErrors(r.fieldErrors);
      setError(r.error);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    toast.success(client ? "Cliente atualizado" : "Cliente cadastrado");
    router.push(`/${officeSlug}/clientes/${r.data!.id}`);
    router.refresh();
  }

  const err = (k: string) => errors?.[k];

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <FormError message={error} />
      <Segmented<"pf" | "pj">
        label="Tipo de cliente"
        value={v.kind}
        onChange={(kind) => set({ kind, document: "" })}
        options={[{ value: "pf", label: "Pessoa física" }, { value: "pj", label: "Pessoa jurídica" }]}
      />

      <Section title="Identificação">
        <Field className="sm:col-span-4" label={pf ? "Nome completo" : "Razão social"} value={v.name} onChange={(e) => set({ name: e.target.value })} error={err("name")} autoFocus={!client} />
        <Field
          className="sm:col-span-2"
          label={pf ? "CPF" : "CNPJ"}
          inputMode="numeric"
          value={pf ? formatCPF(v.document) : formatCNPJ(v.document)}
          onChange={(e) => set({ document: e.target.value })}
          error={err("document")}
        />
        {pf ? (
          <>
            <Field className="sm:col-span-2" label="RG" value={v.rg} onChange={(e) => set({ rg: e.target.value })} error={err("rg")} />
            <Field className="sm:col-span-2" label="Data de nascimento" type="date" value={v.birth_date} onChange={(e) => set({ birth_date: e.target.value })} error={err("birth_date")} />
            <SelectField className="sm:col-span-2" label="Estado civil" value={v.marital_status} onChange={(e) => set({ marital_status: e.target.value })} options={MARITAL} placeholder="—" />
            <Field className="sm:col-span-3" label="Profissão" value={v.profession} onChange={(e) => set({ profession: e.target.value })} error={err("profession")} />
          </>
        ) : (
          <Field className="sm:col-span-3" label="Pessoa de contato" value={v.contact_name} onChange={(e) => set({ contact_name: e.target.value })} error={err("contact_name")} />
        )}
      </Section>

      <Section title="Contato">
        <Field className="sm:col-span-2" label="Celular" inputMode="tel" value={formatPhone(v.phone)} onChange={(e) => set({ phone: e.target.value })} error={err("phone")} />
        <Field className="sm:col-span-2" label="Outro telefone" inputMode="tel" value={formatPhone(v.phone2)} onChange={(e) => set({ phone2: e.target.value })} error={err("phone2")} />
        <Field className="sm:col-span-2" label="E-mail" type="email" value={v.email} onChange={(e) => set({ email: e.target.value })} error={err("email")} />
      </Section>

      <Section title="Endereço">
        <div className="relative sm:col-span-2">
          <Field
            label="CEP"
            inputMode="numeric"
            value={formatCEP(v.cep)}
            onChange={(e) => {
              set({ cep: e.target.value });
              if (onlyDigits(e.target.value).length === 8) void lookupCep(e.target.value);
            }}
            hint="Preenche o endereço sozinho."
            error={err("cep")}
          />
          {cepBusy ? <Loader2 className="absolute right-3 top-[34px] size-4 animate-spin text-text-2" aria-label="Buscando CEP" /> : null}
        </div>
        <Field className="sm:col-span-4" label="Rua" value={v.street} onChange={(e) => set({ street: e.target.value })} error={err("street")} />
        <Field className="sm:col-span-1" label="Número" value={v.number} onChange={(e) => set({ number: e.target.value })} error={err("number")} />
        <Field className="sm:col-span-2" label="Complemento" value={v.complement} onChange={(e) => set({ complement: e.target.value })} error={err("complement")} />
        <Field className="sm:col-span-3" label="Bairro" value={v.district} onChange={(e) => set({ district: e.target.value })} error={err("district")} />
        <Field className="sm:col-span-4" label="Cidade" value={v.city} onChange={(e) => set({ city: e.target.value })} error={err("city")} />
        <SelectField className="sm:col-span-2" label="UF" value={v.uf} onChange={(e) => set({ uf: e.target.value })} options={UF_OPTIONS} placeholder="—" error={err("uf")} />
      </Section>

      <Section title="Outras informações">
        <Field className="sm:col-span-3" label="Como chegou ao escritório" value={v.origin} onChange={(e) => set({ origin: e.target.value })} placeholder="Ex.: indicação, Instagram" error={err("origin")} />
        <TextareaField className="sm:col-span-6" label="Observações" value={v.notes} onChange={(e) => set({ notes: e.target.value })} rows={4} error={err("notes")} />
        <label className="flex cursor-pointer items-start gap-3 sm:col-span-6">
          <input type="checkbox" checked={v.lgpd} onChange={(e) => set({ lgpd: e.target.checked })} className="mt-0.5 size-[18px] accent-[var(--accent)]" />
          <span className="text-[14px] leading-snug">
            O cliente foi informado sobre o tratamento dos seus dados pessoais para a prestação do serviço jurídico.
            <span className="mt-0.5 block text-[12px] text-text-2">Registramos a data desta confirmação (LGPD).</span>
          </span>
        </label>
      </Section>

      <div className="sticky bottom-[calc(58px+env(safe-area-inset-bottom))] z-10 -mx-4 flex justify-end gap-2 border-t border-line bg-bar px-4 py-3 backdrop-blur-xl sm:-mx-6 sm:px-6 lg:bottom-0 lg:-mx-10 lg:px-10">
        <Button type="button" variant="ghost" onClick={() => router.back()} disabled={busy}>Cancelar</Button>
        <Button type="submit" loading={busy}>{client ? "Salvar alterações" : "Cadastrar cliente"}</Button>
      </div>
    </form>
  );
}
