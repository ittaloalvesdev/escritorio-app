"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarX, Plus, X } from "lucide-react";
import { addHoliday, removeHoliday } from "@/modules/agenda/actions";
import { formatDate } from "@/lib/utils/format";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { toast } from "@/components/feedback/toaster";

/** Feriados locais e suspensões do tribunal, usados no cálculo de prazos. */
export function HolidaysManager({ officeId, holidays }: { officeId: string; holidays: { id: string; date: string; name: string }[] }) {
  const router = useRouter();
  const [date, setDate] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>();
  const upcoming = holidays.filter((h) => h.date >= new Date().toISOString().slice(0, 10));

  return (
    <div className="flex flex-col gap-4">
      <p className="text-[13px] leading-relaxed text-text-2">
        Feriados nacionais e o recesso de 20/12 a 20/01 já entram no cálculo. Cadastre aqui os feriados do município e do estado e as suspensões de expediente do tribunal.
      </p>
      {upcoming.length ? (
        <ul className="divide-y divide-line rounded-[12px] border border-line">
          {upcoming.map((h) => (
            <li key={h.id} className="flex items-center gap-3 px-4 py-2.5">
              <CalendarX className="size-4 shrink-0 text-text-2" aria-hidden />
              <span className="w-24 shrink-0 text-[14px] tabular-nums">{formatDate(h.date)}</span>
              <span className="min-w-0 flex-1 truncate text-[14px]">{h.name}</span>
              <Button variant="ghost" size="icon" aria-label={`Remover ${h.name}`} onClick={async () => {
                const r = await removeHoliday({ id: h.id });
                if (r.ok) router.refresh(); else toast.error(r.error ?? "Não foi possível remover.");
              }}><X /></Button>
            </li>
          ))}
        </ul>
      ) : null}
      <form
        className="grid gap-3 sm:grid-cols-[170px_1fr_auto] sm:items-end"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const r = await addHoliday({ officeId, date, name });
          setBusy(false);
          if (!r.ok) return setErrors(r.fieldErrors ?? { name: r.error ?? "Não foi possível salvar." });
          setDate(""); setName(""); setErrors(undefined);
          toast.success("Feriado cadastrado");
          router.refresh();
        }}
      >
        <Field label="Data" type="date" value={date} onChange={(e) => setDate(e.target.value)} error={errors?.date} />
        <Field label="Nome" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Padroeira de Juazeiro do Norte" error={errors?.name} />
        <Button type="submit" variant="secondary" loading={busy}><Plus />Adicionar</Button>
      </form>
    </div>
  );
}
