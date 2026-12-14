"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, type Result } from "@/modules/shared";

export type Msg = { id: string; author_id: string; body: string; created_at: string; edited_at: string | null; task_id: string | null; case_id: string | null };
const COLS = "id, author_id, body, created_at, edited_at, task_id, case_id";

export async function sendMessage(input: unknown): Promise<Result<Msg>> {
  const p = z.object({ officeId: z.string().uuid(), caseId: z.string().uuid().nullable().optional(), body: z.string().trim().min(1).max(4000) }).safeParse(input);
  if (!p.success) return { ok: false, error: "Escreva a mensagem (até 4.000 caracteres)." };
  const { supabase } = await db();
  const { data, error } = await supabase.from("team_messages").insert({ office_id: p.data.officeId, case_id: p.data.caseId ?? null, body: p.data.body }).select(COLS).single();
  if (error || !data) return { ok: false, error: "Não foi possível enviar." };
  return { ok: true, data: data as Msg };
}

export async function editMessage(input: unknown): Promise<Result> {
  const p = z.object({ id: z.string().uuid(), body: z.string().trim().min(1).max(4000).nullable() }).safeParse(input);
  if (!p.success) return { ok: false };
  const { supabase } = await db();
  const patch = p.data.body === null ? { deleted_at: new Date().toISOString() } : { body: p.data.body, edited_at: new Date().toISOString() };
  const { data } = await supabase.from("team_messages").update(patch).eq("id", p.data.id).select("id");
  return data?.length ? { ok: true } : { ok: false, error: "Só quem escreveu pode alterar a mensagem." };
}

export async function markRead(input: unknown): Promise<Result> {
  const p = z.object({ officeId: z.string().uuid() }).safeParse(input);
  if (!p.success) return { ok: false };
  const { supabase, user } = await db();
  if (!user) return { ok: false };
  await supabase.from("chat_reads").upsert({ office_id: p.data.officeId, user_id: user.id, read_at: new Date().toISOString() });
  return { ok: true };
}

/** Transforma uma mensagem em tarefa, com responsável e prazo. */
export async function messageToTask(input: unknown): Promise<Result<{ taskId: string }>> {
  const p = z.object({
    officeId: z.string().uuid(), messageId: z.string().uuid(), title: z.string().trim().min(2).max(200),
    assigneeId: z.string().uuid().nullable(), dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  }).safeParse(input);
  if (!p.success) return { ok: false, error: "Dê um título à tarefa." };
  const v = p.data;
  const { supabase } = await db();
  const { data: m } = await supabase.from("team_messages").select("body, case_id").eq("id", v.messageId).eq("office_id", v.officeId).maybeSingle();
  if (!m) return { ok: false, error: "Mensagem não encontrada." };
  const { data: t, error } = await supabase.from("tasks").insert({
    office_id: v.officeId, title: v.title, notes: m.body, assignee_id: v.assigneeId, due_date: v.dueDate, case_id: m.case_id,
  }).select("id").single();
  if (error || !t) return { ok: false, error: "Seu papel não permite criar tarefas." };
  await supabase.from("team_messages").update({ task_id: t.id }).eq("id", v.messageId);
  revalidatePath("/[escritorio]", "layout");
  return { ok: true, data: { taskId: t.id } };
}
