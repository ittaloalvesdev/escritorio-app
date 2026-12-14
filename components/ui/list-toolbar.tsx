"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Loader2, Search, X } from "lucide-react";
import { cn } from "@/lib/utils/cn";

/** Busca e filtros guardados na URL (dá para compartilhar e voltar sem perder). */
export function ListToolbar({
  placeholder,
  filters,
  filterKey = "filtro",
  hideSearch,
}: {
  placeholder: string;
  hideSearch?: boolean;
  filters?: { value: string; label: string }[];
  filterKey?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [pending, start] = useTransition();
  const current = params.get(filterKey) ?? filters?.[0]?.value ?? "";

  const push = (next: Record<string, string>) => {
    const sp = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) (v ? sp.set(k, v) : sp.delete(k));
    sp.delete("pagina");
    start(() => router.replace(`${pathname}${sp.toString() ? `?${sp}` : ""}`, { scroll: false }));
  };

  useEffect(() => {
    const t = setTimeout(() => {
      if ((params.get("q") ?? "") !== q.trim()) push({ q: q.trim() });
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      {hideSearch ? null : <label className="flex h-10 flex-1 items-center gap-2.5 rounded-[var(--radius-control)] border border-line bg-surface px-3 text-text-2 focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/15 sm:max-w-md">
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Search className="size-4" aria-hidden />}
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          className="min-w-0 flex-1 bg-transparent text-[15px] text-text outline-none placeholder:text-text-2/80"
        />
        {q ? (
          <button type="button" aria-label="Limpar busca" onClick={() => setQ("")} className="grid size-6 place-items-center rounded-full hover:bg-field">
            <X className="size-3.5" />
          </button>
        ) : null}
      </label>}
      {filters ? (
        <div role="radiogroup" aria-label="Filtro" className="inline-flex w-fit rounded-[10px] bg-field p-0.5">
          {filters.map((f) => (
            <button
              key={f.value}
              type="button"
              role="radio"
              aria-checked={current === f.value}
              onClick={() => push({ [filterKey]: f.value === filters[0].value ? "" : f.value })}
              className={cn(
                "h-8 rounded-[8px] px-3 text-[13px] font-medium transition-all",
                current === f.value ? "bg-surface text-text shadow-[0_1px_2px_rgb(0_0_0/0.08)]" : "text-text-2 hover:text-text",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
