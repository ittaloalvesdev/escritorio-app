"use server";

import { z } from "zod";
import { db, type Result } from "@/modules/shared";
import { firstName } from "@/lib/messages/occasions";

const br = (d: string) => d.split("-").reverse().join("/");

/** Rascunho de atualização do processo para o cliente, em linguagem simples. */
export async function caseUpdateDraft(input: unknown): Promise<Result<{ text: string; phone: string | null; email: string | null; clientId: string; clientName: string }>> {
  const p = z.object({ caseId: z.string().uuid() }).safeParse(input);
  if (!p.success) return { ok: false };
  const { supabase, user } = await db();
  const { data: k } = await supabase.from("cases").select("id, office_id, title, number, client:clients(id, name, phone, email)").eq("id", p.data.caseId).maybeSingle();
  const c = k?.client as unknown as { id: string; name: string; phone: string | null; email: string | null } | null;
  if (!k || !c) return { ok: false, error: "Processo sem cliente." };
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Fortaleza" });
  const [{ data: ups }, { data: dl }, { data: ev }, { data: me }] = await Promise.all([
    supabase.from("case_updates").select("happened_on, description").eq("case_id", k.id).order("happened_on", { ascending: false }).limit(3),
    supabase.from("deadlines").select("title, due_date").eq("case_id", k.id).eq("status", "pendente").is("deleted_at", null).gte("due_date", today).order("due_date").limit(1),
    supabase.from("events").select("title, starts_at, location").eq("case_id", k.id).is("deleted_at", null).gte("starts_at", new Date().toISOString()).order("starts_at").limit(1),
    supabase.from("profiles").select("full_name").eq("id", user?.id ?? "").maybeSingle(),
  ]);
  const lines = [`Olá, ${firstName(c.name)}! Tudo bem?`, "", `Passando para atualizar você sobre o seu processo${k.title ? ` (${k.title})` : ""}${k.number ? `, nº ${k.number.replace(/^(\d{7})(\d{2})(\d{4})(\d)(\d{2})(\d{4})$/, "$1-$2.$3.$4.$5.$6")}` : ""}.`, ""];
  if (ups?.length) {
    lines.push("Últimas movimentações:");
    for (const u of ups) lines.push(`• ${br(u.happened_on)}: ${String(u.description).split("\n")[0].slice(0, 160)}`);
  } else lines.push("No momento, o processo segue em andamento normal, sem novas movimentações.");
  if (ev?.length) lines.push("", `Próximo compromisso: ${ev[0].title}, em ${new Date(ev[0].starts_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Fortaleza" })}${ev[0].location ? `, ${ev[0].location}` : ""}. Vou te lembrar mais perto da data.`);
  else if (dl?.length) lines.push("", "Estamos acompanhando os próximos prazos e cuidando de tudo por aqui.");
  lines.push("", "Qualquer dúvida, é só me chamar.", me?.full_name ? `${me.full_name}` : "");
  return { ok: true, data: { text: lines.join("\n").trim(), phone: c.phone, email: c.email, clientId: c.id, clientName: c.name } };
}

export async function logClientMessage(input: unknown): Promise<Result> {
  const p = z.object({
    officeId: z.string().uuid(), clientId: z.string().uuid(), caseId: z.string().uuid().nullable().optional(),
    kind: z.enum(["atualizacao", "comemorativa", "aniversario", "outro"]), occasion: z.string().max(60).nullable().optional(),
    channel: z.enum(["whatsapp", "email"]), body: z.string().min(1).max(4000),
  }).safeParse(input);
  if (!p.success) return { ok: false };
  const v = p.data;
  const { supabase } = await db();
  const { error } = await supabase.from("client_messages").insert({ office_id: v.officeId, client_id: v.clientId, case_id: v.caseId ?? null, kind: v.kind, occasion: v.occasion ?? null, channel: v.channel, body: v.body });
  return error ? { ok: false } : { ok: true };
}
