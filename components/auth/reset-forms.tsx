"use client";

import Link from "next/link";
import { useActionState } from "react";
import { MailCheck } from "lucide-react";
import { requestPasswordReset, updatePassword, type FormState } from "@/modules/auth/actions";
import { Field } from "@/components/ui/input";
import { FormError, PasswordField, SubmitButton } from "./form-bits";

export function RequestResetForm() {
  const [state, action] = useActionState<FormState, FormData>(requestPasswordReset, {});
  if (state.done) {
    return (
      <div className="anim-pop flex flex-col items-start gap-3">
        <span className="grid size-12 place-items-center rounded-2xl bg-accent-soft text-accent-text"><MailCheck className="size-6" strokeWidth={1.6} /></span>
        <p className="text-[15px] leading-relaxed text-text-2">
          Se existir uma conta com <strong className="text-text">{state.email}</strong>, você vai receber um link para criar uma nova senha.
        </p>
        <Link href="/entrar" className="text-[14px] font-medium text-accent-text hover:underline">Voltar para entrar</Link>
      </div>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <FormError message={state.error} />
      <Field label="E-mail da conta" key={state.values?.email} defaultValue={state.values?.email} name="email" type="email" autoComplete="email" required error={state.fieldErrors?.email} />
      <SubmitButton>Enviar link</SubmitButton>
      <Link href="/entrar" className="text-center text-[14px] text-accent-text hover:underline">Voltar para entrar</Link>
    </form>
  );
}

export function NewPasswordForm() {
  const [state, action] = useActionState<FormState, FormData>(updatePassword, {});
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <FormError message={state.error} />
      <PasswordField label="Nova senha" name="password" autoComplete="new-password" hint="Pelo menos 8 caracteres." error={state.fieldErrors?.password} />
      <PasswordField label="Repita a nova senha" name="confirm" autoComplete="new-password" error={state.fieldErrors?.confirm} />
      <SubmitButton>Salvar nova senha</SubmitButton>
    </form>
  );
}
