"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isValidCNPJ, isValidCPF, onlyDigits } from "@/lib/utils/br";
import { isValidCNJ } from "@/lib/utils/format";
import { db, dbError, opt, zErrors, type Result } from "@/modules/shared";

const CaseInput = z.object({
  id: z.string().uuid().optional().nullable(),
  officeId: z.string().uuid(),
  client_id: z.string().uuid({ message: "Escolha o cliente." }),
  title: z.string().trim().min(2, "Dê um nome ao processo.").max(200),
  number: opt(z.string().transform(onlyDigits).refine(isValidCNJ, "Número CNJ inválido. Confira os dígitos.")),
  court: opt(z.string().trim().max(80)),
  court_unit: opt(z.string().trim().max(160)),
  area: opt(z.string().trim().max(40)),
  action_class: opt(z.string().trim().max(160)),
  side: opt(z.enum(["ativo", "passivo", "terceiro", "interessado"])),
  opposing_party: opt(z.string().trim().max(200)),
  value_cents: z.number().int().nonnegative().nullable().optional(),
  status: z.enum(["ativo", "suspenso", "arquivado", "encerrado"]),
  started_on: opt(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.")),
  responsible_id: opt(z.string().uuid()),
  notes: opt(z.string().trim().max(5000)),
});

export async function saveCase(input: unknown): Promise<Result<{ id: string }>> {
  const p = CaseInput.safeParse(input);
  if (!p.success) return { ok: false, fieldErrors: zErrors(p.error), error: "Confira os campos destacados." };
  const { supabase, user } = await db();
  if (!user) return { ok: false, error: "Sua sessão expirou. Entre de novo." };
  const { id, officeId, ...v } = p.data;
  const q = id
    ? supabase.from("cases").update(v).eq("id", id).eq("office_id", officeId).select("id").single()
    : supabase.from("cases").insert({ ...v, office_id: officeId }).select("id").single();
  const { data, error } = await q;
  if (error || !data) {
    const msg = dbError(error?.message);
    return { ok: false, error: msg, fieldErrors: error?.message.includes("number") ? { number: msg } : undefined };
  }
  revalidatePath("/[escritorio]/processos", "layout");
  return { ok: true, data: { id: data.id } };
}

export async function deleteCase(input: unknown): Promise<Result> {
  const p = z.object({ id: z.string().uuid() }).safeParse(input);
  if (!p.success) return { ok: false };
  const { supabase } = await db();
  const { data, error } = await supabase.from("cases").update({ deleted_at: new Date().toISOString() }).eq("id", p.data.id).select("id");
  if (error || !data?.length) return { ok: false, error: dbError(error?.message ?? "permission") };
  revalidatePath("/[escritorio]/processos", "layout");
  return { ok: true };
}

export async function addCaseUpdate(input: unknown): Promise<Result> {
  const p = z
    .object({
      officeId: z.string().uuid(),
      caseId: z.string().uuid(),
      happened_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida."),
      description: z.string().trim().min(2, "Descreva o andamento.").max(5000),
    })
    .safeParse(input);
  if (!p.success) return { ok: false, fieldErrors: zErrors(p.error) };
  const { supabase } = await db();
  const { error } = await supabase.from("case_updates").insert({
    office_id: p.data.officeId, case_id: p.data.caseId, happened_on: p.data.happened_on, description: p.data.description,
  });
  if (error) return { ok: false, error: dbError(error.message) };
  revalidatePath("/[escritorio]/processos", "layout");
  return { ok: true };
}

export async function deleteCaseUpdate(input: unknown): Promise<Result> {
  const p = z.object({ id: z.string().uuid() }).safeParse(input);
  if (!p.success) return { ok: false };
  const { supabase } = await db();
  const { data, error } = await supabase.from("case_updates").delete().eq("id", p.data.id).select("id");
  if (error || !data?.length) return { ok: false, error: dbError(error?.message ?? "permission") };
  revalidatePath("/[escritorio]/processos", "layout");
  return { ok: true };
}

export async function addParty(input: unknown): Promise<Result> {
  const p = z
    .object({
      officeId: z.string().uuid(),
      caseId: z.string().uuid(),
      name: z.string().trim().min(2, "Digite o nome.").max(160),
      role: z.enum(["autor", "reu", "terceiro", "outro"]),
      document: opt(z.string().transform(onlyDigits).refine((d) => (d.length === 11 ? isValidCPF(d) : d.length === 14 && isValidCNPJ(d)), "CPF ou CNPJ inválido.")),
      lawyer: opt(z.string().trim().max(160)),
    })
    .safeParse(input);
  if (!p.success) return { ok: false, fieldErrors: zErrors(p.error) };
  const { supabase } = await db();
  const { officeId, caseId, ...v } = p.data;
  const { error } = await supabase.from("case_parties").insert({ ...v, office_id: officeId, case_id: caseId });
  if (error) return { ok: false, error: dbError(error.message) };
  revalidatePath("/[escritorio]/processos", "layout");
  return { ok: true };
}

export async function removeParty(input: unknown): Promise<Result> {
  const p = z.object({ id: z.string().uuid() }).safeParse(input);
  if (!p.success) return { ok: false };
  const { supabase } = await db();
  const { data, error } = await supabase.from("case_parties").delete().eq("id", p.data.id).select("id");
  if (error || !data?.length) return { ok: false, error: dbError(error?.message ?? "permission") };
  revalidatePath("/[escritorio]/processos", "layout");
  return { ok: true };
}
