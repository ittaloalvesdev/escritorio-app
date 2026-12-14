"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, type Result } from "@/modules/shared";

/** Muda o papel de alguém ou desativa o acesso (o banco protege o titular). */
export async function updateMember(input: unknown): Promise<Result> {
  const p = z
    .object({
      officeId: z.string().uuid(),
      userId: z.string().uuid(),
      role: z.enum(["titular", "administrador", "advogado", "estagiario", "financeiro"]).optional(),
      active: z.boolean().optional(),
    })
    .safeParse(input);
  if (!p.success) return { ok: false, error: "Dados inválidos." };
  const { officeId, userId, ...patch } = p.data;
  const { supabase, user } = await db();
  if (user?.id === userId && patch.active === false) return { ok: false, error: "Você não pode desativar o próprio acesso." };
  const { data, error } = await supabase.from("office_members").update(patch).eq("office_id", officeId).eq("user_id", userId).select("user_id");
  if (error) {
    const m = error.message;
    return { ok: false, error: m.includes("titular") ? m : "Seu papel não permite esta alteração." };
  }
  if (!data?.length) return { ok: false, error: "Seu papel não permite esta alteração." };
  revalidatePath("/[escritorio]", "layout");
  return { ok: true };
}
