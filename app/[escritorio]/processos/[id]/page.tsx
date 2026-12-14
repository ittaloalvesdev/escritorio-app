import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getMe, getOffice } from "@/lib/tenant/server";
import { SIDE_LABEL, STATUS_LABEL, canDelete, canWrite, statusTone, type CaseRow, type PartyRole } from "@/lib/supabase/types";
import { formatCNJ, formatDate, formatMoney, relativeTime } from "@/lib/utils/format";
import { caseFormOptions } from "@/lib/data/options";
import { Badge, Card, Info, PageBody, PageHeader } from "@/components/ui/page";
import { BackLink } from "@/components/ui/back-link";
import { Tabs } from "@/components/ui/tabs";
import { CopyButton } from "@/components/ui/copy-button";
import { buttonVariants } from "@/components/ui/button";
import { DeleteButton } from "@/components/ui/delete-button";
import { CaseUpdates } from "@/components/cases/case-updates";
import { ChatView } from "@/components/chat/chat-view";
import { NotifyClientButton } from "@/components/messages/message-tools";
import { PartnerThread, ShareCaseButton } from "@/components/partners/partner-client";
import type { PartnerComment } from "@/modules/partners/actions";
import type { Msg } from "@/modules/chat/actions";
import { CaseParties } from "@/components/cases/case-parties";
import { DocumentsPanel } from "@/components/documents/documents-panel";
import { deleteCase } from "@/modules/cases/actions";

type P = Promise<{ escritorio: string; id: string }>;
const UUID = /^[0-9a-f-]{36}$/;

export async function generateMetadata({ params }: { params: P }): Promise<Metadata> {
  const { id } = await params;
  if (!UUID.test(id)) return {};
  const supabase = await createClient();
  const { data } = await supabase.from("cases").select("title").eq("id", id).maybeSingle();
  return { title: data?.title ?? "Processo" };
}

