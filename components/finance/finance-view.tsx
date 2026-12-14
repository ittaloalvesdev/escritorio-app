"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDownLeft, ArrowUpRight, Check, ChevronLeft, ChevronRight, Pencil, Plus, Trash2, Wallet } from "lucide-react";
import type { TxKind } from "@/lib/supabase/types";
import { formatDate, formatMoney, maskMoney, parseMoney } from "@/lib/utils/format";
import { localDate } from "@/lib/utils/ics";
import { deleteTransaction, saveTransaction, setPaid } from "@/modules/finance/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select";
import { Segmented } from "@/components/ui/segmented";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/page";
import { EmptyState } from "@/components/feedback/empty-state";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { FormError } from "@/components/auth/form-bits";
import { toast } from "@/components/feedback/toaster";
import { cn } from "@/lib/utils/cn";

export type Tx = {
  id: string; kind: TxKind; description: string; category: string | null; amount_cents: number; due_date: string; paid_on: string | null;
  method: string | null; client_id: string | null; case_id: string | null; client_name: string | null; installment: number | null; installments: number | null;
};
type Opt = { value: string; label: string };

const CATEGORIES: Record<TxKind, string[]> = {
  receita: ["Honorários", "Consulta", "Êxito", "Reembolso", "Outra receita"],
  despesa: ["Custas processuais", "Aluguel", "Salários", "Impostos", "Software", "Deslocamento", "Material", "Outra despesa"],
};

