"use client";

import { useEffect, useState } from "react";
import type { Office } from "@/lib/tenant/offices";
import { initials } from "@/lib/utils/br";
import { cn } from "@/lib/utils/cn";

type BrandOffice = Pick<Office, "id" | "name" | "tagline" | "logoUrl" | "logoDarkUrl" | "brandStyle">;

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
