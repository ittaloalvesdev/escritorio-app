"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, dbError, type Result } from "@/modules/shared";

/** Registra no banco um arquivo que o navegador acabou de enviar ao Storage. */
export async function registerDocument(input: unknown): Promise<Result<{ id: string }>> {
  const p = z
    .object({
      officeId: z.string().uuid(),
      clientId: z.string().uuid().nullable().optional(),
      caseId: z.string().uuid().nullable().optional(),
      name: z.string().trim().min(1).max(200),
      path: z.string().min(10).max(400),
      size: z.number().int().nonnegative(),
      mime: z.string().max(120).nullable().optional(),
    })
    .safeParse(input);
  if (!p.success) return { ok: false, error: "Dados do arquivo inválidos." };
  const v = p.data;
  if (!v.path.startsWith(`${v.officeId}/`)) return { ok: false, error: "Arquivo fora da pasta do escritório." };
  const { supabase } = await db();
  const { data, error } = await supabase
    .from("documents")
    .insert({ office_id: v.officeId, client_id: v.clientId ?? null, case_id: v.caseId ?? null, name: v.name, storage_path: v.path, size_bytes: v.size, mime_type: v.mime ?? null })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: dbError(error?.message) };
  revalidatePath("/[escritorio]", "layout");
  return { ok: true, data: { id: data.id } };
}

/** Link temporário (1 minuto) para baixar ou abrir um documento. */
export async function documentUrl(input: unknown): Promise<Result<{ url: string }>> {
  const p = z.object({ id: z.string().uuid(), download: z.boolean().default(false) }).safeParse(input);
  if (!p.success) return { ok: false };
  const { supabase } = await db();
  const { data: doc } = await supabase.from("documents").select("name, storage_path").eq("id", p.data.id).is("deleted_at", null).maybeSingle();
  if (!doc) return { ok: false, error: "Documento não encontrado." };
  const { data, error } = await supabase.storage
    .from("office-files")
    .createSignedUrl(doc.storage_path, 60, p.data.download ? { download: doc.name } : undefined);
  if (error || !data) return { ok: false, error: "Não foi possível abrir o arquivo." };
  return { ok: true, data: { url: data.signedUrl } };
}

export async function deleteDocument(input: unknown): Promise<Result> {
  const p = z.object({ id: z.string().uuid() }).safeParse(input);
  if (!p.success) return { ok: false };
  const { supabase } = await db();
  const { data, error } = await supabase.from("documents").update({ deleted_at: new Date().toISOString() }).eq("id", p.data.id).select("id");
  if (error || !data?.length) return { ok: false, error: dbError(error?.message ?? "permission") };
  revalidatePath("/[escritorio]", "layout");
  return { ok: true };
}
