import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMe, getOffice } from "@/lib/tenant/server";
import { canWrite } from "@/lib/supabase/types";
import { OCCASIONS, upcomingOccasions } from "@/lib/messages/occasions";
import { PageBody, PageHeader } from "@/components/ui/page";
import { Panel } from "@/components/dashboard/panel";
import { NoAccess } from "@/components/ui/no-access";
import { OccasionSender } from "@/components/messages/message-tools";
import { cn } from "@/lib/utils/cn";

export const metadata: Metadata = { title: "Mensagens aos clientes" };

export default async function MessagesPage({ params, searchParams }: { params: Promise<{ escritorio: string }>; searchParams: Promise<{ ocasiao?: string }> }) {
  const [ctx, session] = await Promise.all([getOffice((await params).escritorio), getMe()]);
  if (!ctx || !session) notFound();
  if (!canWrite(ctx.office.role)) return <NoAccess what="o envio de mensagens aos clientes" />;
  const supabase = await createClient();
  const upcoming = upcomingOccasions().slice(0, 4);
  const sp = await searchParams;
  const occ = OCCASIONS.some((o) => o.key === sp.ocasiao) ? sp.ocasiao! : upcoming[0].key;
  const [{ data: clients }, { data: history }] = await Promise.all([
    supabase.from("clients").select("id, name, phone, email, birth_date").eq("office_id", ctx.office.id).is("deleted_at", null).order("name").limit(3000),
    supabase.from("client_messages").select("client_id, created_at, kind, occasion, channel, client:clients(name)").eq("office_id", ctx.office.id).order("created_at", { ascending: false }).limit(400),
  ]);
  const last = new Map<string, string>();
  for (const h of history ?? []) if (!last.has(h.client_id as string)) last.set(h.client_id as string, h.created_at as string);
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Fortaleza" }));
  const daysToBirthday = (b: string | null) => {
    if (!b) return null;
    const [, m, d] = b.split("-").map(Number);
    let next = new Date(now.getFullYear(), m - 1, d);
    const t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (next < t0) next = new Date(now.getFullYear() + 1, m - 1, d);
    return Math.round((next.getTime() - t0.getTime()) / 86400000);
  };
  const all = (clients ?? []).map((c) => ({ id: c.id as string, name: c.name as string, phone: c.phone as string | null, email: c.email as string | null, birth: c.birth_date as string | null, sentAt: last.get(c.id as string) ?? null }));
  const birthdays = all.map((c) => ({ ...c, in: daysToBirthday(c.birth) })).filter((c) => c.in != null && c.in <= 30).sort((a, b) => a.in! - b.in!);
  const list = occ === "aniversario" ? birthdays : all;
  const s = ctx.office.slug;

  return (
    <PageBody>
      <PageHeader title="Mensagens aos clientes" subtitle="Datas comemorativas e aniversários. Para atualizar um cliente sobre o processo, use “Avisar cliente” dentro do processo." />
      <div className="mb-6 flex flex-wrap gap-2">
        {upcoming.map((o) => (
          <Link key={o.key} href={`/${s}/mensagens?ocasiao=${o.key}`} className={cn("rounded-full border px-3.5 py-1.5 text-[13px]", occ === o.key ? "border-accent bg-accent-soft font-medium text-accent-text" : "border-line bg-surface hover:bg-surface-2")}>
            {o.label} · {o.days === 0 ? "hoje" : `em ${o.days} ${o.days === 1 ? "dia" : "dias"}`}
          </Link>
        ))}
        <Link href={`/${s}/mensagens?ocasiao=aniversario`} className={cn("rounded-full border px-3.5 py-1.5 text-[13px]", occ === "aniversario" ? "border-accent bg-accent-soft font-medium text-accent-text" : "border-line bg-surface hover:bg-surface-2")}>
          Aniversariantes · {birthdays.length} nos próximos 30 dias
        </Link>
      </div>
      <OccasionSender key={occ} officeId={ctx.office.id} clients={list} signature={session.me.fullName} initialOccasion={occ} />
      <div className="mt-8">
        <Panel title="Enviadas recentemente">
          {(history ?? []).length ? (
            <ul className="flex flex-col gap-1.5">
              {(history ?? []).slice(0, 12).map((h, i) => (
                <li key={i} className="flex justify-between gap-3 text-[14px]">
                  <span className="truncate">{(h.client as unknown as { name: string } | null)?.name} · {h.kind === "atualizacao" ? "Atualização do processo" : h.occasion ?? "Mensagem"}</span>
                  <span className="shrink-0 text-text-2">{h.channel === "email" ? "E-mail" : "WhatsApp"} · {new Date(h.created_at as string).toLocaleDateString("pt-BR")}</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-[14px] text-text-2">Nenhuma mensagem enviada ainda.</p>}
        </Panel>
      </div>
    </PageBody>
  );
}
