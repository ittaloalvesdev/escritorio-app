"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, KeyRound, MessageCircle } from "lucide-react";
import { createCodes, grantAccess, revokeCode, setSuspended } from "@/modules/admin/actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { toast } from "@/components/feedback/toaster";

export function CodeGenerator() {
  const router = useRouter();
  const [v, setV] = useState({ qty: "1", maxUses: "1", days: "30", note: "" });
  const [codes, setCodes] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const msg = (c: string) => `Seu acesso ao Nosso Jurídico está liberado! Crie sua conta em ${location.origin}/criar-conta e use o código ${c}.`;
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Field label="Quantidade" type="number" min={1} max={50} value={v.qty} onChange={(e) => setV({ ...v, qty: e.target.value })} />
        <Field label="Usos por código" type="number" min={1} value={v.maxUses} onChange={(e) => setV({ ...v, maxUses: e.target.value })} hint="1 = uma conta" />
        <Field label="Validade (dias)" type="number" min={0} value={v.days} onChange={(e) => setV({ ...v, days: e.target.value })} hint="0 = sem validade" />
        <Field label="Anotação" value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} placeholder="Ex.: Dra. Ana – plano anual" />
      </div>
      <div><Button loading={busy} onClick={async () => {
        setBusy(true);
        const r = await createCodes({ qty: Number(v.qty), maxUses: Number(v.maxUses), days: Number(v.days), note: v.note });
        setBusy(false);
        if (!r.ok || !r.data) return toast.error((!r.ok && r.error) || "Erro");
        setCodes(r.data); router.refresh();
      }}><KeyRound />Gerar códigos</Button></div>
      {codes.length ? (
        <ul className="flex flex-col gap-2 rounded-[14px] bg-accent-soft p-4">
          {codes.map((c) => (
            <li key={c} className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-[18px] font-semibold tracking-wider">{c}</span>
              <Button size="sm" variant="secondary" onClick={async () => { await navigator.clipboard.writeText(msg(c)); toast.success("Mensagem copiada"); }}><Copy />Copiar mensagem</Button>
              <a className="inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-control)] bg-surface px-3 text-[13px] font-medium" href={`https://wa.me/?text=${encodeURIComponent(msg(c))}`} target="_blank" rel="noopener noreferrer"><MessageCircle className="size-4" />WhatsApp</a>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function RevokeButton({ id }: { id: string }) {
  const router = useRouter();
  return <Button size="sm" variant="ghost" className="text-critical" onClick={async () => { const r = await revokeCode({ id }); if (r.ok) { toast.success("Código cancelado"); router.refresh(); } else toast.error(r.error ?? "Erro"); }}>Cancelar</Button>;
}

export function SuspendButton({ officeId, suspended, name }: { officeId: string; suspended: boolean; name: string }) {
  const router = useRouter();
  return (
    <Button size="sm" variant={suspended ? "secondary" : "ghost"} className={suspended ? "" : "text-critical"} onClick={async () => {
      if (!suspended && !window.confirm(`Suspender ${name}? A equipe perde o acesso até você reativar. Nada é apagado.`)) return;
      const r = await setSuspended({ officeId, suspended: !suspended });
      if (r.ok) { toast.success(suspended ? "Escritório reativado" : "Escritório suspenso"); router.refresh(); } else toast.error(r.error ?? "Erro");
    }}>{suspended ? "Reativar" : "Suspender"}</Button>
  );
}

export function GrantButton({ userId }: { userId: string }) {
  const router = useRouter();
  return <Button size="sm" variant="secondary" onClick={async () => { const r = await grantAccess({ userId }); if (r.ok) { toast.success("Acesso liberado"); router.refresh(); } else toast.error(r.error ?? "Erro"); }}>Liberar sem código</Button>;
}
