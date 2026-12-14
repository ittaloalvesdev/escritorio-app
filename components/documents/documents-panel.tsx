"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, Eye, FileArchive, FileAudio, FileImage, FileSpreadsheet, FileText, FileUp, FolderOpen, Loader2, Trash2 } from "lucide-react";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { deleteDocument, documentUrl, registerDocument } from "@/modules/documents/actions";
import { downloadAs } from "@/lib/utils/download";
import { formatBytes, relativeTime } from "@/lib/utils/format";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/feedback/empty-state";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { toast } from "@/components/feedback/toaster";
import { cn } from "@/lib/utils/cn";

export type DocItem = {
  id: string;
  name: string;
  size_bytes: number;
  mime_type: string | null;
  created_at: string;
  client?: { id: string; name: string } | null;
  case?: { id: string; title: string } | null;
};

const MAX = 25 * 1024 * 1024;
const ACCEPT = ".pdf,.doc,.docx,.xls,.xlsx,.odt,.txt,.png,.jpg,.jpeg,.webp,.heic,.mp3,.m4a,.ogg,.mp4";

function iconFor(mime: string | null) {
  if (!mime) return FileText;
  if (mime.startsWith("image/")) return FileImage;
  if (mime.startsWith("audio/") || mime.startsWith("video/")) return FileAudio;
  if (mime.includes("sheet") || mime.includes("excel")) return FileSpreadsheet;
  if (mime.includes("zip")) return FileArchive;
  return FileText;
}

/** Nome seguro para o Storage (sem acentos e símbolos), mantendo a extensão. */
function storageName(name: string) {
  const dot = name.lastIndexOf(".");
  const base = (dot > 0 ? name.slice(0, dot) : name).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9-_]+/g, "-").slice(0, 60);
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, "") : "";
  return `${crypto.randomUUID().slice(0, 8)}-${base || "arquivo"}${ext ? "." + ext : ""}`;
}

