import { useId } from "react";

export const PRODUCT_NAME = "Nosso Jurídico";

/** Símbolo da marca: "nj" com o pingo dourado do selo. */
export function BrandMark({ size = 36, inverted = false, className }: { size?: number; inverted?: boolean; className?: string }) {
  const id = useId().replace(/:/g, "");
  const ink = inverted ? "#0b1f3a" : "#fff";
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden className={className}>
      <defs>
        <linearGradient id={`nj${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0b1f3a" />
          <stop offset="1" stopColor="#2f6bff" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" rx="26" fill={inverted ? "#fff" : `url(#nj${id})`} />
      <path d="M24 72 V46 a13 13 0 0 1 26 0 V72" fill="none" stroke={ink} strokeWidth="10" strokeLinecap="round" />
      <path d="M70 46 V74 q0 13 -13 13" fill="none" stroke={ink} strokeWidth="10" strokeLinecap="round" />
      <circle cx="70" cy="28" r="7" fill="#e3b866" />
    </svg>
  );
}

/** Nome escrito da marca: "nosso" leve, "jurídico" forte. */
export function Wordmark({ withDomain = false, className }: { withDomain?: boolean; className?: string }) {
  return (
    <span className={className} style={{ letterSpacing: "-0.04em" }}>
      <span style={{ fontWeight: 500 }}>nosso</span>
      <span style={{ fontWeight: 800 }}>jurídico</span>
      {withDomain ? <span style={{ fontWeight: 700, color: "#2f6bff" }}>.com</span> : null}
    </span>
  );
}

/** Marca do produto (telas fora de um escritório: login, convite). */
export function ProductBrand({ size = 40 }: { size?: number }) {
  return (
    <div className="flex items-center gap-3" aria-label={PRODUCT_NAME}>
      <BrandMark size={size} />
      <Wordmark className="text-[24px] leading-none" />
    </div>
  );
}
