"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils/cn";

const WEEK = ["D", "S", "T", "Q", "Q", "S", "S"];

/** Calendário do mês. Os compromissos passam a marcar os dias na Etapa 4. */
export function MiniCalendar({ marks = [], agendaHref }: { marks?: string[]; agendaHref?: string }) {
  const marked = new Set(marks);
  const [today, setToday] = useState<Date | null>(null);
  const [offset, setOffset] = useState(0);
  useEffect(() => setToday(new Date()), []);

  const { label, cells } = useMemo(() => {
    const base = today ?? new Date(2000, 0, 1);
    const first = new Date(base.getFullYear(), base.getMonth() + offset, 1);
    const start = new Date(first);
    start.setDate(1 - first.getDay());
    const cells = Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return {
        key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`,
        n: d.getDate(),
        inMonth: d.getMonth() === first.getMonth(),
        isToday: !!today && d.toDateString() === today.toDateString(),
      };
    });
    const label = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(first);
    return { label, cells };
  }, [today, offset]);

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <span className="text-[15px] font-semibold first-letter:uppercase" aria-live="polite">{today ? label : ""}</span>
        <div className="flex gap-1">
          <button type="button" aria-label="Mês anterior" onClick={() => setOffset((o) => o - 1)} className="grid size-8 place-items-center rounded-full text-text-2 hover:bg-field hover:text-text">
            <ChevronLeft className="size-4" />
          </button>
          <button type="button" aria-label="Próximo mês" onClick={() => setOffset((o) => o + 1)} className="grid size-8 place-items-center rounded-full text-text-2 hover:bg-field hover:text-text">
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center text-[13px]" role="grid" aria-label="Calendário">
        {WEEK.map((w, i) => (
          <span key={i} className="pb-1 text-[11px] font-semibold text-text-2" aria-hidden>{w}</span>
        ))}
        {cells.map((c) => (
          <a key={c.key} href={agendaHref ? `${agendaHref}?mes=${c.key.slice(0, 7)}` : undefined} className="relative grid h-9 place-items-center">
            <span
              className={cn(
                "grid size-8 place-items-center rounded-full tabular-nums",
                c.isToday ? "bg-accent font-semibold text-on-accent" : c.inMonth ? "text-text" : "text-text-2/60",
              )}
            >
              {c.n}
            </span>
            {marked.has(c.key) && !c.isToday ? <span className="absolute bottom-0.5 size-1 rounded-full bg-accent" aria-hidden /> : null}
          </a>
        ))}
      </div>
    </div>
  );
}
