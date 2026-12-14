"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, type FormState } from "@/modules/auth/actions";
import { Field } from "@/components/ui/input";
import { FormError, PasswordField, SubmitButton } from "./form-bits";

export function SignInForm({ next, linkError }: { next: string; linkError?: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(signIn, {});
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="proximo" value={next} />
      <FormError message={state.error ?? (linkError ? "O link expirou ou já foi usado. Peça um novo." : undefined)} />
      <Field label="E-mail" key={state.values?.email} defaultValue={state.values?.email} name="email" type="email" autoComplete="email" required error={state.fieldErrors?.email} />
      <PasswordField label="Senha" name="password" autoComplete="current-password" required error={state.fieldErrors?.password} />
      <Link href="/recuperar-senha" className="-mt-1 self-end text-[13px] text-accent-text hover:underline">Esqueci minha senha</Link>
      <SubmitButton>Entrar</SubmitButton>
      <p className="text-center text-[14px] text-text-2">
        Ainda não tem conta?{" "}
        <Link href={`/criar-conta${next !== "/" ? `?proximo=${encodeURIComponent(next)}` : ""}`} className="font-medium text-accent-text hover:underline">Criar conta</Link>
      </p>
    </form>
  );
}
