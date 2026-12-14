/**
 * Contagem de prazos processuais (CPC, arts. 219, 220 e 224).
 *
 * - Exclui o dia do começo e inclui o do vencimento (art. 224).
 * - Em dias úteis, pula fins de semana, feriados e o recesso de 20/12 a 20/01
 *   (art. 220, prazos suspensos).
 * - Em dias corridos, conta todos os dias (menos o recesso) e, se o último cair
 *   em dia sem expediente, passa para o próximo dia útil.
 *
 * É um auxílio: feriados locais e suspensões do tribunal precisam estar
 * cadastrados no escritório, e o advogado sempre confere a data final.
 */

export type Holiday = { date: string; name: string };
export type CountMode = "uteis" | "corridos";

const iso = (d: Date) => d.toISOString().slice(0, 10);
const day = (s: string) => new Date(s + "T12:00:00Z");
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86400000);

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher). */
export function easter(year: number) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), dd = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, dd, 12));
}

/** Feriados nacionais e dias sem expediente forense em todo o país. */
export function nationalHolidays(year: number): Holiday[] {
  const e = easter(year);
  const fixed: [string, string][] = [
    ["01-01", "Confraternização Universal"],
    ["04-21", "Tiradentes"],
    ["05-01", "Dia do Trabalho"],
    ["09-07", "Independência do Brasil"],
    ["10-12", "Nossa Senhora Aparecida"],
    ["11-02", "Finados"],
    ["11-15", "Proclamação da República"],
    ["11-20", "Dia Nacional de Zumbi e da Consciência Negra"],
    ["12-25", "Natal"],
  ];
  return [
    ...fixed.map(([md, name]) => ({ date: `${year}-${md}`, name })),
    { date: iso(addDays(e, -48)), name: "Carnaval" },
    { date: iso(addDays(e, -47)), name: "Carnaval" },
    { date: iso(addDays(e, -2)), name: "Sexta-feira Santa" },
    { date: iso(addDays(e, 60)), name: "Corpus Christi" },
  ];
}

export function isRecess(s: string) {
  const md = s.slice(5);
  return md >= "12-20" || md <= "01-20";
}

export type DayInfo = { business: boolean; reason?: string };

export function makeCalendar(extra: Holiday[] = []) {
  const cache = new Map<number, Map<string, string>>();
  const holidaysOf = (y: number) => {
    if (!cache.has(y)) {
      const m = new Map<string, string>();
      for (const h of nationalHolidays(y)) m.set(h.date, h.name);
      for (const h of extra) if (h.date.startsWith(String(y))) m.set(h.date, h.name);
      cache.set(y, m);
    }
    return cache.get(y)!;
  };
  return (s: string): DayInfo => {
    const d = day(s);
    const wd = d.getUTCDay();
    if (wd === 0) return { business: false, reason: "Domingo" };
    if (wd === 6) return { business: false, reason: "Sábado" };
    const h = holidaysOf(d.getUTCFullYear()).get(s);
    if (h) return { business: false, reason: h };
    if (isRecess(s)) return { business: false, reason: "Recesso forense (20/12 a 20/01)" };
    return { business: true };
  };
}

export type DeadlineResult = { due: string; skipped: { date: string; reason: string }[] };

/** Calcula o vencimento a partir da data de início (intimação/publicação). */
export function computeDeadline(start: string, days: number, mode: CountMode, extra: Holiday[] = []): DeadlineResult {
  const info = makeCalendar(extra);
  const skipped: { date: string; reason: string }[] = [];
  let d = day(start);
  let counted = 0;
  let guard = 0;
  while (counted < days && guard++ < 2000) {
    d = addDays(d, 1);
    const s = iso(d);
    const i = info(s);
    if (mode === "uteis") {
      if (i.business) counted++;
      else skipped.push({ date: s, reason: i.reason! });
    } else {
      if (isRecess(s)) skipped.push({ date: s, reason: "Recesso forense (20/12 a 20/01)" });
      else counted++;
    }
  }
  // Vencimento em dia sem expediente passa para o próximo dia útil (art. 224, §1º).
  while (!info(iso(d)).business && guard++ < 2000) {
    skipped.push({ date: iso(d), reason: info(iso(d)).reason! });
    d = addDays(d, 1);
  }
  return { due: iso(d), skipped };
}

/** Dias úteis entre hoje e o vencimento (negativo se já venceu). */
export function daysUntil(due: string, today = new Date()) {
  const t = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate(), 12));
  return Math.round((day(due).getTime() - t.getTime()) / 86400000);
}
