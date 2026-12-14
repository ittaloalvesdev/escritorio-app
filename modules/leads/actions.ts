"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { onlyDigits } from "@/lib/utils/br";
import { db, dbError, opt, zErrors, type Result } from "@/modules/shared";

const refresh = () => revalidatePath("/[escritorio]", "layout");

const LeadInput = z.object({
  id: z.string().uuid().optional().nullable(),
  officeId: z.string().uuid(),
  name: z.string().trim().min(2, "Digite o nome.").max(160),
  phone: opt(z.string().transform(onlyDigits).refine((v) => v.length >= 10 && v.length <= 11, "Telefone com DDD.")),
  email: opt(z.string().trim().toLowerCase().email("E-mail inválido.")),
  channel: z.enum(["whatsapp", "telefone", "presencial", "instagram", "indicacao", "site", "outro"]),
  subject: opt(z.string().trim().max(300)),
  status: z.enum(["novo", "em_contato", "proposta", "convertido", "perdido"]),
  assignee_id: opt(z.string().uuid()),
  notes: opt(z.string().trim().max(5000)),
});

export async function saveLead(input: unknown): Promise<Result<{ id: string }>> {
  const p = LeadInput.safeParse(input);
  if (!p.success) return { ok: false, fieldErrors: zErrors(p.error), error: "Confira os campos destacados." };
  const { id, officeId, ...v } = p.data;
  const { supabase } = await db();
  const q = id
    ? supabase.from("leads").update(v).eq("id", id).eq("office_id", officeId).select("id").single()
    : supabase.from("leads").insert({ ...v, office_id: officeId }).select("id").single();
  const { data, error } = await q;
  if (error || !data) return { ok: false, error: dbError(error?.message ?? "permission") };
  refresh();
  return { ok: true, data: { id: data.id } };
}

export async function setLeadStatus(input: unknown): Promise<Result> {
  const p = z.object({ id: z.string().uuid(), status: z.enum(["novo", "em_contato", "proposta", "convertido", "perdido"]) }).safeParse(input);
  if (!p.success) return { ok: false };
  const { supabase } = await db();
  const { data, error } = await supabase.from("leads").update({ status: p.data.status }).eq("id", p.data.id).select("id");
  if (error || !data?.length) return { ok: false, error: dbError(error?.message ?? "permission") };
  refresh();
  return { ok: true };
}

/** Transforma o contato em cliente (com os dados já informados). */
export async function convertLead(input: unknown): Promise<Result<{ clientId: string }>> {
  const p = z.object({ id: z.string().uuid() }).safeParse(input);
  if (!p.success) return { ok: false };
  const { supabase } = await db();
  const { data: lead } = await supabase.from("leads").select("*").eq("id", p.data.id).single();
  if (!lead) return { ok: false, error: "Contato não encontrado." };
  if (lead.client_id) return { ok: true, data: { clientId: lead.client_id } };
  const { data: client, error } = await supabase
    .from("clients")
    .insert({ office_id: lead.office_id, name: lead.name, phone: lead.phone, email: lead.email, origin: lead.channel, notes: lead.subject })
    .select("id")
    .single();
  if (error || !client) return { ok: false, error: dbError(error?.message ?? "permission") };
  await supabase.from("leads").update({ status: "convertido", client_id: client.id }).eq("id", lead.id);
  refresh();
  return { ok: true, data: { clientId: client.id } };
}

export async function deleteLead(input: unknown): Promise<Result> {
  const p = z.object({ id: z.string().uuid() }).safeParse(input);
  if (!p.success) return { ok: false };
  const { supabase } = await db();
  const { data, error } = await supabase.from("leads").update({ deleted_at: new Date().toISOString() }).eq("id", p.data.id).select("id");
  if (error || !data?.length) return { ok: false, error: dbError(error?.message ?? "permission") };
  refresh();
  return { ok: true };
}
