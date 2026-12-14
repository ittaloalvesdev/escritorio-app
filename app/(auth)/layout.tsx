import { BrandMark, Wordmark } from "@/components/brand";
import { BrandShowcase } from "@/components/auth/brand-showcase";

const BRAND = { ["--accent" as string]: "#2f6bff", ["--accent-text" as string]: "#2459d6" };

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div data-office="padrao" className="relative flex min-h-dvh overflow-hidden bg-[#f6f8fc] text-text" style={BRAND}>
      {/* lado da marca (computador) */}
      <aside className="relative hidden w-[52%] max-w-[780px] overflow-hidden lg:flex" style={{ background: "linear-gradient(155deg, #0b1f3a 0%, #12305f 50%, #1f4fc4 100%)" }}>
        <div aria-hidden className="nj-blob-a absolute -left-40 -top-40 size-[560px] rounded-full opacity-50 blur-[100px]" style={{ background: "#2f6bff" }} />
        <div aria-hidden className="nj-blob-b absolute -bottom-40 right-[-60px] size-[460px] rounded-full opacity-30 blur-[100px]" style={{ background: "#e3b866" }} />
        <BrandShowcase />
      </aside>

      {/* formulário */}
      <div className="relative flex flex-1 flex-col">
        <div aria-hidden className="nj-blob-a pointer-events-none absolute -right-32 -top-32 size-[420px] rounded-full opacity-40 blur-[90px]" style={{ background: "#bcd2ff" }} />
        <div aria-hidden className="nj-blob-b pointer-events-none absolute -bottom-40 -left-20 size-[380px] rounded-full opacity-30 blur-[90px]" style={{ background: "#f3dcae" }} />

        {/* topo da marca (celular) */}
        <div className="relative overflow-hidden px-6 pb-16 pt-10 text-white lg:hidden" style={{ background: "linear-gradient(155deg, #0b1f3a 0%, #12305f 55%, #1f4fc4 100%)" }}>
          <div aria-hidden className="nj-blob-a absolute -right-24 -top-24 size-[280px] rounded-full opacity-50 blur-[70px]" style={{ background: "#2f6bff" }} />
          <div className="relative flex items-center gap-3"><BrandMark size={40} inverted /><Wordmark className="text-[22px] leading-none" /></div>
          <p className="relative mt-7 text-[34px] font-extrabold leading-[1.05] tracking-[-0.035em]">Seu escritório,<br />inteiro.</p>
        </div>

        <main className="relative mx-auto -mt-10 flex w-full max-w-[440px] flex-1 flex-col justify-center px-5 pb-10 lg:mt-0 lg:px-6 lg:py-12">
          <div className="nj-card rounded-[28px] bg-white/85 p-7 shadow-[0_30px_80px_rgba(11,31,58,.14)] ring-1 ring-[#0b1f3a]/5 backdrop-blur-xl sm:p-9">
            {children}
          </div>
        </main>
        <footer className="relative px-6 pb-8 text-center text-[12px] text-text-2 lg:hidden">Seus dados ficam protegidos e separados por escritório.</footer>
      </div>
    </div>
  );
}
