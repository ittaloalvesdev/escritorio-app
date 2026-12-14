import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { DesignShowcase } from "@/components/dashboard/design-showcase";

export const metadata: Metadata = { title: "Sistema de design" };

export default async function DesignSystemPage({ params }: { params: Promise<{ escritorio: string }> }) {
  const { escritorio } = await params;
  return (
    <div className="anim-page mx-auto flex w-full max-w-[1000px] flex-col gap-6 px-4 py-8 sm:px-6 lg:py-10">
      <Link href={`/${escritorio}/configuracoes`} className="flex w-fit items-center gap-1 text-[14px] text-accent-text hover:underline">
        <ChevronLeft className="size-4" aria-hidden />Configurações
      </Link>
      <h1 className="text-[28px] font-semibold tracking-[-0.02em] sm:text-[34px]">Sistema de design</h1>
      <DesignShowcase />
    </div>
  );
}
