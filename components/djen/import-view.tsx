"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Search } from "lucide-react";
import { importDjen, searchDjen, type FoundCase } from "@/modules/djen/actions";
import { formatCNJ, formatDate } from "@/lib/utils/format";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select";
import { FormError } from "@/components/auth/form-bits";
import { EmptyState } from "@/components/feedback/empty-state";
import { toast } from "@/components/feedback/toaster";

const POLO: Record<string, string> = { A: "polo ativo", P: "polo passivo", T: "terceiro" };
type Pick = { on: boolean; client: string; title: string };

export function ImportView({ officeId, officeSlug, oab, uf }: { officeId: string; officeSlug: string; oab: string; uf: string }) {
  const router = useRouter();
  const [q, setQ] = useState({ oab, uf, days: "90" });
  const [found, setFound] = useState<FoundCase[] | null>(null);
  const [truncated, setTruncated] = useState(false);
  const [picks, setPicks] = useState<Record<string, Pick>>({});
  const [busy, setBusy] = useState<"search" | "import" | null>(null);
  const [error, setError] = useState<string>();

  async function search(e: React.FormEvent) {
    e.preventDefault();
    setBusy("search"); setError(undefined);
    const r = await searchDjen({ officeId, oab: q.oab, uf: q.uf.toUpperCase(), days: Number(q.days) }).catch(() => ({ ok: false as const, error: "Sem conexão." }));
    setBusy(null);
    if (!r.ok || !("data" in r) || !r.data) return setError(("error" in r && r.error) || "Não foi possível buscar.");
    setFound(r.data.cases); setTruncated(r.data.truncated);
    const next: Record<string, Pick> = {};
    for (const c of r.data.cases) {
      const first = c.parties.find((p) => p.polo === "A") ?? c.parties[0];
      const other = c.parties.find((p) => p !== first);
      next[c.number] = { on: !c.existingCaseId, client: first?.name ?? "", title: `${c.cls ?? "Processo"}${other ? ` – ${other.name}` : ""}`.slice(0, 200) };
    }
    setPicks(next);
  }

  const chosen = Object.entries(picks).filter(([, p]) => p.on);
  async function runImport() {
    if (chosen.some(([, p]) => p.client.trim().length < 2)) return setError("Escolha o cliente de cada processo marcado.");
    setBusy("import"); setError(undefined);
    const r = await importDjen({ officeId, oab: q.oab, uf: q.uf.toUpperCase(), days: Number(q.days), picks: chosen.slice(0, 30).map(([number, p]) => ({ number, clientName: p.client.trim(), title: p.title.trim() })) })
      .catch(() => ({ ok: false as const, error: "Sem conexão." }));
    setBusy(null);
    if (!r.ok || !("data" in r) || !r.data) return setError(("error" in r && r.error) || "Não foi possível importar.");
    toast.success(`${r.data.cases} processos e ${r.data.clients} clientes cadastrados`, { description: `${r.data.updates} andamentos e publicações gravados. Complete os cadastros dos clientes (CPF, endereço).` });
    router.push(`/${officeSlug}/processos`);
  }

  return (
    <div className="flex flex-col gap-5">
      <form onSubmit={search} className="grid gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-5 sm:grid-cols-[1fr_90px_180px_auto] sm:items-end">
        <Field label="Número da OAB" value={q.oab} onChange={(e) => setQ({ ...q, oab: e.target.value.replace(/[^\dA-Za-z]/g, "") })} inputMode="numeric" />
        <Field label="UF" value={q.uf} maxLength={2} onChange={(e) => setQ({ ...q, uf: e.target.value.toUpperCase() })} />
        <SelectField label="Publicações dos últimos" value={q.days} onChange={(e) => setQ({ ...q, days: e.target.value })} options={[{ value: "30", label: "30 dias" }, { value: "90", label: "90 dias" }, { value: "180", label: "6 meses" }, { value: "365", label: "1 ano" }]} />
        <Button type="submit" loading={busy === "search"}><Search />Buscar no DJEN</Button>
      </form>
      <FormError message={error} />
      {found === null ? (
        <p className="text-[14px] text-text-2">
          A busca usa o Diário de Justiça Eletrônico Nacional (CNJ), que reúne as intimações de todos os tribunais. Aparecem os processos com alguma publicação no seu nome no período escolhido. Os andamentos vêm depois pelo DataJud.
        </p>
      ) : found.length === 0 ? (
        <div className="rounded-[var(--radius-card)] border border-line bg-surface"><EmptyState icon={Search} title="Nenhuma publicação encontrada" description="Tente um período maior ou confira o número e a UF da OAB." /></div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[14px] text-text-2">{found.length} processos encontrados{truncated ? " (o DJEN limitou a busca: diminua o período para ver o resto)" : ""}. Marque os que quer trazer e confira quem é o cliente.</p>
            <Button onClick={runImport} loading={busy === "import"} disabled={!chosen.length}><Download />Importar {chosen.length ? `${Math.min(chosen.length, 30)} ` : ""}selecionados</Button>
          </div>
          {chosen.length > 30 ? <p className="text-[13px] text-warning">Importamos até 30 por vez. Depois, busque de novo para os demais.</p> : null}
          <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
            {found.map((c) => {
              const p = picks[c.number];
              const upd = (x: Partial<Pick>) => setPicks((all) => ({ ...all, [c.number]: { ...all[c.number], ...x } }));
              return (
                <li key={c.number} className="flex flex-col gap-3 px-4 py-4 sm:px-5">
                  <label className="flex cursor-pointer items-start gap-3">
                    <input type="checkbox" checked={!!p?.on} onChange={(e) => upd({ on: e.target.checked })} className="mt-1 size-4 accent-[var(--accent)]" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-mono text-[14px]">{formatCNJ(c.number)}</span>
                      <span className="block text-[13px] text-text-2">{[c.tribunal, c.cls, c.organ].filter(Boolean).join(" · ")} · {c.publications} {c.publications === 1 ? "publicação" : "publicações"}, a última em {formatDate(c.lastDate)}</span>
                      {c.existingCaseId ? <span className="mt-1 block text-[13px] font-medium text-success">Já cadastrado: as publicações novas entram nele.</span> : null}
                    </span>
                  </label>
                  {p?.on ? (
                    <div className="grid gap-3 pl-7 sm:grid-cols-2">
                      <SelectField label="Cliente" value={c.parties.some((x) => x.name === p.client) ? p.client : "__outro"} onChange={(e) => upd({ client: e.target.value === "__outro" ? "" : e.target.value })}
                        options={[...c.parties.map((x) => ({ value: x.name, label: `${x.name}${x.polo && POLO[x.polo] ? ` (${POLO[x.polo]})` : ""}` })), { value: "__outro", label: "Outro nome…" }]} />
                      {c.parties.some((x) => x.name === p.client) ? (
                        <Field label="Nome do processo" value={p.title} onChange={(e) => upd({ title: e.target.value })} />
                      ) : (
                        <Field label="Nome do cliente" value={p.client} onChange={(e) => upd({ client: e.target.value })} />
                      )}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
