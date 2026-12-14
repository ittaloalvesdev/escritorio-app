"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/supabase/env";
import { UFS, isValidCNPJ, isValidCPF, onlyDigits } from "@/lib/utils/br";

export type ActionResult<T = undefined> = { ok: true; data?: T } | { ok: false; error?: string; fieldErrors?: Record<string, string> };

function zErrors(e: z.ZodError) {
  const out: Record<string, string> = {};
  for (const i of e.issues) out[String(i.path[0])] ??= i.message;
  return out;
}

function dbError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("offices_slug_key") || (m.includes("duplicate") && m.includes("slug"))) return "Este endereço já está em uso. Escolha outro.";
  if (m.includes("reservado")) return "Este endereço é reservado. Escolha outro.";
  if (m.includes("limite")) return message;
  if (m.includes("permiss") || m.includes("row-level") || m.includes("42501")) return "Você não tem permissão para esta alteração.";
  return "Não foi possível salvar. Tente de novo.";
}

const opt = (s: z.ZodTypeAny) => z.union([z.literal("").transform(() => null), s]).nullable().optional();
const UF = z.enum(UFS, { message: "Escolha a UF." });

async function session() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return { supabase, user: data.user };
}

// ---------- Passo 2: dados pessoais ---------------------------------
const Personal = z.object({
  full_name: z.string().trim().min(3, "Digite seu nome completo.").max(120),
  preferred_name: opt(z.string().trim().max(40)),
  cpf: opt(z.string().transform(onlyDigits).refine(isValidCPF, "CPF inválido.")),
  phone: opt(z.string().transform(onlyDigits).refine((v) => v.length >= 10 && v.length <= 11, "Telefone com DDD, só números.")),
});

export async function savePersonal(input: unknown): Promise<ActionResult> {
  const p = Personal.safeParse(input);
  if (!p.success) return { ok: false, fieldErrors: zErrors(p.error) };
  const { supabase, user } = await session();
  if (!user) return { ok: false, error: "Sua sessão expirou. Entre de novo." };
  const { error } = await supabase.from("profiles").update(p.data).eq("id", user.id);
  return error ? { ok: false, error: dbError(error.message) } : { ok: true };
}

// ---------- Passo 3: dados profissionais ----------------------------
const Professional = z
  .object({
    oab_status: z.enum(["inscrito", "estagiario", "em_andamento", "nao_se_aplica"], { message: "Escolha uma opção." }),
    oab_number: opt(z.string().trim().toUpperCase().regex(/^\d{1,7}[A-Z]?$/, "Só os números da inscrição (ex.: 12345 ou 12345E).")),
    oab_uf: opt(UF),
  })
  .superRefine((v, ctx) => {
    if (v.oab_status === "inscrito" || v.oab_status === "estagiario") {
      if (!v.oab_number) ctx.addIssue({ code: "custom", path: ["oab_number"], message: "Informe o número da inscrição." });
      if (!v.oab_uf) ctx.addIssue({ code: "custom", path: ["oab_uf"], message: "Informe a seccional." });
    }
  })
  .transform((v) =>
    v.oab_status === "inscrito" || v.oab_status === "estagiario" ? v : { ...v, oab_number: null, oab_uf: null },
  );

export async function saveProfessional(input: unknown): Promise<ActionResult> {
  const p = Professional.safeParse(input);
  if (!p.success) return { ok: false, fieldErrors: zErrors(p.error) };
  const { supabase, user } = await session();
  if (!user) return { ok: false, error: "Sua sessão expirou. Entre de novo." };
  const { error } = await supabase.from("profiles").update(p.data).eq("id", user.id);
  return error ? { ok: false, error: dbError(error.message) } : { ok: true };
}

// ---------- Passo 4: escritório -------------------------------------
const OfficeData = z.object({
  id: z.string().uuid().optional().nullable(),
  name: z.string().trim().min(2, "Digite o nome do escritório.").max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$/, "Use de 3 a 48 letras minúsculas, números e hífens."),
  tagline: opt(z.string().trim().max(120)),
  cnpj: opt(z.string().transform(onlyDigits).refine(isValidCNPJ, "CNPJ inválido.")),
  email: opt(z.string().trim().toLowerCase().email("E-mail inválido.")),
  phone: opt(z.string().transform(onlyDigits).refine((v) => v.length >= 10 && v.length <= 11, "Telefone com DDD.")),
  city: opt(z.string().trim().max(80)),
  uf: opt(UF),
});

export async function saveOffice(input: unknown): Promise<ActionResult<{ id: string; slug: string }>> {
  const p = OfficeData.safeParse(input);
  if (!p.success) return { ok: false, fieldErrors: zErrors(p.error) };
  const { supabase, user } = await session();
  if (!user) return { ok: false, error: "Sua sessão expirou. Entre de novo." };
  const { id, ...v } = p.data;

  if (id) {
    // slug fica fixo depois de criado: muda os links que já foram compartilhados
    const { slug: _slug, ...rest } = v;
    void _slug;
    const { data, error } = await supabase.from("offices").update(rest).eq("id", id).select("id, slug").single();
    if (error || !data) return { ok: false, error: dbError(error?.message ?? "") };
    revalidatePath(`/${data.slug}`, "layout");
    return { ok: true, data };
  }

  const { data: newId, error } = await supabase.rpc("create_office", {
    p_name: v.name,
    p_slug: v.slug,
    p_tagline: v.tagline ?? null,
    p_cnpj: v.cnpj ?? null,
    p_email: v.email ?? null,
    p_phone: v.phone ?? null,
    p_city: v.city ?? null,
    p_uf: v.uf ?? null,
  });
  if (error) {
    const msg = dbError(error.message);
    return msg.includes("endereço") ? { ok: false, fieldErrors: { slug: msg } } : { ok: false, error: msg };
  }
  return { ok: true, data: { id: newId as string, slug: v.slug } };
}

