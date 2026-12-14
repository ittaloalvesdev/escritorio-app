import type { Metadata } from "next";
import { SignInForm } from "@/components/auth/sign-in-form";

export const metadata: Metadata = { title: "Entrar" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ proximo?: string; erro?: string }> }) {
  const sp = await searchParams;
  const next = sp.proximo?.startsWith("/") && !sp.proximo.startsWith("//") ? sp.proximo : "/";
  return (
    <>
      <h1 className="text-[28px] font-semibold tracking-[-0.02em]">Entrar</h1>
      <p className="mb-7 mt-1.5 text-[15px] text-text-2">Acesse o ambiente do seu escritório.</p>
      <SignInForm next={next} linkError={sp.erro === "link"} />
    </>
  );
}
