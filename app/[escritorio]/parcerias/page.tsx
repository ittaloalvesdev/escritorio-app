import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Handshake } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOffice } from "@/lib/tenant/server";
import { canManage } from "@/lib/supabase/types";
import { formatCNJ, formatDate } from "@/lib/utils/format";
import { Badge, PageBody, PageHeader } from "@/components/ui/page";
import { Panel } from "@/components/dashboard/panel";
import { EmptyState } from "@/components/feedback/empty-state";
import { EndPartnerButton, InvitePartnerForm, UnshareButton } from "@/components/partners/partner-client";

export const metadata: Metadata = { title: "Parcerias" };

type P = { id: string; status: "pendente" | "ativa" | "encerrada"; invited_email: string; other_office_id: string | null; other_office_name: string | null; other_office_city: string | null; i_invited: boolean; created_at: string; accepted_at: string | null; expires_at: string; note: string | null };
type S = { share_id: string; case_id: string; title: string; number: string | null; court: string | null; status: string; owner_office_name: string; fee_split_percent: number | null; share_documents: boolean; shared_at: string };

export default async function PartnersPage({ params }: { params: Promise<{ escritorio: string }> }) {
  const ctx = await getOffice((await params).escritorio);
  if (!ctx) notFound();
  const supabase = await createClient();
  const office = ctx.office.id;
  const [{ data: ps }, { data: withMe }, { data: mine }] = await Promise.all([
    supabase.rpc("my_partnerships", { p_office: office }),
    supabase.rpc("shared_with_me", { p_office: office }),
    supabase.from("case_shares").select("id, case_id, partner_office_id, fee_split_percent, share_documents, created_at, case:cases(title, number)").eq("owner_office_id", office).is("revoked_at", null),
  ]);
  const partnerships = (ps ?? []) as P[];
  const active = partnerships.filter((p) => p.status === "ativa");
  const pending = partnerships.filter((p) => p.status === "pendente" && p.i_invited && new Date(p.expires_at) > new Date());
  const nameOf = (officeId: string) => active.find((p) => p.other_office_id === officeId)?.other_office_name ?? "Parceiro";
  const shared = (withMe ?? []) as S[];
  const role = ctx.office.role;
  const canInvite = role === "titular" || role === "administrador" || role === "advogado";
  const s = ctx.office.slug;

  return (
    <PageBody>
      <PageHeader title="Parcerias" subtitle="Advogados de outros escritórios com quem você divide processos. Cada processo é compartilhado individualmente." />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex flex-col gap-6">
          <Panel title="Compartilhados com você">
            {shared.length ? (
              <ul className="-mx-2 flex flex-col">
                {shared.map((c) => (
                  <li key={c.share_id}>
                    <Link href={`/${s}/parcerias/processo/${c.case_id}`} className="flex flex-wrap items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-surface-2">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-medium">{c.title}</span>
                        <span className="block truncate text-[13px] text-text-2">{c.number ? `${formatCNJ(c.number)} · ` : ""}de {c.owner_office_name}</span>
                      </span>
                      {c.fee_split_percent != null ? <Badge>Sua parte: {String(c.fee_split_percent).replace(".", ",")}%</Badge> : null}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="py-2 text-[14px] text-text-2">Nenhum processo compartilhado com você ainda.</p>}
          </Panel>
          <Panel title="Você compartilhou">
            {(mine ?? []).length ? (
              <ul className="-mx-2 flex flex-col">
                {(mine ?? []).map((m) => {
                  const k = m.case as unknown as { title: string; number: string | null } | null;
                  return (
                    <li key={m.id} className="flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-surface-2">
                      <Link href={`/${s}/processos/${m.case_id}?aba=parceria`} className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-medium">{k?.title}</span>
                        <span className="block truncate text-[13px] text-text-2">com {nameOf(m.partner_office_id as string)}{m.fee_split_percent != null ? ` · parte do parceiro ${String(m.fee_split_percent).replace(".", ",")}%` : ""}{m.share_documents ? " · documentos liberados" : ""}</span>
                      </Link>
                      {canInvite ? <UnshareButton shareId={m.id as string} /> : null}
                    </li>
                  );
                })}
              </ul>
            ) : <p className="py-2 text-[14px] text-text-2">Para compartilhar, abra um processo e use o botão Compartilhar.</p>}
          </Panel>
        </div>
        <div className="flex flex-col gap-6">
          <Panel title="Parceiros">
            {active.length ? (
              <ul className="flex flex-col gap-3">
                {active.map((p) => (
                  <li key={p.id} className="flex items-center gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-text"><Handshake className="size-4" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-medium">{p.other_office_name}</span>
                      <span className="block text-[12px] text-text-2">{p.other_office_city ? `${p.other_office_city} · ` : ""}desde {formatDate(p.accepted_at ?? p.created_at)}</span>
                    </span>
                    {canManage(role) ? <EndPartnerButton id={p.id} name={p.other_office_name ?? "parceiro"} /> : null}
                  </li>
                ))}
              </ul>
            ) : <EmptyState icon={Handshake} title="Nenhuma parceria ativa" description="Convide um(a) advogado(a) de outro escritório." />}
            {pending.length ? (
              <div className="mt-4 border-t border-line pt-3">
                <p className="mb-2 text-[13px] font-medium text-text-2">Aguardando resposta</p>
                {pending.map((p) => <p key={p.id} className="text-[14px]">{p.invited_email} <span className="text-[12px] text-text-2">· vence {formatDate(p.expires_at)}</span></p>)}
              </div>
            ) : null}
          </Panel>
          {canInvite ? <Panel title="Convidar parceiro"><InvitePartnerForm officeId={office} officeName={ctx.office.name} /></Panel> : null}
        </div>
      </div>
    </PageBody>
  );
}
