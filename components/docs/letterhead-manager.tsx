"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileUp, Trash2 } from "lucide-react";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { importLetterhead, type Margins } from "@/lib/docs/letterhead-import";
import { saveLetterhead } from "@/modules/docs/letterhead-actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { toast } from "@/components/feedback/toaster";

const DEFAULT: Margins = { top: 4.5, right: 2.5, bottom: 3.5, left: 3 };

export function LetterheadManager({ scope, officeId, initialUrl, initialMargins, fallbackNote }: {
  scope: "me" | "office"; officeId: string; initialUrl: string | null; initialMargins: Margins | null; fallbackNote: string;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [current, setCurrent] = useState(initialUrl);
  const [pending, setPending] = useState<{ blob: Blob; url: string; warnings: string[] } | null>(null);
  const [m, setM] = useState<Record<keyof Margins, string>>(() => {
    const v = initialMargins ?? DEFAULT;
    return { top: String(v.top), right: String(v.right), bottom: String(v.bottom), left: String(v.left) };
  });
  const [busy, setBusy] = useState(false);

  async function pick(file: File) {
    setBusy(true);
    try {
      const r = await importLetterhead(file);
      setPending({ blob: r.blob, url: r.previewUrl, warnings: r.warnings });
      if (r.margins) setM({ top: String(r.margins.top), right: String(r.margins.right), bottom: String(r.margins.bottom), left: String(r.margins.left) });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível ler o arquivo.");
    } finally { setBusy(false); }
  }
  const margins = (): Margins | null => {
    const v = Object.fromEntries(Object.entries(m).map(([k, x]) => [k, Number(String(x).replace(",", "."))])) as Margins;
    return Object.values(v).every((n) => Number.isFinite(n) && n > 0) ? v : null;
  };

  async function save() {
    const mg = margins();
    if (!mg) return toast.error("Confira as margens.");
    setBusy(true);
    try {
      let path: string | null = null;
      const sb = createBrowserSupabase();
      if (pending) {
        const owner = scope === "me" ? (await sb.auth.getUser()).data.user?.id : officeId;
        if (!owner) throw new Error("Entre novamente.");
        const ext = pending.blob.type === "image/png" ? "png" : "jpg";
        path = `${owner}/timbrado-${Date.now()}.${ext}`;
        const { error } = await sb.storage.from(scope === "me" ? "user-assets" : "office-assets").upload(path, pending.blob, { contentType: pending.blob.type, upsert: false });
        if (error) throw new Error(scope === "office" ? "Só o titular ou um administrador pode trocar o timbrado do escritório." : "Não foi possível enviar o arquivo.");
      }
      const r = await saveLetterhead({ scope, officeId, path: pending ? path : current ? "__keep__" : null, margins: mg }).catch(() => null);
      if (!r?.ok) throw new Error((r && !r.ok && r.error) || "Não foi possível salvar.");
      if (pending) setCurrent(pending.url);
      setPending(null);
      toast.success("Papel timbrado salvo");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
    } finally { setBusy(false); }
  }
  async function remove() {
    setBusy(true);
    const r = await saveLetterhead({ scope, officeId, path: null, margins: null }).catch(() => null);
    setBusy(false);
    if (!r?.ok) return toast.error((r && !r.ok && r.error) || "Não foi possível remover.");
    setCurrent(null); setPending(null); toast.success("Papel timbrado removido"); router.refresh();
  }

  const shown = pending?.url ?? current;
  return (
    <div className="grid gap-5 sm:grid-cols-[180px_1fr]">
      <button type="button" onClick={() => input.current?.click()} disabled={busy}
        className="grid aspect-[210/297] w-full place-items-center overflow-hidden rounded-[10px] border border-dashed border-line bg-surface transition-colors hover:border-accent">
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shown} alt="Prévia do papel timbrado" className="h-full w-full object-cover" />
        ) : (
          <span className="flex flex-col items-center gap-2 px-3 text-center text-[12px] text-text-2"><FileUp className="size-6" strokeWidth={1.5} />Escolher arquivo</span>
        )}
      </button>
      <div className="flex flex-col gap-3">
        <p className="text-[13px] text-text-2">
          Envie o <strong className="font-medium text-text">arquivo do Word (.docx)</strong> com o timbrado, ou a <strong className="font-medium text-text">imagem da página A4</strong> (PNG ou JPG). Pode trocar quando quiser: os próximos documentos já saem com o novo. {current || pending ? "" : fallbackNote}
        </p>
        {pending?.warnings.map((w) => <p key={w} className="rounded-[10px] bg-warning-soft px-3 py-2 text-[13px]">{w}</p>)}
        <div className="grid grid-cols-4 gap-2">
          {(["top", "bottom", "left", "right"] as const).map((k) => (
            <Field key={k} label={{ top: "Margem sup.", bottom: "Margem inf.", left: "Esquerda", right: "Direita" }[k]} inputMode="decimal" value={m[k]} onChange={(e) => setM({ ...m, [k]: e.target.value })} hint={k === "top" ? "em cm" : undefined} />
          ))}
        </div>
        <p className="text-[12px] text-text-2">As margens definem onde o texto começa e termina, para não passar por cima do cabeçalho e do rodapé.</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => input.current?.click()} disabled={busy}><FileUp />{current || pending ? "Trocar arquivo" : "Escolher arquivo"}</Button>
          {pending || current ? <Button onClick={save} loading={busy}>Salvar</Button> : null}
          {current && !pending ? <Button variant="ghost" className="text-critical" onClick={remove} disabled={busy}><Trash2 />Remover</Button> : null}
        </div>
      </div>
      <input ref={input} type="file" accept=".docx,image/png,image/jpeg" className="sr-only" tabIndex={-1}
        onChange={(e) => { const f = e.target.files?.[0]; if (f) void pick(f); e.target.value = ""; }} />
    </div>
  );
}
