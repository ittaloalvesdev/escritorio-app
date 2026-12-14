"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { syncOne, type SyncOut } from "@/lib/data/datajud-sync";
import type { Result } from "@/modules/shared";

export async function syncCaseDataJud(input: unknown): Promise<Result<SyncOut>> {
  const p = z.object({ caseId: z.string().uuid() }).safeParse(input);
  if (!p.success) return { ok: false, error: "Processo inválido." };
  const supabase = await createClient();
  const { data: k } = await supabase.from("cases").select("id, office_id, number").eq("id", p.data.caseId).is("deleted_at", null).maybeSingle();
  if (!k) return { ok: false, error: "Processo não encontrado." };
  const { data: canWrite } = await supabase.rpc("can_write", { p_office: k.office_id });
  if (canWrite === false) return { ok: false, error: "Seu papel não permite atualizar processos." };
  return syncOne(supabase, k);
}

/** Atualiza os processos ativos com número, os mais antigos primeiro (até 25 por vez). */
export async function syncOfficeDataJud(input: unknown): Promise<Result<{ checked: number; added: number; failed: number; remaining: number }>> {
  const p = z.object({ officeId: z.string().uuid() }).safeParse(input);
  if (!p.success) return { ok: false, error: "Escritório inválido." };
  const supabase = await createClient();
  const { data: canWrite } = await supabase.rpc("can_write", { p_office: p.data.officeId });
  if (!canWrite) return { ok: false, error: "Seu papel não permite atualizar processos." };
  const { data: list, count } = await supabase.from("cases").select("id, office_id, number", { count: "exact" })
    .eq("office_id", p.data.officeId).eq("status", "ativo").is("deleted_at", null).not("number", "is", null)
    .order("datajud_synced_at", { ascending: true, nullsFirst: true }).limit(25);
  let added = 0, failed = 0;
  const items = list ?? [];
  for (let i = 0; i < items.length; i += 4) {
    const out = await Promise.all(items.slice(i, i + 4).map((k) => syncOne(supabase, k)));
    for (const o of out) { if (o.ok) added += o.data?.added ?? 0; else failed++; }
  }
  return { ok: true, data: { checked: items.length, added, failed, remaining: Math.max(0, (count ?? 0) - items.length) } };
}
