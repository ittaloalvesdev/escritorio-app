import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMe, getOffice } from "@/lib/tenant/server";
import { canWrite } from "@/lib/supabase/types";
import { PageBody, PageHeader } from "@/components/ui/page";
import { BackLink } from "@/components/ui/back-link";
import { NoAccess } from "@/components/ui/no-access";
import { ImportView } from "@/components/djen/import-view";

export const metadata: Metadata = { title: "Importar processos" };

export default async function ImportPage({ params }: { params: Promise<{ escritorio: string }> }) {
  const [ctx, session] = await Promise.all([getOffice((await params).escritorio), getMe()]);
  if (!ctx || !session) notFound();
  if (!canWrite(ctx.office.role)) return <NoAccess what="a importação de processos" />;
  const supabase = await createClient();
  const { data: me } = await supabase.from("profiles").select("oab_number, oab_uf").eq("id", session.me.id).maybeSingle();
  return (
    <PageBody className="max-w-[1000px]">
      <PageHeader back={<BackLink href={`/${ctx.office.slug}/processos`} label="Processos" />} title="Importar pela OAB" subtitle="Traga processos, clientes e publicações direto do Diário de Justiça Eletrônico Nacional." />
      <ImportView officeId={ctx.office.id} officeSlug={ctx.office.slug} oab={me?.oab_number ?? ""} uf={me?.oab_uf ?? ctx.row.uf ?? "CE"} />
    </PageBody>
  );
}
