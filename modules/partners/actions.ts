"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, type Result } from "@/modules/shared";
import { siteUrl } from "@/lib/supabase/env";

const err = (m?: string) => (m && /[À-ú]/.test(m) ? m : "Não foi possível concluir. Tente de novo.");

export async function invitePartner(input: unknown): Promise<Result<{ link: string }>> {
  const p = z.object({ officeId: z.string().uuid(), email: z.string().trim().email(), note: z.string().max(500).optional() }).safeParse(input);
  if (!p.success) return { ok: false, error: "Digite um e-mail válido." };
  const { supabase } = await db();
  const { data, error } = await supabase.rpc("create_partnership_invite", { p_office: p.data.officeId, p_email: p.data.email, p_note: p.data.note ?? null });
  if (error || !data) return { ok: false, error: err(error?.message) };
  revalidatePath("/[escritorio]/parcerias", "page");
  return { ok: true, data: { link: `${await siteUrl()}/parceria/${data}` } };
}

export async function acceptPartner(input: unknown): Promise<Result<{ slug: string }>> {
  const p = z.object({ token: z.string().regex(/^[a-f0-9]{64}$/), officeId: z.string().uuid() }).safeParse(input);
  if (!p.success) return { ok: false, error: "Convite inválido." };
  const { supabase } = await db();
  const { error } = await supabase.rpc("accept_partnership", { p_token: p.data.token, p_office: p.data.officeId });
  if (error) return { ok: false, error: err(error.message) };
  const { data: o } = await supabase.from("offices").select("slug").eq("id", p.data.officeId).single();
  return { ok: true, data: { slug: o?.slug as string } };
}

export async function endPartner(input: unknown): Promise<Result> {
  const p = z.object({ id: z.string().uuid() }).safeParse(input);
  if (!p.success) return { ok: false };
  const { supabase } = await db();
  const { error } = await supabase.rpc("end_partnership", { p_id: p.data.id });
  if (error) return { ok: false, error: err(error.message) };
  revalidatePath("/[escritorio]", "layout");
  return { ok: true };
}

export async function shareCase(input: unknown): Promise<Result> {
  const p = z.object({ caseId: z.string().uuid(), partnershipId: z.string().uuid(), fee: z.number().min(0).max(100).nullable(), docs: z.boolean() }).safeParse(input);
  if (!p.success) return { ok: false, error: "Confira o percentual (0 a 100)." };
  const { supabase } = await db();
  const { error } = await supabase.rpc("share_case", { p_case: p.data.caseId, p_partnership: p.data.partnershipId, p_fee: p.data.fee, p_docs: p.data.docs });
  if (error) return { ok: false, error: err(error.message) };
  revalidatePath("/[escritorio]", "layout");
  return { ok: true };
}

export async function unshareCase(input: unknown): Promise<Result> {
  const p = z.object({ shareId: z.string().uuid() }).safeParse(input);
  if (!p.success) return { ok: false };
  const { supabase } = await db();
  const { error } = await supabase.rpc("unshare_case", { p_share: p.data.shareId });
  if (error) return { ok: false, error: err(error.message) };
  revalidatePath("/[escritorio]", "layout");
  return { ok: true };
}

export type PartnerComment = { id: string; author_id: string; author_name: string; author_office_name: string; body: string; created_at: string };

export async function addPartnerComment(input: unknown): Promise<Result<PartnerComment>> {
  const p = z.object({ caseId: z.string().uuid(), officeId: z.string().uuid(), body: z.string().trim().min(1).max(4000) }).safeParse(input);
  if (!p.success) return { ok: false, error: "Escreva o comentário." };
  const { supabase, user } = await db();
  if (!user) return { ok: false };
  const [{ data: me }, { data: office }] = await Promise.all([
    supabase.from("profiles").select("full_name").eq("id", user.id).single(),
    supabase.from("offices").select("name").eq("id", p.data.officeId).single(),
  ]);
  const { data, error } = await supabase.from("partner_comments").insert({
    case_id: p.data.caseId, body: p.data.body, author_name: (me?.full_name || user.email || "Sem nome").slice(0, 120), author_office_name: (office?.name ?? "").slice(0, 120),
  }).select("id, author_id, author_name, author_office_name, body, created_at").single();
  if (error || !data) return { ok: false, error: "Não foi possível comentar." };
  return { ok: true, data: data as PartnerComment };
}
