import { Scale } from "lucide-react";

export const PRODUCT_NAME = "Nosso Jurídico";

/** Marca do produto (telas fora de um escritório: login, convite). */
export function ProductBrand() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid size-9 place-items-center rounded-[10px] bg-text text-bg">
        <Scale className="size-[18px]" strokeWidth={1.8} aria-hidden />
      </span>
      <span className="text-[17px] font-semibold tracking-[-0.01em]">{PRODUCT_NAME}</span>
    </div>
  );
}
