"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, type Result } from "@/modules/shared";

const err = (m?: string) => (m && /[À-ú]/.test(m) ? m : "Sem permissão.");

export async function createCodes(input: unknown): Promise<Result<string[]>> {
  const p = z.object({ qty: z.number().int().min(1).max(50), maxUses: z.number().int().min(1).max(1000), days: z.number().int().min(0).max(3650), note: z.string().max(200) }).safeParse(input);
  if (!p.success) return { ok: false, error: "Confira os campos." };
  const { supabase } = await db();
  const { data, error } = await supabase.rpc("admin_create_codes", { p_qty: p.data.qty, p_max_uses: p.data.maxUses, p_days: p.data.days, p_note: p.data.note });
  if (error) return { ok: false, error: err(error.message) };
  revalidatePath("/admin");
  return { ok: true, data: (data ?? []) as string[] };
}

export async function revokeCode(input: unknown): Promise<Result> {
  const p = z.object({ id: z.string().uuid() }).safeParse(input);
  if (!p.success) return { ok: false };
  const { supabase } = await db();
  const { error } = await supabase.rpc("admin_revoke_code", { p_id: p.data.id });
  if (error) return { ok: false, error: err(error.message) };
  revalidatePath("/admin");
  return { ok: true };
}

export async function setSuspended(input: unknown): Promise<Result> {
  const p = z.object({ officeId: z.string().uuid(), suspended: z.boolean() }).safeParse(input);
  if (!p.success) return { ok: false };
  const { supabase } = await db();
  const { error } = await supabase.rpc("admin_set_suspended", { p_office: p.data.officeId, p_suspended: p.data.suspended });
  if (error) return { ok: false, error: err(error.message) };
  revalidatePath("/admin");
  return { ok: true };
}

export async function grantAccess(input: unknown): Promise<Result> {
  const p = z.object({ userId: z.string().uuid() }).safeParse(input);
  if (!p.success) return { ok: false };
  const { supabase } = await db();
  const { error } = await supabase.rpc("admin_grant_access", { p_user: p.data.userId });
  if (error) return { ok: false, error: err(error.message) };
  revalidatePath("/admin");
  return { ok: true };
}
