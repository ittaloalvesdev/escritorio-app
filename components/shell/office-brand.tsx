import type { Office } from "@/lib/tenant/offices";
import { initials } from "@/lib/utils/br";
import { cn } from "@/lib/utils/cn";

type BrandOffice = Pick<Office, "name" | "tagline" | "logoUrl" | "logoDarkUrl" | "brandStyle">;

/** Logotipo do escritório (versões para fundo claro e escuro) ou monograma com as iniciais. */
export function OfficeLogo({ office, size = 32 }: { office: BrandOffice; size?: number }) {
  if (!office.logoUrl) {
    return (
      <span
        aria-hidden
        className="grid shrink-0 place-items-center rounded-[9px] bg-accent font-semibold text-on-accent"
        style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}
      >
        {initials(office.name)}
      </span>
    );
  }
  return (
    <span className="relative inline-flex shrink-0 items-center" style={{ height: size, maxWidth: size * 1.6 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={office.logoUrl} alt="" className="h-full w-auto object-contain dark:hidden" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={office.logoDarkUrl ?? office.logoUrl} alt="" className="hidden h-full w-auto object-contain dark:block" />
    </span>
  );
}

export function OfficeName({ office, compact }: { office: BrandOffice; compact?: boolean }) {
  if (office.brandStyle === "spaced-caps") {
    return (
      <span className={cn("flex min-w-0 flex-col gap-[3px] font-brand", compact && "sr-only")}>
        <span className="truncate text-[13px] uppercase tracking-[0.28em] text-text">{office.name}</span>
        {office.tagline ? <span className="truncate text-[9.5px] font-light uppercase tracking-[0.14em] text-text-2">{office.tagline}</span> : null}
      </span>
    );
  }
  if (office.brandStyle === "serif") {
    return (
      <span className={cn("flex min-w-0 flex-col", compact && "sr-only")}>
        <span className="truncate font-brand text-[21px] font-semibold leading-[1.1] text-text">{office.name}</span>
        {office.tagline ? <span className="truncate text-[10px] uppercase tracking-[0.22em] text-text-2">{office.tagline}</span> : null}
      </span>
    );
  }
  return (
    <span className={cn("flex min-w-0 flex-col", compact && "sr-only")}>
      <span className="truncate text-[15px] font-semibold leading-tight text-text">{office.name}</span>
      {office.tagline ? <span className="truncate text-[12px] text-text-2">{office.tagline}</span> : null}
    </span>
  );
}
