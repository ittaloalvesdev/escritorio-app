"use client";

import { useState } from "react";
import Link from "next/link";
import { Cake, Check, MessageCircle } from "lucide-react";
import { fill, OCCASIONS, waLink } from "@/lib/messages/occasions";
import { logClientMessage } from "@/modules/messages/actions";
import { Avatar } from "@/components/ui/page";

export type Bday = { id: string; name: string; phone: string | null; birth: string; in: number; age: number; sent: boolean };

const when = (n: number, birth: string) =>
  n === 0 ? "Hoje" : n === 1 ? "Amanhã" : `${birth.slice(8, 10)}/${birth.slice(5, 7)} · em ${n} dias`;

export function BirthdaysCard({ officeId, slug, list, signature }: { officeId: string; slug: string; list: Bday[]; signature: string }) {
  const [sent, setSent] = useState<Set<string>>(new Set(list.filter((b) => b.sent).map((b) => b.id)));
  const text = OCCASIONS.find((o) => o.key === "aniversario")?.text ?? "";
  const today = list.filter((b) => b.in === 0);
  return (
    <div>
      <div className="mb-4 flex items-baseline justify-between">
        <h2 className="flex items-center gap-2 text-[17px] font-semibold"><Cake className="size-[18px] text-[#d9822b]" />Aniversários</h2>
        <Link href={`/${slug}/mensagens?ocasiao=aniversario`} className="text-[13px] text-accent-text hover:underline">Ver todos</Link>
      </div>
      {today.length ? (
        <div className="mb-3 rounded-[16px] p-4 text-white" style={{ background: "linear-gradient(135deg, #f0a35e, #e3b866 60%, #f5d58f)" }}>
          <p className="text-[13px] font-semibold uppercase tracking-wider text-white/85">🎉 Hoje</p>
          <p className="text-[16px] font-bold leading-snug text-[#3d2a0c]">
            {today.map((b) => b.name.split(" ")[0]).join(", ").replace(/, ([^,]*)$/, " e $1")} {today.length === 1 ? "faz" : "fazem"} aniversário
          </p>
        </div>
      ) : null}
      {list.length ? (
        <ul className="-mx-2 flex flex-col">
          {list.slice(0, 6).map((b) => {
            const body = fill(text, b.name, signature);
            const done = sent.has(b.id);
            return (
              <li key={b.id} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-surface-2">
                <Avatar name={b.name} size={34} />
                <Link href={`/${slug}/clientes/${b.id}`} className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-medium">{b.name}</span>
                  <span className={`block text-[12px] ${b.in === 0 ? "font-semibold text-[#c26d1d]" : "text-text-2"}`}>{when(b.in, b.birth)} · {b.age} anos</span>
                </Link>
                {done ? (
                  <span className="flex items-center gap-1 text-[12px] font-medium text-success"><Check className="size-4" />Enviado</span>
                ) : b.phone && b.in <= 1 ? (
                  <a href={waLink(b.phone, body)} target="_blank" rel="noopener noreferrer" aria-label={`Parabenizar ${b.name} no WhatsApp`}
                    onClick={() => { setSent((s) => new Set(s).add(b.id)); void logClientMessage({ officeId, clientId: b.id, kind: "aniversario", occasion: "Aniversário", channel: "whatsapp", body }); }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#25d366] px-3 py-1.5 text-[12px] font-semibold text-white">
                    <MessageCircle className="size-3.5" />Parabenizar
                  </a>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="rounded-[14px] bg-surface-2 p-4 text-[14px] text-text-2">Nenhum aniversário nos próximos 30 dias. Cadastre a data de nascimento dos clientes para ser lembrado.</p>
      )}
    </div>
  );
}
