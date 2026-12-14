"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, type Result } from "@/modules/shared";

const Margins = z.object({ top: z.number().min(0.5).max(12), right: z.number().min(0.5).max(8), bottom: z.number().min(0.5).max(12), left: z.number().min(0.5).max(8) });
const Input = z.object({ scope: z.enum(["me", "office"]), officeId: z.string().uuid(), path: z.string().max(300).nullable(), margins: Margins.nullable() });

/** Grava (ou remove) o papel timbrado pessoal ou do escritório. */
export async function saveLetterhead(input: unknown): Promise<Result> {
  const p = Input.safeParse(input);
  if (!p.success) return { ok: false, error: "Confira as margens (em centímetros)." };
  const { scope, officeId, path, margins } = p.data;
  const { supabase, user } = await db();
  if (!user) return { ok: false, error: "Entre novamente." };
  const bucket = scope === "me" ? "user-assets" : "office-assets";
  const owner = scope === "me" ? user.id : officeId;
  if (path && path !== "__keep__" && !path.startsWith(`${owner}/`)) return { ok: false, error: "Arquivo fora da pasta certa." };
  const table = scope === "me" ? "profiles" : "offices";
  const id = scope === "me" ? user.id : officeId;
  const { data: before } = await supabase.from(table).select("letterhead_path").eq("id", id).maybeSingle();
  const keep = path === "__keep__";
  const patch = keep ? { letterhead_margins: margins } : { letterhead_path: path, letterhead_margins: path ? margins : null };
  const { data, error } = await supabase.from(table).update(patch).eq("id", id).select("id");
  if (error || !data?.length) return { ok: false, error: "Você não tem permissão para alterar este timbrado." };
  const old = (before as { letterhead_path: string | null } | null)?.letterhead_path;
  if (!keep && old && old !== path) await supabase.storage.from(bucket).remove([old]);
  revalidatePath("/[escritorio]/configuracoes", "page");
  return { ok: true };
}
