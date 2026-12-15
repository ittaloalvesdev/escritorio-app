import { easter } from "@/lib/utils/prazos";

export type Occasion = { key: string; label: string; date: (year: number) => Date; text: string };

const nthSunday = (y: number, month: number, n: number) => {
  const d = new Date(y, month, 1);
  const first = (7 - d.getDay()) % 7;
  return new Date(y, month, 1 + first + (n - 1) * 7);
};

/** Datas para mensagens aos clientes. {nome} vira o primeiro nome do cliente e {assinatura}, quem envia. */
export const OCCASIONS: Occasion[] = [
  { key: "natal", label: "Natal", date: (y) => new Date(y, 11, 25), text: "Olá, {nome}! 🎄\n\nNeste Natal, queremos agradecer pela confiança no nosso trabalho ao longo do ano. Que a data traga paz, saúde e muitos momentos bons ao lado de quem você ama.\n\nFeliz Natal!\n{assinatura}" },
  { key: "ano-novo", label: "Ano Novo", date: (y) => new Date(y, 0, 1), text: "Olá, {nome}! ✨\n\nQue o novo ano chegue cheio de saúde, conquistas e tranquilidade. Seguimos à disposição para cuidar dos seus direitos em todos os momentos.\n\nFeliz Ano Novo!\n{assinatura}" },
  { key: "pascoa", label: "Páscoa", date: (y) => easter(y), text: "Olá, {nome}!\n\nDesejamos a você e à sua família uma Páscoa de renovação, esperança e paz.\n\nFeliz Páscoa!\n{assinatura}" },
  { key: "maes", label: "Dia das Mães", date: (y) => nthSunday(y, 4, 2), text: "Olá, {nome}! 💐\n\nHoje celebramos o amor e a força das mães. Que o seu dia seja leve e cheio de carinho.\n\nFeliz Dia das Mães!\n{assinatura}" },
  { key: "pais", label: "Dia dos Pais", date: (y) => nthSunday(y, 7, 2), text: "Olá, {nome}!\n\nUm feliz Dia dos Pais! Que seja um dia de alegria ao lado de quem você ama.\n\n{assinatura}" },
  { key: "mulher", label: "Dia da Mulher", date: (y) => new Date(y, 2, 8), text: "Olá, {nome}! 🌷\n\nHoje e sempre, nossa homenagem à sua força e à sua história. Feliz Dia Internacional da Mulher!\n\n{assinatura}" },
  { key: "cliente", label: "Dia do Cliente", date: (y) => new Date(y, 8, 15), text: "Olá, {nome}!\n\nHoje é o Dia do Cliente e não poderíamos deixar de agradecer pela sua confiança. É uma alegria caminhar ao seu lado.\n\n{assinatura}" },
  { key: "aniversario", label: "Aniversário", date: (y) => new Date(y, 0, 1), text: "Olá, {nome}! 🎉\n\nFeliz aniversário! Desejamos um novo ano de vida com muita saúde, alegria e conquistas.\n\nUm abraço,\n{assinatura}" },
];

/** Próximas datas comemorativas (exceto aniversário), da mais próxima à mais distante. */
export function upcomingOccasions(today = new Date()) {
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return OCCASIONS.filter((o) => o.key !== "aniversario").map((o) => {
    let d = o.date(t.getFullYear());
    if (d < t) d = o.date(t.getFullYear() + 1);
    return { ...o, when: d, days: Math.round((d.getTime() - t.getTime()) / 86400000) };
  }).sort((a, b) => a.days - b.days);
}

export const firstName = (name: string) => {
  const n = name.trim().split(/\s+/)[0] ?? "";
  return n.charAt(0).toUpperCase() + n.slice(1).toLowerCase();
};
export const fill = (text: string, name: string, signature: string) => text.replaceAll("{nome}", firstName(name)).replaceAll("{assinatura}", signature);
export const waLink = (phone: string | null, text: string) => (phone ? `https://wa.me/55${phone}?text=${encodeURIComponent(text)}` : `https://wa.me/?text=${encodeURIComponent(text)}`);

/** Dias até o próximo aniversário (0 = hoje), no fuso de Fortaleza. */
export function daysToBirthday(birth: string | null, now = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Fortaleza" }))) {
  if (!birth) return null;
  const [, m, d] = birth.split("-").map(Number);
  const t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let next = new Date(now.getFullYear(), m - 1, d);
  if (next < t0) next = new Date(now.getFullYear() + 1, m - 1, d);
  return Math.round((next.getTime() - t0.getTime()) / 86400000);
}

/** Idade que a pessoa completa no próximo aniversário. */
export function turningAge(birth: string, inDays: number) {
  const now = new Date(Date.now() + inDays * 86400000);
  return now.getFullYear() - Number(birth.slice(0, 4));
}