// ---------- Passo 5: logotipo ---------------------------------------
export async function setOfficeLogo(input: unknown): Promise<ActionResult> {
  const p = z
    .object({ officeId: z.string().uuid(), kind: z.enum(["light", "dark", "letterhead"]), path: z.string().nullable() })
    .safeParse(input);
  if (!p.success) return { ok: false, error: "Dados inválidos." };
  const { officeId, kind, path } = p.data;
  if (path && !path.startsWith(`${officeId}/`)) return { ok: false, error: "Arquivo fora da pasta do escritório." };
  const { supabase } = await session();
  const col = kind === "light" ? "logo_path" : kind === "dark" ? "logo_dark_path" : "letterhead_path";
  const { data: before } = await supabase.from("offices").select(col).eq("id", officeId).single();
  const { data, error } = await supabase.from("offices").update({ [col]: path }).eq("id", officeId).select("slug").single();
  if (error || !data) return { ok: false, error: dbError(error?.message ?? "") };
  const old = (before as Record<string, string | null> | null)?.[col];
  if (old && old !== path) await supabase.storage.from("office-assets").remove([old]);
  revalidatePath(`/${data.slug}`, "layout");
  return { ok: true };
}

// ---------- Passo 6 e 7: áreas e preferências -----------------------
export async function saveAreas(input: unknown): Promise<ActionResult> {
  const p = z.object({ officeId: z.string().uuid(), areas: z.array(z.string().max(40)).max(30) }).safeParse(input);
  if (!p.success) return { ok: false, error: "Dados inválidos." };
  const { supabase } = await session();
  const { error } = await supabase.from("offices").update({ practice_areas: p.data.areas }).eq("id", p.data.officeId);
  return error ? { ok: false, error: dbError(error.message) } : { ok: true };
}

export async function savePreferences(input: unknown): Promise<ActionResult> {
  const p = z
    .object({
      officeId: z.string().uuid(),
      preset: z.enum(["padrao", "ardosia", "marinho"]),
      mode: z.enum(["light", "dark", "system"]),
      reminderDays: z.coerce.number().int().min(0).max(30),
    })
    .safeParse(input);
  if (!p.success) return { ok: false, error: "Dados inválidos." };
  const { supabase, user } = await session();
  if (!user) return { ok: false, error: "Sua sessão expirou. Entre de novo." };
  const [a, b] = await Promise.all([
    supabase
      .from("offices")
      .update({ theme_preset: p.data.preset, deadline_reminder_days: p.data.reminderDays })
      .eq("id", p.data.officeId)
      .select("slug")
      .single(),
    supabase.from("profiles").update({ theme_mode: p.data.mode }).eq("id", user.id),
  ]);
  if (a.error || b.error) return { ok: false, error: dbError((a.error ?? b.error)!.message) };
  revalidatePath(`/${a.data.slug}`, "layout");
  return { ok: true };
}

// ---------- Passo 8: convites ---------------------------------------
const Invite = z.object({
  email: z.string().trim().toLowerCase().email("E-mail inválido."),
  role: z.enum(["administrador", "advogado", "estagiario", "financeiro"]),
});

export async function createInvites(input: unknown): Promise<ActionResult<{ email: string; link: string }[]>> {
  const p = z.object({ officeId: z.string().uuid(), invites: z.array(Invite).min(1).max(20) }).safeParse(input);
  if (!p.success) return { ok: false, error: "Confira os e-mails digitados." };
  const { supabase } = await session();
  const out: { email: string; link: string }[] = [];
  for (const inv of p.data.invites) {
    const { data, error } = await supabase.rpc("create_invitation", { p_office: p.data.officeId, p_email: inv.email, p_role: inv.role });
    if (error) return { ok: false, error: dbError(error.message) };
    out.push({ email: inv.email, link: `${await siteUrl()}/convite/${data as string}` });
  }
  return { ok: true, data: out };
}

export async function revokeInvitation(input: unknown): Promise<ActionResult> {
  const p = z.object({ id: z.string().uuid() }).safeParse(input);
  if (!p.success) return { ok: false };
  const { supabase } = await session();
  const { error } = await supabase.from("invitations").delete().eq("id", p.data.id);
  return error ? { ok: false, error: dbError(error.message) } : { ok: true };
}

export async function finishOnboarding(): Promise<ActionResult> {
  const { supabase, user } = await session();
  if (!user) return { ok: false, error: "Sua sessão expirou. Entre de novo." };
  const { error } = await supabase.from("profiles").update({ onboarding_completed_at: new Date().toISOString() }).eq("id", user.id);
  return error ? { ok: false, error: dbError(error.message) } : { ok: true };
}

// ---------- Aceitar convite -----------------------------------------
export async function acceptInvitation(token: string): Promise<ActionResult<{ slug: string }>> {
  if (!/^[a-f0-9]{64}$/.test(token)) return { ok: false, error: "Convite inválido." };
  const { supabase, user } = await session();
  if (!user) return { ok: false, error: "Entre para aceitar o convite." };
  const { data, error } = await supabase.rpc("accept_invitation", { p_token: token });
  if (error) {
    const m = error.message;
    const known = ["expirou", "já foi usado", "outro e-mail", "não encontrado"].some((k) => m.includes(k));
    return { ok: false, error: known ? m : "Não foi possível aceitar o convite." };
  }
  return { ok: true, data: { slug: data as string } };
}
