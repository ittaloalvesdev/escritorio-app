"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, type Result } from "@/modules/shared";
import { fetchDjen, type DjenItem, type DjenParty } from "@/lib/utils/djen";
import { syncOne } from "@/lib/data/datajud-sync";

export type FoundCase = {
  number: string; tribunal: string; cls: string | null; organ: string | null; parties: DjenParty[];
  lastDate: string; publications: number; existingCaseId: string | null;
};

const period = (days: number) => {
  const to = new Date();
  const from = new Date(Date.now() - days * 86400000);
  const f = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "America/Fortaleza" });
  return { from: f(from), to: f(to) };
};
const oabSchema = z.object({ officeId: z.string().uuid(), oab: z.string().trim().regex(/^\d{1,7}[A-Za-z]?$/, "OAB inválida"), uf: z.string().trim().length(2), days: z.number().int().min(7).max(365) });

function group(items: DjenItem[]) {
  const map = new Map<string, FoundCase & { items: DjenItem[] }>();
  for (const it of items) {
    const g = map.get(it.number) ?? { number: it.number, tribunal: it.tribunal, cls: it.cls, organ: it.organ, parties: [], lastDate: it.date, publications: 0, existingCaseId: null, items: [] };
    g.publications++; g.items.push(it);
    if (it.date > g.lastDate) g.lastDate = it.date;
    g.cls ??= it.cls; g.organ ??= it.organ;
    for (const p of it.parties) if (!g.parties.some((x) => x.name.toLowerCase() === p.name.toLowerCase())) g.parties.push(p);
    map.set(it.number, g);
  }
  return map;
}

/** Busca no DJEN as publicações da OAB e agrupa por processo. */
export async function searchDjen(input: unknown): Promise<Result<{ cases: FoundCase[]; truncated: boolean }>> {
  const p = oabSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "Confira o número e a UF da OAB." };
  const { officeId, oab, uf, days } = p.data;
  const { supabase } = await db();
  const { data: member } = await supabase.rpc("can_write", { p_office: officeId });
  if (!member) return { ok: false, error: "Seu papel não permite importar processos." };
  const { from, to } = period(days);
  const r = await fetchDjen(oab.toUpperCase(), uf.toUpperCase(), from, to);
  if (!r.ok) return { ok: false, error: r.error };
  const groups = [...group(r.items).values()];
  const numbers = groups.map((g) => g.number);
  const existing = new Map<string, string>();
  for (let i = 0; i < numbers.length; i += 200) {
    const { data } = await supabase.from("cases").select("id, number").eq("office_id", officeId).is("deleted_at", null).in("number", numbers.slice(i, i + 200));
    for (const c of data ?? []) existing.set(c.number as string, c.id as string);
  }
  const cases = groups
    .map(({ items: _items, ...g }) => ({ ...g, existingCaseId: existing.get(g.number) ?? null }))
    .sort((a, b) => (a.lastDate < b.lastDate ? 1 : -1));
  return { ok: true, data: { cases, truncated: r.truncated } };
}

async function addPublications(supabase: Awaited<ReturnType<typeof db>>["supabase"], officeId: string, caseId: string, items: DjenItem[]) {
  if (!items.length) return 0;
  const rows = items.map((it) => ({
    office_id: officeId, case_id: caseId, happened_on: it.date, source: "djen", external_key: `djen:${it.id}`.slice(0, 300),
    description: `${it.type ?? "Publicação"} no DJEN${it.organ ? ` · ${it.organ}` : ""}\n${it.text || "(sem texto)"}`.slice(0, 5000),
  }));
  const { data } = await supabase.from("case_updates").upsert(rows, { onConflict: "case_id,external_key", ignoreDuplicates: true }).select("id");
  return data?.length ?? 0;
}

const importSchema = oabSchema.extend({
  picks: z.array(z.object({ number: z.string().regex(/^\d{20}$/), clientName: z.string().trim().min(2).max(160), title: z.string().trim().min(2).max(200) })).min(1).max(30),
});

