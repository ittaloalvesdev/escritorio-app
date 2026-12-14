import { Scale } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div data-office="padrao" className="flex min-h-dvh flex-col bg-bg text-text">
      <main className="anim-page mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center px-6 py-12">
        <div className="mb-8 flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-[10px] bg-text text-bg">
            <Scale className="size-[18px]" strokeWidth={1.8} aria-hidden />
          </span>
          <span className="text-[17px] font-semibold tracking-[-0.01em]">Escritório</span>
        </div>
        {children}
      </main>
      <footer className="px-6 pb-8 text-center text-[12px] text-text-2">
        Seus dados ficam protegidos e separados por escritório.
      </footer>
    </div>
  );
}
