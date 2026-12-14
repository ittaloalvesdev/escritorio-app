"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { fetchDataJud } from "@/lib/utils/datajud";
import type { Result } from "@/modules/shared";

type SyncOut = { added: number; status: string };

async function syncOne(supabase: Awaited<ReturnType<typeof createClient>>, k: { id: string; office_id: string; number: string | null }): Promise<Result<SyncOut>> {
  if (!k.number) return { ok: false, error: "Cadastre o número CNJ do processo para buscar os andamentos." };
  const r = await fetchDataJud(k.number);
  if (!r.ok) return { ok: false, error: r.error };
  const now = new Date().toISOString();
  if (!r.found) {
    const status = "Não encontrado no DataJud (pode estar em segredo de justiça ou ainda não ter sido enviado pelo tribunal).";
    await supabase.from("cases").update({ datajud_synced_at: now, datajud_status: status.slice(0, 200) }).eq("id", k.id);
    return { ok: true, data: { added: 0, status } };
  }
  let added = 0;
  const rows = r.movements.map((m) => ({ office_id: k.office_id, case_id: k.id, happened_on: m.date, description: m.text.length >= 2 ? m.text : `${m.text}.`, source: "datajud", external_key: m.key }));
  for (let i = 0; i < rows.length; i += 200) {
    const { data, error } = await supabase.from("case_updates").upsert(rows.slice(i, i + 200), { onConflict: "case_id,external_key", ignoreDuplicates: true }).select("id");
    if (error) return { ok: false, error: "Não foi possível gravar os andamentos." };
    added += data?.length ?? 0;
  }
  await supabase.from("cases").update({ datajud_synced_at: now, datajud_status: r.summary || "Encontrado" }).eq("id", k.id);
  return { ok: true, data: { added, status: r.summary } };
}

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
