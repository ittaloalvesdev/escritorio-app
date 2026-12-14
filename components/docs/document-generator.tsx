"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, FileText, Wand2 } from "lucide-react";
import { TEMPLATES, type TemplateKey } from "@/lib/docs/templates";
import { createDocument, draftDocument } from "@/modules/docs/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select";
import { TextareaField } from "@/components/ui/textarea";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { FormError } from "@/components/auth/form-bits";
import { toast } from "@/components/feedback/toaster";
import { downloadAs } from "@/lib/utils/download";

type Opt = { value: string; label: string };
export type GenPreset = { template?: TemplateKey; clientId?: string; caseId?: string | null; contractId?: string | null };

export function DocumentGenerator({ open, onOpenChange, officeId, clients, cases, lawyers, defaultLawyer, preset }: {
  open: boolean; onOpenChange: (o: boolean) => void; officeId: string; clients: Opt[]; cases: Opt[]; lawyers: Opt[]; defaultLawyer?: string; preset?: GenPreset;
}) {
  const router = useRouter();
  const init = () => ({ template: preset?.template ?? ("contrato" as TemplateKey), clientId: preset?.clientId ?? "", caseId: preset?.caseId ?? "", lawyerId: defaultLawyer ?? lawyers[0]?.value ?? "", object: "" });
  const [v, setV] = useState(init);
  const [step, setStep] = useState<"dados" | "texto" | "pronto">("dados");
  const [text, setText] = useState("");
  const [missing, setMissing] = useState(0);
  const [done, setDone] = useState<{ pdfUrl: string; docxUrl: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [seen, setSeen] = useState(false);
  if (open && !seen) { setSeen(true); setV(init()); setStep("dados"); setText(""); setDone(null); setError(undefined); }
  if (!open && seen) setSeen(false);
  const set = (p: Partial<typeof v>) => setV((x) => ({ ...x, ...p }));

  async function fill() {
    setBusy(true); setError(undefined);
    const r = await draftDocument({ officeId, ...v, caseId: v.caseId || null, contractId: preset?.contractId ?? null });
    setBusy(false);
    if (!r.ok || !r.data) return setError((!r.ok && r.error) || "Não foi possível preencher.");
    setText(r.data.text); setMissing(r.data.missing); setStep("texto");
  }
  async function generate() {
    setBusy(true); setError(undefined);
    const r = await createDocument({ officeId, template: v.template, clientId: v.clientId, caseId: v.caseId || null, contractId: preset?.contractId ?? null, text, lawyerId: v.lawyerId || null });
    setBusy(false);
    if (!r.ok || !r.data) return setError((!r.ok && r.error) || "Não foi possível gerar.");
    setDone(r.data); setStep("pronto"); toast.success("Documento salvo nos documentos do cliente"); router.refresh();
  }
  const objLabel = v.template === "procuracao" ? "Finalidade (opcional)" : v.template === "contrato" ? "Objeto do contrato (opcional)" : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={step === "pronto" ? "Documento pronto" : "Gerar documento no timbrado"} className="max-h-[92dvh] w-[min(96vw,760px)] overflow-y-auto">
        <div className="flex flex-col gap-4">
          <FormError message={error} />
          {step === "dados" ? (
            <>
              <SelectField label="Modelo" value={v.template} onChange={(e) => set({ template: e.target.value as TemplateKey })} options={TEMPLATES.map((t) => ({ value: t.key, label: t.label }))} />
              <SelectField label="Cliente" value={v.clientId} onChange={(e) => set({ clientId: e.target.value })} options={clients} placeholder="Escolha o cliente" />
              <SelectField label="Processo (opcional)" value={v.caseId} onChange={(e) => set({ caseId: e.target.value })} options={cases} placeholder="Nenhum" />
              <SelectField label="Advogado(a) que assina" value={v.lawyerId} onChange={(e) => set({ lawyerId: e.target.value })} options={lawyers} placeholder="Cadastre a OAB no seu perfil" />
              {objLabel ? <TextareaField label={objLabel} value={v.object} onChange={(e) => set({ object: e.target.value })} rows={3} placeholder={v.template === "contrato" ? "Ex.: ajuizamento de ação de aposentadoria por idade rural contra o INSS e acompanhamento até o fim" : "Ex.: propor ação de inventário dos bens deixados por…"} /> : null}
              <p className="text-[13px] text-text-2">Os dados vêm do cadastro do cliente{preset?.contractId ? ", do contrato e das parcelas lançadas" : ""}. Você revisa o texto antes de gerar.</p>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
                <Button onClick={fill} loading={busy} disabled={!v.clientId || !v.lawyerId}><Wand2 />Preencher</Button>
              </div>
            </>
          ) : step === "texto" ? (
            <>
              {missing ? <p className="rounded-[10px] bg-warning-soft px-3 py-2 text-[13px] text-text">Faltam {missing} {missing === 1 ? "dado" : "dados"} entre colchetes [ ]. Complete aqui ou no cadastro do cliente e preencha de novo.</p> : null}
              <TextareaField label="Texto (pode editar)" value={text} onChange={(e) => setText(e.target.value)} rows={18} />
              <p className="text-[12px] text-text-2">**texto** fica em negrito · linha começando com &gt; fica centralizada · parágrafos separados por linha em branco.</p>
              <div className="flex justify-between gap-2">
                <Button variant="ghost" onClick={() => setStep("dados")}>Voltar</Button>
                <Button onClick={generate} loading={busy}><FileText />Gerar PDF e Word</Button>
              </div>
            </>
          ) : done ? (
            <>
              <p className="text-[15px]"><span className="font-medium">{done.name}</span> foi salvo nos documentos do cliente{v.caseId ? " e do processo" : ""}.</p>
              <div className="flex flex-wrap gap-2">
                <a href={done.pdfUrl} onClick={(e) => { e.preventDefault(); void downloadAs(done.pdfUrl, `${done.name}.pdf`); }} className={buttonVariants()}><Download />Baixar PDF</a>
                <a href={done.docxUrl} onClick={(e) => { e.preventDefault(); void downloadAs(done.docxUrl, `${done.name}.docx`); }} className={buttonVariants({ variant: "secondary" })}><Download />Baixar Word</a>
              </div>
              <div className="flex justify-end"><Button variant="ghost" onClick={() => onOpenChange(false)}>Fechar</Button></div>
            </>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
