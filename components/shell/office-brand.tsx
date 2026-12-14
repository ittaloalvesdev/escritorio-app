"use client";

import { useEffect, useState } from "react";
import type { Office } from "@/lib/tenant/offices";
import { initials } from "@/lib/utils/br";
import { cn } from "@/lib/utils/cn";

type BrandOffice = Pick<Office, "id" | "name" | "tagline" | "logoUrl" | "logoDarkUrl" | "brandStyle"> & { slug?: string };

/** Identidade visual pronta dos escritórios fundadores: o símbolo e o nome como no projeto visual. */
const KITS: Record<string, { name: string; tagline: string; style: "spaced-caps" | "serif"; mark: string; markDark: string; w: number; h: number }> = {
  "jossylene-alves-advocacia": { name: "Jossylene Alves", tagline: "Advocacia e consultoria", style: "spaced-caps", mark: "/brand/jossylene-mark.png", markDark: "/brand/jossylene-mark-dark.png", w: 38, h: 32 },
  "ittalo-alves-advocacia": { name: "Ittalo Alves", tagline: "Advogado", style: "serif", mark: "/brand/ittalo-mark.png", markDark: "/brand/ittalo-mark-dark.png", w: 32, h: 32 },
};
const kitOf = (o: BrandOffice) => (o.slug ? KITS[o.slug] : undefined);

function KitMark({ kit, scale = 1 }: { kit: (typeof KITS)[string]; scale?: number }) {
  const style = { width: Math.round(kit.w * scale), height: Math.round(kit.h * scale) };
  return (
    <span className="relative inline-flex shrink-0" style={style} aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={kit.mark} alt="" className="h-full w-full object-contain dark:hidden" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={kit.markDark} alt="" className="hidden h-full w-full object-contain dark:block" />
    </span>
  );
}

function KitName({ kit, tagline }: { kit: (typeof KITS)[string]; tagline: string }) {
  if (kit.style === "spaced-caps") {
    return (
      <span className="flex min-w-0 flex-col gap-[3px] font-brand">
        <span className="whitespace-nowrap text-[13px] font-normal uppercase leading-none tracking-[0.28em] text-text">{kit.name}</span>
        <span className="whitespace-nowrap text-[10px] font-light uppercase leading-none tracking-[0.22em] text-text-2">{tagline}</span>
      </span>
    );
  }
  return (
    <span className="flex min-w-0 flex-col gap-px">
      <span className="whitespace-nowrap font-brand text-[21px] font-semibold leading-[1.1] text-text">{kit.name}</span>
      <span className="whitespace-nowrap text-[10px] uppercase leading-none tracking-[0.22em] text-text-2">{tagline}</span>
    </span>
  );
}

const ratios = new Map<string, number>();
const keyOf = (url: string) => url.split("?")[0];

/** Proporção (largura/altura) do logotipo, medida no navegador e lembrada na sessão. */
function useLogoRatio(office: BrandOffice): number | null {
  const url = office.logoUrl;
  const cacheKey = `logo-ratio:${office.id}:${url ? keyOf(url).split("/").pop() : ""}`;
  const [ratio, setRatio] = useState<number | null>(() => {
    if (!url) return null;
    const mem = ratios.get(keyOf(url));
    if (mem) return mem;
    try { const s = sessionStorage.getItem(cacheKey); return s ? Number(s) : null; } catch { return null; }
  });
  useEffect(() => {
    if (!url || ratio) return;
    const img = new Image();
    img.onload = () => {
      if (!img.naturalHeight) return;
      const r = img.naturalWidth / img.naturalHeight;
      ratios.set(keyOf(url), r);
      try { sessionStorage.setItem(cacheKey, String(r)); } catch { /* sem armazenamento */ }
      setRatio(r);
    };
    img.src = url;
  }, [url, ratio, cacheKey]);
  return ratio;
}

/** Logotipos horizontais (com o nome escrito) ocupam o lugar do nome. */
export const isWide = (r: number | null) => !!r && r >= 2.2;

function Monogram({ name, size }: { name: string; size: number }) {
  return (
    <span aria-hidden className="grid shrink-0 place-items-center rounded-[9px] bg-accent font-semibold text-on-accent" style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}>
      {initials(name)}
    </span>
  );
}

function LogoImg({ office, height, maxWidth }: { office: BrandOffice; height: number; maxWidth: number }) {
  return (
    <span className="relative inline-flex shrink-0 items-center" style={{ height, maxWidth }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={office.logoUrl!} alt="" className="h-full w-auto max-w-full object-contain object-left dark:hidden" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={office.logoDarkUrl ?? office.logoUrl!} alt="" className="hidden h-full w-auto max-w-full object-contain object-left dark:block" />
    </span>
  );
}

/** Só a marca: para espaços pequenos (cabeçalho no celular, barra recolhida). */
export function OfficeLogo({ office, size = 32, maxWide = 140 }: { office: BrandOffice; size?: number; maxWide?: number }) {
  const ratio = useLogoRatio(office);
  const kit = kitOf(office);
  if (kit) return <KitMark kit={kit} scale={size / 32} />;
  if (!office.logoUrl) return <Monogram name={office.name} size={size} />;
  const wide = isWide(ratio);
  return <LogoImg office={office} height={wide ? Math.round(size * 0.8) : size} maxWidth={wide ? maxWide : size * 1.4} />;
}

function OfficeName({ office }: { office: BrandOffice }) {
  if (office.brandStyle === "spaced-caps") {
    return (
      <span className="flex min-w-0 flex-col gap-[3px] font-brand">
        <span className="line-clamp-2 text-[12px] uppercase leading-[1.35] tracking-[0.16em] text-text">{office.name}</span>
        {office.tagline ? <span className="truncate text-[9.5px] font-light uppercase tracking-[0.14em] text-text-2">{office.tagline}</span> : null}
      </span>
    );
  }
  if (office.brandStyle === "serif") {
    return (
      <span className="flex min-w-0 flex-col">
        <span className="line-clamp-2 font-brand text-[18px] font-semibold leading-[1.05] text-text">{office.name}</span>
        {office.tagline ? <span className="truncate text-[10px] uppercase tracking-[0.2em] text-text-2">{office.tagline}</span> : null}
      </span>
    );
  }
  return (
    <span className="flex min-w-0 flex-col">
      <span className="line-clamp-2 text-[15px] font-semibold leading-tight text-text">{office.name}</span>
      {office.tagline ? <span className="truncate text-[12px] text-text-2">{office.tagline}</span> : null}
    </span>
  );
}

/** Marca completa da barra lateral: logotipo horizontal sozinho, ou símbolo + nome. */
export function OfficeLockup({ office, collapsed }: { office: BrandOffice; collapsed?: boolean }) {
  const ratio = useLogoRatio(office);
  const kit = kitOf(office);
  if (kit) {
    return collapsed ? <KitMark kit={kit} /> : <><KitMark kit={kit} /><KitName kit={kit} tagline={office.tagline || kit.tagline} /><span className="sr-only">{office.name}</span></>;
  }
  const wide = !!office.logoUrl && isWide(ratio);
  if (collapsed) {
    return wide ? <Monogram name={office.name} size={34} /> : <OfficeLogo office={office} size={34} />;
  }
  if (wide) return <><LogoImg office={office} height={ratio && ratio > 6 ? 22 : 34} maxWidth={200} /><span className="sr-only">{office.name}</span></>;
  return (
    <>
      <OfficeLogo office={office} size={36} />
      <OfficeName office={office} />
    </>
  );
}
