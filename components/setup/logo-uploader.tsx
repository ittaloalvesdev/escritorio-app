"use client";

import { useRef, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { setOfficeLogo } from "@/modules/office/actions";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/feedback/toaster";
import { cn } from "@/lib/utils/cn";

const TYPES = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];
const MAX = 2 * 1024 * 1024;

/**
 * Envia o logotipo direto ao Storage (pasta do escritório; o RLS só deixa
 * titular e administrador gravar) e registra o caminho no escritório.
 */
export function LogoUploader({
  officeId,
  kind,
  label,
  hint,
  initialUrl,
  dark,
}: {
  officeId: string;
  kind: "light" | "dark" | "letterhead";
  label: string;
  hint: string;
  initialUrl?: string | null;
  dark?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(initialUrl ?? null);
  const [busy, setBusy] = useState(false);

  async function upload(file: File) {
    const types = kind === "letterhead" ? ["image/png", "image/jpeg"] : TYPES;
    if (!types.includes(file.type)) return toast.error(kind === "letterhead" ? "Use uma imagem PNG ou JPG da página inteira." : "Use PNG, JPG, WEBP ou SVG.");
    if (file.size > MAX) return toast.error("O arquivo passa de 2 MB.");
    setBusy(true);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
      const path = `${officeId}/logo-${kind}-${Date.now()}.${ext}`;
      const { error } = await createBrowserSupabase().storage.from("office-assets").upload(path, file, { contentType: file.type, upsert: false });
      if (error) throw error;
      const res = await setOfficeLogo({ officeId, kind, path });
      if (!res.ok) throw new Error(res.error);
      setPreview(URL.createObjectURL(file));
      toast.success(kind === "letterhead" ? "Papel timbrado salvo" : "Logotipo salvo");
    } catch (e) {
      toast.error(e instanceof Error && e.message ? e.message : "Não foi possível enviar o arquivo.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    const res = await setOfficeLogo({ officeId, kind, path: null });
    setBusy(false);
    if (res.ok) {
      setPreview(null);
      toast.success(kind === "letterhead" ? "Papel timbrado removido" : "Logotipo removido");
    } else toast.error(res.error ?? "Não foi possível remover.");
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-[13px] font-medium">{label}</p>
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const f = e.dataTransfer.files[0];
          if (f) void upload(f);
        }}
        className={cn(
          kind === "letterhead" ? "grid h-56 place-items-center" : "grid h-36 place-items-center rounded-[var(--radius-card)] border border-dashed border-line transition-colors hover:border-accent",
          dark ? "bg-[#1c1c1e]" : "bg-surface",
          busy && "opacity-60",
        )}
        aria-label={preview ? `Trocar ${label.toLowerCase()}` : `Enviar ${label.toLowerCase()}`}
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="" className={kind === "letterhead" ? "max-h-48 border border-line object-contain shadow-sm" : "max-h-24 max-w-[80%] object-contain"} />
        ) : (
          <span className={cn("flex flex-col items-center gap-2 text-[13px]", dark ? "text-[#a1a1a6]" : "text-text-2")}>
            <ImagePlus className="size-6" strokeWidth={1.5} aria-hidden />
            {busy ? "Enviando…" : "Arraste ou toque para escolher"}
          </span>
        )}
      </button>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[12px] text-text-2">{hint}</p>
        {preview ? (
          <Button type="button" variant="ghost" size="sm" onClick={remove} disabled={busy}>
            <Trash2 />Remover
          </Button>
        ) : null}
      </div>
      <input
        ref={input}
        type="file"
        accept={(kind === "letterhead" ? ["image/png", "image/jpeg"] : TYPES).join(",")}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void upload(f);
          e.target.value = "";
        }}
      />
    </div>
  );
}
