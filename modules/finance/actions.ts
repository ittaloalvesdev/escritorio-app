"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, dbError, opt, zErrors, type Result } from "@/modules/shared";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const refresh = () => revalidatePath("/[escritorio]", "layout");

const TxInput = z.object({
  id: z.string().uuid().optional().nullable(),
  officeId: z.string().uuid(),
  kind: z.enum(["receita", "despesa"]),
  description: z.string().trim().min(2, "Descreva o lançamento.").max(200),
  category: opt(z.string().trim().max(60)),
  amount_cents: z.number({ message: "Informe o valor." }).int().positive("Informe o valor."),
  due_date: z.string().regex(DATE, "Informe o vencimento."),
  paid_on: opt(z.string().regex(DATE)),
  method: opt(z.string().trim().max(40)),
  client_id: opt(z.string().uuid()),
  case_id: opt(z.string().uuid()),
  notes: opt(z.string().trim().max(2000)),
});

export async function saveTransaction(input: unknown): Promise<Result<{ id: string }>> {
  const p = TxInput.safeParse(input);
  if (!p.success) return { ok: false, fieldErrors: zErrors(p.error), error: "Confira os campos destacados." };
  const { id, officeId, ...v } = p.data;
  const { supabase } = await db();
  const q = id
    ? supabase.from("transactions").update(v).eq("id", id).eq("office_id", officeId).select("id").single()
    : supabase.from("transactions").insert({ ...v, office_id: officeId }).select("id").single();
  const { data, error } = await q;
  if (error || !data) return { ok: false, error: dbError(error?.message ?? "permission") };
  refresh();
  return { ok: true, data: { id: data.id } };
}

export async function setPaid(input: unknown): Promise<Result> {
  const p = z.object({ id: z.string().uuid(), paid_on: z.string().regex(DATE).nullable() }).safeParse(input);
  if (!p.success) return { ok: false };
  const { supabase } = await db();
  const { data, error } = await supabase.from("transactions").update({ paid_on: p.data.paid_on }).eq("id", p.data.id).select("id");
  if (error || !data?.length) return { ok: false, error: dbError(error?.message ?? "permission") };
  refresh();
  return { ok: true };
}

export async function deleteTransaction(input: unknown): Promise<Result> {
  const p = z.object({ id: z.string().uuid() }).safeParse(input);
  if (!p.success) return { ok: false };
  const { supabase } = await db();
  const { data, error } = await supabase.from("transactions").update({ deleted_at: new Date().toISOString() }).eq("id", p.data.id).select("id");
  if (error || !data?.length) return { ok: false, error: dbError(error?.message ?? "permission") };
  refresh();
  return { ok: true };
}

const ContractInput = z.object({
  id: z.string().uuid().optional().nullable(),
  officeId: z.string().uuid(),
  client_id: z.string().uuid({ message: "Escolha o cliente." }),
  case_id: opt(z.string().uuid()),
  title: z.string().trim().min(2, "Dê um nome ao contrato.").max(200),
  fee_type: z.enum(["fixo", "exito", "mensal", "misto"]),
  total_cents: z.number().int().nonnegative().nullable().optional(),
  success_percent: z.number().min(0).max(100).nullable().optional(),
  starts_on: opt(z.string().regex(DATE)),
  ends_on: opt(z.string().regex(DATE)),
  status: z.enum(["ativo", "encerrado", "cancelado"]),
  notes: opt(z.string().trim().max(5000)),
  // Parcelas a lançar no financeiro (só na criação)
  installments: z.number().int().min(0).max(60).default(0),
  first_due: opt(z.string().regex(DATE)),
});

export async function saveContract(input: unknown): Promise<Result<{ id: string }>> {
  const p = ContractInput.safeParse(input);
  if (!p.success) return { ok: false, fieldErrors: zErrors(p.error), error: "Confira os campos destacados." };
  const { id, officeId, installments, first_due, ...v } = p.data;
  const { supabase } = await db();
  const q = id
    ? supabase.from("contracts").update(v).eq("id", id).eq("office_id", officeId).select("id").single()
    : supabase.from("contracts").insert({ ...v, office_id: officeId }).select("id").single();
  const { data, error } = await q;
  if (error || !data) return { ok: false, error: dbError(error?.message ?? "permission") };

  if (!id && installments > 0 && v.total_cents && first_due) {
    // Divide o total em parcelas mensais; os centavos que sobram vão na primeira.
    const base = Math.floor(v.total_cents / installments);
    const rest = v.total_cents - base * installments;
    const [y, m, d] = first_due.split("-").map(Number);
    const rows = Array.from({ length: installments }, (_, i) => {
      const due = new Date(Date.UTC(y, m - 1 + i, 1));
      const last = new Date(Date.UTC(due.getUTCFullYear(), due.getUTCMonth() + 1, 0)).getUTCDate();
      due.setUTCDate(Math.min(d, last));
      return {
        office_id: officeId, kind: "receita" as const, description: `${v.title} — parcela ${i + 1}/${installments}`, category: "Honorários",
        amount_cents: base + (i === 0 ? rest : 0), due_date: due.toISOString().slice(0, 10), client_id: v.client_id, case_id: v.case_id ?? null,
        contract_id: data.id, installment: i + 1, installments,
      };
    });
    const { error: e2 } = await supabase.from("transactions").insert(rows);
    if (e2) return { ok: false, error: "Contrato salvo, mas as parcelas não foram lançadas. Lance no Financeiro." };
  }
  refresh();
  return { ok: true, data: { id: data.id } };
}

export async function deleteContract(input: unknown): Promise<Result> {
  const p = z.object({ id: z.string().uuid() }).safeParse(input);
  if (!p.success) return { ok: false };
  const { supabase } = await db();
  const { data, error } = await supabase.from("contracts").update({ deleted_at: new Date().toISOString() }).eq("id", p.data.id).select("id");
  if (error || !data?.length) return { ok: false, error: dbError(error?.message ?? "permission") };
  await supabase.from("transactions").update({ deleted_at: new Date().toISOString() }).eq("contract_id", p.data.id).is("paid_on", null);
  refresh();
  return { ok: true };
}
