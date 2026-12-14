"use client";

import Link from "next/link";
import { useActionState } from "react";
import { MailCheck } from "lucide-react";
import { signUp, type FormState } from "@/modules/auth/actions";
import { Field } from "@/components/ui/input";
import { FormError, PasswordField, SubmitButton } from "./form-bits";

export function SignUpForm({ next }: { next: string }) {
  const [state, action] = useActionState<FormState, FormData>(signUp, {});
  if (state.done) {
    return (
      <div className="anim-pop flex flex-col items-start gap-3">
        <span className="grid size-12 place-items-center rounded-2xl bg-accent-soft text-accent-text"><MailCheck className="size-6" strokeWidth={1.6} /></span>
        <h2 className="text-[20px] font-semibold">Confirme seu e-mail</h2>
        <p className="text-[15px] leading-relaxed text-text-2">
          Enviamos um link para <strong className="text-text">{state.email}</strong>. Abra o e-mail e toque no link para continuar o cadastro.
        </p>
        <p className="text-[13px] text-text-2">Não chegou? Confira a caixa de spam.</p>
      </div>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="proximo" value={next} />
      <FormError message={state.error} />
      <Field label="Nome completo" key={"n" + (state.values?.full_name ?? "")} defaultValue={state.values?.full_name} name="full_name" autoComplete="name" required error={state.fieldErrors?.full_name} />
      <Field label="E-mail" key={"e" + (state.values?.email ?? "")} defaultValue={state.values?.email} name="email" type="email" autoComplete="email" required error={state.fieldErrors?.email} />
      {next.startsWith("/convite/") ? null : (
        <Field label="Código de acesso" key={"c" + (state.values?.access_code ?? "")} defaultValue={state.values?.access_code} name="access_code" autoComplete="off" placeholder="NJ-XXXX-XXXX" required
          hint="Você recebe o código ao contratar o Nosso Jurídico." error={state.fieldErrors?.access_code} inputClassName="font-mono uppercase tracking-wider" />
      )}
      <PasswordField label="Senha" name="password" autoComplete="new-password" required hint="Pelo menos 8 caracteres." error={state.fieldErrors?.password} />
      <SubmitButton>Criar conta</SubmitButton>
      <p className="text-center text-[14px] text-text-2">
        Já tem conta? <Link href="/entrar" className="font-medium text-accent-text hover:underline">Entrar</Link>
      </p>
    </form>
  );
}
