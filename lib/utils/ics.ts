// Gera arquivos de calendário no padrão iCalendar (RFC 5545), lidos pelo
// Calendário do iPhone/Mac, Google Agenda e Outlook.

export type IcsEvent = {
  uid: string;
  title: string;
  start: Date;
  end?: Date | null;
  allDay?: boolean;
  /** Data (AAAA-MM-DD) para eventos de dia inteiro, já no fuso do escritório. */
  date?: string;
  location?: string | null;
  description?: string | null;
  updated?: Date;
  alarmMinutesBefore?: number;
};

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const dateOnly = (s: string) => s.replace(/-/g, "");

/** Quebra linhas longas em 75 bytes, como a norma pede. */
function fold(line: string) {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const out: string[] = [];
  let cur = "";
  for (const ch of line) {
    if (new TextEncoder().encode(cur + ch).length > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = ch;
    } else cur += ch;
  }
  out.push(cur);
  return out.join("\r\n ");
}

function nextDay(s: string) {
  const d = new Date(s + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export function buildIcs(events: IcsEvent[], name = "Nosso Jurídico") {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Nosso Juridico//Agenda//PT-BR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${esc(name)}`,
    "X-WR-TIMEZONE:America/Fortaleza",
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
    "X-PUBLISHED-TTL:PT1H",
  ];
  const now = stamp(new Date());
  for (const e of events) {
    lines.push("BEGIN:VEVENT", `UID:${e.uid}@nossojuridico`, `DTSTAMP:${now}`);
    if (e.updated) lines.push(`LAST-MODIFIED:${stamp(e.updated)}`);
    if (e.allDay && e.date) {
      lines.push(`DTSTART;VALUE=DATE:${dateOnly(e.date)}`, `DTEND;VALUE=DATE:${dateOnly(nextDay(e.date))}`);
    } else {
      const end = e.end ?? new Date(e.start.getTime() + 60 * 60000);
      lines.push(`DTSTART:${stamp(e.start)}`, `DTEND:${stamp(end)}`);
    }
    lines.push(`SUMMARY:${esc(e.title)}`);
    if (e.location) lines.push(`LOCATION:${esc(e.location)}`);
    if (e.description) lines.push(`DESCRIPTION:${esc(e.description)}`);
    if (e.alarmMinutesBefore != null) {
      lines.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(e.title)}`, `TRIGGER:-PT${e.alarmMinutesBefore}M`, "END:VALARM");
    }
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

/** Data AAAA-MM-DD de um instante no horário de Fortaleza. */
export function localDate(d: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Fortaleza", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