export function DocumentsPanel({
  officeId,
  officeSlug,
  clientId,
  caseId,
  docs,
  canWrite,
  canDelete,
  showLinks,
}: {
  officeId: string;
  officeSlug: string;
  clientId?: string | null;
  caseId?: string | null;
  docs: DocItem[];
  canWrite: boolean;
  canDelete: boolean;
  showLinks?: boolean;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState<string[]>([]);
  const [drag, setDrag] = useState(false);
  const [opening, setOpening] = useState<string | null>(null);
  const [removing, setRemoving] = useState<DocItem | null>(null);

  async function upload(files: FileList | File[]) {
    const list = Array.from(files);
    if (!list.length) return;
    const tooBig = list.filter((f) => f.size > MAX);
    if (tooBig.length) toast.error(`${tooBig.length === 1 ? "Um arquivo passa" : `${tooBig.length} arquivos passam`} de 25 MB e não ${tooBig.length === 1 ? "foi enviado" : "foram enviados"}.`);
    const ok = list.filter((f) => f.size <= MAX);
    setUploading(ok.map((f) => f.name));
    const supabase = createBrowserSupabase();
    let sent = 0;
    for (const f of ok) {
      const folder = caseId ? `processos/${caseId}` : clientId ? `clientes/${clientId}` : "geral";
      const path = `${officeId}/${folder}/${storageName(f.name)}`;
      const { error } = await supabase.storage.from("office-files").upload(path, f, { contentType: f.type || undefined, upsert: false });
      if (error) {
        toast.error(error.message.toLowerCase().includes("mime") ? `Tipo de arquivo não aceito: ${f.name}` : `Não foi possível enviar ${f.name}.`);
      } else {
        const r = await registerDocument({ officeId, clientId, caseId, name: f.name, path, size: f.size, mime: f.type || null });
        if (r.ok) sent++;
        else toast.error(r.error ?? `Não foi possível registrar ${f.name}.`);
      }
      setUploading((u) => u.filter((n) => n !== f.name));
    }
    if (sent) {
      toast.success(sent === 1 ? "Documento enviado" : `${sent} documentos enviados`);
      router.refresh();
    }
  }

  async function open(doc: DocItem, download: boolean) {
    // O Safari só deixa abrir nova aba no próprio clique: abrimos já e preenchemos depois.
    const tab = download ? null : window.open("about:blank", "_blank");
    if (tab) tab.opener = null;
    setOpening(doc.id);
    const r = await documentUrl({ id: doc.id, download });
    setOpening(null);
    if (!r.ok || !r.data) {
      tab?.close();
      return toast.error(r.ok ? "Não foi possível abrir." : r.error ?? "Não foi possível abrir.");
    }
    if (download) await downloadAs(r.data.url, doc.name);
    else if (tab) tab.location.href = r.data.url;
    else window.location.href = r.data.url;
  }

  return (
    <div className="flex flex-col gap-4">
      {canWrite ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            void upload(e.dataTransfer.files);
          }}
          className={cn(
            "flex flex-col items-center gap-3 rounded-[var(--radius-card)] border border-dashed px-6 py-7 text-center transition-colors sm:flex-row sm:text-left",
            drag ? "border-accent bg-accent-soft" : "border-line bg-surface",
          )}
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent-text">
            <FileUp className="size-5" strokeWidth={1.6} aria-hidden />
          </span>
          <div className="flex-1">
            <p className="text-[15px] font-medium">Arraste arquivos para cá</p>
            <p className="text-[13px] text-text-2">PDF, Word, Excel, imagens e áudios, até 25 MB cada. Guardados com acesso privado.</p>
          </div>
          <Button type="button" variant="secondary" onClick={() => input.current?.click()} disabled={uploading.length > 0}>
            Escolher arquivos
          </Button>
          <input
            ref={input}
            type="file"
            multiple
            accept={ACCEPT}
            className="sr-only"
            tabIndex={-1}
            onChange={(e) => {
              if (e.target.files) void upload(e.target.files);
              e.target.value = "";
            }}
          />
        </div>
      ) : null}

      {uploading.length ? (
        <ul className="anim-fade flex flex-col gap-1.5" aria-live="polite">
          {uploading.map((n) => (
            <li key={n} className="flex items-center gap-2.5 text-[14px] text-text-2">
              <Loader2 className="size-4 animate-spin" aria-hidden />Enviando {n}…
            </li>
          ))}
        </ul>
      ) : null}

      {docs.length === 0 && !uploading.length ? (
        <div className="rounded-[var(--radius-card)] border border-line bg-surface">
          <EmptyState icon={FolderOpen} title="Nenhum documento" description="Procurações, contratos, petições e provas ficam guardados aqui." />
        </div>
      ) : docs.length ? (
        <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
          {docs.map((d) => {
            const Icon = iconFor(d.mime_type);
            return (
              <li key={d.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <Icon className="size-5 shrink-0 text-text-2" strokeWidth={1.6} aria-hidden />
                <div className="min-w-0 flex-1">
                  <button type="button" onClick={() => open(d, false)} className="block max-w-full truncate text-left text-[15px] font-medium hover:underline">
                    {d.name}
                  </button>
                  <p className="truncate text-[12.5px] text-text-2">
                    {formatBytes(d.size_bytes)} · {relativeTime(d.created_at)}
                    {showLinks && d.case ? <> · <Link href={`/${officeSlug}/processos/${d.case.id}`} className="hover:underline">{d.case.title}</Link></> : null}
                    {showLinks && !d.case && d.client ? <> · <Link href={`/${officeSlug}/clientes/${d.client.id}`} className="hover:underline">{d.client.name}</Link></> : null}
                  </p>
                </div>
                {opening === d.id ? <Loader2 className="size-4 animate-spin text-text-2" aria-label="Abrindo" /> : null}
                <Button variant="ghost" size="icon" aria-label={`Abrir ${d.name}`} onClick={() => open(d, false)} className="max-sm:hidden"><Eye /></Button>
                <Button variant="ghost" size="icon" aria-label={`Baixar ${d.name}`} onClick={() => open(d, true)}><Download /></Button>
                {canDelete ? (
                  <Button variant="ghost" size="icon" aria-label={`Excluir ${d.name}`} onClick={() => setRemoving(d)} className="hover:text-critical"><Trash2 /></Button>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}

      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title="Excluir este documento?"
        description={removing ? `"${removing.name}" sai da lista. O titular ou um administrador pode pedir a recuperação.` : ""}
        confirmLabel="Excluir"
        destructive
        onConfirm={async () => {
          if (!removing) return;
          const r = await deleteDocument({ id: removing.id });
          if (!r.ok) return void toast.error(r.error ?? "Não foi possível excluir.");
          toast.success("Documento excluído");
          router.refresh();
        }}
      />
    </div>
  );
}
