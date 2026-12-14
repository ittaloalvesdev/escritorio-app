import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus, Users } from "lucide-react";
import { getOffice } from "@/lib/tenant/server";
import { canWrite } from "@/lib/supabase/types";
import { caseFormOptions } from "@/lib/data/options";
import { Card, PageBody, PageHeader } from "@/components/ui/page";
import { BackLink } from "@/components/ui/back-link";
import { CaseForm } from "@/components/cases/case-form";
import { EmptyState } from "@/components/feedback/empty-state";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Novo processo" };

export default async function NewCasePage({ params, searchParams }: { params: Promise<{ escritorio: string }>; searchParams: Promise<{ cliente?: string }> }) {
  const ctx = await getOffice((await params).escritorio);
  if (!ctx || !canWrite(ctx.office.role)) notFound();
  const opts = await caseFormOptions(ctx.office.id, ctx.row.practice_areas);
  const cliente = (await searchParams).cliente;
  return (
    <PageBody className="max-w-[880px]">
      <PageHeader title="Novo processo" back={<BackLink href={`/${ctx.office.slug}/processos`} label="Processos" />} />
      {opts.clients.length === 0 ? (
        <Card>
          <EmptyState
            icon={Users}
            title="Cadastre um cliente primeiro"
            description="Todo processo fica ligado a um cliente do escritório."
            action={<Link href={`/${ctx.office.slug}/clientes/novo`} className={buttonVariants()}><Plus />Novo cliente</Link>}
          />
        </Card>
      ) : (
        <CaseForm officeId={ctx.office.id} officeSlug={ctx.office.slug} clients={opts.clients} members={opts.members} areas={opts.areas} defaultClientId={cliente} />
      )}
    </PageBody>
  );
}
