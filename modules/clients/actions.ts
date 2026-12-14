"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { UFS, isValidCNPJ, isValidCPF, onlyDigits } from "@/lib/utils/br";
import { db, dbError, opt, zErrors, type Result } from "@/modules/shared";

const ClientInput = z
  .object({
    id: z.string().uuid().optional().nullable(),
    officeId: z.string().uuid(),
    kind: z.enum(["pf", "pj"]),
    name: z.string().trim().min(2, "Digite o nome.").max(160),
    document: opt(z.string().transform(onlyDigits)),
    email: opt(z.string().trim().toLowerCase().email("E-mail inválido.")),
    phone: opt(z.string().transform(onlyDigits).refine((v) => v.length >= 10 && v.length <= 11, "Telefone com DDD.")),
    phone2: opt(z.string().transform(onlyDigits).refine((v) => v.length >= 10 && v.length <= 11, "Telefone com DDD.")),
    birth_date: opt(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.")),
    profession: opt(z.string().trim().max(80)),
    marital_status: opt(z.string().trim().max(40)),
    rg: opt(z.string().trim().max(30)),
    contact_name: opt(z.string().trim().max(120)),
    cep: opt(z.string().transform(onlyDigits).refine((v) => v.length === 8, "CEP com 8 números.")),
    street: opt(z.string().trim().max(160)),
    number: opt(z.string().trim().max(20)),
    complement: opt(z.string().trim().max(80)),
    district: opt(z.string().trim().max(80)),
    city: opt(z.string().trim().max(80)),
    uf: opt(z.enum(UFS)),
    origin: opt(z.string().trim().max(80)),
    notes: opt(z.string().trim().max(5000)),
    lgpd: z.boolean().default(false),
  })
  .superRefine((v, ctx) => {
    if (v.document) {
      const ok = v.kind === "pf" ? isValidCPF(v.document) : isValidCNPJ(v.document);
      if (!ok) ctx.addIssue({ code: "custom", path: ["document"], message: v.kind === "pf" ? "CPF inválido." : "CNPJ inválido." });
    }
  });

export async function saveClient(input: unknown): Promise<Result<{ id: string }>> {
  const p = ClientInput.safeParse(input);
  if (!p.success) return { ok: false, fieldErrors: zErrors(p.error), error: "Confira os campos destacados." };
  const { supabase, user } = await db();
  if (!user) return { ok: false, error: "Sua sessão expirou. Entre de novo." };
  const { id, officeId, lgpd, ...v } = p.data;

  if (id) {
    const { data: before } = await supabase.from("clients").select("lgpd_consent_at").eq("id", id).single();
    const lgpd_consent_at = lgpd ? (before?.lgpd_consent_at ?? new Date().toISOString()) : null;
    const { error } = await supabase.from("clients").update({ ...v, lgpd_consent_at }).eq("id", id).eq("office_id", officeId);
    if (error) return { ok: false, error: dbError(error.message), fieldErrors: error.message.includes("document") ? { document: dbError(error.message) } : undefined };
    revalidatePath("/[escritorio]/clientes", "layout");
    return { ok: true, data: { id } };
  }
  const { data, error } = await supabase
    .from("clients")
    .insert({ ...v, office_id: officeId, lgpd_consent_at: lgpd ? new Date().toISOString() : null })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: dbError(error?.message), fieldErrors: error?.message.includes("document") ? { document: dbError(error.message) } : undefined };
  revalidatePath("/[escritorio]/clientes", "layout");
  return { ok: true, data: { id: data.id } };
}

export async function deleteClient(input: unknown): Promise<Result> {
  const p = z.object({ id: z.string().uuid() }).safeParse(input);
  if (!p.success) return { ok: false };
  const { supabase } = await db();
  const { data, error } = await supabase.from("clients").update({ deleted_at: new Date().toISOString() }).eq("id", p.data.id).select("id");
  if (error || !data?.length) return { ok: false, error: dbError(error?.message ?? "permission") };
  revalidatePath("/[escritorio]/clientes", "layout");
  return { ok: true };
}