/** Cria clientes e processos escolhidos, grava as publicações e puxa os andamentos do DataJud. */
export async function importDjen(input: unknown): Promise<Result<{ cases: number; clients: number; updates: number }>> {
  const p = importSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "Escolha de 1 a 30 processos e o cliente de cada um." };
  const { officeId, oab, uf, days, picks } = p.data;
  const { supabase } = await db();
  const { from, to } = period(days);
  const r = await fetchDjen(oab.toUpperCase(), uf.toUpperCase(), from, to);
  if (!r.ok) return { ok: false, error: r.error };
  const groups = group(r.items);
  let nCases = 0, nClients = 0, nUpdates = 0;
  for (const pick of picks) {
    const g = groups.get(pick.number);
    const { data: existingCase } = await supabase.from("cases").select("id, office_id, number").eq("office_id", officeId).eq("number", pick.number).is("deleted_at", null).maybeSingle();
    let caseRow = existingCase;
    if (!caseRow) {
      const { data: found } = await supabase.from("clients").select("id").eq("office_id", officeId).is("deleted_at", null).ilike("name", pick.clientName.replace(/[%_]/g, "")).limit(1).maybeSingle();
      let clientId = found?.id as string | undefined;
      if (!clientId) {
        const { data: c, error } = await supabase.from("clients").insert({ office_id: officeId, name: pick.clientName, origin: "Importado do DJEN" }).select("id").single();
        if (error || !c) return { ok: false, error: `Não foi possível criar o cliente ${pick.clientName}.` };
        clientId = c.id; nClients++;
      }
      const { data: k, error } = await supabase.from("cases").insert({
        office_id: officeId, client_id: clientId, title: pick.title, number: pick.number, court: g?.organ?.slice(0, 160) ?? null, status: "ativo",
      }).select("id, office_id, number").single();
      if (error || !k) return { ok: false, error: `Não foi possível criar o processo ${pick.number}.` };
      caseRow = k; nCases++;
    }
    nUpdates += await addPublications(supabase, officeId, caseRow.id as string, g?.items ?? []);
    const s = await syncOne(supabase, caseRow as { id: string; office_id: string; number: string | null });
    if (s.ok) nUpdates += s.data?.added ?? 0;
  }
  revalidatePath("/[escritorio]", "layout");
  return { ok: true, data: { cases: nCases, clients: nClients, updates: nUpdates } };
}

/** Publicações recentes de todos os advogados do escritório, gravadas nos processos já cadastrados. */
export async function pullPublications(input: unknown): Promise<Result<{ added: number; lawyers: number; errors: string[] }>> {
  const p = z.object({ officeId: z.string().uuid(), days: z.number().int().min(1).max(60).default(15) }).safeParse(input);
  if (!p.success) return { ok: false };
  const { officeId, days } = p.data;
  const { supabase } = await db();
  const { data: members } = await supabase.from("office_members").select("profiles!office_members_profile_fk(oab_number, oab_uf, oab_status)").eq("office_id", officeId).eq("active", true);
  const oabs = (members ?? []).flatMap((m) => {
    const pr = (m as unknown as { profiles: { oab_number: string | null; oab_uf: string | null; oab_status: string | null } | null }).profiles;
    return pr?.oab_number && pr.oab_uf && pr.oab_status === "inscrito" ? [{ oab: pr.oab_number, uf: pr.oab_uf }] : [];
  });
  const { from, to } = period(days);
  let added = 0;
  const errors: string[] = [];
  for (const o of oabs) {
    const r = await fetchDjen(o.oab, o.uf, from, to);
    if (!r.ok) { errors.push(r.error); continue; }
    const groups = group(r.items);
    const numbers = [...groups.keys()];
    if (!numbers.length) continue;
    const { data: cases } = await supabase.from("cases").select("id, number").eq("office_id", officeId).is("deleted_at", null).in("number", numbers.slice(0, 500));
    for (const c of cases ?? []) added += await addPublications(supabase, officeId, c.id as string, groups.get(c.number as string)?.items ?? []);
  }
  return { ok: true, data: { added, lawyers: oabs.length, errors: [...new Set(errors)] } };
}
