import {
  BarChart3,
  CalendarDays,
  CheckSquare,
  Clock,
  FileText,
  LayoutGrid,
  MessagesSquare,
  MessageCircle,
  Handshake,
  Send,
  PenLine,
  Scale,
  Settings2,
  Sparkles,
  Users,
  UsersRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";

/**
 * Os 14 módulos da navegação, na ordem do briefing.
 * `stage` é a etapa do plano em que o módulo passa a funcionar.
 * Enquanto `stage` for maior que CURRENT_STAGE, o módulo aparece
 * desativado e a rota mostra em que etapa ele chega — nada é simulado.
 */
export const CURRENT_STAGE = 7;

export type ModuleDef = {
  key: string;
  label: string;
  href: string; // relativo ao escritório: "" = visão geral
  icon: LucideIcon;
  group: "principal" | "rotina" | "gestao" | "mais";
  stage: number;
  mobileTab?: boolean;
};

export const MODULES: ModuleDef[] = [
  { key: "visao-geral", label: "Visão geral", href: "", icon: LayoutGrid, group: "principal", stage: 1, mobileTab: true },
  { key: "clientes", label: "Clientes", href: "clientes", icon: Users, group: "principal", stage: 3, mobileTab: true },
  { key: "processos", label: "Processos", href: "processos", icon: Scale, group: "principal", stage: 3, mobileTab: true },
  { key: "conversa", label: "Conversa da equipe", href: "conversa", icon: MessageCircle, group: "rotina", stage: 7 },
  { key: "agenda", label: "Agenda", href: "agenda", icon: CalendarDays, group: "rotina", stage: 4, mobileTab: true },
  { key: "prazos", label: "Prazos", href: "prazos", icon: Clock, group: "rotina", stage: 4 },
  { key: "tarefas", label: "Tarefas", href: "tarefas", icon: CheckSquare, group: "rotina", stage: 4 },
  { key: "documentos", label: "Documentos", href: "documentos", icon: FileText, group: "rotina", stage: 3 },
  { key: "financeiro", label: "Financeiro", href: "financeiro", icon: Wallet, group: "gestao", stage: 5 },
  { key: "contratos", label: "Contratos", href: "contratos", icon: PenLine, group: "gestao", stage: 5 },
  { key: "equipe", label: "Equipe", href: "equipe", icon: UsersRound, group: "gestao", stage: 6 },
  { key: "mensagens", label: "Mensagens aos clientes", href: "mensagens", icon: Send, group: "gestao", stage: 7 },
  { key: "parcerias", label: "Parcerias", href: "parcerias", icon: Handshake, group: "gestao", stage: 7 },
  { key: "atendimento", label: "Atendimento", href: "atendimento", icon: MessagesSquare, group: "gestao", stage: 6 },
  { key: "assistente", label: "Assistente IA", href: "assistente", icon: Sparkles, group: "mais", stage: 7 },
  { key: "relatorios", label: "Relatórios", href: "relatorios", icon: BarChart3, group: "mais", stage: 6 },
  { key: "configuracoes", label: "Configurações", href: "configuracoes", icon: Settings2, group: "mais", stage: 1 },
];

export const GROUP_LABELS: Record<ModuleDef["group"], string> = {
  principal: "",
  rotina: "Rotina",
  gestao: "Gestão",
  mais: "Mais",
};

export function isAvailable(m: ModuleDef) {
  return m.stage <= CURRENT_STAGE;
}

export function moduleHref(officeSlug: string, m: ModuleDef) {
  return m.href ? `/${officeSlug}/${m.href}` : `/${officeSlug}`;
}

export function findModule(key: string) {
  return MODULES.find((m) => m.href === key);
}
