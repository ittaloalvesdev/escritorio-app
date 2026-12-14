import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getOffice } from "@/lib/tenant/server";
import { canWrite } from "@/lib/supabase/types";
import { PageBody, PageHeader } from "@/components/ui/page";
import { BackLink } from "@/components/ui/back-link";
import { ClientForm } from "@/components/clients/client-form";

export const metadata: Metadata = { title: "Novo cliente" };

export default async function NewClientPage({ params }: { params: Promise<{ escritorio: string }> }) {
  const ctx = await getOffice((await params).escritorio);
  if (!ctx || !canWrite(ctx.office.role)) notFound();
  return (
    <PageBody className="max-w-[880px]">
      <PageHeader title="Novo cliente" back={<BackLink href={`/${ctx.office.slug}/clientes`} label="Clientes" />} />
      <ClientForm officeId={ctx.office.id} officeSlug={ctx.office.slug} />
    </PageBody>
  );
}
