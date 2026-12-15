"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, dbError, opt, zErrors, type Result } from "@/modules/shared";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;
const refresh = () => revalidatePath("/[escritorio]", "layout");

/** Converte data + hora digitadas (horário de Fortaleza, UTC−3) em instante. */
function at(date: string, time: string) {
  return new Date(`${date}T${time}:00-03:00`).toISOString();
}

// ---------- Compromissos ------------------------------------------------
const EventInput = z
  .object({
    id: z.string().uuid().optional().nullable(),
    officeId: z.string().uuid(),
    kind: z.enum(["audiencia", "reuniao", "diligencia", "pericia", "outro"]),
    title: z.string().trim().min(2, "Dê um título.").max(200),
    date: z.string().regex(DATE, "Escolha a data."),
    all_day: z.boolean(),
    start: opt(z.string().regex(TIME, "Hora inválida.")),
    end: opt(z.string().regex(TIME, "Hora inválida.")),
    location: opt(z.string().trim().max(200)),
    video_url: opt(z.string().trim().url("Link inválido.").refine((u) => u.startsWith("https://"), "Use um link https://")),
    case_id: opt(z.string().uuid()),
    client_id: opt(z.string().uuid()),
    responsible_id: opt(z.string().uuid()),
    notes: opt(z.string().trim().max(5000)),
  })
  .superRefine((v, ctx) => {
    if (!v.all_day && !v.start) ctx.addIssue({ code: "custom", path: ["start"], message: "Informe a hora." });
    if (!v.all_day && v.start && v.end && v.end < v.start) ctx.addIssue({ code: "custom", path: ["end"], message: "Termina antes de começar." });
  });

export async function saveEvent(input: unknown): Promise<Result<{ id: string }>> {
  const p = EventInput.safeParse(input);
  if (!p.success) return { ok: false, fieldErrors: zErrors(p.error), error: "Confira os campos destacados." };
  const { id, officeId, date, start, end, ...v } = p.data;
  const row = {
    ...v,
    starts_at: v.all_day ? at(date, "12:00") : at(date, start!),
    ends_at: v.all_day ? null : end ? at(date, end) : null,
  };
  const { supabase } = await db();
  const q = id
    ? supabase.from("events").update(row).eq("id", id).eq("office_id", officeId).select("id").single()
    : supabase.from("events").insert({ ...row, office_id: officeId }).select("id").single();
  const { data, error } = await q;
  if (error || !data) return { ok: false, error: dbError(error?.message) };
  refresh();
  return { ok: true, data: { id: data.id } };
}

export async function deleteEvent(input: unknown): Promise<Result> {
  const p = z.object({ id: z.string().uuid() }).safeParse(input);
  if (!p.success) return { ok: false };
  const { supabase } = await db();
  const { data, error } = await supabase.from("events").update({ deleted_at: new Date().toISOString() }).eq("id", p.data.id).select("id");
  if (error || !data?.length) return { ok: false, error: dbError(error?.message ?? "permission") };
  refresh();
  return { ok: true };
}

// ---------- Prazos ------------------------------------------------------
const DeadlineInput = z.object({
  id: z.string().uuid().optional().nullable(),
  officeId: z.string().uuid(),
  case_id: opt(z.string().uuid()),
  title: z.string().trim().min(2, "Diga qual é o prazo.").max(200),
  start_date: opt(z.string().regex(DATE)),
  days: z.number().int().min(1).max(365).nullable().optional(),
  count_mode: z.enum(["uteis", "corridos"]),
  due_date: z.string().regex(DATE, "Informe o vencimento."),
  responsible_id: opt(z.string().uuid()),
  notes: opt(z.string().trim().max(5000)),
});

