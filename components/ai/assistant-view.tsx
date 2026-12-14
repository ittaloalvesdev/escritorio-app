"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, FileText, Loader2, RotateCcw, Send, Sparkles } from "lucide-react";
import { askAssistant } from "@/modules/ai/actions";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select";
import { FormError } from "@/components/auth/form-bits";
import { cn } from "@/lib/utils/cn";

type Opt = { value: string; label: string };
type Doc = { id: string; name: string; case_id: string | null; mime_type: string | null };
type Msg = { role: "user" | "assistant"; text: string };

const QUICK = [
  { action: "resumo", label: "Resumir o processo", prompt: "Faça um resumo objetivo do processo: partes, pedido, fase atual e próximos passos prováveis." },
  { action: "andamentos", label: "Explicar os últimos andamentos", prompt: "Explique em linguagem simples, para eu repassar ao cliente, o que significam os andamentos mais recentes." },
  { action: "rascunho", label: "Rascunho de petição simples", prompt: "Elabore um rascunho de petição simples de juntada/manifestação adequada à fase atual do processo, com endereçamento e fechamento." },
  { action: "riscos", label: "Pontos de atenção", prompt: "Liste os pontos de atenção e riscos processuais deste caso, e o que eu deveria verificar." },
];

export function AssistantView({ officeId, cases, docs, defaultCaseId }: { officeId: string; cases: Opt[]; docs: Doc[]; defaultCaseId?: string }) {
  const [caseId, setCaseId] = useState(defaultCaseId ?? "");
  const [picked, setPicked] = useState<string[]>([]);
  const [prompt, setPrompt] = useState("");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [copied, setCopied] = useState<number | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const caseDocs = docs.filter((d) => d.case_id === caseId && d.mime_type === "application/pdf");

  useEffect(() => { setPicked([]); }, [caseId]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs, busy]);

  async function send(text: string, action = "pergunta") {
    if (text.trim().length < 2 || busy) return;
    setBusy(true);
    setError(undefined);
    const history = msgs.slice(-10);
    setMsgs((m) => [...m, { role: "user", text }]);
    setPrompt("");
    const r = await askAssistant({ officeId, caseId: caseId || null, documentIds: msgs.length ? [] : picked, history, prompt: text, action }).catch(() => ({ ok: false as const, error: "Sem conexão com o servidor." }));
    setBusy(false);
    if (!r.ok || !("data" in r) || !r.data) {
      setMsgs((m) => m.slice(0, -1));
      setPrompt(text);
      return setError(("error" in r && r.error) || "Não foi possível responder.");
    }
    setMsgs((m) => [...m, { role: "assistant", text: r.data!.text }]);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
      <aside className="flex h-fit flex-col gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-5">
        <SelectField label="Processo" value={caseId} onChange={(e) => setCaseId(e.target.value)} options={cases} placeholder="Nenhum (pergunta geral)" />
        {caseId ? (
          <div className="flex flex-col gap-2">
            <p className="text-[13px] font-medium">Documentos para ler {msgs.length ? "(só na 1ª pergunta)" : ""}</p>
            {caseDocs.length ? caseDocs.map((d) => (
              <label key={d.id} className="flex cursor-pointer items-center gap-2.5 text-[14px]">
                <input type="checkbox" disabled={msgs.length > 0 || (!picked.includes(d.id) && picked.length >= 3)} checked={picked.includes(d.id)}
                  onChange={(e) => setPicked((p) => (e.target.checked ? [...p, d.id] : p.filter((x) => x !== d.id)))} className="size-4 accent-[var(--accent)]" />
                <FileText className="size-4 shrink-0 text-text-2" aria-hidden /><span className="truncate">{d.name}</span>
              </label>
            )) : <p className="text-[13px] text-text-2">Nenhum PDF neste processo.</p>}
            <p className="text-[12px] text-text-2">Até 3 PDFs de até 8 MB.</p>
          </div>
        ) : null}
        <p className="border-t border-line pt-3 text-[12px] leading-relaxed text-text-2">
          Só o processo e os documentos escolhidos vão para a IA. A conversa não fica salva no sistema, e cada uso é registrado (sem o conteúdo). Revise sempre o resultado.
        </p>
      </aside>

      <section className="flex min-h-[60dvh] flex-col rounded-[var(--radius-card)] border border-line bg-surface">
        <div className="flex-1 overflow-y-auto p-5">
          {msgs.length === 0 ? (
            <div className="flex flex-col items-center gap-5 py-8 text-center">
              <span className="grid size-14 place-items-center rounded-2xl bg-accent-soft text-accent-text"><Sparkles className="size-6" strokeWidth={1.6} /></span>
              <div>
                <p className="text-[17px] font-semibold">Como posso ajudar?</p>
                <p className="mt-1 text-[14px] text-text-2">{caseId ? "Escolha uma ação ou escreva sua pergunta sobre o processo." : "Escolha um processo para usar o contexto dele, ou faça uma pergunta geral."}</p>
              </div>
              {caseId ? (
                <div className="flex max-w-xl flex-wrap justify-center gap-2">
                  {QUICK.map((q) => <Button key={q.action} variant="secondary" size="sm" onClick={() => send(q.prompt, q.action)}>{q.label}</Button>)}
                </div>
              ) : null}
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              {msgs.map((m, i) => (
                <div key={i} className={cn("flex flex-col gap-1.5", m.role === "user" ? "items-end" : "items-start")}>
                  <div className={cn("max-w-[92%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-[15px] leading-relaxed", m.role === "user" ? "bg-accent text-on-accent" : "bg-surface-2")}>{m.text}</div>
                  {m.role === "assistant" ? (
                    <button type="button" onClick={async () => { await navigator.clipboard.writeText(m.text); setCopied(i); setTimeout(() => setCopied(null), 1500); }}
                      className="flex items-center gap-1 text-[12px] text-text-2 hover:text-text">
                      {copied === i ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}{copied === i ? "Copiado" : "Copiar"}
                    </button>
                  ) : null}
                </div>
              ))}
              {busy ? <p className="flex items-center gap-2 text-[14px] text-text-2"><Loader2 className="size-4 animate-spin" />Pensando…</p> : null}
            </div>
          )}
          <div ref={end} />
        </div>
        <form onSubmit={(e) => { e.preventDefault(); void send(prompt); }} className="flex flex-col gap-2 border-t border-line p-3">
          <FormError message={error} />
          <div className="flex items-end gap-2">
            <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={2} placeholder="Escreva sua pergunta…" aria-label="Pergunta"
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(prompt); } }}
              className="min-h-12 flex-1 resize-none rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2.5 text-[15px] outline-none focus:border-accent focus:ring-4 focus:ring-accent/15" />
            {msgs.length ? <Button type="button" variant="ghost" size="icon" aria-label="Nova conversa" onClick={() => { setMsgs([]); setError(undefined); }}><RotateCcw /></Button> : null}
            <Button type="submit" size="icon" aria-label="Enviar" loading={busy} disabled={prompt.trim().length < 2}>{busy ? null : <Send />}</Button>
          </div>
        </form>
      </section>
    </div>
  );
}
