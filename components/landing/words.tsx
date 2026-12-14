"use client";

import { useEffect, useState } from "react";

const WORDS = ["Prazos em dia.", "Clientes informados.", "Equipe em sintonia.", "Tribunal no automático."];

export function BrandShowcaseWords() {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setI((x) => (x + 1) % WORDS.length), 2400);
    return () => clearInterval(id);
  }, []);
  return <p key={i} className="nj-word mt-4 text-[26px] font-bold tracking-[-0.03em] text-[#c9973d]">{WORDS[i]}</p>;
}
