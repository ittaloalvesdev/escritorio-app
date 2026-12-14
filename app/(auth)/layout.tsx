import { BrandMark, ProductBrand, Wordmark } from "@/components/brand";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div data-office="padrao" className="flex min-h-dvh bg-bg text-text" style={{ ["--accent" as string]: "#2f6bff", ["--accent-text" as string]: "#2459d6" }}>
      <aside className="relative hidden w-[46%] max-w-[720px] overflow-hidden lg:flex" style={{ background: "linear-gradient(160deg, #0b1f3a 0%, #13305f 55%, #2f6bff 130%)" }}>
        <div aria-hidden className="absolute -left-40 -top-40 size-[520px] rounded-full opacity-40 blur-[90px]" style={{ background: "#2f6bff" }} />
        <div aria-hidden className="absolute -bottom-32 right-0 size-[420px] rounded-full opacity-25 blur-[90px]" style={{ background: "#e3b866" }} />
        <div className="relative flex flex-1 flex-col justify-between p-14 text-white">
          <div className="flex items-center gap-3"><BrandMark size={44} inverted /><Wordmark className="text-[26px] leading-none" /></div>
          <div>
            <p className="max-w-[460px] text-[48px] font-extrabold leading-[1.05] tracking-[-0.035em]">Seu escritório, inteiro.</p>
            <p className="mt-5 max-w-[440px] text-[17px] leading-relaxed text-white/70">Clientes, processos, prazos, agenda, financeiro, documentos e equipe no mesmo lugar, com os andamentos direto do tribunal.</p>
          </div>
          <p className="text-[13px] text-white/50">Seus dados ficam protegidos e separados por escritório.</p>
        </div>
      </aside>
      <div className="flex flex-1 flex-col">
        <main className="anim-page mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center px-6 py-12">
          <div className="mb-8 lg:hidden"><ProductBrand /></div>
          {children}
        </main>
        <footer className="px-6 pb-8 text-center text-[12px] text-text-2 lg:hidden">Seus dados ficam protegidos e separados por escritório.</footer>
      </div>
    </div>
  );
}