export async function saveDeadline(input: unknown): Promise<Result<{ id: string }>> {
  const p = DeadlineInput.safeParse(input);
  if (!p.success) return { ok: false, fieldErrors: zErrors(p.error), error: "Confira os campos destacados." };
  const { id, officeId, ...v } = p.data;
  const { supabase } = await db();
  const q = id
    ? supabase.from("deadlines").update(v).eq("id", id).eq("office_id", officeId).select("id").single()
    : supabase.from("deadlines").insert({ ...v, office_id: officeId }).select("id").single();
  const { data, error } = await q;
  if (error || !data) return { ok: false, error: dbError(error?.message) };
  refresh();
  return { ok: true, data: { id: data.id } };
}

export async function setDeadlineStatus(input: unknown): Promise<Result> {
  const p = z.object({ id: z.string().uuid(), status: z.enum(["pendente", "cumprido", "cancelado"]) }).safeParse(input);
  if (!p.success) return { ok: false };
  const { supabase } = await db();
  const { data, error } = await supabase
    .from("deadlines")
    .update({ status: p.data.status, done_at: p.data.status === "cumprido" ? new Date().toISOString() : null })
    .eq("id", p.data.id)
    .select("id");
  if (error || !data?.length) return { ok: false, error: dbError(error?.message ?? "permission") };
  refresh();
  return { ok: true };
}

export async function deleteDeadline(input: unknown): Promise<Result> {
  const p = z.object({ id: z.string().uuid() }).safeParse(input);
  if (!p.success) return { ok: false };
  const { supabase } = await db();
  const { data, error } = await supabase.from("deadlines").update({ deleted_at: new Date().toISOString() }).eq("id", p.data.id).select("id");
  if (error || !data?.length) return { ok: false, error: dbError(error?.message ?? "permission") };
  refresh();
  return { ok: true };
}

// ---------- Tarefas -----------------------------------------------------
const TaskInput = z.object({
  id: z.string().uuid().optional().nullable(),
  officeId: z.string().uuid(),
  title: z.string().trim().min(2, "Descreva a tarefa.").max(200),
  notes: opt(z.string().trim().max(5000)),
  due_date: opt(z.string().regex(DATE)),
  priority: z.enum(["baixa", "normal", "alta"]),
  status: z.enum(["a_fazer", "fazendo", "feita"]).default("a_fazer"),
  assignee_id: opt(z.string().uuid()),
  case_id: opt(z.string().uuid()),
  remind_at: opt(z.string().datetime({ offset: true })),
});

export async function saveTask(input: unknown): Promise<Result<{ id: string }>> {
  const p = TaskInput.safeParse(input);
  if (!p.success) return { ok: false, fieldErrors: zErrors(p.error), error: "Confira os campos destacados." };
  const { id, officeId, ...v } = p.data;
  const row = { ...v, done_at: v.status === "feita" ? new Date().toISOString() : null };
  const { supabase } = await db();
  const q = id
    ? supabase.from("tasks").update(row).eq("id", id).eq("office_id", officeId).select("id").single()
    : supabase.from("tasks").insert({ ...row, office_id: officeId }).select("id").single();
  const { data, error } = await q;
  if (error || !data) return { ok: false, error: dbError(error?.message) };
  refresh();
  return { ok: true, data: { id: data.id } };
}

export async function moveTask(input: unknown): Promise<Result> {
  const p = z.object({ id: z.string().uuid(), status: z.enum(["a_fazer", "fazendo", "feita"]) }).safeParse(input);
  if (!p.success) return { ok: false };
  const { supabase } = await db();
  const { data, error } = await supabase
    .from("tasks")
    .update({ status: p.data.status, done_at: p.data.status === "feita" ? new Date().toISOString() : null })
    .eq("id", p.data.id)
    .select("id");
  if (error || !data?.length) return { ok: false, error: dbError(error?.message ?? "permission") };
  refresh();
  return { ok: true };
}

export async function deleteTask(input: unknown): Promise<Result> {
  const p = z.object({ id: z.string().uuid() }).safeParse(input);
  if (!p.success) return { ok: false };
  const { supabase } = await db();
  const { data, error } = await supabase.from("tasks").update({ deleted_at: new Date().toISOString() }).eq("id", p.data.id).select("id");
  if (error || !data?.length) return { ok: false, error: dbError(error?.message ?? "permission") };
  refresh();
  return { ok: true };
}

