"use client";

import { Check } from "lucide-react";
import { PRESETS } from "@/lib/tenant/offices";
import type { ThemePreset } from "@/lib/supabase/types";
import { cn } from "@/lib/utils/cn";

export function AreasPicker({
  catalog,
  value,
  onChange,
}: {
  catalog: { key: string; label: string }[];
  value: string[];
  onChange: (v: string[]) => void;
}) {
  return (
    <div role="group" aria-label="Áreas de atuação" className="flex flex-wrap gap-2">
      {catalog.map((a) => {
        const on = value.includes(a.key);
        return (
          <button
            key={a.key}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((k) => k !== a.key) : [...value, a.key])}
            className={cn(
              "flex h-10 items-center gap-1.5 rounded-full border px-4 text-[14px] transition-colors duration-150",
              on ? "border-accent bg-accent text-on-accent" : "border-line bg-surface text-text hover:border-accent/50",
            )}
          >
            {on ? <Check className="size-4" aria-hidden /> : null}
            {a.label}
          </button>
        );
      })}
    </div>
  );
}

/** Escolha do tema do escritório, com prévia das cores. */
export function PresetPicker({ value, onChange }: { value: ThemePreset; onChange: (v: ThemePreset) => void }) {
  return (
    <div role="radiogroup" aria-label="Tema do escritório" className="grid gap-3 sm:grid-cols-3">
      {PRESETS.map((p) => {
        const on = p.value === value;
        return (
          <button
            key={p.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(p.value)}
            className={cn(
              "flex flex-col gap-3 rounded-[var(--radius-card)] border bg-surface p-4 text-left transition-[border-color,box-shadow]",
              on ? "border-accent ring-4 ring-accent/15" : "border-line hover:border-accent/40",
            )}
          >
            <span className="flex h-16 overflow-hidden rounded-[10px] border border-line" aria-hidden>
              <span className="w-1/3" style={{ background: p.swatch[1] }} />
              <span className="flex flex-1 flex-col justify-center gap-1.5 bg-white px-3">
                <span className="h-2 w-3/4 rounded-full" style={{ background: p.swatch[0] }} />
                <span className="h-2 w-1/2 rounded-full" style={{ background: p.swatch[1] }} />
              </span>
            </span>
            <span>
              <span className="flex items-center justify-between text-[15px] font-semibold">
                {p.label}
                {on ? <Check className="size-4 text-accent-text" aria-hidden /> : null}
              </span>
              <span className="mt-0.5 block text-[12.5px] leading-snug text-text-2">{p.description}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
