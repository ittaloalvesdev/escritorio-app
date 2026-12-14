/** Lê frases como "ligar para a cliente amanhã 14h !" e separa título, data, horário e prioridade. */
const DOW = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const pad = (n: number) => String(n).padStart(2, "0");
export const todayLocal = () => new Date(new Date().toLocaleString("en-US", { timeZone: "America/Fortaleza" }));
export const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const atLocal = (date: string, hh: number, mm = 0) => `${date}T${pad(hh)}:${pad(mm)}:00-03:00`;

export type Parsed = { title: string; due_date: string | null; remind_at: string | null; priority: "alta" | "normal"; labels: string[] };

export function parseQuickTask(input: string): Parsed {
  let s = ` ${input.trim()} `;
  const labels: string[] = [];
  const now = todayLocal();
  let date: Date | null = null;
  let priority: "alta" | "normal" = "normal";
  if (/\s!+\s/.test(s) || /\burgente\b/i.test(s)) { priority = "alta"; s = s.replace(/\s!+(?=\s)/g, " ").replace(/\burgente\b/gi, " "); labels.push("Prioridade alta"); }
  const take = (re: RegExp) => { const m = s.match(re); if (m) s = s.replace(m[0], " "); return m; };
  if (take(/\s(hoje)(?=\s)/i)) date = new Date(now);
  else if (take(/\s(amanh[ãa])(?=\s)/i)) date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  else {
    const d = take(/\s(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?=\s)/);
    if (d) { const y = d[3] ? (d[3].length === 2 ? 2000 + Number(d[3]) : Number(d[3])) : now.getFullYear(); date = new Date(y, Number(d[2]) - 1, Number(d[1])); if (!d[3] && date < new Date(now.getFullYear(), now.getMonth(), now.getDate())) date.setFullYear(y + 1); }
    else {
      const w = take(new RegExp(`\\s(?:na |no |nesta |neste |próxima |proxima )?(${DOW.join("|")}|terca|sabado)(?:-feira)?(?=\\s)`, "i"));
      if (w) { const name = w[1].toLowerCase().replace("terca", "terça").replace("sabado", "sábado"); const target = DOW.indexOf(name); let add = (target - now.getDay() + 7) % 7; if (add === 0) add = 7; date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + add); }
    }
  }
  let remind: string | null = null;
  const h = take(/\s(?:às |as )?(\d{1,2})(?:h|:)(\d{2})?(?=\s)/i);
  if (h && Number(h[1]) < 24) {
    const d = date ?? new Date(now);
    if (!date) date = d;
    remind = atLocal(isoDate(d), Number(h[1]), Number(h[2] ?? 0));
    labels.unshift(`Lembrar às ${pad(Number(h[1]))}:${pad(Number(h[2] ?? 0))}`);
  }
  if (date) labels.unshift(isoDate(date) === isoDate(now) ? "Hoje" : isoDate(date) === isoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)) ? "Amanhã" : date.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" }));
  return { title: s.replace(/\s+/g, " ").trim(), due_date: date ? isoDate(date) : null, remind_at: remind, priority, labels };
}
