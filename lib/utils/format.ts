import { onlyDigits } from "./br";

// ---------- Número CNJ: NNNNNNN-DD.AAAA.J.TR.OOOO -------------------------
export function formatCNJ(v: string) {
  const d = onlyDigits(v).slice(0, 20);
  const parts = [d.slice(0, 7), d.slice(7, 9), d.slice(9, 13), d.slice(13, 14), d.slice(14, 16), d.slice(16, 20)];
  let out = parts[0];
  if (parts[1]) out += "-" + parts[1];
  if (parts[2]) out += "." + parts[2];
  if (parts[3]) out += "." + parts[3];
  if (parts[4]) out += "." + parts[4];
  if (parts[5]) out += "." + parts[5];
  return out;
}

/** Confere o dígito verificador (Resolução CNJ 65/2008, módulo 97). */
export function isValidCNJ(v: string) {
  const d = onlyDigits(v);
  if (d.length !== 20) return false;
  const n = d.slice(0, 7), dv = d.slice(7, 9), rest = d.slice(9);
  const calc = 98n - (BigInt(n + rest + "00") % 97n);
  return calc === BigInt(dv);
}

// ---------- Dinheiro ----------------------------------------------------
const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const formatMoney = (cents: number | null | undefined) => (cents == null ? "" : brl.format(cents / 100));
/** "1.234,56" → 123456 (centavos) */
export function parseMoney(v: string): number | null {
  const d = onlyDigits(v);
  return d ? Number(d) : null;
}
export function maskMoney(v: string) {
  const c = parseMoney(v);
  return c == null ? "" : brl.format(c / 100);
}

// ---------- Datas -------------------------------------------------------
export function formatDate(iso: string | null | undefined, opts: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", year: "numeric" }) {
  if (!iso) return "";
  const d = iso.length === 10 ? new Date(iso + "T12:00:00") : new Date(iso);
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Fortaleza", ...opts }).format(d);
}

export function relativeTime(iso: string, now = new Date()) {
  const diff = (now.getTime() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "Agora";
  if (diff < 3600) return `Há ${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `Há ${Math.floor(diff / 3600)} h`;
  if (diff < 172800) return "Ontem";
  if (diff < 7 * 86400) return `Há ${Math.floor(diff / 86400)} dias`;
  return formatDate(iso);
}

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
}

export function formatDocument(doc: string | null | undefined) {
  if (!doc) return "";
  const d = onlyDigits(doc);
  if (d.length === 11) return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  if (d.length === 14) return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
  return doc;
}

export function formatCEP(v: string) {
  return onlyDigits(v).slice(0, 8).replace(/(\d{5})(\d)/, "$1-$2");
}
