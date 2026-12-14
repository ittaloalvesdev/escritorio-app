// Tipos das tabelas usadas pela aplicação (espelham supabase/migrations).
export type OfficeRole = "titular" | "administrador" | "advogado" | "estagiario" | "financeiro";
export type OabStatus = "inscrito" | "estagiario" | "em_andamento" | "nao_se_aplica";
export type ThemeMode = "light" | "dark" | "system";
export type ThemePreset = "padrao" | "ardosia" | "marinho";

export type Profile = {
  id: string;
  full_name: string | null;
  preferred_name: string | null;
  cpf: string | null;
  phone: string | null;
  oab_status: OabStatus | null;
  oab_number: string | null;
  oab_uf: string | null;
  theme_mode: ThemeMode;
  onboarding_completed_at: string | null;
};

export type OfficeRow = {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  cnpj: string | null;
  email: string | null;
  phone: string | null;
  city: string | null;
  uf: string | null;
  logo_path: string | null;
  logo_dark_path: string | null;
  theme_preset: ThemePreset;
  practice_areas: string[];
  timezone: string;
  deadline_reminder_days: number;
  created_by: string | null;
};

export const ROLE_LABEL: Record<OfficeRole, string> = {
  titular: "Titular",
  administrador: "Administrador",
  advogado: "Advogado",
  estagiario: "Estagiário",
  financeiro: "Financeiro",
};
