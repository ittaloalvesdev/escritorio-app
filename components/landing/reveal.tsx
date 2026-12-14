"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils/cn";

/** Mostra o conteúdo com um leve deslize quando ele entra na tela. */
export function Reveal({ children, delay = 0, className }: { children: React.ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setOn(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); io.disconnect(); } }, { threshold: 0.15 });
    io.observe(el); return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={cn("transition-[opacity,transform,filter] duration-700 ease-[cubic-bezier(.2,.8,.2,1)]", on ? "translate-y-0 opacity-100 blur-0" : "translate-y-8 opacity-0 blur-[4px]", className)} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}
