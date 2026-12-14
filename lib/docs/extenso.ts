const U = ["", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
const D = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
const C = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];

function upTo999(n: number): string {
  if (n === 100) return "cem";
  const c = Math.floor(n / 100), r = n % 100;
  const parts: string[] = [];
  if (c) parts.push(C[c]);
  if (r) parts.push(r < 20 ? U[r] : D[Math.floor(r / 10)] + (r % 10 ? ` e ${U[r % 10]}` : ""));
  return parts.join(" e ");
}

function integer(n: number): string {
  if (n === 0) return "zero";
  const groups: [number, string, string][] = [[1e9, "bilhão", "bilhões"], [1e6, "milhão", "milhões"], [1e3, "mil", "mil"]];
  const out: string[] = [];
  let rest = n;
  for (const [v, s, p] of groups) {
    const q = Math.floor(rest / v);
    if (q) { out.push(v === 1e3 && q === 1 ? "mil" : `${upTo999(q)} ${q === 1 ? s : p}`); rest %= v; }
  }
  if (rest) out.push(upTo999(rest));
  if (out.length > 1 && rest && (rest < 100 || rest % 100 === 0)) return out.slice(0, -1).join(" ") + " e " + out[out.length - 1];
  return out.join(" ");
}

/** 300000 centavos -> "R$ 3.000,00 (três mil reais)" */
export function moneyFull(cents: number): string {
  const reais = Math.floor(cents / 100), cent = cents % 100;
  const fmt = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100).replace(/ /g, " ");
  const words: string[] = [];
  if (reais) words.push(`${integer(reais)}${reais % 1e6 === 0 && reais >= 1e6 ? " de" : ""} ${reais === 1 ? "real" : "reais"}`);
  if (cent) words.push(`${integer(cent)} ${cent === 1 ? "centavo" : "centavos"}`);
  return `${fmt} (${words.join(" e ") || "zero reais"})`;
}
