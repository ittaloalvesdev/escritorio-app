import type { OfficeRole, ThemePreset } from "@/lib/supabase/types";

/** Escritório como a interface precisa dele (sem dados sensíveis). */
export type Office = {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  theme: ThemePreset;
  brandStyle: "plain" | "spaced-caps" | "serif";
  logoUrl: string | null;
  logoDarkUrl: string | null;
  role: OfficeRole;
};

export type Me = {
  id: string;
  email: string;
  firstName: string;
  fullName: string;
  initials: string;
  palette?: import("@/lib/theme/palette").Palette | null;
};

export type OfficeLink = { slug: string; name: string };

export const PRESETS: { value: ThemePreset; label: string; description: string; swatch: [string, string] }[] = [
  { value: "padrao", label: "Azul", description: "O tema padrão, claro e neutro.", swatch: ["#0071E3", "#F5F5F7"] },
  { value: "ardosia", label: "Ardósia", description: "Azul-ardósia e cinza, com nome em letras espaçadas.", swatch: ["#2B3E51", "#D4D8DC"] },
  { value: "marinho", label: "Marinho e bege", description: "Marinho sobre bege, com nome em fonte serifada.", swatch: ["#092052", "#F8F0E5"] },
];

export function brandStyleFor(preset: ThemePreset): Office["brandStyle"] {
  return preset === "ardosia" ? "spaced-caps" : preset === "marinho" ? "serif" : "plain";
}