/** Adia a tarefa (novo prazo) e/ou define quando lembrar. */
export async function snoozeTask(input: unknown): Promise<Result> {
  const p = z.object({ id: z.string().uuid(), due_date: z.string().regex(DATE).nullable().optional(), remind_at: z.string().datetime({ offset: true }).nullable().optional() }).safeParse(input);
  if (!p.success) return { ok: false };
  const patch: Record<string, string | null> = {};
  if (p.data.due_date !== undefined) patch.due_date = p.data.due_date;
  if (p.data.remind_at !== undefined) patch.remind_at = p.data.remind_at;
  const { supabase } = await db();
  const { data, error } = await supabase.from("tasks").update(patch).eq("id", p.data.id).select("id");
  if (error || !data?.length) return { ok: false, error: dbError(error?.message ?? "permission") };
  refresh();
  return { ok: true };
}

// ---------- Feriados do escritório --------------------------------------
export async function addHoliday(input: unknown): Promise<Result> {
  const p = z.object({ officeId: z.string().uuid(), date: z.string().regex(DATE, "Escolha a data."), name: z.string().trim().min(2, "Dê um nome.").max(120) }).safeParse(input);
  if (!p.success) return { ok: false, fieldErrors: zErrors(p.error) };
  const { supabase } = await db();
  const { error } = await supabase.from("office_holidays").insert({ office_id: p.data.officeId, date: p.data.date, name: p.data.name });
  if (error) return { ok: false, error: error.message.includes("unique") || error.code === "23505" ? "Já existe um feriado nesta data." : dbError(error.message) };
  refresh();
  return { ok: true };
}

export async function removeHoliday(input: unknown): Promise<Result> {
  const p = z.object({ id: z.string().uuid() }).safeParse(input);
  if (!p.success) return { ok: false };
  const { supabase } = await db();
  const { data, error } = await supabase.from("office_holidays").delete().eq("id", p.data.id).select("id");
  if (error || !data?.length) return { ok: false, error: dbError(error?.message ?? "permission") };
  refresh();
  return { ok: true };
}

// ---------- Link do calendário ------------------------------------------
export async function createCalendarLink(): Promise<Result<{ token: string }>> {
  const { supabase, user } = await db();
  if (!user) return { ok: false, error: "Sua sessão expirou." };
  const { data, error } = await supabase.rpc("create_calendar_token");
  if (error || !data) return { ok: false, error: "Não foi possível gerar o link." };
  return { ok: true, data: { token: data as string } };
}

export async function revokeCalendarLink(): Promise<Result> {
  const { supabase, user } = await db();
  if (!user) return { ok: false };
  await supabase.from("calendar_tokens").delete().eq("user_id", user.id);
  return { ok: true };
}

/** Importa tarefas de outro quadro (ex.: Trello). Ignora títulos que já existem em aberto. */
export async function importTasks(input: unknown): Promise<Result<{ created: number; skipped: number }>> {
  const p = z.object({
    officeId: z.string().uuid(),
    tasks: z.array(TaskInput.omit({ id: true, officeId: true })).min(1).max(300),
  }).safeParse(input);
  if (!p.success) return { ok: false, error: "Arquivo com dados inválidos." };
  const { supabase, user } = await db();
  if (!user) return { ok: false, error: "Entre novamente." };
  const { data: open } = await supabase.from("tasks").select("title").eq("office_id", p.data.officeId).is("deleted_at", null).limit(5000);
  const seen = new Set((open ?? []).map((t) => (t.title as string).trim().toLowerCase()));
  const rows = p.data.tasks.filter((t) => { const k = t.title.trim().toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; })
    .map((t) => ({ ...t, office_id: p.data.officeId, done_at: t.status === "feita" ? new Date().toISOString() : null }));
  if (rows.length) {
    const { error } = await supabase.from("tasks").insert(rows);
    if (error) return { ok: false, error: dbError(error.message) };
  }
  refresh();
  return { ok: true, data: { created: rows.length, skipped: p.data.tasks.length - rows.length } };
}
