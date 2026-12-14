"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PAGE_SIZE } from "@/lib/utils/query";
import { cn } from "@/lib/utils/cn";

export function Pagination({ total, page }: { total: number; page: number }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const pages = Math.ceil(total / PAGE_SIZE);
  if (pages <= 1) return null;
  const href = (p: number) => {
    const sp = new URLSearchParams(params.toString());
    if (p > 1) sp.set("pagina", String(p));
    else sp.delete("pagina");
    return `${pathname}${sp.toString() ? `?${sp}` : ""}`;
  };
  const cls = "flex h-9 items-center gap-1 rounded-[10px] px-3 text-[14px] font-medium";
  return (
    <nav aria-label="Páginas" className="flex items-center justify-between">
      <span className="text-[13px] text-text-2">Página {page} de {pages}</span>
      <div className="flex gap-2">
        <Link aria-disabled={page <= 1} href={href(page - 1)} className={cn(cls, "bg-field", page <= 1 && "pointer-events-none opacity-40")}><ChevronLeft className="size-4" />Anterior</Link>
        <Link aria-disabled={page >= pages} href={href(page + 1)} className={cn(cls, "bg-field", page >= pages && "pointer-events-none opacity-40")}>Próxima<ChevronRight className="size-4" /></Link>
      </div>
    </nav>
  );
}
