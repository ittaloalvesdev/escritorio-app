import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getOffice } from "@/lib/tenant/server";
import { canSeeFinance, STATUS_LABEL } from "@/lib/supabase/types";
import { formatCNJ, formatDate, formatDocument } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

const cell = (v: unknown) => {
  const t = v == null ? "" : String(v);
  const safe = /^[=+\-@\t\r]/.test(t) ? `'${t}` : t;
  return /[";\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};
const money = (c: number | null) => (c == null ? "" : (c / 100).toFixed(2).replace(".", ","));

export async function GET(req: NextRequest, { params }: { params: Promise<{ tipo: string }> }) {
  const { tipo } = await params;
  const slug = req.nextUrl.searchParams.get("escritorio") ?? "";
  const ctx = await getOffice(slug);
  if (!ctx) return new NextResponse("Não encontrado", { status: 404 });
  const office = ctx.office.id;
  const supabase = await createClient();
  let header: string[] = [];
  let rows: unknown[][] = [];

  if (tipo === "clientes") {
    const { data } = await supabase.from("clients").select("name, kind, document, email, phone, city, uf, created_at").eq("office_id", office).is("deleted_at", null).order("name").limit(20000);
    header = ["Nome", "Tipo", "CPF/CNPJ", "E-mail", "Celular", "Cidade", "UF", "Cadastrado em"];
    rows = (data ?? []).map((c) => [c.name, c.kind === "pj" ? "Pessoa jurídica" : "Pessoa física", formatDocument(c.document), c.email, c.phone, c.city, c.uf, formatDate(c.created_at)]);
  } else if (tipo === "processos") {
    const { data } = await supabase.from("cases").select("title, number, court, status, area, created_at, client:clients(name)").eq("office_id", office).is("deleted_at", null).order("created_at", { ascending: false }).limit(20000);
    header = ["Título", "Número", "Órgão", "Situação", "Área", "Cliente", "Cadastrado em"];
    rows = (data ?? []).map((c) => [c.title, c.number ? formatCNJ(c.number) : "", c.court, (STATUS_LABEL as Record<string, string>)[c.status as string] ?? c.status, c.area, (c.client as unknown as { name: string } | null)?.name, formatDate(c.created_at)]);
  } else if (tipo === "prazos") {
    const { data } = await supabase.from("deadlines").select("title, due_date, status, case:cases(title, number)").eq("office_id", office).is("deleted_at", null).order("due_date").limit(20000);
    header = ["Prazo", "Vencimento", "Situação", "Processo", "Número"];
    rows = (data ?? []).map((d) => {
      const c = d.case as unknown as { title: string; number: string | null } | null;
      return [d.title, formatDate(d.due_date), d.status === "cumprido" ? "Cumprido" : d.status === "cancelado" ? "Cancelado" : "Pendente", c?.title, c?.number ? formatCNJ(c.number) : ""];
    });
  } else if (tipo === "financeiro") {
    if (!canSeeFinance(ctx.office.role)) return new NextResponse("Sem permissão", { status: 403 });
    const from = req.nextUrl.searchParams.get("de") ?? "1900-01-01";
    const to = req.nextUrl.searchParams.get("ate") ?? "2999-12-31";
    const { data } = await supabase.from("transactions").select("kind, description, category, amount_cents, due_date, paid_on, method, client:clients(name)").eq("office_id", office).is("deleted_at", null).gte("due_date", from).lte("due_date", to).order("due_date").limit(20000);
    header = ["Tipo", "Descrição", "Categoria", "Valor (R$)", "Vencimento", "Pago em", "Forma", "Cliente"];
    rows = (data ?? []).map((t) => [t.kind === "receita" ? "Receita" : "Despesa", t.description, t.category, money(Number(t.amount_cents)), formatDate(t.due_date), t.paid_on ? formatDate(t.paid_on) : "", t.method, (t.client as unknown as { name: string } | null)?.name]);
  } else {
    return new NextResponse("Relatório desconhecido", { status: 404 });
  }

  const csv = "﻿" + [header, ...rows].map((r) => r.map(cell).join(";")).join("\r\n");
  const date = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Fortaleza" });
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${tipo}-${slug}-${date}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
