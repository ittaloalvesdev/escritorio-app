import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { fetchDataJud } from "@/lib/utils/datajud";
import type { Result } from "@/modules/shared";

export type SyncOut = { added: number; status: string };

export async function syncOne(supabase: Awaited<ReturnType<typeof createClient>>, k: { id: string; office_id: string; number: string | null }): Promise<Result<SyncOut>> {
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