export default async function CasePage({ params, searchParams }: { params: P; searchParams: Promise<{ aba?: string }> }) {
  const { escritorio, id } = await params;
  const ctx = await getOffice(escritorio);
  if (!ctx || !UUID.test(id)) notFound();
  const tab = (await searchParams).aba ?? "andamentos";
  const supabase = await createClient();
  const { data: k } = await supabase.from("cases").select("*").eq("id", id).eq("office_id", ctx.office.id).is("deleted_at", null).maybeSingle<CaseRow>();
  if (!k) notFound();

  const [{ data: client }, { data: updates }, { data: parties }, { data: docs }, opts, { data: comments }, session, { data: partnerRows }, { data: shareRows }, { data: partnerComments }] = await Promise.all([
    supabase.from("clients").select("id, name").eq("id", k.client_id).maybeSingle(),
    supabase.from("case_updates").select("id, happened_on, description, source, created_at, author:profiles!case_updates_created_by_fkey(full_name)").eq("case_id", id).order("happened_on", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("case_parties").select("id, name, role, document, lawyer").eq("case_id", id).order("created_at"),
    supabase.from("documents").select("id, name, size_bytes, mime_type, created_at").eq("case_id", id).is("deleted_at", null).order("created_at", { ascending: false }),
    caseFormOptions(ctx.office.id, []),
    supabase.from("team_messages").select("id, author_id, body, created_at, edited_at, task_id, case_id").eq("case_id", id).is("deleted_at", null).order("created_at").limit(300),
    getMe(),
    supabase.rpc("my_partnerships", { p_office: ctx.office.id }),
    supabase.from("case_shares").select("id, partnership_id, fee_split_percent, share_documents").eq("case_id", id).eq("owner_office_id", ctx.office.id).is("revoked_at", null).limit(1),
    supabase.from("partner_comments").select("id, author_id, author_name, author_office_name, body, created_at").eq("case_id", id).order("created_at"),
  ]);

  const base = `/${ctx.office.slug}/processos/${id}`;
  const activePartners = ((partnerRows ?? []) as { id: string; status: string; other_office_name: string | null }[]).filter((x) => x.status === "ativa").map((x) => ({ id: x.id, name: x.other_office_name ?? "Parceiro" }));
  const myShare = (shareRows ?? [])[0] as { id: string; partnership_id: string; fee_split_percent: number | null; share_documents: boolean } | undefined;
  const canShare = ["titular", "administrador", "advogado"].includes(ctx.office.role) && (activePartners.length > 0 || !!myShare);
  const writable = canWrite(ctx.office.role);
  const responsible = opts.members.find((m) => m.value === k.responsible_id)?.label;

  return (
    <PageBody>
      <PageHeader
        back={<BackLink href={`/${ctx.office.slug}/processos`} label="Processos" />}
        title={k.title}
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Badge tone={statusTone(k.status)}>{STATUS_LABEL[k.status]}</Badge>
            {k.number ? (
              <span className="inline-flex items-center gap-1 font-mono text-[13px]">
                {formatCNJ(k.number)}
                <CopyButton text={formatCNJ(k.number)} label="Copiar número do processo" />
              </span>
            ) : (
              <span>Sem número</span>
            )}
            {client ? <>· <Link href={`/${ctx.office.slug}/clientes/${client.id}`} className="text-accent-text hover:underline">{client.name}</Link></> : null}
          </span>
        }
        actions={
          <>
            {canDelete(ctx.office.role) ? (
              <DeleteButton
                action={deleteCase}
                id={k.id}
                title="Excluir este processo?"
                description="O processo sai das listas e da busca, com seus andamentos e documentos."
                success="Processo excluído"
                redirectTo={`/${ctx.office.slug}/processos`}
              />
            ) : null}
            {writable ? <NotifyClientButton officeId={ctx.office.id} caseId={k.id} /> : null}
            {canShare ? <ShareCaseButton caseId={k.id} partners={activePartners} current={myShare ? { partnershipId: myShare.partnership_id as string, fee: myShare.fee_split_percent == null ? null : Number(myShare.fee_split_percent), docs: !!myShare.share_documents } : null} /> : null}
            {writable ? <Link href={`${base}/editar`} className={buttonVariants({ variant: "secondary" })}><Pencil />Editar</Link> : null}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-5">
          <Tabs
            current={tab}
            tabs={[
              { key: "andamentos", label: "Andamentos", href: base, count: updates?.length },
              { key: "documentos", label: "Documentos", href: `${base}?aba=documentos`, count: docs?.length },
              { key: "comentarios", label: "Comentários", href: `${base}?aba=comentarios`, count: comments?.length },
              ...(myShare ? [{ key: "parceria", label: "Parceria", href: `${base}?aba=parceria`, count: partnerComments?.length }] : []),
            ]}
          />
          {tab === "andamentos" ? (
            <CaseUpdates
              officeId={ctx.office.id}
              caseId={k.id}
              canWrite={writable}
              canDelete={canDelete(ctx.office.role)}
              hasNumber={!!k.number}
              syncInfo={k.datajud_synced_at ? `Última consulta ao DataJud ${relativeTime(k.datajud_synced_at)}${k.datajud_status ? ` · ${k.datajud_status}` : ""}` : null}
              updates={(updates ?? []).map((u) => ({
                id: u.id,
                happened_on: u.happened_on,
                description: u.description,
                source: u.source,
                author: (u.author as unknown as { full_name: string | null } | null)?.full_name ?? null,
              }))}
            />
          ) : tab === "parceria" && myShare && session ? (
            <div className="rounded-[var(--radius-card)] border border-line bg-surface p-4 sm:p-5">
              <p className="mb-4 text-[13px] text-text-2">Conversa com {activePartners.find((x) => x.id === myShare.partnership_id)?.name ?? "o parceiro"}. Os dois escritórios veem estas mensagens.{myShare.fee_split_percent != null ? ` Parte do parceiro nos honorários: ${String(myShare.fee_split_percent).replace(".", ",")}%.` : ""}</p>
              <PartnerThread caseId={k.id} officeId={ctx.office.id} meId={session.me.id} initial={(partnerComments ?? []) as PartnerComment[]} />
            </div>
          ) : tab === "comentarios" && session ? (
            <div className="rounded-[var(--radius-card)] border border-line bg-surface p-4 sm:p-5">
              <ChatView officeId={ctx.office.id} officeSlug={ctx.office.slug} caseId={k.id} meId={session.me.id} initial={(comments ?? []) as Msg[]} />
            </div>
          ) : (
            <DocumentsPanel
              officeId={ctx.office.id}
              officeSlug={ctx.office.slug}
              caseId={k.id}
              clientId={k.client_id}
              docs={docs ?? []}
              canWrite={writable}
              canDelete={canDelete(ctx.office.role)}
            />
          )}
        </div>

        <aside className="flex flex-col gap-5">
          <Card className="p-5">
            <h2 className="mb-4 text-[15px] font-semibold">Dados do processo</h2>
            <dl className="flex flex-col gap-4">
              <Info label="Tribunal" value={k.court} />
              <Info label="Vara ou órgão" value={k.court_unit} />
              <Info label="Área" value={k.area ? opts.areaLabel[k.area] ?? k.area : null} />
              <Info label="Classe" value={k.action_class} />
              <Info label="Cliente está no" value={k.side ? SIDE_LABEL[k.side] : null} />
              <Info label="Parte contrária" value={k.opposing_party} />
              <Info label="Valor da causa" value={formatMoney(k.value_cents)} />
              <Info label="Início" value={formatDate(k.started_on)} />
              <Info label="Responsável" value={responsible} />
              <Info label="Atualizado" value={relativeTime(k.updated_at)} />
              <Info label="Anotações" value={k.notes ? <span className="whitespace-pre-line">{k.notes}</span> : null} />
            </dl>
          </Card>
          <Card className="p-5">
            <h2 className="mb-3 text-[15px] font-semibold">Partes</h2>
            <CaseParties officeId={ctx.office.id} caseId={k.id} canWrite={writable} parties={(parties ?? []) as { id: string; name: string; role: PartyRole; document: string | null; lawyer: string | null }[]} />
          </Card>
        </aside>
      </div>
    </PageBody>
  );
}
