"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, type Result } from "@/modules/shared";
import { BUILTIN_LETTERHEADS } from "@/lib/docs/builtin-letterheads";
import { buildText, parse, TEMPLATES, type DocData, type TemplateKey } from "@/lib/docs/templates";
import { renderDocx, renderPdf, type Letterhead } from "@/lib/docs/render";
import { moneyFull } from "@/lib/docs/extenso";
import { formatCNJ } from "@/lib/utils/format";

const KEYS = TEMPLATES.map((t) => t.key) as [TemplateKey, ...TemplateKey[]];
const base = z.object({
  officeId: z.string().uuid(),
  template: z.enum(KEYS),
  clientId: z.string().uuid(),
  caseId: z.string().uuid().nullable().optional(),
  contractId: z.string().uuid().nullable().optional(),
});

/** Preenche o modelo com os dados do cliente, do processo, do contrato e do advogado. */
export async function draftDocument(input: unknown): Promise<Result<{ text: string; missing: number }>> {
  const p = base.extend({ lawyerId: z.string().uuid(), object: z.string().max(3000).default("") }).safeParse(input);
  if (!p.success) return { ok: false, error: "Escolha o modelo, o cliente e o(a) advogado(a)." };
  const v = p.data;
  const { supabase } = await db();
  const [{ data: client }, { data: office }, { data: lawyer }, caseRes, contractRes, { data: { user } }] = await Promise.all([
    supabase.from("clients").select("*").eq("id", v.clientId).eq("office_id", v.officeId).maybeSingle(),
    supabase.from("offices").select("name, city, uf, email, phone").eq("id", v.officeId).maybeSingle(),
    supabase.from("profiles").select("full_name, oab_number, oab_uf, oab_status").eq("id", v.lawyerId).maybeSingle(),
    v.caseId ? supabase.from("cases").select("title, number, court, court_unit").eq("id", v.caseId).eq("office_id", v.officeId).maybeSingle() : Promise.resolve({ data: null }),
    v.contractId ? supabase.from("contracts").select("fee_type, total_cents, success_percent, starts_on").eq("id", v.contractId).eq("office_id", v.officeId).maybeSingle() : Promise.resolve({ data: null }),
    supabase.auth.getUser(),
  ]);
  if (!client || !office) return { ok: false, error: "Cliente não encontrado." };
  if (!lawyer) return { ok: false, error: "Advogado(a) não encontrado(a)." };
  let fee: DocData["fee"] = null;
  const k = contractRes.data as { fee_type: "fixo" | "mensal" | "exito" | "misto"; total_cents: number | null; success_percent: number | null } | null;
  if (k) {
    let installments = 1, firstDue: string | null = null;
    if (v.contractId) {
      const { data: tx } = await supabase.from("transactions").select("due_date").eq("contract_id", v.contractId).is("deleted_at", null).order("due_date");
      if (tx?.length) { installments = tx.length; firstDue = tx[0].due_date.split("-").reverse().join("/"); }
    }
    fee = { type: k.fee_type, total: k.total_cents != null ? moneyFull(Number(k.total_cents)) : null, installments, firstDue, successPercent: k.success_percent != null ? String(k.success_percent).replace(".", ",") : null };
  }
  const cs = caseRes.data as { title: string; number: string | null; court: string | null; court_unit: string | null } | null;
  const data: DocData = {
    client,
    lawyer: {
      name: lawyer.full_name || "[nome do(a) advogado(a)]",
      oab: lawyer.oab_number ? `OAB/${lawyer.oab_uf} nº ${lawyer.oab_number.replace(/^(\d{1,3})(\d{3})$/, "$1.$2")}${lawyer.oab_status === "estagiario" ? "-E" : ""}` : null,
      email: v.lawyerId === user?.id ? user?.email ?? null : null,
    },
    office,
    caseInfo: cs ? { title: cs.title, number: cs.number ? formatCNJ(cs.number) : null, court: [cs.court_unit, cs.court].filter(Boolean).join(" – ") || null } : null,
    fee,
    object: v.object,
    date: new Date(new Date().toLocaleString("en-US", { timeZone: "America/Fortaleza" })),
  };
  const text = buildText(v.template, data);
  return { ok: true, data: { text, missing: (text.match(/\[[^\]]+\]/g) ?? []).length } };
}

