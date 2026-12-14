import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export type Result<T = undefined> = { ok: true; data?: T } | { ok: false; error?: string; fieldErrors?: Record<string, string> };

export function zErrors(e: z.ZodError) {
  const out: Record<string, string> = {};
  for (const i of e.issues) out[String(i.path[0])] ??= i.message;
  return out;
}

export function dbError(message = ""): string {
  const m = message.toLowerCase();
  if (m.includes("clients_document_uniq")) return "Já existe um cliente com este CPF/CNPJ.";
  if (m.includes("cases_number_uniq")) return "Já existe um processo com este número.";
  if (m.includes("seu papel") || m.includes("row-level") || m.includes("permission") || m.includes("42501"))
    return "Seu papel no escritório não permite esta ação.";
  return "Não foi possível salvar. Tente de novo.";
}

/** Texto opcional: "" vira null. */
export const opt = <T extends z.ZodTypeAny>(s: T) => z.union([z.literal("").transform(() => null), s]).nullable().optional();

export async function db() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return { supabase, user: data.user };
}
