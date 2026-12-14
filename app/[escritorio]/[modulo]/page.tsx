import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CURRENT_STAGE, findModule } from "@/lib/navigation/modules";
import { getOffice } from "@/lib/tenant/server";

type Params = Promise<{ escritorio: string; modulo: string }>;

const WHAT: Record<string, string> = {
  clientes: "Cadastro de pessoas físicas e jurídicas, ficha completa do cliente e histórico de atendimentos.",
  processos: "Processos com número CNJ, partes, andamentos, responsável e documentos vinculados.",
  agenda: "Calendário de audiências, reuniões e diligências, por dia, semana e mês.",
  prazos: "Prazos em dias úteis, com alertas antes do vencimento e destaque para os do dia.",
  tarefas: "Tarefas da equipe com responsável, prioridade e vencimento.",
  documentos: "Arquivos em pastas por cliente e processo, guardados com acesso privado.",
  financeiro: "Receitas, despesas, honorários e parcelas, com o resumo do mês.",
  contratos: "Contratos de honorários e de prestação de serviços, ligados aos clientes.",
  equipe: "Convites, papéis e permissões de quem trabalha no escritório.",
  atendimento: "Entrada de novos contatos até virarem clientes.",
  assistente: "Perguntas sobre um processo ou documento escolhido, resumos e rascunhos, sempre revisados pelo advogado.",
  relatorios: "Relatórios exportáveis em PDF e planilha.",
};

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const m = findModule((await params).modulo);
  return m ? { title: m.label } : {};
}

export default async function ModulePage({ params }: { params: Params }) {
  const { escritorio, modulo } = await params;
  const m = findModule(modulo);
  if (!m || m.stage <= CURRENT_STAGE) notFound();
  const ctx = await getOffice(escritorio);
  if (!ctx) notFound();
  const office = ctx.office;
  const Icon = m.icon;

  return (
    <div className="anim-page mx-auto flex min-h-[70dvh] max-w-md flex-col items-center justify-center px-6 py-16 text-center">
      <span className="grid size-16 place-items-center rounded-[20px] bg-accent-soft text-accent-text">
        <Icon className="size-7" strokeWidth={1.5} aria-hidden />
      </span>
      <h1 className="mt-5 text-[26px] font-semibold tracking-[-0.02em]">{m.label}</h1>
      <p className="mt-2 text-[15px] leading-relaxed text-text-2">{WHAT[m.key]}</p>
      <p className="mt-5 rounded-full border border-line px-3 py-1 text-[13px] text-text-2">Chega na Etapa {m.stage} do plano</p>
      <Link href={`/${office.slug}`} className="mt-8 text-[14px] font-medium text-accent-text hover:underline">
        Voltar para a visão geral
      </Link>
    </div>
  );
}
