"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Handshake, MessageCircle, Send, Share2, Trash2, UserPlus } from "lucide-react";
import { acceptPartner, addPartnerComment, endPartner, invitePartner, shareCase, unshareCase, type PartnerComment } from "@/modules/partners/actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select";
import { TextareaField } from "@/components/ui/textarea";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Avatar } from "@/components/ui/page";
import { FormError } from "@/components/auth/form-bits";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { toast } from "@/components/feedback/toaster";

export function InvitePartnerForm({ officeId, officeName }: { officeId: string; officeName: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [link, setLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const msg = (l: string) => `Olá! Quero firmar uma parceria com você no Nosso Jurídico (${officeName}). Aceite pelo link: ${l}`;
  return (
    <div className="flex flex-col gap-4">
      <form className="flex flex-col gap-3" onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setError(undefined);
        const r = await invitePartner({ officeId, email, note: note || undefined });
        setBusy(false);
        if (!r.ok || !r.data) return setError((!r.ok && r.error) || "Não foi possível convidar.");
        setLink(r.data.link); setEmail(""); setNote(""); router.refresh();
      }}>
        <FormError message={error} />
        <Field label="E-mail do(a) advogado(a) parceiro(a)" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <TextareaField label="Recado (opcional)" value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Ex.: parceria nas ações previdenciárias de Juazeiro" />
        <div className="flex justify-end"><Button type="submit" loading={busy} disabled={!email}><UserPlus />Gerar convite</Button></div>
      </form>
      {link ? (
        <div className="flex flex-col gap-2 rounded-[12px] bg-accent-soft p-4">
          <p className="text-[14px] font-medium">Convite criado. Envie o link (vale 14 dias):</p>
          <p className="break-all font-mono text-[12px] text-text-2">{link}</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={async () => { await navigator.clipboard.writeText(msg(link)); toast.success("Mensagem copiada"); }}><Copy />Copiar mensagem</Button>
            <a href={`https://wa.me/?text=${encodeURIComponent(msg(link))}`} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-control)] bg-surface px-3 text-[13px] font-medium"><MessageCircle className="size-4" />Enviar no WhatsApp</a>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function EndPartnerButton({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="ghost" className="text-critical" onClick={() => setOpen(true)}>Encerrar</Button>
      <ConfirmDialog open={open} onOpenChange={setOpen} title={`Encerrar a parceria com ${name}?`} description="Os processos compartilhados deixam de aparecer para os dois escritórios na hora. Os comentários ficam guardados." confirmLabel="Encerrar parceria" destructive
        onConfirm={async () => { const r = await endPartner({ id }); if (!r.ok) return void toast.error(r.error ?? "Não foi possível encerrar."); toast.success("Parceria encerrada"); router.refresh(); }} />
    </>
  );
}

export function UnshareButton({ shareId }: { shareId: string }) {
  const router = useRouter();
  return <Button size="icon" variant="ghost" aria-label="Parar de compartilhar" className="hover:text-critical" onClick={async () => { const r = await unshareCase({ shareId }); if (!r.ok) return toast.error(r.error ?? "Erro"); toast.success("Compartilhamento removido"); router.refresh(); }}><Trash2 /></Button>;
}

