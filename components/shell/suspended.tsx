import { PauseCircle } from "lucide-react";
import { ProductBrand } from "@/components/brand";

export function SuspendedOffice() {
  return (
    <div data-office="padrao" className="flex min-h-dvh items-center justify-center bg-bg px-6 text-text">
      <div className="max-w-[440px] text-center">
        <div className="mb-8 flex justify-center"><ProductBrand /></div>
        <PauseCircle className="mx-auto size-12 text-text-2" strokeWidth={1.5} />
        <h1 className="mt-4 text-[26px] font-bold tracking-[-0.02em]">Acesso suspenso</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-text-2">O acesso deste escritório está pausado. Nenhum dado foi apagado. Fale com o suporte do Nosso Jurídico para reativar.</p>
      </div>
    </div>
  );
}
