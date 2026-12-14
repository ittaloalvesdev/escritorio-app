"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Trash2 } from "lucide-react";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { setAvatar } from "@/modules/account/actions";
import { Avatar } from "@/components/ui/page";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/feedback/toaster";

/** Recorta a foto no centro, em quadrado de 320 px, e envia como JPG. */
async function squareJpeg(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  const img = new Image();
  await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
  const side = Math.min(img.naturalWidth, img.naturalHeight);
  const c = document.createElement("canvas"); c.width = c.height = 320;
  c.getContext("2d")!.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 320, 320);
  URL.revokeObjectURL(url);
  const blob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/jpeg", 0.88));
  if (!blob) throw new Error();
  return blob;
}

export function AvatarUploader({ userId, name, initialUrl }: { userId: string; name: string; initialUrl: string | null }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState(initialUrl);
  const [busy, setBusy] = useState(false);
  async function pick(file: File) {
    if (!file.type.startsWith("image/")) return toast.error("Escolha uma foto.");
    setBusy(true);
    try {
      const blob = await squareJpeg(file);
      const path = `${userId}/avatar-${Date.now()}.jpg`;
      const { error } = await createBrowserSupabase().storage.from("user-assets").upload(path, blob, { contentType: "image/jpeg" });
      if (error) throw error;
      const r = await setAvatar(path);
      if (!r.ok) throw new Error();
      setUrl(URL.createObjectURL(blob)); toast.success("Foto atualizada"); router.refresh();
    } catch { toast.error("Não foi possível enviar a foto."); } finally { setBusy(false); }
  }
  return (
    <div className="flex items-center gap-5">
      <button type="button" onClick={() => input.current?.click()} disabled={busy} aria-label="Trocar foto" className="group relative rounded-full">
        <Avatar name={name} src={url} size={72} />
        <span className="absolute inset-0 grid place-items-center rounded-full bg-black/40 text-white opacity-0 transition-opacity group-hover:opacity-100"><Camera className="size-5" /></span>
      </button>
      <div className="flex flex-col gap-2">
        <p className="text-[13px] text-text-2">Aparece na conversa, nas tarefas e na equipe.</p>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={() => input.current?.click()} loading={busy}>{url ? "Trocar foto" : "Enviar foto"}</Button>
          {url ? <Button variant="ghost" size="sm" onClick={async () => { const r = await setAvatar(null); if (r.ok) { setUrl(null); router.refresh(); } }}><Trash2 />Remover</Button> : null}
        </div>
      </div>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/heic" className="sr-only" tabIndex={-1} onChange={(e) => { const f = e.target.files?.[0]; if (f) void pick(f); e.target.value = ""; }} />
    </div>
  );
}
