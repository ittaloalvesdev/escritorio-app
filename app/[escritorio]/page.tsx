import { notFound } from "next/navigation";
import { Activity, Clock, Wallet } from "lucide-react";
import { getMe, getOffice } from "@/lib/tenant/server";
import { Greeting } from "@/components/dashboard/greeting";
import { MiniCalendar } from "@/components/dashboard/mini-calendar";
import { Panel } from "@/components/dashboard/panel";
import { EmptyState } from "@/components/feedback/empty-state";

const KPIS = [
  { label: "Processos ativos", stage: 3 },
  { label: "Clientes", stage: 3 },
  { label: "Prazos em 7 dias", stage: 4 },
  { label: "Audiências no mês", stage: 4 },
];

export default async function Overview({ params }: { params: Promise<{ escritorio: string }> }) {
  const [ctx, session] = await Promise.all([getOffice((await params).escritorio), getMe()]);
  if (!ctx || !session) notFound();

  return (
    <div className="anim-page mx-auto flex w-full max-w-[1240px] flex-col gap-6 px-4 py-8 sm:px-6 lg:gap-7 lg:px-10 lg:py-10">
      <Greeting firstName={session.me.firstName} />

      <section aria-label="Indicadores" className="grid grid-cols-2 overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface lg:grid-cols-4">
        {KPIS.map((k, i) => (
          <div
            key={k.label}
            className={[
              "flex flex-col gap-2 px-5 py-5 sm:px-6",
              i % 2 === 1 ? "border-l border-line" : "",
              i >= 2 ? "border-t border-line lg:border-t-0" : "",
              i === 2 ? "lg:border-l" : "",
            ].join(" ")}
          >
            <span className="text-[13px] text-text-2">{k.label}</span>
            <span className="text-[30px] font-semibold leading-none tracking-[-0.02em] text-text-2/70" aria-label="Sem dados ainda">—</span>
            <span className="text-[12px] text-text-2">Disponível na Etapa {k.stage}</span>
          </div>
        ))}
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <Panel title="Próximos prazos">
          <EmptyState icon={Clock} title="Nenhum prazo cadastrado" description="Os prazos aparecem aqui em ordem de vencimento, com destaque para os que vencem hoje." />
        </Panel>
        <Panel title="Agenda">
          <MiniCalendar />
        </Panel>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Panel title="Financeiro do mês">
          <EmptyState icon={Wallet} title="Sem lançamentos" description="Receitas, despesas e honorários pendentes do mês aparecem aqui, com o gráfico dos últimos seis meses." />
        </Panel>
        <Panel title="Atividades recentes">
          <EmptyState icon={Activity} title="Nenhuma atividade ainda" description="Cadastros, documentos anexados e prazos cumpridos pela equipe ficam registrados aqui." />
        </Panel>
      </div>
    </div>
  );
}
