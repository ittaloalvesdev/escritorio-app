import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
      <p className="text-[13px] font-medium text-text-2">Erro 404</p>
      <h1 className="mt-2 text-[28px] font-semibold tracking-[-0.02em]">Página não encontrada</h1>
      <p className="mt-2 text-[15px] text-text-2">O endereço pode ter mudado ou não existe.</p>
      <Link href="/" className="mt-6 text-[15px] font-medium text-accent-text hover:underline">Voltar ao início</Link>
    </main>
  );
}
