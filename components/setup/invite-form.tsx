"use client";

import { useState } from "react";
import { Check, Copy, Plus, X } from "lucide-react";
import { createInvites } from "@/modules/office/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/feedback/toaster";

const ROLES = [
  { value: "advogado", label: "Advogado" },
  { value: "estagiario", label: "Estagiário" },
  { value: "administrador", label: "Administrador" },
  { value: "financeiro", label: "Financeiro" },
];

type Row = { email: string; role: string };

/**
 * Gera links de convite. O link é mostrado uma vez para você copiar e
 * mandar (WhatsApp, e-mail); no banco fica só uma impressão digital dele.
 */
export function InviteForm({ officeId, onCreated }: { officeId: string; onCreated?: () => void }) {
  const [rows, setRows] = useState<Row[]>([{ email: "", role: "advogado" }]);
  const [links, setLinks] = useState<{ email: string; link: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const filled = rows.filter((r) => r.email.trim());

  async function submit() {
    if (!filled.length) return;
    setBusy(true);
    const res = await createInvites({ officeId, invites: filled });
    setBusy(false);
    if (!res.ok) return toast.error(res.error ?? "Não foi possível criar os convites.");
    setLinks((l) => [...(res.data ?? []), ...l]);
    setRows([{ email: "", role: "advogado" }]);
    toast.success(filled.length > 1 ? "Convites criados" : "Convite criado");
    onCreated?.();
  }

  async function copy(link: string) {
    await navigator.clipboard.writeText(link);
    setCopied(link);
    setTimeout(() => setCopied(null), 1600);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        {rows.map((r, i) => (
          <div key={i} className="flex gap-2">
            <Input
              type="email"
              aria-label={`E-mail da pessoa ${i + 1}`}
              placeholder="email@exemplo.com"
              value={r.email}
              onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, email: e.target.value } : x)))}
            />
            <select
              aria-label={`Papel da pessoa ${i + 1}`}
              value={r.role}
              onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, role: e.target.value } : x)))}
              className="h-10 w-40 shrink-0 rounded-[var(--radius-control)] border border-line bg-surface px-2.5 text-[14px] text-text"
            >
              {ROLES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            {rows.length > 1 ? (
              <Button type="button" variant="ghost" size="icon" aria-label="Remover linha" onClick={() => setRows(rows.filter((_, j) => j !== i))}>
                <X />
              </Button>
            ) : null}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="secondary" onClick={() => setRows([...rows, { email: "", role: "advogado" }])} disabled={rows.length >= 10}>
          <Plus />Outra pessoa
        </Button>
        <Button type="button" onClick={submit} loading={busy} disabled={!filled.length}>Gerar convites</Button>
      </div>

      {links.length ? (
        <div className="anim-fade flex flex-col divide-y divide-line rounded-[var(--radius-card)] border border-line bg-surface">
          <p className="px-4 py-3 text-[13px] text-text-2">Copie cada link e envie para a pessoa. Ele vale por 7 dias e só funciona com o e-mail indicado.</p>
          {links.map((l) => (
            <div key={l.link} className="flex items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1 truncate text-[14px]">{l.email}</span>
              <Button type="button" variant="secondary" size="sm" onClick={() => copy(l.link)}>
                {copied === l.link ? <Check /> : <Copy />}
                {copied === l.link ? "Copiado" : "Copiar link"}
              </Button>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
