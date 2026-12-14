import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMe, getOffice } from "@/lib/tenant/server";
import { formatCNJ, formatDate, formatMoney } from "@/lib/utils/format";
import { PARTY_LABEL, SIDE_LABEL, STATUS_LABEL, type CaseSide, type CaseStatus, type PartyRole } from "@/lib/supabase/types";
import { Badge, Info, PageBody, PageHeader } from "@/components/ui/page";
import { BackLink } from "@/components/ui/back-link";
import { Panel } from "@/components/dashboard/panel";
import { DocumentsPanel } from "@/components/documents/documents-panel";
import { PartnerThread } from "@/components/partners/partner-client";
import type { PartnerComment } from "@/modules/partners/actions";

export const metadata: Metadata = { title: "Processo em parceria" };
const UUID = /^[0-9a-f-]{36}$/;

export default async function SharedCase({ params }: { params: Promise<{ escritorio: string; id: string }> }) {
  const { escritorio, id } = await params;
  const [ctx, session] = await Promise.all([getOffice(escritorio), getMe()]);
  if (!ctx || !session || !UUID.test(id)) notFound();
  const supabase = await createClient();
  const { data: shares } = await supabase.rpc("shared_with_me", { p_office: ctx.office.id });
  const share = ((shares ?? []) as { case_id: string; owner_office_name: string; fee_split_percent: number | null; share_documents: boolean }[]).find((x) => x.case_id === id);
  if (!share) notFound();
  const [{ data: k }, { data: parties }, { data: updates }, { data: deadlines }, { data: events }, docsRes, { data: comments }] = await Promise.all([
    supabase.from("cases").select("*").eq("id", id).maybeSingle(),
    supabase.from("case_parties").select("id, name, role, lawyer").eq("case_id", id).order("created_at"),
    supabase.from("case_updates").select("id, happened_on, description, source").eq("case_id", id).order("happened_on", { ascending: false }).limit(100),
    supabase.from("deadlines").select("id, title, due_date, status").eq("case_id", id).is("deleted_at", null).order("due_date"),
    supabase.from("events").select("id, title, starts_at, kind").eq("case_id", id).is("deleted_at", null).gte("starts_at", new Date(Date.now() - 86400000).toISOString()).order("starts_at").limit(10),
    share.share_documents ? supabase.from("documents").select("id, name, size_bytes, mime_type, created_at").eq("case_id", id).is("deleted_at", null).order("created_at", { ascending: false }) : Promise.resolve({ data: null }),
    supabase.from("partner_comments").select("id, author_id, author_name, author_office_name, body, created_at").eq("case_id", id).order("created_at"),
  ]);
  if (!k) notFound();
  return (
    <PageBody>
      <PageHeader back={<BackLink href={`/${ctx.office.slug}/parcerias`} label="Parcerias" />} title={k.title}
        subtitle={<span className="flex flex-wrap items-center gap-2"><Badge tone="success">{STATUS_LABEL[k.status as CaseStatus]}</Badge>{k.number ? <span className="font-mono">{formatCNJ(k.number)}</span> : null}<span>· compartilhado por {share.owner_office_name}</span></span>} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-6">
          <Panel title="Conversa entre os escritórios">
            <PartnerThread caseId={id} officeId={ctx.office.id} meId={session.me.id} initial={(comments ?? []) as PartnerComment[]} />
          </Panel>
          <Panel title="Andamentos">
            {(updates ?? []).length ? (
              <ol className="relative ml-2 flex flex-col gap-4 border-l border-line pl-5">
                {(updates ?? []).map((u) => (
                  <li key={u.id}><p className="text-[13px] font-medium text-text-2">{formatDate(u.happened_on)}{u.source === "datajud" ? " · DataJud" : u.source === "djen" ? " · DJEN" : ""}</p><p className="line-clamp-6 whitespace-pre-line text-[15px]">{u.description}</p></li>
                ))}
              </ol>
            ) : <p className="text-[14px] text-text-2">Nenhum andamento registrado.</p>}
          </Panel>
          {docsRes.data ? (
            <DocumentsPanel officeId={ctx.office.id} officeSlug={ctx.office.slug} caseId={id} clientId={null as unknown as string} docs={docsRes.data as never} canWrite={false} canDelete={false} />
          ) : null}
        </div>
        <div className="flex flex-col gap-6">
          <Panel title="Dados do processo">
            <dl className="flex flex-col gap-3">
              <Info label="Órgão" value={[k.court_unit, k.court].filter(Boolean).join(" · ") || "—"} />
              <Info label="Área" value={k.area ?? "—"} />
              <Info label="Lado do cliente" value={k.side ? SIDE_LABEL[k.side as CaseSide] : "—"} />
              <Info label="Valor da causa" value={k.value_cents != null ? formatMoney(Number(k.value_cents)) : "—"} />
              <Info label="Sua parte nos honorários" value={share.fee_split_percent != null ? `${String(share.fee_split_percent).replace(".", ",")}%` : "Não definida"} />
            </dl>
          </Panel>
          <Panel title="Partes">
            {(parties ?? []).length ? (parties ?? []).map((p) => <p key={p.id} className="text-[14px]"><span className="font-medium">{p.name}</span> <span className="text-text-2">· {PARTY_LABEL[p.role as PartyRole]}{p.lawyer ? ` · adv. ${p.lawyer}` : ""}</span></p>) : <p className="text-[14px] text-text-2">Só o cliente do escritório parceiro.</p>}
          </Panel>
          <Panel title="Prazos e audiências">
            {[...(deadlines ?? []).filter((d) => d.status === "pendente").map((d) => ({ id: d.id, t: `Prazo: ${d.title}`, when: formatDate(d.due_date) })),
              ...(events ?? []).map((e) => ({ id: e.id, t: e.title, when: new Date(e.starts_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Fortaleza" }) }))]
              .map((x) => <p key={x.id} className="flex justify-between gap-3 text-[14px]"><span className="truncate">{x.t}</span><span className="shrink-0 text-text-2">{x.when}</span></p>)}
            {!(deadlines ?? []).some((d) => d.status === "pendente") && !(events ?? []).length ? <p className="text-[14px] text-text-2">Nada pendente.</p> : null}
          </Panel>
        </div>
      </div>
    </PageBody>
  );
}
