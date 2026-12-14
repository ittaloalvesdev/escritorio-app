import Link from "next/link";
import { notFound } from "next/navigation";
import { Activity, CheckSquare, Clock, FileText, History, Scale, User, Wallet } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getMe, getOffice } from "@/lib/tenant/server";
import { formatDate, formatMoney, relativeTime } from "@/lib/utils/format";
import { canSeeFinance } from "@/lib/supabase/types";
import { localDate } from "@/lib/utils/ics";
import { daysUntil } from "@/lib/utils/prazos";
import { Badge } from "@/components/ui/page";
import { Greeting } from "@/components/dashboard/greeting";
import { MiniCalendar } from "@/components/dashboard/mini-calendar";
import { Panel } from "@/components/dashboard/panel";
import { EmptyState } from "@/components/feedback/empty-state";
import { ChatView } from "@/components/chat/chat-view";
import type { Msg } from "@/modules/chat/actions";

type Act = { at: string; text: string; href: string; icon: "cliente" | "processo" | "andamento" | "documento" };
const ICONS = { cliente: User, processo: Scale, andamento: History, documento: FileText } as const;

export default async function Overview({ params }: { params: Promise<{ escritorio: string }> }) {
  const [ctx, session] = await Promise.all([getOffice((await params).escritorio), getMe()]);
  if (!ctx || !session) notFound();
  const supabase = await createClient();
  const office = ctx.office.id;
  const s = ctx.office.slug;

  const today = localDate(new Date());
  const in7 = localDate(new Date(Date.now() + 7 * 86400000));
  const monthStart = `${today.slice(0, 7)}-01`;
  const nextMonth = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 1)).toISOString().slice(0, 10);
  const showFinance = canSeeFinance(ctx.office.role);
  const finance = showFinance
    ? (await supabase.from("transactions").select("kind, amount_cents, paid_on, due_date").eq("office_id", office).is("deleted_at", null)
        .or(`and(due_date.gte.${monthStart},due_date.lt.${nextMonth}),and(paid_on.gte.${monthStart},paid_on.lt.${nextMonth}),and(paid_on.is.null,due_date.lt.${today})`)).data ?? []
    : [];
  const sum = (f: (t: (typeof finance)[number]) => boolean) => finance.filter(f).reduce((a, t) => a + Number(t.amount_cents), 0);
  const inMonth = (d: string | null) => !!d && d >= monthStart && d < nextMonth;
  const fin = {
    received: sum((t) => t.kind === "receita" && inMonth(t.paid_on)),
    toReceive: sum((t) => t.kind === "receita" && !t.paid_on && inMonth(t.due_date)),
    spent: sum((t) => t.kind === "despesa" && inMonth(t.paid_on)),
    overdue: sum((t) => t.kind === "receita" && !t.paid_on && t.due_date < today),
  };
  const { data: sharedRaw } = await supabase.rpc("shared_with_me", { p_office: office });
  const sharedCases = (sharedRaw ?? []) as { case_id: string; title: string; owner_office_name: string }[];
  const { data: myShares } = await supabase.from("case_shares").select("case_id").eq("owner_office_id", office).is("revoked_at", null);
  const partnerCaseIds = [...new Set([...sharedCases.map((c) => c.case_id), ...(myShares ?? []).map((x) => x.case_id as string)])];
  const [partnerUpdates, partnerNotes, partnerDeadlines] = partnerCaseIds.length
    ? await Promise.all([
        sharedCases.length ? supabase.from("case_updates").select("id, case_id, happened_on, description").in("case_id", sharedCases.map((c) => c.case_id)).order("happened_on", { ascending: false }).limit(4) : Promise.resolve({ data: [] as { id: string; case_id: string; happened_on: string; description: string }[] }),
        supabase.from("partner_comments").select("id, case_id, author_name, author_office_name, body, created_at").in("case_id", partnerCaseIds).neq("author_id", session.me.id).order("created_at", { ascending: false }).limit(4),
        sharedCases.length ? supabase.from("deadlines").select("id, case_id, title, due_date").in("case_id", sharedCases.map((c) => c.case_id)).eq("status", "pendente").is("deleted_at", null).order("due_date").limit(4) : Promise.resolve({ data: [] as { id: string; case_id: string; title: string; due_date: string }[] }),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }];
  const caseTitle = (cid: string) => sharedCases.find((c) => c.case_id === cid)?.title ?? "Processo";
  const partnerHref = (cid: string) => (sharedCases.some((c) => c.case_id === cid) ? `/${s}/parcerias/processo/${cid}` : `/${s}/processos/${cid}?aba=parceria`);
  const [teamMsgs, myTasks] = await Promise.all([
    supabase.from("team_messages").select("id, author_id, body, created_at, edited_at, task_id, case_id").eq("office_id", office).is("case_id", null).is("deleted_at", null).order("created_at", { ascending: false }).limit(6),
    supabase.from("tasks").select("id, title, due_date, status, assignee_id").eq("office_id", office).is("deleted_at", null).neq("status", "feita")
      .or(`assignee_id.eq.${session.me.id},assignee_id.is.null`).order("due_date", { ascending: true, nullsFirst: false }).limit(6),
  ]);
  const [activeCases, clientsCount, newClients, recentClients, recentCases, recentUpdates, recentDocs, soon, hearings, upcomingDeadlines, monthEvents] = await Promise.all([
    supabase.from("cases").select("id", { count: "exact", head: true }).eq("office_id", office).eq("status", "ativo").is("deleted_at", null),
    supabase.from("clients").select("id", { count: "exact", head: true }).eq("office_id", office).is("deleted_at", null),
    supabase.from("clients").select("id", { count: "exact", head: true }).eq("office_id", office).is("deleted_at", null)
      .gte("created_at", new Date(Date.now() - 30 * 86400000).toISOString()),
    supabase.from("clients").select("id, name, created_at").eq("office_id", office).is("deleted_at", null).order("created_at", { ascending: false }).limit(5),
    supabase.from("cases").select("id, title, created_at").eq("office_id", office).is("deleted_at", null).order("created_at", { ascending: false }).limit(5),
    supabase.from("case_updates").select("id, case_id, description, created_at, case:cases(title)").eq("office_id", office).order("created_at", { ascending: false }).limit(5),
    supabase.from("documents").select("id, name, created_at, case_id, client_id").eq("office_id", office).is("deleted_at", null).order("created_at", { ascending: false }).limit(5),
    supabase.from("deadlines").select("id", { count: "exact", head: true }).eq("office_id", office).eq("status", "pendente").is("deleted_at", null).lte("due_date", in7),
    supabase.from("events").select("id", { count: "exact", head: true }).eq("office_id", office).eq("kind", "audiencia").is("deleted_at", null)
      .gte("starts_at", `${monthStart}T00:00:00-03:00`).lt("starts_at", `${nextMonth}T00:00:00-03:00`),
    supabase.from("deadlines").select("id, title, due_date, case_id, case:cases(title)").eq("office_id", office).eq("status", "pendente").is("deleted_at", null).order("due_date").limit(5),
    supabase.from("events").select("id, title, starts_at, all_day").eq("office_id", office).is("deleted_at", null)
      .gte("starts_at", `${monthStart}T00:00:00-03:00`).lt("starts_at", `${nextMonth}T00:00:00-03:00`).order("starts_at"),
  ]);
  const nextEvents = (monthEvents.data ?? []).filter((e) => e.starts_at >= new Date(Date.now() - 3600000).toISOString()).slice(0, 3);
  const hhmm = (iso: string) => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Fortaleza", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

  const acts: Act[] = [
    ...(recentClients.data ?? []).map((c) => ({ at: c.created_at, text: `Cliente cadastrado: ${c.name}`, href: `/${s}/clientes/${c.id}`, icon: "cliente" as const })),
    ...(recentCases.data ?? []).map((c) => ({ at: c.created_at, text: `Processo cadastrado: ${c.title}`, href: `/${s}/processos/${c.id}`, icon: "processo" as const })),
    ...(recentUpdates.data ?? []).map((u) => ({
      at: u.created_at,
      text: `Andamento em ${(u.case as unknown as { title: string } | null)?.title ?? "processo"}: ${u.description}`,
      href: `/${s}/processos/${u.case_id}`,
      icon: "andamento" as const,
    })),
    ...(recentDocs.data ?? []).map((d) => ({
      at: d.created_at,
      text: `Documento enviado: ${d.name}`,
      href: d.case_id ? `/${s}/processos/${d.case_id}?aba=documentos` : d.client_id ? `/${s}/clientes/${d.client_id}?aba=documentos` : `/${s}/documentos`,
      icon: "documento" as const,
    })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 6);

  const kpis = [
    { label: "Processos ativos", value: activeCases.count ?? 0, note: "Ver processos", href: `/${s}/processos` },
    { label: "Clientes", value: clientsCount.count ?? 0, note: newClients.count ? `${newClients.count} nos últimos 30 dias` : "Ver clientes", href: `/${s}/clientes` },
    { label: "Prazos em 7 dias", value: soon.count ?? 0, note: "Inclui os vencidos", href: `/${s}/prazos` },
    { label: "Audiências no mês", value: hearings.count ?? 0, note: "Ver agenda", href: `/${s}/agenda` },
  ];

  return (
    <div className="anim-page mx-auto flex w-full max-w-[1240px] flex-col gap-6 px-4 py-8 sm:px-6 lg:gap-7 lg:px-10 lg:py-10">
      <Greeting firstName={session.me.firstName} />

      <section aria-label="Indicadores" className="grid grid-cols-2 overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface lg:grid-cols-4">
        {kpis.map((k, i) => {
          const cls = [
            "flex flex-col gap-2 px-5 py-5 sm:px-6",
            i % 2 === 1 ? "border-l border-line" : "",
            i >= 2 ? "border-t border-line lg:border-t-0" : "",
            i === 2 ? "lg:border-l" : "",
          ].join(" ");
          const body = (
            <>
              <span className="text-[13px] text-text-2">{k.label}</span>
              {k.value == null ? (
                <span className="text-[30px] font-semibold leading-none tracking-[-0.02em] text-text-2/70" aria-label="Sem dados ainda">—</span>
              ) : (
                <span className="text-[30px] font-semibold leading-none tracking-[-0.02em] tabular-nums">{k.value}</span>
              )}
              <span className="text-[12px] text-text-2">{k.note}</span>
            </>
          );
          return k.href ? (
            <Link key={k.label} href={k.href} className={`${cls} transition-colors hover:bg-surface-2`}>{body}</Link>
          ) : (
            <div key={k.label} className={cls}>{body}</div>
          );
        })}
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <Panel title="Conversa da equipe" action={<Link href={`/${s}/conversa`} className="text-[13px] text-accent-text hover:underline">Abrir conversa</Link>}>
          <ChatView officeId={office} officeSlug={s} meId={session.me.id} initial={((teamMsgs.data ?? []) as Msg[]).reverse()} compact />
        </Panel>
        <Panel title="Minhas tarefas" action={<Link href={`/${s}/tarefas`} className="text-[13px] text-accent-text hover:underline">Ver quadro</Link>}>
          {(myTasks.data ?? []).length ? (
            <ul className="-mx-2 flex flex-col">
              {(myTasks.data ?? []).map((t) => {
                const late = t.due_date && t.due_date < today;
                return (
                  <li key={t.id}>
                    <Link href={`/${s}/tarefas`} className="flex items-start gap-3 rounded-lg px-2 py-2.5 hover:bg-surface-2">
                      <span className={`mt-1 size-2.5 shrink-0 rounded-full ${t.status === "fazendo" ? "bg-accent" : "border-2 border-line"}`} aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 text-[14px]">{t.title}</span>
                        <span className={`text-[12px] ${late ? "font-medium text-critical" : "text-text-2"}`}>
                          {t.status === "fazendo" ? "Fazendo" : "A fazer"}{t.due_date ? ` · ${late ? "atrasada desde" : "até"} ${formatDate(t.due_date)}` : ""}{t.assignee_id ? "" : " · sem responsável"}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState icon={CheckSquare} title="Nenhuma tarefa com você" description="Tarefas atribuídas a você, inclusive as criadas a partir da conversa, aparecem aqui." />
          )}
        </Panel>
        {partnerCaseIds.length ? (
          <Panel title="Parcerias" action={<Link href={`/${s}/parcerias`} className="text-[13px] text-accent-text hover:underline">Abrir parcerias</Link>} className="md:col-span-2">
            <div className="grid gap-5 md:grid-cols-3">
              <div>
                <p className="mb-2 text-[13px] font-medium text-text-2">Recados dos parceiros</p>
                {(partnerNotes.data ?? []).length ? (partnerNotes.data ?? []).map((n) => (
                  <Link key={n.id} href={partnerHref(n.case_id as string)} className="mb-2 block rounded-lg px-2 py-1.5 -mx-2 hover:bg-surface-2">
                    <span className="block text-[13px] font-medium">{n.author_name} · {n.author_office_name}</span>
                    <span className="line-clamp-2 text-[14px]">{n.body}</span>
                  </Link>
                )) : <p className="text-[14px] text-text-2">Nenhum recado novo.</p>}
              </div>
              <div>
                <p className="mb-2 text-[13px] font-medium text-text-2">Andamentos em processos de parceiros</p>
                {(partnerUpdates.data ?? []).length ? (partnerUpdates.data ?? []).map((u) => (
                  <Link key={u.id} href={partnerHref(u.case_id as string)} className="mb-2 block rounded-lg px-2 py-1.5 -mx-2 hover:bg-surface-2">
                    <span className="block truncate text-[13px] font-medium">{caseTitle(u.case_id as string)} · {formatDate(u.happened_on as string)}</span>
                    <span className="line-clamp-2 text-[14px]">{u.description}</span>
                  </Link>
                )) : <p className="text-[14px] text-text-2">Sem andamentos recentes.</p>}
              </div>
              <div>
                <p className="mb-2 text-[13px] font-medium text-text-2">Prazos em processos de parceiros</p>
                {(partnerDeadlines.data ?? []).length ? (partnerDeadlines.data ?? []).map((d) => (
                  <Link key={d.id} href={partnerHref(d.case_id as string)} className="mb-2 flex justify-between gap-2 rounded-lg px-2 py-1.5 -mx-2 hover:bg-surface-2">
                    <span className="min-w-0"><span className="block truncate text-[14px]">{d.title}</span><span className="block truncate text-[12px] text-text-2">{caseTitle(d.case_id as string)}</span></span>
                    <span className={`shrink-0 text-[13px] ${(d.due_date as string) < today ? "text-critical" : "text-text-2"}`}>{formatDate(d.due_date as string)}</span>
                  </Link>
                )) : <p className="text-[14px] text-text-2">Nenhum prazo pendente.</p>}
              </div>
            </div>
          </Panel>
        ) : null}
        <Panel title="Próximos prazos" action={<Link href={`/${s}/prazos`} className="text-[13px] text-accent-text hover:underline">Ver todos</Link>}>
          {upcomingDeadlines.data?.length ? (
            <ul className="-mx-2 flex flex-col">
              {upcomingDeadlines.data.map((d) => {
                const n = daysUntil(d.due_date);
                return (
                  <li key={d.id}>
                    <Link href={`/${s}/prazos`} className="flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-surface-2">
                      <span className="w-11 shrink-0 text-center">
                        <span className={`block text-[11px] font-semibold uppercase ${n <= 0 ? "text-critical" : "text-text-2"}`}>{formatDate(d.due_date, { month: "short" }).replace(".", "")}</span>
                        <span className={`block text-[20px] font-semibold leading-tight ${n <= 0 ? "text-critical" : ""}`}>{d.due_date.slice(8)}</span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-medium">{d.title}</span>
                        <span className="block truncate text-[12px] text-text-2">{(d.case as unknown as { title: string } | null)?.title ?? "Sem processo"}</span>
                      </span>
                      <Badge tone={n < 0 ? "critical" : n === 0 ? "critical" : n <= 3 ? "warning" : "neutral"}>
                        {n < 0 ? "Vencido" : n === 0 ? "Hoje" : n === 1 ? "Amanhã" : `Em ${n} dias`}
                      </Badge>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState icon={Clock} title="Nenhum prazo em aberto" description="Cadastre prazos para ver aqui os próximos vencimentos." />
          )}
        </Panel>
        <Panel title="Agenda" action={<Link href={`/${s}/agenda`} className="text-[13px] text-accent-text hover:underline">Abrir agenda</Link>}>
          <MiniCalendar marks={(monthEvents.data ?? []).map((e) => localDate(new Date(e.starts_at)))} agendaHref={`/${s}/agenda`} />
          {nextEvents.length ? (
            <ul className="mt-3 flex flex-col border-t border-line pt-2">
              {nextEvents.map((e) => (
                <li key={e.id} className="flex items-center gap-3 py-2">
                  <span className="h-8 w-[3px] rounded-full bg-accent" aria-hidden />
                  <span className="min-w-0 flex-1 truncate text-[14px]">{e.title}</span>
                  <span className="shrink-0 text-[12px] text-text-2">
                    {formatDate(e.starts_at, { day: "2-digit", month: "short" })}{e.all_day ? "" : ` · ${hhmm(e.starts_at)}`}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </Panel>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {showFinance ? (
          <Panel title="Financeiro do mês" action={<Link href={`/${s}/financeiro`} className="text-[13px] text-accent-text hover:underline">Abrir</Link>}>
            {finance.length ? (
              <dl className="grid grid-cols-2 gap-4">
                {([["Recebido", fin.received, "text-success"], ["A receber", fin.toReceive, ""], ["Despesas pagas", fin.spent, ""], ["Em atraso", fin.overdue, fin.overdue ? "text-critical" : ""]] as const).map(([l, v, c]) => (
                  <div key={l}><dt className="text-[13px] text-text-2">{l}</dt><dd className={`text-[20px] font-semibold tabular-nums ${c}`}>{formatMoney(v)}</dd></div>
                ))}
              </dl>
            ) : (
              <EmptyState icon={Wallet} title="Nada lançado neste mês" description="Lance receitas e despesas no Financeiro, ou cadastre um contrato com parcelas." />
            )}
          </Panel>
        ) : null}
        <Panel title="Atividades recentes">
          {acts.length ? (
            <ul className="-mx-2 flex flex-col">
              {acts.map((a, i) => {
                const Icon = ICONS[a.icon];
                return (
                  <li key={i}>
                    <Link href={a.href} className="flex items-start gap-3 rounded-lg px-2 py-2.5 hover:bg-surface-2">
                      <span className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-accent-soft text-accent-text">
                        <Icon className="size-4" strokeWidth={1.8} aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 text-[14px]">{a.text}</span>
                        <span className="text-[12px] text-text-2">{relativeTime(a.at)}</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState icon={Activity} title="Nenhuma atividade ainda" description="Cadastros, documentos e andamentos da equipe aparecem aqui." />
          )}
        </Panel>
      </div>
    </div>
  );
}
