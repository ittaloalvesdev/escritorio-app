"use client";

import { useState } from "react";
import { Field } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select";
import { UFS, formatCNPJ, formatCPF, formatPhone, slugify } from "@/lib/utils/br";

export type Errors = Record<string, string> | undefined;
const UF_OPTIONS = UFS.map((u) => ({ value: u, label: u }));

export type PersonalValues = { full_name: string; preferred_name: string; cpf: string; phone: string };
export function PersonalFields({ v, set, errors }: { v: PersonalValues; set: (p: Partial<PersonalValues>) => void; errors: Errors }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field className="sm:col-span-2" label="Nome completo" value={v.full_name} onChange={(e) => set({ full_name: e.target.value })} autoComplete="name" error={errors?.full_name} />
      <Field label="Como prefere ser chamado" value={v.preferred_name} onChange={(e) => set({ preferred_name: e.target.value })} hint="Aparece na saudação." error={errors?.preferred_name} />
      <Field label="Celular" inputMode="tel" value={formatPhone(v.phone)} onChange={(e) => set({ phone: e.target.value })} placeholder="(88) 99999-9999" autoComplete="tel" error={errors?.phone} />
      <Field label="CPF (opcional)" inputMode="numeric" value={formatCPF(v.cpf)} onChange={(e) => set({ cpf: e.target.value })} placeholder="000.000.000-00" error={errors?.cpf} />
    </div>
  );
}

export type ProfessionalValues = { oab_status: string; oab_number: string; oab_uf: string };
export function ProfessionalFields({ v, set, errors }: { v: ProfessionalValues; set: (p: Partial<ProfessionalValues>) => void; errors: Errors }) {
  const needsNumber = v.oab_status === "inscrito" || v.oab_status === "estagiario";
  return (
    <div className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-[13px] font-medium">Situação na OAB</legend>
        {[
          ["inscrito", "Advogado(a) inscrito(a)"],
          ["estagiario", "Estagiário(a) inscrito(a)"],
          ["em_andamento", "Inscrição em andamento"],
          ["nao_se_aplica", "Não sou da advocacia (ex.: equipe administrativa)"],
        ].map(([value, label]) => (
          <label key={value} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-[var(--radius-control)] border border-line bg-surface px-3.5 text-[15px] has-[:checked]:border-accent has-[:checked]:bg-accent-soft">
            <input type="radio" name="oab_status" value={value} checked={v.oab_status === value} onChange={() => set({ oab_status: value })} className="size-4 accent-[var(--accent)]" />
            {label}
          </label>
        ))}
        {errors?.oab_status ? <p className="text-[12px] text-critical">{errors.oab_status}</p> : null}
      </fieldset>
      {needsNumber ? (
        <div className="anim-fade grid gap-4 sm:grid-cols-[1fr_120px]">
          <Field label="Número da inscrição" inputMode="numeric" value={v.oab_number} onChange={(e) => set({ oab_number: e.target.value.toUpperCase() })} placeholder="Ex.: 12345" error={errors?.oab_number} />
          <SelectField label="Seccional" value={v.oab_uf} onChange={(e) => set({ oab_uf: e.target.value })} options={UF_OPTIONS} placeholder="UF" error={errors?.oab_uf} />
        </div>
      ) : null}
    </div>
  );
}

export type OfficeValues = { name: string; slug: string; tagline: string; cnpj: string; email: string; phone: string; city: string; uf: string };
export function OfficeFields({
  v,
  set,
  errors,
  slugLocked,
  host,
}: {
  v: OfficeValues;
  set: (p: Partial<OfficeValues>) => void;
  errors: Errors;
  slugLocked?: boolean;
  host: string;
}) {
  const [slugTouched, setSlugTouched] = useState(false);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field
        className="sm:col-span-2"
        label="Nome do escritório"
        value={v.name}
        onChange={(e) => set({ name: e.target.value, ...(!slugLocked && !slugTouched ? { slug: slugify(e.target.value) } : {}) })}
        placeholder="Ex.: Jossylene Alves"
        error={errors?.name}
      />
      <Field
        className="sm:col-span-2"
        label="Subtítulo"
        value={v.tagline}
        onChange={(e) => set({ tagline: e.target.value })}
        placeholder="Ex.: Advocacia e Consultoria Jurídica"
        hint="Aparece embaixo do nome, na barra lateral."
        error={errors?.tagline}
      />
      <div className="sm:col-span-2">
        <Field
          label="Endereço do escritório no sistema"
          value={v.slug}
          disabled={slugLocked}
          onChange={(e) => {
            setSlugTouched(true);
            set({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") });
          }}
          hint={slugLocked ? "O endereço não muda depois de criado, para não quebrar links." : `${host}/${v.slug || "seu-escritorio"}`}
          error={errors?.slug}
        />
      </div>
      <Field label="E-mail do escritório" type="email" value={v.email} onChange={(e) => set({ email: e.target.value })} error={errors?.email} />
      <Field label="Telefone" inputMode="tel" value={formatPhone(v.phone)} onChange={(e) => set({ phone: e.target.value })} error={errors?.phone} />
      <Field label="CNPJ (opcional)" inputMode="numeric" value={formatCNPJ(v.cnpj)} onChange={(e) => set({ cnpj: e.target.value })} placeholder="00.000.000/0000-00" error={errors?.cnpj} />
      <div className="grid grid-cols-[1fr_96px] gap-3">
        <Field label="Cidade" value={v.city} onChange={(e) => set({ city: e.target.value })} error={errors?.city} />
        <SelectField label="UF" value={v.uf} onChange={(e) => set({ uf: e.target.value })} options={UF_OPTIONS} placeholder="—" error={errors?.uf} />
      </div>
    </div>
  );
}
