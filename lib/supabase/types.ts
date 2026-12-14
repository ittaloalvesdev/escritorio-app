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

export type ClientKind = "pf" | "pj";
export type CaseStatus = "ativo" | "suspenso" | "arquivado" | "encerrado";
export type CaseSide = "ativo" | "passivo" | "terceiro" | "interessado";
export type PartyRole = "autor" | "reu" | "terceiro" | "outro";

export type ClientRow = {
  id: string; office_id: string; kind: ClientKind; name: string; document: string | null; email: string | null;
  phone: string | null; phone2: string | null; birth_date: string | null; profession: string | null; marital_status: string | null;
  rg: string | null; contact_name: string | null; cep: string | null; street: string | null; number: string | null;
  complement: string | null; district: string | null; city: string | null; uf: string | null; origin: string | null;
  notes: string | null; lgpd_consent_at: string | null; responsible_id: string | null; created_at: string; updated_at: string;
};

export type CaseRow = {
  id: string; office_id: string; client_id: string; number: string | null; title: string; court: string | null;
  court_unit: string | null; area: string | null; datajud_synced_at?: string | null; datajud_status?: string | null; action_class: string | null; side: CaseSide | null; opposing_party: string | null;
  value_cents: number | null; status: CaseStatus; started_on: string | null; notes: string | null; responsible_id: string | null;
  created_at: string; updated_at: string;
};

export type DocumentRow = {
  id: string; office_id: string; client_id: string | null; case_id: string | null; name: string; storage_path: string;
  size_bytes: number; mime_type: string | null; created_at: string; created_by: string | null;
};

export const STATUS_LABEL: Record<CaseStatus, string> = { ativo: "Ativo", suspenso: "Suspenso", arquivado: "Arquivado", encerrado: "Encerrado" };
export const SIDE_LABEL: Record<CaseSide, string> = { ativo: "Polo ativo", passivo: "Polo passivo", terceiro: "Terceiro", interessado: "Interessado" };
export const PARTY_LABEL: Record<PartyRole, string> = { autor: "Autor", reu: "Réu", terceiro: "Terceiro", outro: "Outro" };

/** O que cada papel pode fazer nos cadastros (o banco confere de novo). */
export const canWrite = (role: OfficeRole) => role !== "financeiro";
export const canDelete = (role: OfficeRole) => role === "titular" || role === "administrador" || role === "advogado";

export const statusTone = (s: CaseStatus) => (s === "ativo" ? "success" : s === "suspenso" ? "warning" : "neutral") as "success" | "warning" | "neutral";

export type EventKind = "audiencia" | "reuniao" | "diligencia" | "pericia" | "outro";
export type DeadlineStatus = "pendente" | "cumprido" | "cancelado";
export type TaskStatus = "a_fazer" | "fazendo" | "feita";
export type TaskPriority = "baixa" | "normal" | "alta";

export const EVENT_LABEL: Record<EventKind, string> = { audiencia: "Audiência", reuniao: "Reunião", diligencia: "Diligência", pericia: "Perícia", outro: "Outro" };
export const TASK_STATUS_LABEL: Record<TaskStatus, string> = { a_fazer: "A fazer", fazendo: "Fazendo", feita: "Feita" };
export const PRIORITY_LABEL: Record<TaskPriority, string> = { baixa: "Baixa", normal: "Normal", alta: "Alta" };

export type EventRow = {
  id: string; office_id: string; kind: EventKind; title: string; starts_at: string; ends_at: string | null; all_day: boolean;
  location: string | null; video_url: string | null; case_id: string | null; client_id: string | null; notes: string | null;
  responsible_id: string | null;
};
export type DeadlineRow = {
  id: string; office_id: string; case_id: string | null; title: string; start_date: string | null; days: number | null;
  count_mode: "uteis" | "corridos"; due_date: string; status: DeadlineStatus; done_at: string | null; notes: string | null;
  responsible_id: string | null;
};
export type TaskRow = {
  id: string; office_id: string; title: string; notes: string | null; due_date: string | null; priority: TaskPriority;
  status: TaskStatus; assignee_id: string | null; case_id: string | null; client_id: string | null; remind_at?: string | null; done_at?: string | null;
};

export type TxKind = "receita" | "despesa";
export type FeeType = "fixo" | "exito" | "mensal" | "misto";
export type ContractStatus = "ativo" | "encerrado" | "cancelado";
export type LeadStatus = "novo" | "em_contato" | "proposta" | "convertido" | "perdido";
export type LeadChannel = "whatsapp" | "telefone" | "presencial" | "instagram" | "indicacao" | "site" | "outro";

export const FEE_LABEL: Record<FeeType, string> = { fixo: "Valor fixo", exito: "Êxito", mensal: "Mensal", misto: "Fixo + êxito" };
export const CONTRACT_STATUS_LABEL: Record<ContractStatus, string> = { ativo: "Ativo", encerrado: "Encerrado", cancelado: "Cancelado" };
export const LEAD_STATUS_LABEL: Record<LeadStatus, string> = { novo: "Novo", em_contato: "Em contato", proposta: "Proposta enviada", convertido: "Virou cliente", perdido: "Não fechou" };
export const CHANNEL_LABEL: Record<LeadChannel, string> = { whatsapp: "WhatsApp", telefone: "Telefone", presencial: "Presencial", instagram: "Instagram", indicacao: "Indicação", site: "Site", outro: "Outro" };

export const canSeeFinance = (r: OfficeRole) => r === "titular" || r === "administrador" || r === "financeiro" || r === "advogado";
export const canEditFinance = (r: OfficeRole) => r === "titular" || r === "administrador" || r === "financeiro";
export const canManage = (r: OfficeRole) => r === "titular" || r === "administrador";
