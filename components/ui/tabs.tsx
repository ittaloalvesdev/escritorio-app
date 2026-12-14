import Link from "next/link";
import { cn } from "@/lib/utils/cn";

/** Abas como links (cada aba tem endereço próprio). */
export function Tabs({ tabs, current }: { tabs: { key: string; label: string; href: string; count?: number }[]; current: string }) {
  return (
    <nav aria-label="Seções" className="flex gap-6 overflow-x-auto border-b border-line">
      {tabs.map((t) => {
        const on = t.key === current;
        return (
          <Link
            key={t.key}
            href={t.href}
            scroll={false}
            aria-current={on ? "page" : undefined}
            className={cn(
              "-mb-px flex h-11 shrink-0 items-center gap-1.5 border-b-2 text-[14px] font-medium transition-colors",
              on ? "border-accent text-text" : "border-transparent text-text-2 hover:text-text",
            )}
          >
            {t.label}
            {t.count ? <span className="rounded-full bg-field px-1.5 text-[11px] text-text-2">{t.count}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}
