/**
 * Paleta pessoal de cada advogado: uma cor principal + um tom de fundo.
 * Daqui saem todas as variáveis de cor do sistema (claro e escuro),
 * com contraste conferido para o texto continuar legível.
 */

export type Tone = "neutro" | "creme" | "gelo" | "rose" | "salvia";
export type Palette = { accent: string; tone: Tone; name?: string };

export const PALETTE_PRESETS: { name: string; accent: string; tone: Tone }[] = [
  { name: "Bordô", accent: "#7a1f2b", tone: "creme" },
  { name: "Vinho", accent: "#5c1a33", tone: "rose" },
  { name: "Esmeralda", accent: "#1f6b4f", tone: "salvia" },
  { name: "Oliva", accent: "#5b6b2a", tone: "creme" },
  { name: "Terracota", accent: "#a4512f", tone: "creme" },
  { name: "Dourado", accent: "#9a7322", tone: "creme" },
  { name: "Ameixa", accent: "#5b2a6e", tone: "neutro" },
  { name: "Petróleo", accent: "#145a6b", tone: "gelo" },
  { name: "Marinho", accent: "#122b5c", tone: "gelo" },
  { name: "Azul", accent: "#0071e3", tone: "neutro" },
  { name: "Grafite", accent: "#3a3a3c", tone: "neutro" },
  { name: "Rosa antigo", accent: "#a34a6a", tone: "rose" },
];

export const TONES: { value: Tone; label: string; bg: string; sidebar: string; field: string; line: string; surface2: string }[] = [
  { value: "neutro", label: "Neutro", bg: "#f5f5f7", sidebar: "#ececef", field: "#f0f0f3", line: "#e3e3e8", surface2: "#f5f5f7" },
  { value: "creme", label: "Creme", bg: "#f7f1e8", sidebar: "#efe6d8", field: "#f2eadd", line: "#e6dccb", surface2: "#faf6f0" },
  { value: "gelo", label: "Gelo", bg: "#f2f5f9", sidebar: "#e7ecf2", field: "#edf1f6", line: "#dde3eb", surface2: "#f4f7fa" },
  { value: "rose", label: "Rosé", bg: "#f8f1f1", sidebar: "#f0e5e6", field: "#f3eaeb", line: "#e8dadc", surface2: "#faf5f5" },
  { value: "salvia", label: "Sálvia", bg: "#f1f5f1", sidebar: "#e5ece6", field: "#ebf1ec", line: "#dae3dc", surface2: "#f5f8f5" },
];

const HEX = /^#[0-9a-f]{6}$/i;

/** Aceita só o formato esperado; qualquer outra coisa vira null. */
export function parsePalette(v: unknown): Palette | null {
  if (!v || typeof v !== "object") return null;
  const p = v as Record<string, unknown>;
  if (typeof p.accent !== "string" || !HEX.test(p.accent)) return null;
  const tone = TONES.some((t) => t.value === p.tone) ? (p.tone as Tone) : "neutro";
  const name = typeof p.name === "string" ? p.name.slice(0, 30) : undefined;
  return { accent: p.accent.toLowerCase(), tone, name };
}

type RGB = [number, number, number];
const toRgb = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
const toHex = (c: RGB) => "#" + c.map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, "0")).join("");
const mix = (a: string, b: string, t: number) => { const x = toRgb(a), y = toRgb(b); return toHex([0, 1, 2].map((i) => x[i] + (y[i] - x[i]) * t) as RGB); };
const lum = (h: string) => { const [r, g, b] = toRgb(h).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

/** Escurece (ou clareia) até atingir o contraste pedido sobre o fundo. */
function reach(color: string, bg: string, ratio: number, toward: string) {
  let c = color;
  for (let i = 1; i <= 20 && contrast(c, bg) < ratio; i++) c = mix(color, toward, i * 0.05);
  return c;
}

export function paletteVars(p: Palette) {
  const tone = TONES.find((t) => t.value === p.tone) ?? TONES[0];
  const a = p.accent;
  const accentL = reach(a, "#ffffff", 3, "#000000");
  const light: Record<string, string> = {
    "--bg": tone.bg, "--sidebar": tone.sidebar, "--bar": `${tone.bg}d9`, "--surface": "#ffffff", "--surface-2": tone.surface2,
    "--field": tone.field, "--line": tone.line, "--text": "#1d1d1f", "--text-2": "#64646a",
    "--accent": accentL, "--accent-deep": mix(accentL, "#000000", 0.18),
    "--on-accent": contrast(accentL, "#ffffff") >= 4.5 ? "#ffffff" : "#1d1d1f",
    "--accent-soft": mix(a, "#ffffff", 0.88), "--accent-text": reach(a, "#ffffff", 5, "#000000"), "--hero": accentL,
  };
  const surfD = mix("#26262a", a, 0.06);
  const accentD = reach(a, surfD, 4.6, "#ffffff");
  const dark: Record<string, string> = {
    "--bg": mix("#1a1a1c", a, 0.05), "--sidebar": mix("#212124", a, 0.06), "--bar": `${mix("#1f1f22", a, 0.05)}d9`, "--surface": surfD,
    "--surface-2": mix("#212124", a, 0.06), "--field": mix("#313135", a, 0.07), "--line": mix("#38383c", a, 0.08),
    "--text": "#f5f5f7", "--text-2": "#a6a6ab", "--accent": accentD, "--accent-deep": mix(accentD, "#ffffff", 0.2),
    "--on-accent": contrast(accentD, "#1c1c1e") >= 4.5 ? "#1c1c1e" : "#ffffff",
    "--accent-soft": mix(a, surfD, 0.72), "--accent-text": reach(mix(accentD, "#ffffff", 0.25), surfD, 6, "#ffffff"),
    "--hero": contrast(a, "#ffffff") >= 4.5 ? a : reach(a, "#ffffff", 4.5, "#000000"),
  };
  return { light, dark };
}

/** CSS que aplica a paleta ao atributo data-office="pessoal". */
export function paletteCss(p: Palette) {
  const { light, dark } = paletteVars(p);
  const decl = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `${k}:${v}`).join(";");
  return `[data-office="pessoal"]{${decl(light)};color-scheme:light}` +
    `[data-theme="dark"] [data-office="pessoal"],[data-theme="dark"][data-office="pessoal"]{${decl(dark)};color-scheme:dark}`;
}
