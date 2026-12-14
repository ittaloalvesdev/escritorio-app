import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOffice } from "@/lib/tenant/server";
import { agendaOptions } from "@/lib/data/options";
import { assistantAvailable } from "@/modules/ai/actions";
import { PageBody, PageHeader, Card } from "@/components/ui/page";
import { EmptyState } from "@/components/feedback/empty-state";
import { AssistantView } from "@/components/ai/assistant-view";

export const metadata: Metadata = { title: "Assistente IA" };

export default async function AssistantPage({ params, searchParams }: { params: Promise<{ escritorio: string }>; searchParams: Promise<{ processo?: string }> }) {
  const ctx = await getOffice((await params).escritorio);
  if (!ctx) notFound();
  if (!(await assistantAvailable())) {
    return (
      <PageBody className="max-w-[760px]">
        <PageHeader title="Assistente IA" />
        <Card>
          <EmptyState
            icon={Sparkles}
            title="O assistente ainda não foi ativado"
            description="Para ativar, o administrador do site cria uma chave na plataforma da Anthropic (console.anthropic.com) e a coloca na Vercel, em Settings → Environment Variables, com o nome ANTHROPIC_API_KEY. O uso é cobrado pela Anthropic conforme o volume."
          />
        </Card>
      </PageBody>
    );
  }
  const supabase = await createClient();
  const [opts, { data: docs }] = await Promise.all([
    agendaOptions(ctx.office.id),
    supabase.from("documents").select("id, name, case_id, mime_type").eq("office_id", ctx.office.id).is("deleted_at", null).not("case_id", "is", null).order("created_at", { ascending: false }).limit(1000),
  ]);
  const proc = (await searchParams).processo;
  return (
    <PageBody>
      <PageHeader title="Assistente IA" subtitle="Resumos, explicações e rascunhos com base no processo escolhido." />
      <AssistantView officeId={ctx.office.id} cases={opts.cases} docs={docs ?? []} defaultCaseId={proc && opts.cases.some((c) => c.value === proc) ? proc : undefined} />
    </PageBody>
  );
}