type M = { top: number; right: number; bottom: number; left: number };
async function letterheadFor(supabase: Awaited<ReturnType<typeof db>>["supabase"], officeId: string, lawyerId: string | null): Promise<Letterhead> {
  const [{ data: o }, prof] = await Promise.all([
    supabase.from("offices").select("slug, letterhead_path, letterhead_margins, theme_preset").eq("id", officeId).maybeSingle(),
    lawyerId ? supabase.from("profiles").select("letterhead_path, letterhead_margins").eq("id", lawyerId).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const builtin = o ? BUILTIN_LETTERHEADS[o.slug as string] : undefined;
  const font = builtin?.font ?? (o?.theme_preset === "marinho" ? "Garamond" : "Times New Roman");
  const fallbackMargins: M = builtin?.margins ?? { top: 4.5, right: 2.5, bottom: 3.5, left: 3 };
  const fromStorage = async (bucket: string, path: string, margins: M | null): Promise<Letterhead | null> => {
    const { data } = await supabase.storage.from(bucket).download(path);
    if (!data) return null;
    return { image: new Uint8Array(await data.arrayBuffer()), imageType: path.toLowerCase().endsWith(".png") ? "png" : "jpg", margins: margins ?? fallbackMargins, font };
  };
  const p = prof.data as { letterhead_path: string | null; letterhead_margins: M | null } | null;
  if (p?.letterhead_path) { const lh = await fromStorage("user-assets", p.letterhead_path, p.letterhead_margins); if (lh) return lh; }
  if (o?.letterhead_path) { const lh = await fromStorage("office-assets", o.letterhead_path, (o.letterhead_margins as M | null) ?? null); if (lh) return lh; }
  if (builtin) return { image: Buffer.from(builtin.jpg, "base64"), imageType: "jpg", margins: builtin.margins, font };
  return { image: null, imageType: "jpg", margins: { top: 3, right: 2, bottom: 2, left: 3 }, font };
}

const cleanName = (s: string) => s.normalize("NFC").replace(/[^\p{L}\p{N} ._-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 120);

/** Gera o PDF e o Word no timbrado, guarda nos documentos do cliente e devolve os links para baixar. */
export async function createDocument(input: unknown): Promise<Result<{ pdfUrl: string; docxUrl: string; name: string }>> {
  const p = base.extend({ text: z.string().min(20).max(60000), lawyerId: z.string().uuid().nullable().optional() }).safeParse(input);
  if (!p.success) return { ok: false, error: "O texto do documento está vazio." };
  const v = p.data;
  const { supabase } = await db();
  const { data: client } = await supabase.from("clients").select("name").eq("id", v.clientId).eq("office_id", v.officeId).maybeSingle();
  if (!client) return { ok: false, error: "Cliente não encontrado." };

  const blocks = parse(v.text);
  const lh = await letterheadFor(supabase, v.officeId, v.lawyerId ?? null);
  let pdf: Uint8Array, docx: Uint8Array;
  try {
    [pdf, docx] = await Promise.all([renderPdf(blocks, lh), renderDocx(blocks, lh)]);
  } catch {
    return { ok: false, error: "Não foi possível montar o documento." };
  }

  const { count } = await supabase.from("documents").select("id", { count: "exact", head: true }).eq("client_id", v.clientId).is("deleted_at", null);
  const nn = String(Math.floor((count ?? 0) / 2) + 1).padStart(2, "0");
  const label = TEMPLATES.find((t) => t.key === v.template)!.file;
  const name = cleanName(`${nn} - ${label} de ${client.name}`);
  const folder = `${v.officeId}/${crypto.randomUUID()}`;
  const files = [
    { data: pdf, ext: "pdf", mime: "application/pdf" },
    { data: docx, ext: "docx", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
  ];
  const urls: string[] = [];
  let pdfDocId: string | null = null;
  for (const f of files) {
    const path = `${folder}/${name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9._-]+/g, "_")}.${f.ext}`;
    const up = await supabase.storage.from("office-files").upload(path, f.data, { contentType: f.mime, upsert: false });
    if (up.error) return { ok: false, error: "Seu papel não permite salvar documentos, ou o armazenamento falhou." };
    const { data: doc, error } = await supabase.from("documents").insert({
      office_id: v.officeId, client_id: v.clientId, case_id: v.caseId ?? null, name: `${name}.${f.ext}`, storage_path: path, size_bytes: f.data.byteLength, mime_type: f.mime,
    }).select("id").single();
    if (error || !doc) return { ok: false, error: "Não foi possível registrar o documento." };
    if (f.ext === "pdf") pdfDocId = doc.id;
    const { data: s } = await supabase.storage.from("office-files").createSignedUrl(path, 600, { download: `${name}.${f.ext}` });
    urls.push(s?.signedUrl ?? "");
  }
  if (v.contractId && v.template === "contrato" && pdfDocId) await supabase.from("contracts").update({ document_id: pdfDocId }).eq("id", v.contractId);
  revalidatePath("/[escritorio]", "layout");
  return { ok: true, data: { pdfUrl: urls[0], docxUrl: urls[1], name } };
}
