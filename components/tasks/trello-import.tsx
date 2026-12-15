"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";
import { importTasks } from "@/modules/agenda/actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { toast } from "@/components/feedback/toaster";
import { cn } from "@/lib/utils/cn";

type Status = "a_fazer" | "fazendo" | "feita";
type Row = { key: string; on: boolean; title: string; list: string; labels: string[]; status: Status; priority: "baixa" | "normal" | "alta"; due: string | null; notes: string; caseId: string };

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const STOP = new Set("judicial extra extrajudicial administrativo externo processo processos acao inventario contra para com dos das de da do e x mandado seguranca andamento protocolar intimacao cumprir exigencia notificacao".split(" "));
const words = (s: string) => norm(s).split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !STOP.has(w));

function statusOf(list: string): Status {
  const l = norm(list);
  if (/conclu|feito|feita|finaliz|arquiv/.test(l)) return "feita";
  if (/andamento|fazendo|em curso|aguard/.test(l)) return "fazendo";
  return "a_fazer";
}
const priorityOf = (labels: string[]) => {
  const l = labels.map(norm).join(" ");
  return /alta|urgent/.test(l) ? "alta" : /baixa/.test(l) ? "baixa" : "normal";
};
const tidy = (s: string) => { const t = s.trim().replace(/\s+/g, " "); return t === t.toUpperCase() && /[A-Z]/.test(t) ? t.toLowerCase().replace(/(^|[\s\-–(\[])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/\b(X|Da|De|Do|Das|Dos|E|No|Na|Com)\b/g, (m) => (m === "X" ? "x" : m.toLowerCase())).replace(/^./, (c) => c.toUpperCase()).replace(/\[(\w+)\]/g, (_, w) => `[${w[0].toUpperCase()}${w.slice(1).toLowerCase()}]`).replace(/\bInss\b/g, "INSS").replace(/\bBpc\b/g, "BPC").replace(/\bLoas\b/g, "LOAS") : t; };

/** Lê a exportação JSON de um quadro do Trello. */
function parseTrello(json: unknown, cases: { value: string; label: string }[], todayIso: string): Row[] {
  const b = json as { lists?: { id: string; name: string; closed?: boolean }[]; cards?: { id: string; name: string; desc?: string; idList: string; closed?: boolean; due?: string | null; dueComplete?: boolean; labels?: { name?: string; color?: string }[]; idChecklists?: string[] }[]; checklists?: { id: string; name: string; checkItems?: { name: string; state: string }[] }[] };
  if (!Array.isArray(b?.cards) || !Array.isArray(b?.lists)) throw new Error("formato");
  const lists = new Map(b.lists.filter((l) => !l.closed).map((l) => [l.id, l.name.replace(/^[^\p{L}\p{N}]+/u, "").trim()]));
  const checklists = new Map((b.checklists ?? []).map((c) => [c.id, c]));
  const caseWords = cases.map((c) => ({ id: c.value, w: new Set(words(c.label)) }));
  return b.cards.filter((c) => !c.closed && lists.has(c.idList)).map((c) => {
    const list = lists.get(c.idList)!;
    const labels = (c.labels ?? []).map((l) => (l.name ?? "").trim()).filter(Boolean);
    let status = c.dueComplete ? "feita" : statusOf(list);
    let due = c.due ? c.due.slice(0, 10) : null;
    if (!due && /^hoje$/i.test(norm(list).trim())) due = todayIso;
    if (/hoje/.test(norm(list)) && status === "feita") status = "a_fazer";
    const checks = (c.idChecklists ?? []).map((id) => checklists.get(id)).filter(Boolean).flatMap((cl) => (cl!.checkItems ?? []).map((i) => `${i.state === "complete" ? "☑" : "☐"} ${i.name}`));
    const extra = labels.filter((l) => !/alta|media|média|baixa|urgente/i.test(l));
    const notes = [c.desc?.trim(), checks.length ? checks.join("\n") : "", `Do Trello · lista "${list}"${extra.length ? ` · ${extra.join(", ")}` : ""}`].filter(Boolean).join("\n\n").slice(0, 5000);
    const cw = words(c.name);
    const best = caseWords.map((k) => ({ id: k.id, n: cw.filter((w) => k.w.has(w)).length })).sort((a, b2) => b2.n - a.n)[0];
    return { key: c.id, on: true, title: tidy(c.name).slice(0, 200), list, labels, status: status as Status, priority: priorityOf(labels), due, notes, caseId: best && best.n >= 1 ? best.id : "" };
  });
}

const STATUS_LABEL: Record<Status, string> = { a_fazer: "A fazer", fazendo: "Fazendo", feita: "Feita" };

export function TrelloImport({ officeId, cases }: { officeId: string; cases: { value: string; label: string }[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [pending, start] = useTransition();
  const todayIso = useMemo(() => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10), []);
  const chosen = rows.filter((r) => r.on);

  const read = async (f: File | undefined) => {
    if (!f) return;
    try { setRows(parseTrello(JSON.parse(await f.text()), cases, todayIso)); }
    catch { toast.error("Não reconheci o arquivo. Use o JSON exportado pelo Trello."); }
  };
  const set = (k: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === k ? { ...r, ...patch } : r)));

  const run = () => start(async () => {
    const r = await importTasks({ officeId, tasks: chosen.map((x) => ({ title: x.title.length >= 2 ? x.title : `${x.title}…`, notes: x.notes || null, due_date: x.due, priority: x.priority, status: x.status, case_id: x.caseId || null })) });
    if (!r.ok) { toast.error(r.error ?? "Não foi possível importar"); return; }
    toast.success(`${r.data!.created} tarefas importadas${r.data!.skipped ? ` · ${r.data!.skipped} já existiam` : ""}`);
    setOpen(false); setRows([]); router.refresh();
  });

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}><Upload className="size-4" />Importar do Trello</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Importar do Trello" description="Traga os cartões de um quadro do Trello como tarefas." className="max-w-[720px]">
          {!rows.length ? (
            <div className="flex flex-col gap-4">
              <ol className="list-decimal space-y-1.5 pl-5 text-[14px] text-text-2">
                <li>No Trello, abra o quadro e toque em <b className="text-text">⋯ (Menu)</b>.</li>
                <li>Escolha <b className="text-text">Imprimir, exportar e compartilhar → Exportar como JSON</b> e salve o arquivo.</li>
                <li>Envie o arquivo aqui. Você confere tudo antes de importar.</li>
              </ol>
              <label className="flex cursor-pointer flex-col items-center gap-2 rounded-[16px] border-2 border-dashed border-line p-8 text-center hover:bg-surface-2">
                <Upload className="size-6 text-accent" />
                <span className="text-[15px] font-medium">Escolher arquivo .json</span>
                <input type="file" accept=".json,application/json" className="sr-only" onChange={(e) => read(e.target.files?.[0])} />
              </label>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="text-[13px] text-text-2">{rows.length} cartões encontrados · {chosen.length} marcados. Lista, prazo, prioridade e processo vieram do Trello; ajuste o que quiser.</p>
              <ul className="max-h-[55dvh] divide-y divide-line overflow-y-auto rounded-[14px] border border-line">
                {rows.map((r) => (
                  <li key={r.key} className={cn("flex flex-col gap-2 p-3", !r.on && "opacity-50")}>
                    <label className="flex items-start gap-2.5">
                      <input type="checkbox" checked={r.on} onChange={(e) => set(r.key, { on: e.target.checked })} className="mt-1 size-4 accent-[var(--accent)]" />
                      <input value={r.title} onChange={(e) => set(r.key, { title: e.target.value })} className="min-w-0 flex-1 bg-transparent text-[14px] font-medium outline-none" aria-label="Título" />
                    </label>
                    <div className="flex flex-wrap items-center gap-2 pl-6 text-[12px]">
                      <span className="rounded-full bg-field px-2 py-0.5 text-text-2">{r.list}</span>
                      {r.labels.map((l) => <span key={l} className="rounded-full bg-accent-soft px-2 py-0.5 text-accent-text">{l}</span>)}
                      <select value={r.status} onChange={(e) => set(r.key, { status: e.target.value as Status })} className="rounded-md border border-line bg-surface px-1.5 py-0.5">{(Object.keys(STATUS_LABEL) as Status[]).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select>
                      <input type="date" value={r.due ?? ""} onChange={(e) => set(r.key, { due: e.target.value || null })} className="rounded-md border border-line bg-surface px-1.5 py-0.5" aria-label="Prazo" />
                      <select value={r.caseId} onChange={(e) => set(r.key, { caseId: e.target.value })} className="max-w-[220px] truncate rounded-md border border-line bg-surface px-1.5 py-0.5" aria-label="Processo">
                        <option value="">Sem processo</option>
                        {cases.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                      </select>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setRows([])} disabled={pending}>Outro arquivo</Button>
                <Button onClick={run} disabled={pending || !chosen.length}>{pending ? "Importando…" : `Importar ${chosen.length} tarefas`}</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
