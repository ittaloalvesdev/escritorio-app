"use client";

import { useEffect, useState } from "react";

function saudacao(h: number) {
  if (h < 5) return "Boa noite";
  if (h < 12) return "Bom dia";
  if (h < 18) return "Boa tarde";
  return "Boa noite";
}

/** Saudação e data no fuso de quem está usando (calculadas no navegador). */
export function Greeting({ firstName }: { firstName: string }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  const date = now
    ? new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(now)
    : "";

  return (
    <div className="flex flex-col gap-1.5">
      <span className="h-5 text-[14px] text-text-2 first-letter:uppercase">{date}</span>
      <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.02em] sm:text-[34px]">
        {now ? `${saudacao(now.getHours())}, ${firstName}` : `Olá, ${firstName}`}
      </h1>
    </div>
  );
}