function TxDialog({ open, onOpenChange, officeId, tx, clients }: { open: boolean; onOpenChange: (o: boolean) => void; officeId: string; tx: Tx | null; clients: Opt[] }) {
  const router = useRouter();
  const init = () => ({
    kind: tx?.kind ?? ("receita" as TxKind), description: tx?.description ?? "", category: tx?.category ?? "", amount: tx ? String(tx.amount_cents) : "",
    due_date: tx?.due_date ?? localDate(new Date()), paid: tx ? !!tx.paid_on : false, method: tx?.method ?? "", client_id: tx?.client_id ?? "",
  });
  const [v, setV] = useState(init);
  const [key, setKey] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>();
  const [busy, setBusy] = useState(false);
  if (open && key === 0) { setKey(1); setV(init()); }
  if (!open && key === 1) setKey(0);
  const set = (p: Partial<typeof v>) => setV((x) => ({ ...x, ...p }));
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={tx ? "Editar lançamento" : "Novo lançamento"} className="w-[min(94vw,520px)]">
        <form className="flex flex-col gap-4" noValidate onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const r = await saveTransaction({
            id: tx?.id, officeId, kind: v.kind, description: v.description, category: v.category, amount_cents: parseMoney(v.amount),
            due_date: v.due_date, paid_on: v.paid ? (tx?.paid_on ?? localDate(new Date())) : null, method: v.method, client_id: v.client_id, case_id: tx?.case_id ?? null,
          });
          setBusy(false);
          if (!r.ok) return setErrors(r.fieldErrors ?? { description: r.error ?? "Não foi possível salvar." });
          toast.success(tx ? "Lançamento atualizado" : "Lançamento registrado");
          onOpenChange(false);
          router.refresh();
        }}>
          <Segmented<TxKind> label="Tipo" value={v.kind} onChange={(kind) => set({ kind, category: "" })} options={[{ value: "receita", label: "Receita" }, { value: "despesa", label: "Despesa" }]} />
          <Field label="Descrição" value={v.description} onChange={(e) => set({ description: e.target.value })} error={errors?.description} autoFocus />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Valor" inputMode="numeric" value={maskMoney(v.amount)} onChange={(e) => set({ amount: e.target.value.replace(/\D/g, "") })} placeholder="R$ 0,00" error={errors?.amount_cents} />
            <Field label="Vencimento" type="date" value={v.due_date} onChange={(e) => set({ due_date: e.target.value })} error={errors?.due_date} />
          </div>
          <SelectField label="Categoria" value={v.category} onChange={(e) => set({ category: e.target.value })} options={CATEGORIES[v.kind].map((c) => ({ value: c, label: c }))} placeholder="—" />
          {v.kind === "receita" ? <SelectField label="Cliente" value={v.client_id} onChange={(e) => set({ client_id: e.target.value })} options={clients} placeholder="Nenhum" /> : null}
          <div className="grid grid-cols-2 items-end gap-3">
            <SelectField label="Forma de pagamento" value={v.method} onChange={(e) => set({ method: e.target.value })} options={["Pix", "Boleto", "Transferência", "Cartão", "Dinheiro"].map((m) => ({ value: m, label: m }))} placeholder="—" />
            <label className="flex h-10 cursor-pointer items-center gap-2.5 text-[14px]">
              <input type="checkbox" checked={v.paid} onChange={(e) => set({ paid: e.target.checked })} className="size-4 accent-[var(--accent)]" />
              {v.kind === "receita" ? "Já recebido" : "Já pago"}
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" loading={busy}>Salvar</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function FinanceView({ officeId, officeSlug, month, txs, history, clients, canEdit, openNew }: {
  officeId: string; officeSlug: string; month: string; txs: Tx[]; history: { month: string; in: number; out: number }[]; clients: Opt[]; canEdit: boolean; openNew?: boolean;
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<"todos" | "receita" | "despesa" | "aberto">("todos");
  const [dialog, setDialog] = useState<{ open: boolean; tx: Tx | null }>({ open: !!openNew && canEdit, tx: null });
  const [removing, setRemoving] = useState<Tx | null>(null);
  const today = localDate(new Date());
  const sum = (f: (t: Tx) => boolean) => txs.filter(f).reduce((a, t) => a + t.amount_cents, 0);
  const received = sum((t) => t.kind === "receita" && !!t.paid_on);
  const toReceive = sum((t) => t.kind === "receita" && !t.paid_on);
  const paid = sum((t) => t.kind === "despesa" && !!t.paid_on);
  const toPay = sum((t) => t.kind === "despesa" && !t.paid_on);
  const overdue = txs.filter((t) => !t.paid_on && t.due_date < today);
  const list = txs.filter((t) => (filter === "todos" ? true : filter === "aberto" ? !t.paid_on : t.kind === filter));
  const [y, m] = month.split("-").map(Number);
  const label = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 15)));
  const prev = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
  const next = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7);
  const max = Math.max(1, ...history.flatMap((h) => [h.in, h.out]));

  async function togglePaid(t: Tx) {
    const r = await setPaid({ id: t.id, paid_on: t.paid_on ? null : today });
    if (!r.ok) return toast.error(r.error ?? "Não foi possível atualizar.");
    toast.success(t.paid_on ? "Marcado como em aberto" : t.kind === "receita" ? "Recebimento registrado" : "Pagamento registrado");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <Link href={`?mes=${prev}`} scroll={false} aria-label="Mês anterior" className={buttonVariants({ variant: "ghost", size: "icon" })}><ChevronLeft /></Link>
          <h2 className="min-w-44 text-center text-[17px] font-semibold first-letter:uppercase">{label}</h2>
          <Link href={`?mes=${next}`} scroll={false} aria-label="Próximo mês" className={buttonVariants({ variant: "ghost", size: "icon" })}><ChevronRight /></Link>
        </div>
        {canEdit ? <Button onClick={() => setDialog({ open: true, tx: null })}><Plus />Novo lançamento</Button> : null}
      </div>

      <section className="grid grid-cols-2 overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface lg:grid-cols-4" aria-label="Resumo do mês">
        {[
          { l: "Recebido", v: received, c: "text-success" },
          { l: "A receber", v: toReceive, c: "" },
          { l: "Pago", v: paid, c: "" },
          { l: "A pagar", v: toPay, c: "" },
        ].map((k, i) => (
          <div key={k.l} className={cn("flex flex-col gap-1.5 px-5 py-5", i % 2 === 1 && "border-l border-line", i >= 2 && "border-t border-line lg:border-t-0", i === 2 && "lg:border-l")}>
            <span className="text-[13px] text-text-2">{k.l}</span>
            <span className={cn("text-[24px] font-semibold tracking-[-0.01em] tabular-nums", k.c)}>{formatMoney(k.v)}</span>
          </div>
        ))}
      </section>

      {overdue.length ? (
        <p className="rounded-[12px] bg-critical-soft px-4 py-3 text-[14px] text-critical">
          {overdue.length} {overdue.length === 1 ? "lançamento vencido" : "lançamentos vencidos"} em aberto neste mês, somando {formatMoney(overdue.reduce((a, t) => a + t.amount_cents, 0))}.
        </p>
      ) : null}

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5" aria-label="Últimos seis meses">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[15px] font-semibold">Últimos seis meses</h2>
          <div className="flex gap-4 text-[12px] text-text-2">
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-accent" />Recebido</span>
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-text-2/40" />Pago</span>
          </div>
        </div>
        <div className="flex h-36 items-end gap-3" role="img" aria-label="Gráfico de recebimentos e pagamentos dos últimos seis meses">
          {history.map((h) => (
            <div key={h.month} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
              <div className="flex h-full w-full items-end justify-center gap-1">
                <div className="w-1/3 max-w-5 rounded-t-[4px] bg-accent transition-[height] duration-500" style={{ height: `${(h.in / max) * 100}%` }} title={formatMoney(h.in)} />
                <div className="w-1/3 max-w-5 rounded-t-[4px] bg-text-2/40 transition-[height] duration-500" style={{ height: `${(h.out / max) * 100}%` }} title={formatMoney(h.out)} />
              </div>
              <span className="text-[11px] capitalize text-text-2">
                {new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "UTC" }).format(new Date(h.month + "-15T12:00:00Z")).replace(".", "")}
              </span>
            </div>
          ))}
        </div>
      </section>

      <Segmented<typeof filter> label="Filtro" value={filter} onChange={setFilter} options={[{ value: "todos", label: "Todos" }, { value: "receita", label: "Receitas" }, { value: "despesa", label: "Despesas" }, { value: "aberto", label: "Em aberto" }]} />

      {list.length === 0 ? (
        <div className="rounded-[var(--radius-card)] border border-line bg-surface">
          <EmptyState icon={Wallet} title="Nenhum lançamento" description="Receitas, despesas e parcelas de honorários deste mês aparecem aqui." />
        </div>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
          {list.map((t) => {
            const late = !t.paid_on && t.due_date < today;
            const Icon = t.kind === "receita" ? ArrowDownLeft : ArrowUpRight;
            return (
              <li key={t.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <span className={cn("grid size-9 shrink-0 place-items-center rounded-full", t.kind === "receita" ? "bg-success-soft text-success" : "bg-field text-text-2")}>
                  <Icon className="size-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-medium">{t.description}</p>
                  <p className="truncate text-[12.5px] text-text-2">
                    {formatDate(t.due_date, { day: "2-digit", month: "short" })}{t.category ? ` · ${t.category}` : ""}{t.client_name ? ` · ${t.client_name}` : ""}
                  </p>
                </div>
                <span className={cn("shrink-0 text-[15px] font-semibold tabular-nums", t.kind === "despesa" && "text-text-2")}>
                  {t.kind === "despesa" ? "−" : ""}{formatMoney(t.amount_cents)}
                </span>
                <span className="hidden w-24 justify-end sm:flex">
                  {t.paid_on ? <Badge tone="success">{t.kind === "receita" ? "Recebido" : "Pago"}</Badge> : late ? <Badge tone="critical">Vencido</Badge> : <Badge>Em aberto</Badge>}
                </span>
                {canEdit ? (
                  <>
                    <Button variant="ghost" size="icon" aria-label={t.paid_on ? "Marcar como em aberto" : "Marcar como pago"} onClick={() => togglePaid(t)} className={t.paid_on ? "text-success" : ""}><Check /></Button>
                    <Button variant="ghost" size="icon" aria-label="Editar" onClick={() => setDialog({ open: true, tx: t })} className="max-sm:hidden"><Pencil /></Button>
                    <Button variant="ghost" size="icon" aria-label="Excluir" onClick={() => setRemoving(t)} className="hover:text-critical max-sm:hidden"><Trash2 /></Button>
                  </>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-[12px] text-text-2">Os números ficam visíveis para titular, administrador, financeiro e advogados. Estagiários não acessam o financeiro.</p>

      <TxDialog open={dialog.open} onOpenChange={(o) => setDialog((d) => ({ ...d, open: o }))} officeId={officeId} tx={dialog.tx} clients={clients} />
      <ConfirmDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)} title="Excluir este lançamento?" description={removing ? `“${removing.description}” sai do financeiro.` : ""} confirmLabel="Excluir" destructive
        onConfirm={async () => { if (!removing) return; const r = await deleteTransaction({ id: removing.id }); if (!r.ok) return void toast.error(r.error ?? "Não foi possível excluir."); toast.success("Lançamento excluído"); router.refresh(); }} />
    </div>
  );
}
