"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, type Result } from "@/modules/shared";

export async function markBackup(input: unknown): Promise<Result> {
  const p = z.object({ officeId: z.string().uuid() }).safeParse(input);
  if (!p.success) return { ok: false };
  const { supabase } = await db();
  const { error } = await supabase.from("offices").update({ last_backup_at: new Date().toISOString() }).eq("id", p.data.officeId);
  if (error) return { ok: false, error: "Não foi possível registrar o backup." };
  revalidatePath("/[escritorio]", "layout");
  return { ok: true };
}
