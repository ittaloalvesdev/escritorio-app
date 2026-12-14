import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, Plus } from "lucide-react";
import { getMe, getMyOffices } from "@/lib/tenant/server";
import { ROLE_LABEL } from "@/lib/supabase/types";
import { ProductBrand } from "@/components/brand";
import { Landing } from "@/components/landing/landing";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { absolute: "Nosso Jurídico · Seu escritório de advocacia, inteiro" },
  description: "Clientes, processos, prazos pelo CPC, agenda, documentos no timbrado, financeiro e equipe em um só lugar, com andamentos direto do tribunal.",
};

/** Início: leva direto ao escritório, ao cadastro ou à escolha entre vários. */
export default async function Home() {
  const session = await getMe();
  if (!session) return <Landing />;
  const offices = await getMyOffices();
  if (offices.length === 0) redirect("/onboarding");
  // Quem criou um escritório e parou no meio do cadastro volta de onde parou.
  if (!session.profile.onboarding_completed_at && offices.some((o) => o.role === "titular")) redirect("/onboarding");
  if (offices.length === 1) redirect(`/${offices[0].slug}`);

  return (
    <main className="anim-page mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-6 py-16">
      <div className="mb-10"><ProductBrand /></div>
      <h1 className="text-[32px] font-semibold tracking-[-0.02em]">Olá, {session.me.firstName}</h1>
      <p className="mt-2 text-[15px] text-text-2">Escolha o escritório para abrir.</p>
      <ul className="mt-8 flex flex-col gap-3">
        {offices.map((o) => (
          <li key={o.slug}>
            <Link
              href={`/${o.slug}`}
              className="group flex items-center gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-5 transition-[box-shadow,transform] duration-200 hover:shadow-float active:scale-[0.99]"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[16px] font-semibold">{o.name}</span>
                <span className="text-[13px] text-text-2">{ROLE_LABEL[o.role]}</span>
              </span>
              <ChevronRight className="size-5 text-text-2 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/onboarding?novo=1" className="mt-6 flex items-center gap-2 text-[14px] font-medium text-accent-text hover:underline">
        <Plus className="size-4" aria-hidden />Criar outro escritório
      </Link>
    </main>
  );
}
