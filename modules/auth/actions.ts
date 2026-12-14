"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/supabase/env";

/** `values` devolve o que foi digitado (menos senhas): o React limpa o formulário após cada envio. */
export type FormState = { error?: string; fieldErrors?: Record<string, string>; done?: boolean; email?: string; values?: Record<string, string> };

/** Só aceita caminhos internos, para ninguém usar o login como redirecionador. */
function safeNext(v: FormDataEntryValue | null) {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/\\") ? s : "/";
}

function translate(message: string) {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "E-mail ou senha incorretos.";
  if (m.includes("email not confirmed")) return "Confirme seu e-mail antes de entrar. Procure a mensagem na sua caixa de entrada.";
  if (m.includes("already registered") || m.includes("already been registered")) return "Já existe uma conta com este e-mail. Tente entrar.";
  if (m.includes("email address not authorized") || m.includes("error sending"))
    return "Não foi possível enviar o e-mail de confirmação agora. Avise o administrador do sistema.";
  if (m.includes("rate limit") || m.includes("too many")) return "Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.";
  if (m.includes("password") && m.includes("weak")) return "Escolha uma senha mais forte.";
  if (m.includes("same password") || m.includes("different from the old")) return "A nova senha precisa ser diferente da anterior.";
  return "Não foi possível concluir agora. Tente de novo em instantes.";
}

const Email = z.string().trim().toLowerCase().email("Digite um e-mail válido.");
const Password = z.string().min(8, "Use pelo menos 8 caracteres.").max(72, "Use no máximo 72 caracteres.");

function fieldErrors(e: z.ZodError) {
  const out: Record<string, string> = {};
  for (const i of e.issues) out[String(i.path[0])] ??= i.message;
  return out;
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const parsed = z.object({ email: Email, password: z.string().min(1, "Digite sua senha.") }).safeParse({
    email: form.get("email"),
    password: form.get("password"),
  });
  const values = { email: String(form.get("email") ?? "") };
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: translate(error.message), values };
  redirect(safeNext(form.get("proximo")));
}

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const parsed = z
    .object({
      full_name: z.string().trim().min(3, "Digite seu nome completo.").max(120),
      email: Email,
      password: Password,
    })
    .safeParse({ full_name: form.get("full_name"), email: form.get("email"), password: form.get("password") });
  const code = String(form.get("access_code") ?? "").trim().toUpperCase();
  const values = { full_name: String(form.get("full_name") ?? ""), email: String(form.get("email") ?? ""), access_code: code };
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };

  const next = safeNext(form.get("proximo"));
  const invited = next.startsWith("/convite/");
  const supabase = await createClient();
  if (!invited) {
    // Sem convite da equipe, só entra quem tem um código de acesso (cliente do Nosso Jurídico).
    const { data: status } = await supabase.rpc("access_code_status", { p_code: code });
    const msg: Record<string, string> = { invalido: "Código de acesso inválido.", expirado: "Este código de acesso expirou.", esgotado: "Este código de acesso já foi usado." };
    if (status !== "valido") return { fieldErrors: { access_code: code ? msg[status as string] ?? msg.invalido : "Informe o código de acesso que você recebeu." }, values };
  }
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.full_name, ...(code ? { access_code: code } : {}) },
      emailRedirectTo: `${await siteUrl()}/auth/callback?proximo=${encodeURIComponent(next === "/" ? "/onboarding" : next)}`,
    },
  });
  if (error) return { error: translate(error.message), values };
  // Com confirmação de e-mail ligada não há sessão ainda: mostramos o aviso.
  if (!data.session) return { done: true, email: parsed.data.email };
  redirect(next === "/" ? "/onboarding" : next);
}

export async function requestPasswordReset(_: FormState, form: FormData): Promise<FormState> {
  const parsed = z.object({ email: Email }).safeParse({ email: form.get("email") });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values: { email: String(form.get("email") ?? "") } };
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${await siteUrl()}/auth/callback?proximo=/redefinir-senha`,
  });
  // Mesma resposta exista ou não a conta, para não revelar quem é cliente.
  return { done: true, email: parsed.data.email };
}

export async function updatePassword(_: FormState, form: FormData): Promise<FormState> {
  const parsed = z
    .object({ password: Password, confirm: z.string() })
    .refine((v) => v.password === v.confirm, { message: "As senhas não são iguais.", path: ["confirm"] })
    .safeParse({ password: form.get("password"), confirm: form.get("confirm") });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: translate(error.message) };
  redirect("/");
}

/** Libera a criação de escritório com um código de acesso. */
export async function redeemCode(_: FormState, form: FormData): Promise<FormState> {
  const code = String(form.get("access_code") ?? "").trim().toUpperCase();
  if (!/^NJ-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) return { fieldErrors: { access_code: "O código tem o formato NJ-XXXX-XXXX." }, values: { access_code: code } };
  const supabase = await createClient();
  const { error } = await supabase.rpc("redeem_access_code", { p_code: code });
  if (error) return { fieldErrors: { access_code: /[À-ú]/.test(error.message) ? error.message : "Código de acesso inválido." }, values: { access_code: code } };
  redirect("/onboarding");
}
