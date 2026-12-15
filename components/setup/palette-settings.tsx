"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Palette as PaletteIcon, RotateCcw } from "lucide-react";
import { PALETTE_PRESETS, TONES, contrast, paletteCss, paletteVars, type Palette, type Tone } from "@/lib/theme/palette";
import { savePalette } from "@/modules/account/actions";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/feedback/toaster";
import { cn } from "@/lib/utils/cn";

const same = (a: Palette | null, b: Palette | null) => (!a && !b) || (!!a && !!b && a.accent === b.accent && a.tone === b.tone);

/** Paleta pessoal: cada advogado escolhe as cores com que vê o sistema. */
export function PaletteSettings({ initial, officeTheme, officeName }: { initial: Palette | null; officeTheme: string; officeName: string }) {
  const router = useRouter();
  const [pal, setPal] = useState<Palette | null>(initial);
  const [pending, start] = useTransition();
  const saved = useRef(initial);

  // Prévia ao vivo: troca as cores da tela enquanto a pessoa escolhe.
  useEffect(() => {
    let tag = document.getElementById("paleta-previa") as HTMLStyleElement | null;
    if (!tag) { tag = document.createElement("style"); tag.id = "paleta-previa"; document.head.appendChild(tag); }
    const targets = [document.documentElement, ...Array.from(document.querySelectorAll<HTMLElement>("body [data-office]"))];
    if (pal) {
      tag.textContent = paletteCss(pal).replaceAll('"pessoal"', '"previa"');
      targets.forEach((el) => { el.dataset.office = "previa"; });
    } else {
      tag.textContent = "";
      targets.forEach((el) => { el.dataset.office = officeTheme; });
    }
  }, [pal, officeTheme]);

  // Ao sair da página sem salvar, volta ao que estava salvo.
  useEffect(() => () => {
    const s = saved.current;
    const theme = s ? "pessoal" : officeTheme;
    [document.documentElement, ...Array.from(document.querySelectorAll<HTMLElement>("body [data-office]"))].forEach((el) => { el.dataset.office = theme; });
    document.getElementById("paleta-previa")?.remove();
  }, [officeTheme]);

  const persist = (p: Palette | null) => start(async () => {
    const r = await savePalette(p);
    if (!r.ok) { toast.error("Não foi possível salvar as cores"); return; }
    saved.current = p;
    toast.success(p ? "Suas cores foram salvas" : `Voltou às cores do ${officeName}`);
    router.refresh();
  });

  const pick = (accent: string, tone: Tone, name?: string) => setPal({ accent, tone, name });
  const custom = pal && !PALETTE_PRESETS.some((p) => p.accent === pal.accent);
  const weak = pal ? contrast(paletteVars(pal).light["--accent"], "#ffffff") < 3 : false;

  return (
    <div className="flex flex-col gap-5">
      <p className="text-[13px] text-text-2">Só muda para você: cada pessoa da equipe pode ter a sua paleta. Documentos e timbrado não mudam.</p>

      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
        <button type="button" onClick={() => setPal(null)} className={cn("flex flex-col items-center gap-2 rounded-[14px] border p-3 text-[12px] font-medium transition-colors", !pal ? "border-accent bg-accent-soft" : "border-line hover:bg-surface-2")}>
          <span className="relative grid size-10 place-items-center rounded-full bg-field"><RotateCcw className="size-4 text-text-2" />{!pal ? <Check className="absolute -right-1 -top-1 size-4 rounded-full bg-accent p-0.5 text-on-accent" /> : null}</span>
          Do escritório
        </button>
        {PALETTE_PRESETS.map((p) => {
          const on = pal?.accent === p.accent;
          const tone = TONES.find((t) => t.value === p.tone)!;
          return (
            <button key={p.name} type="button" onClick={() => pick(p.accent, p.tone, p.name)} className={cn("flex flex-col items-center gap-2 rounded-[14px] border p-3 text-[12px] font-medium transition-colors", on ? "border-accent bg-accent-soft" : "border-line hover:bg-surface-2")}>
              <span className="relative size-10 overflow-hidden rounded-full ring-1 ring-black/10" style={{ background: tone.bg }}>
                <span className="absolute inset-y-0 left-0 w-1/2" style={{ background: p.accent }} />
                {on ? <Check className="absolute -right-0 -top-0 size-4 rounded-full bg-white p-0.5 text-black" /> : null}
              </span>
              {p.name}
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-4 rounded-[14px] bg-surface-2 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <label className="relative grid size-11 cursor-pointer place-items-center overflow-hidden rounded-full ring-2 ring-line" style={{ background: pal?.accent ?? "conic-gradient(#7a1f2b,#a4512f,#9a7322,#1f6b4f,#145a6b,#122b5c,#5b2a6e,#7a1f2b)" }}>
            <PaletteIcon className="size-4 text-white mix-blend-difference" />
            <input type="color" value={pal?.accent ?? "#7a1f2b"} onChange={(e) => setPal({ accent: e.target.value, tone: pal?.tone ?? "neutro", name: "Personalizada" })} className="absolute inset-0 cursor-pointer opacity-0" aria-label="Escolher a sua cor principal" />
          </label>
          <span className="min-w-0 flex-1">
            <span className="block text-[14px] font-medium">Montar a minha cor</span>
            <span className="block text-[12px] text-text-2">{custom ? `Cor ${pal!.accent.toUpperCase()}` : "Toque no círculo e escolha qualquer cor."}</span>
          </span>
        </div>
        <div>
          <p className="mb-2 text-[13px] font-medium">Tom do fundo</p>
          <div className="flex flex-wrap gap-2">
            {TONES.map((t) => (
              <button key={t.value} type="button" disabled={!pal} onClick={() => pal && setPal({ ...pal, tone: t.value })}
                className={cn("flex items-center gap-2 rounded-full border px-3 py-1.5 text-[13px] disabled:opacity-40", pal?.tone === t.value ? "border-accent bg-accent-soft font-medium text-accent-text" : "border-line bg-surface")}>
                <span className="size-4 rounded-full ring-1 ring-black/10" style={{ background: t.bg }} />{t.label}
              </button>
            ))}
          </div>
        </div>
        {weak ? <p className="text-[12px] text-warning">Cor muito clara: ajustamos um pouco o tom nos botões para o texto continuar legível.</p> : null}
      </div>

      {/* Miniatura */}
      <div className="flex h-28 overflow-hidden rounded-[14px] border border-line" aria-hidden>
        <div className="w-1/4 bg-sidebar p-2.5"><span className="block size-5 rounded-md bg-accent" /><span className="mt-2 block h-1.5 w-4/5 rounded bg-accent-soft" /><span className="mt-1.5 block h-1.5 w-3/5 rounded bg-field" /><span className="mt-1.5 block h-1.5 w-2/3 rounded bg-field" /></div>
        <div className="flex-1 bg-bg p-2.5">
          <span className="block text-[11px] font-bold">Bom dia</span>
          <div className="mt-1.5 grid grid-cols-2 gap-1.5"><span className="h-9 rounded-lg bg-surface ring-1 ring-line" /><span className="h-9 rounded-lg bg-surface ring-1 ring-line" /></div>
          <span className="mt-1.5 flex h-6 items-center justify-center rounded-lg bg-accent text-[10px] font-semibold text-on-accent">Salvar</span>
        </div>
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        {!same(pal, saved.current) ? <Button variant="secondary" onClick={() => setPal(saved.current)} disabled={pending}>Desfazer</Button> : null}
        <Button onClick={() => persist(pal)} disabled={pending || same(pal, saved.current)}>{pending ? "Salvando…" : "Salvar minhas cores"}</Button>
      </div>
    </div>
  );
}