export function ShareCaseButton({ caseId, partners, current }: { caseId: string; partners: { id: string; name: string }[]; current: { partnershipId: string; fee: number | null; docs: boolean } | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pid, setPid] = useState(current?.partnershipId ?? partners[0]?.id ?? "");
  const [fee, setFee] = useState(current?.fee != null ? String(current.fee) : "");
  const [docs, setDocs] = useState(current?.docs ?? false);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}><Share2 />{current ? "Parceria" : "Compartilhar"}</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Compartilhar com parceiro" className="w-[min(94vw,480px)]">
          {partners.length ? (
            <form className="flex flex-col gap-4" onSubmit={async (e) => {
              e.preventDefault(); setBusy(true);
              const r = await shareCase({ caseId, partnershipId: pid, fee: fee ? Number(fee.replace(",", ".")) : null, docs });
              setBusy(false);
              if (!r.ok) return toast.error(r.error ?? "Não foi possível compartilhar.");
              toast.success("Processo compartilhado"); setOpen(false); router.refresh();
            }}>
              <SelectField label="Parceiro" value={pid} onChange={(e) => setPid(e.target.value)} options={partners.map((p) => ({ value: p.id, label: p.name }))} />
              <Field label="Parte do parceiro nos honorários (%)" inputMode="decimal" value={fee} onChange={(e) => setFee(e.target.value)} placeholder="Ex.: 50" hint="Fica registrado para os dois escritórios." />
              <label className="flex items-start gap-2.5 text-[14px]"><input type="checkbox" checked={docs} onChange={(e) => setDocs(e.target.checked)} className="mt-0.5 size-4 accent-[var(--accent)]" />Liberar os documentos deste processo para o parceiro</label>
              <p className="text-[13px] text-text-2">O parceiro vê os dados do processo, as partes, os andamentos, os prazos e as audiências, e pode comentar. Ele não vê o cadastro do cliente, o financeiro nem os outros processos.</p>
              <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button><Button type="submit" loading={busy}><Handshake />{current ? "Salvar" : "Compartilhar"}</Button></div>
            </form>
          ) : <p className="text-[14px] text-text-2">Você ainda não tem parcerias ativas. Convide um(a) advogado(a) na aba Parcerias.</p>}
        </DialogContent>
      </Dialog>
    </>
  );
}

export function PartnerThread({ caseId, officeId, meId, initial }: { caseId: string; officeId: string; meId: string; initial: PartnerComment[] }) {
  const [items, setItems] = useState(initial);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex flex-col gap-3">
      {items.length ? (
        <ul className="flex flex-col gap-3">
          {items.map((c) => (
            <li key={c.id} className="flex gap-3">
              <Avatar name={c.author_name} size={32} />
              <div className="min-w-0 flex-1">
                <p className="text-[13px]"><span className="font-semibold">{c.author_id === meId ? "Você" : c.author_name}</span> <span className="text-text-2">· {c.author_office_name} · {new Date(c.created_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Fortaleza" })}</span></p>
                <p className="whitespace-pre-wrap text-[15px] leading-relaxed">{c.body}</p>
              </div>
            </li>
          ))}
        </ul>
      ) : <p className="text-[14px] text-text-2">Nenhum comentário entre os escritórios ainda.</p>}
      <form className="flex items-end gap-2" onSubmit={async (e) => {
        e.preventDefault(); if (!text.trim()) return; setBusy(true);
        const r = await addPartnerComment({ caseId, officeId, body: text });
        setBusy(false);
        if (!r.ok || !r.data) return toast.error((!r.ok && r.error) || "Erro");
        setItems((l) => [...l, r.data!]); setText("");
      }}>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} aria-label="Comentário para o parceiro" placeholder="Escreva para o escritório parceiro…" className="min-h-10 flex-1 resize-none rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2 text-[15px] outline-none focus:border-accent" />
        <Button type="submit" size="icon" aria-label="Enviar comentário" loading={busy} disabled={!text.trim()}>{busy ? null : <Send />}</Button>
      </form>
    </div>
  );
}

export function AcceptPartnerForm({ token, offices }: { token: string; offices: { id: string; name: string }[] }) {
  const router = useRouter();
  const [office, setOffice] = useState(offices[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  return (
    <div className="flex flex-col gap-3">
      <FormError message={error} />
      {offices.length > 1 ? <SelectField label="Aceitar pelo escritório" value={office} onChange={(e) => setOffice(e.target.value)} options={offices.map((o) => ({ value: o.id, label: o.name }))} /> : null}
      <Button loading={busy} onClick={async () => {
        setBusy(true); setError(undefined);
        const r = await acceptPartner({ token, officeId: office });
        setBusy(false);
        if (!r.ok || !r.data) return setError((!r.ok && r.error) || "Não foi possível aceitar.");
        toast.success("Parceria firmada"); router.push(`/${r.data.slug}/parcerias`);
      }}><Handshake />Aceitar parceria</Button>
    </div>
  );
}
