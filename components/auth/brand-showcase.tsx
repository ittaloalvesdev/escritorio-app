"use client";

import { useEffect, useState } from "react";
import { CalendarCheck, FileText, Handshake, Landmark } from "lucide-react";
import { BrandMark, Wordmark } from "@/components/brand";

const WORDS = ["Prazos em dia.", "Clientes informados.", "Equipe em sintonia.", "Tribunal no automático."];

/** Lado da marca na tela de entrada: frase que troca e cartões animados do sistema. */
export function BrandShowcase() {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setI((x) => (x + 1) % WORDS.length), 2600);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="relative flex flex-1 flex-col justify-between p-12 text-white xl:p-14">
      <div className="flex items-center gap-3"><BrandMark size={46} inverted /><Wordmark className="text-[26px] leading-none" withDomain /></div>

      <div className="relative">
        <p className="text-[52px] font-extrabold leading-[1.04] tracking-[-0.04em]">Seu escritório,<br />inteiro.</p>
        <p key={i} className="nj-word mt-3 text-[34px] font-bold tracking-[-0.03em] text-[#e3b866]">{WORDS[i]}</p>

        <div className="relative mt-12 h-[300px]">
          <div className="nj-card absolute left-0 top-0 w-[300px] rounded-[22px] bg-white/95 p-5 text-[#0b1f3a] shadow-[0_30px_60px_rgba(0,0,0,.25)]" style={{ animationDelay: ".2s" }}>
            <div className="nj-float" style={{ animationDelay: ".5s" }}>
              <p className="text-[13px] font-semibold text-[#6b7a90]">Honorários recebidos</p>
              <div className="mt-4 flex h-[80px] items-end gap-2.5">
                {[45, 62, 52, 78, 70, 100].map((h, k) => (
                  <div key={k} className="nj-bar flex-1 rounded-md" style={{ height: `${h}%`, background: k === 5 ? "#2f6bff" : "#cddcff", animationDelay: `${0.5 + k * 0.08}s` }} />
                ))}
              </div>
            </div>
          </div>
          <div className="nj-card absolute left-[250px] top-[118px] w-[290px] rounded-[22px] bg-white/95 p-5 text-[#0b1f3a] shadow-[0_30px_60px_rgba(0,0,0,.25)]" style={{ animationDelay: ".5s" }}>
            <div className="nj-float flex items-center gap-4" style={{ animationDelay: "1.4s" }}>
              <span className="nj-pulse grid size-12 shrink-0 place-items-center rounded-full bg-[#e3b866] text-[#0b1f3a]"><CalendarCheck className="size-6" /></span>
              <span><span className="block text-[12px] font-semibold text-[#6b7a90]">Prazo calculado · 15 dias úteis</span><span className="block text-[18px] font-extrabold tracking-[-0.02em]">27 de janeiro</span></span>
            </div>
          </div>
          <div className="nj-card absolute left-[40px] top-[205px] flex w-[250px] items-center gap-3 rounded-[18px] bg-white/15 p-4 backdrop-blur-md" style={{ animationDelay: ".8s" }}>
            <Landmark className="size-5 shrink-0 text-[#cddcff]" />
            <span className="text-[14px] leading-snug"><b>Nova movimentação</b><br /><span className="text-white/70">DataJud · TJCE · agora</span></span>
          </div>
          <div className="nj-card absolute left-[330px] top-[10px] flex items-center gap-2 rounded-full bg-white/15 px-4 py-2.5 text-[14px] font-semibold backdrop-blur-md" style={{ animationDelay: "1.1s" }}>
            <FileText className="size-4" />Contrato em PDF e Word
          </div>
          <div className="nj-card absolute left-[330px] top-[62px] flex items-center gap-2 rounded-full bg-white/15 px-4 py-2.5 text-[14px] font-semibold backdrop-blur-md" style={{ animationDelay: "1.3s" }}>
            <Handshake className="size-4" />Parceria · 40%
          </div>
        </div>
      </div>

      <p className="text-[13px] text-white/55">Seus dados ficam protegidos e separados por escritório.</p>
    </div>
  );
}
