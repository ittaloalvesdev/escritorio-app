"use client";

import { useState } from "react";
import { CalendarPlus, Check, Copy, RefreshCw, Smartphone, Unlink } from "lucide-react";
import { createCalendarLink, revokeCalendarLink } from "@/modules/agenda/actions";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { toast } from "@/components/feedback/toaster";
import { formatDate } from "@/lib/utils/format";

/**
 * Liga a agenda ao calendário do celular por assinatura (iCalendar):
 * compromissos e prazos aparecem no app de calendário e se atualizam sozinhos.
 */
export function CalendarConnect({ connectedSince }: { connectedSince: string | null }) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const [since, setSince] = useState(connectedSince);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  async function generate() {
    setBusy(true);
    const r = await createCalendarLink();
    setBusy(false);
    if (!r.ok || !r.data) return toast.error(r.ok ? "Não foi possível gerar o link." : r.error ?? "Não foi possível gerar o link.");
    setUrl(`${window.location.origin}/api/calendario/${r.data.token}.ics`);
    setSince(new Date().toISOString());
  }

  const webcal = url?.replace(/^https?:/, "webcal:");
  const google = webcal ? `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}` : "";

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        <Smartphone />
        <span className="sm:hidden">Celular</span>
        <span className="max-sm:hidden">{since ? "Calendário do celular" : "Conectar ao celular"}</span>
      </Button>
      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setUrl(null); }}>
        <DialogContent
          title="Agenda no calendário do celular"
          description="Seus compromissos e prazos de todos os escritórios aparecem no app de calendário do iPhone, Mac, Android ou Outlook, e se atualizam sozinhos."
          className="w-[min(94vw,520px)]"
        >
          {!url ? (
            <div className="flex flex-col gap-4">
              {since ? (
                <p className="rounded-[10px] bg-success-soft px-3.5 py-2.5 text-[13px] text-success">Conectado desde {formatDate(since)}.</p>
              ) : null}
              <p className="text-[13px] leading-relaxed text-text-2">
                O link é pessoal: quem tiver o link vê os títulos dos seus compromissos e prazos. Não compartilhe. Se perder o celular, gere um novo link aqui: o anterior para de funcionar na hora.
              </p>
              <div className="flex flex-wrap justify-end gap-2">
                {since ? (
                  <Button
                    variant="ghost"
                    onClick={async () => {
                      await revokeCalendarLink();
                      setSince(null);
                      toast.success("Calendário desconectado");
                    }}
                  >
                    <Unlink />Desconectar
                  </Button>
                ) : null}
                <Button onClick={generate} loading={busy}>
                  {since ? <><RefreshCw />Gerar novo link</> : "Gerar meu link"}
                </Button>
              </div>
            </div>
          ) : (
            <div className="anim-fade flex flex-col gap-3">
              <a href={webcal} className={buttonVariants({ size: "lg" })}><CalendarPlus />Adicionar no iPhone ou Mac</a>
              <a href={google} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "secondary", size: "lg" })}>Adicionar no Google Agenda</a>
              <Button
                variant="ghost"
                onClick={async () => {
                  await navigator.clipboard.writeText(url);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
              >
                {copied ? <Check /> : <Copy />}
                {copied ? "Link copiado" : "Copiar link (Outlook e outros)"}
              </Button>
              <ul className="mt-1 flex list-disc flex-col gap-1.5 pl-5 text-[12.5px] leading-relaxed text-text-2">
                <li>No iPhone, toque em “Adicionar no iPhone” e confirme em “Assinar”.</li>
                <li>No Android, abra o Google Agenda no computador pelo botão acima; ele aparece no celular em seguida.</li>
                <li>O calendário do celular busca novidades periodicamente (no iPhone, ajuste em Ajustes → Calendário → Contas → Buscar Dados).</li>
              </ul>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
