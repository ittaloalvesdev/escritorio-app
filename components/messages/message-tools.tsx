"use client";

import { useMemo, useState } from "react";
import { Check, Mail, MessageCircle, Send } from "lucide-react";
import { caseUpdateDraft, logClientMessage } from "@/modules/messages/actions";
import { fill, OCCASIONS, waLink } from "@/lib/messages/occasions";
import { Button } from "@/components/ui/button";
import { TextareaField } from "@/components/ui/textarea";
import { SelectField } from "@/components/ui/select";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { toast } from "@/components/feedback/toaster";

const mailto = (email: string, subject: string, body: string) => `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

/** Botão "Avisar cliente" do processo: monta a atualização e abre o WhatsApp ou o e-mail. */
export function NotifyClientButton({ officeId, caseId }: { officeId: string; caseId: string }) {
  const [open, setOpen] = useState(false);
  const [d, setD] = useState<{ text: string; phone: string | null; email: string | null; clientId: string; clientName: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const log = (channel: "whatsapp" | "email") => d && void logClientMessage({ officeId, clientId: d.clientId, caseId, kind: "atualizacao", channel, body: d.text });
  return (
    <>
      <Button variant="secondary" loading={busy} onClick={async () => {
        setBusy(true); const r = await caseUpdateDraft({ caseId }); setBusy(false);
        if (!r.ok || !r.data) return toast.error((!r.ok && r.error) || "Não foi possível montar a mensagem.");
        setD(r.data); setOpen(true);
      }}><Send />Avisar cliente</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={`Atualização para ${d?.clientName ?? "o cliente"}`} className="w-[min(94vw,560px)]">
          {d ? (
            <div className="flex flex-col gap-4">
              <TextareaField label="Mensagem (pode editar)" value={d.text} onChange={(e) => setD({ ...d, text: e.target.value })} rows={12} />
              <div className="flex flex-wrap justify-end gap-2">
                {d.email ? <a href={mailto(d.email, "Atualização do seu processo", d.text)} onClick={() => log("email")} className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] bg-field px-4 text-[14px] font-medium"><Mail className="size-4" />E-mail</a> : null}
                <a href={waLink(d.phone, d.text)} target="_blank" rel="noopener noreferrer" onClick={() => { log("whatsapp"); toast.success("Registrado no histórico do cliente"); }} className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] bg-accent px-4 text-[14px] font-medium text-on-accent"><MessageCircle className="size-4" />Enviar no WhatsApp</a>
              </div>
              {!d.phone ? <p className="text-[13px] text-text-2">O cliente não tem celular cadastrado: o WhatsApp vai pedir para você escolher o contato.</p> : null}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

type C = { id: string; name: string; phone: string | null; email: string | null; birth: string | null; sentAt: string | null };

/** Fila de envio de mensagens comemorativas: um toque por cliente abre o WhatsApp já com o texto. */
export function OccasionSender({ officeId, clients, signature, initialOccasion }: { officeId: string; clients: C[]; signature: string; initialOccasion: string }) {
  const [occ, setOcc] = useState(initialOccasion);
  const [text, setText] = useState(OCCASIONS.find((o) => o.key === initialOccasion)?.text ?? "");
  const [sent, setSent] = useState<Set<string>>(new Set());
  const [q, setQ] = useState("");
  const list = useMemo(() => clients.filter((c) => c.name.toLowerCase().includes(q.toLowerCase())), [clients, q]);
  const label = OCCASIONS.find((o) => o.key === occ)?.label ?? "";
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="flex flex-col gap-4">
        <SelectField label="Ocasião" value={occ} onChange={(e) => { setOcc(e.target.value); setText(OCCASIONS.find((o) => o.key === e.target.value)?.text ?? ""); }} options={OCCASIONS.map((o) => ({ value: o.key, label: o.label }))} />
        <TextareaField label="Texto" value={text} onChange={(e) => setText(e.target.value)} rows={10} hint="{nome} vira o primeiro nome de cada cliente; {assinatura}, o seu nome." />
        <div className="rounded-[12px] bg-surface-2 p-4">
          <p className="mb-1 text-[12px] font-medium text-text-2">Prévia</p>
          <p className="whitespace-pre-wrap text-[14px]">{fill(text, clients[0]?.name ?? "Maria", signature)}</p>
        </div>
        <Button variant="secondary" onClick={async () => { await navigator.clipboard.writeText(fill(text, "", signature).replace("Olá, !", "Olá!")); toast.success("Texto copiado para lista de transmissão"); }}>Copiar texto para lista de transmissão</Button>
      </div>
      <div className="flex flex-col gap-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filtrar clientes…" aria-label="Filtrar clientes" className="h-10 rounded-[var(--radius-control)] border border-line bg-surface px-3 text-[14px]" />
        <p className="text-[13px] text-text-2">{list.length} clientes · {sent.size} enviados agora. O WhatsApp não permite envio automático em massa sem um contrato pago com a Meta, então aqui cada toque abre a conversa já pronta.</p>
        <ul className="max-h-[60dvh] divide-y divide-line overflow-y-auto rounded-[var(--radius-card)] border border-line bg-surface">
          {list.map((c) => {
            const body = fill(text, c.name, signature);
            const done = sent.has(c.id);
            return (
              <li key={c.id} className="flex items-center gap-3 px-4 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-medium">{c.name}</span>
                  <span className="block text-[12px] text-text-2">{c.phone ? "WhatsApp" : c.email ? "Só e-mail" : "Sem contato"}{c.sentAt ? ` · último envio ${new Date(c.sentAt).toLocaleDateString("pt-BR")}` : ""}</span>
                </span>
                {done ? <span className="flex items-center gap-1 text-[13px] text-success"><Check className="size-4" />Enviado</span> : null}
                {c.phone ? (
                  <a href={waLink(c.phone, body)} target="_blank" rel="noopener noreferrer" aria-label={`Enviar para ${c.name} no WhatsApp`}
                    onClick={() => { setSent((s) => new Set(s).add(c.id)); void logClientMessage({ officeId, clientId: c.id, kind: occ === "aniversario" ? "aniversario" : "comemorativa", occasion: label, channel: "whatsapp", body }); }}
                    className="grid size-9 place-items-center rounded-[10px] bg-accent text-on-accent"><MessageCircle className="size-4" /></a>
                ) : c.email ? (
                  <a href={mailto(c.email, label, body)} aria-label={`Enviar para ${c.name} por e-mail`}
                    onClick={() => { setSent((s) => new Set(s).add(c.id)); void logClientMessage({ officeId, clientId: c.id, kind: "comemorativa", occasion: label, channel: "email", body }); }}
                    className="grid size-9 place-items-center rounded-[10px] bg-field"><Mail className="size-4" /></a>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
