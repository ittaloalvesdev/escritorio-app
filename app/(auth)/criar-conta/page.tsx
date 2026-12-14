import type { Metadata } from "next";
import { SignUpForm } from "@/components/auth/sign-up-form";

export const metadata: Metadata = { title: "Criar conta" };

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ proximo?: string }> }) {
  const sp = await searchParams;
  const next = sp.proximo?.startsWith("/") && !sp.proximo.startsWith("//") ? sp.proximo : "/";
  return (
    <>
      <h1 className="text-[28px] font-semibold tracking-[-0.02em]">Criar conta</h1>
      <p className="mb-7 mt-1.5 text-[15px] text-text-2">Depois você configura o seu escritório em poucos passos.</p>
      <SignUpForm next={next} />
    </>
  );
}
