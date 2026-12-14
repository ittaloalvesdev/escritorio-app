import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getOffice } from "@/lib/tenant/server";
import { canWrite, type ClientRow } from "@/lib/supabase/types";
import { PageBody, PageHeader } from "@/components/ui/page";
import { BackLink } from "@/components/ui/back-link";
import { ClientForm } from "@/components/clients/client-form";

export const metadata: Metadata = { title: "Editar cliente" };

export default async function EditClientPage({ params }: { params: Promise<{ escritorio: string; id: string }> }) {
  const { escritorio, id } = await params;
  const ctx = await getOffice(escritorio);
  if (!ctx || !canWrite(ctx.office.role) || !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const supabase = await createClient();
  const { data: client } = await supabase.from("clients").select("*").eq("id", id).eq("office_id", ctx.office.id).is("deleted_at", null).maybeSingle<ClientRow>();
  if (!client) notFound();
  return (
    <PageBody className="max-w-[880px]">
      <PageHeader title="Editar cliente" back={<BackLink href={`/${ctx.office.slug}/clientes/${id}`} label={client.name} />} />
      <ClientForm officeId={ctx.office.id} officeSlug={ctx.office.slug} client={client} />
    </PageBody>
  );
}
