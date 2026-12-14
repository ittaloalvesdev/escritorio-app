"use client";

import { useActionState } from "react";
import { KeyRound } from "lucide-react";
import { redeemCode, type FormState } from "@/modules/auth/actions";
import { Field } from "@/components/ui/input";
import { SubmitButton } from "./form-bits";
import { ProductBrand } from "@/components/brand";

export function RedeemCodeForm() {
  const [state, action] = useActionState<FormState, FormData>(redeemCode, {});
  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#f6f8fc] px-5" style={{ ["--accent" as string]: "#2f6bff" }}>
      <div className="nj-card w-full max-w-[440px] rounded-[28px] bg-white p-8 shadow-[0_30px_80px_rgba(11,31,58,.14)]">
        <ProductBrand />
        <span className="mt-8 grid size-12 place-items-center rounded-2xl bg-[#e8f0ff] text-[#2f6bff]"><KeyRound className="size-6" /></span>
        <h1 className="mt-4 text-[26px] font-bold tracking-[-0.02em]">Código de acesso</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-text-2">Para criar o seu escritório, informe o código que você recebeu ao contratar o Nosso Jurídico.</p>
        <form action={action} className="mt-6 flex flex-col gap-4">
          <Field label="Código" name="access_code" key={state.values?.access_code} defaultValue={state.values?.access_code} placeholder="NJ-XXXX-XXXX" autoComplete="off" inputClassName="font-mono uppercase tracking-wider" error={state.fieldErrors?.access_code} />
          <SubmitButton>Liberar acesso</SubmitButton>
        </form>
        <p className="mt-6 text-[13px] leading-relaxed text-text-2">Vai trabalhar no escritório de outra pessoa? Abra o link de convite que ela enviou.</p>
        <form action="/auth/sair" method="post" className="mt-3"><button type="submit" className="text-[13px] font-medium text-accent-text hover:underline">Sair da conta</button></form>
      </div>
    </div>
  );
}
