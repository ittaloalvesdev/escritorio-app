import Link from "next/link";
import { notFound } from "next/navigation";
import { Activity, CalendarDays, Clock, FileText, Gavel, History, MessageCircle, Plus, Scale, User, Users, Wallet } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getMe, getOffice } from "@/lib/tenant/server";
import { formatDate, formatMoney, relativeTime } from "@/lib/utils/format";
import { canSeeFinance, canWrite } from "@/lib/supabase/types";
import { localDate } from "@/lib/utils/ics";
import { daysUntil } from "@/lib/utils/prazos";
import { Avatar, Badge } from "@/components/ui/page";
import { Greeting } from "@/components/dashboard/greeting";
import { CountUp } from "@/components/dashboard/count-up";
import { TodayTasks, type DashTask } from "@/components/dashboard/today-tasks";
import { officePeople } from "@/lib/data/people";
import { BirthdaysCard, type Bday } from "@/components/dashboard/birthdays";
import { daysToBirthday, turningAge } from "@/lib/messages/occasions";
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
  const tomorrow = localDate(new Date(Date.now() + 86400000));
  const dayStart = `${today}T00:00:00-03:00`;
  const [teamMsgs, focusOpen, focusDone, teamTasks, todayEvents, todayDeadlines] = await Promise.all([
    supabase.from("team_messages").select("id, author_id, body, created_at, edited_at, task_id, case_id").eq("office_id", office).is("case_id", null).is("deleted_at", null).order("created_at", { ascending: false }).limit(5),
    supabase.from("tasks").select("id, title, due_date, status, priority, remind_at, case_id, case:cases(title)").eq("office_id", office).is("deleted_at", null).neq("status", "feita")
      .or(`assignee_id.eq.${session.me.id},assignee_id.is.null`).or(`due_date.lte.${tomorrow},due_date.is.null`).order("due_date", { ascending: true, nullsFirst: false }).limit(30),
    supabase.from("tasks").select("id, title, due_date, status, priority, remind_at, case_id, case:cases(title)").eq("office_id", office).is("deleted_at", null).eq("status", "feita")
      .eq("assignee_id", session.me.id).gte("done_at", dayStart).limit(30),
    supabase.from("tasks").select("assignee_id, due_date").eq("office_id", office).is("deleted_at", null).neq("status", "feita").not("assignee_id", "is", null).limit(1000),
    supabase.from("events").select("id, title, starts_at, ends_at, all_day, kind, location").eq("office_id", office).is("deleted_at", null)
      .gte("starts_at", dayStart).lt("starts_at", `${tomorrow}T00:00:00-03:00`).order("starts_at"),
    supabase.from("deadlines").select("id, title, case:cases(title)").eq("office_id", office).eq("status", "pendente").is("deleted_at", null).lte("due_date", today).order("due_date").limit(6),
  ]);
  const toDash = (rows: unknown[] | null): DashTask[] => ((rows ?? []) as (DashTask & { case: { title: string } | null })[]).map(({ case: c, ...t }) => ({ ...t, case_title: c?.title ?? null }));
  const focus = [...toDash(focusOpen.data), ...toDash(focusDone.data)];
  const [people, bdayClients, bdaySent] = await Promise.all([
    officePeople(office),
    supabase.from("clients").select("id, name, phone, birth_date").eq("office_id", office).is("deleted_at", null).not("birth_date", "is", null).limit(5000),
    supabase.from("client_messages").select("client_id").eq("office_id", office).eq("kind", "aniversario").gte("created_at", new Date(Date.now() - 20 * 86400000).toISOString()),
  ]);
  const sentIds = new Set((bdaySent.data ?? []).map((m) => m.client_id as string));
  const birthdays: Bday[] = (bdayClients.data ?? []).map((c) => {
    const n = daysToBirthday(c.birth_date as string)!;
    return { id: c.id as string, name: c.name as string, phone: c.phone as string | null, birth: c.birth_date as string, in: n, age: turningAge(c.birth_date as string, n), sent: n <= 1 && sentIds.has(c.id as string) };
  }).filter((b) => b.in <= 30).sort((a, b) => a.in - b.in || a.name.localeCompare(b.name));
  const bdayToday = birthdays.filter((b) => b.in === 0).length;
  const workload = people.filter((p) => p.active).map((p) => {
    const mineT = (teamTasks.data ?? []).filter((t) => t.assignee_id === p.id);
    return { ...p, open: mineT.length, late: mineT.filter((t) => t.due_date && (t.due_date as string) < today).length };
  }).sort((a, b) => b.open - a.open);
  const maxLoad = Math.max(1, ...workload.map((w) => w.open));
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
    { label: "Processos ativos", value: activeCases.count ?? 0, note: "Ver processos", href: `/${s}/processos`, icon: Scale, tone: "bg-accent-soft text-accent-text" },
    { label: "Clientes", value: clientsCount.count ?? 0, note: newClients.count ? `+${newClients.count} em 30 dias` : "Ver clientes", href: `/${s}/clientes`, icon: Users, tone: "bg-[#e6f6ef] text-[#108a63] dark:bg-[#123528] dark:text-[#5fd3a6]" },
    { label: "Prazos em 7 dias", value: soon.count ?? 0, note: "Inclui os vencidos", href: `/${s}/prazos`, icon: Clock, tone: (soon.count ?? 0) > 0 ? "bg-critical/10 text-critical" : "bg-field text-text-2" },
    { label: "Audiências no mês", value: hearings.count ?? 0, note: "Ver agenda", href: `/${s}/agenda`, icon: Gavel, tone: "bg-[#fdf3e1] text-[#a07a2c] dark:bg-[#3a2e17] dark:text-[#e3b866]" },
  ];
  const nowIso = new Date().toISOString();
  const timeline = [
    ...(todayDeadlines.data ?? []).map((d) => ({ id: `d${d.id}`, time: "Hoje", title: `Prazo: ${d.title}`, sub: (d.case as unknown as { title: string } | null)?.title ?? "", tone: "critical" as const, past: false })),
    ...(todayEvents.data ?? []).map((e) => ({ id: `e${e.id}`, time: e.all_day ? "Dia todo" : hhmm(e.starts_at), title: e.title, sub: e.location ?? "", tone: "accent" as const, past: !e.all_day && (e.ends_at ?? e.starts_at) < nowIso })),
    ...focus.filter((t) => t.remind_at && t.status !== "feita" && t.remind_at >= dayStart && localDate(new Date(t.remind_at)) === today).map((t) => ({ id: `t${t.id}`, time: hhmm(t.remind_at!), title: `Lembrete: ${t.title}`, sub: t.case_title ?? "", tone: "neutral" as const, past: t.remind_at! < nowIso })),
  ].sort((a, b) => (a.time === "Hoje" || a.time === "Dia todo" ? "00" : a.time).localeCompare(b.time === "Hoje" || b.time === "Dia todo" ? "00" : b.time));
  const openToday = focus.filter((t) => t.status !== "feita" && (!t.due_date || t.due_date <= today)).length;
  const summary = [
    openToday ? `${openToday} ${openToday === 1 ? "tarefa" : "tarefas"}` : null,
    (todayDeadlines.data ?? []).length ? `${(todayDeadlines.data ?? []).length} ${(todayDeadlines.data ?? []).length === 1 ? "prazo" : "prazos"}` : null,
    (todayEvents.data ?? []).length ? `${(todayEvents.data ?? []).length} ${(todayEvents.data ?? []).length === 1 ? "compromisso" : "compromissos"}` : null,
    bdayToday ? `${bdayToday} ${bdayToday === 1 ? "aniversariante" : "aniversariantes"}` : null,
  ].filter(Boolean);
  const writable = canWrite(ctx.office.role);
  const quick = [
    { label: "Cliente", href: `/${s}/clientes/novo` },
    { label: "Processo", href: `/${s}/processos/novo` },
    { label: "Prazo", href: `/${s}/prazos?novo=1` },
    { label: "Compromisso", href: `/${s}/agenda?novo=1` },
  ];

  return (
    <div className="anim-page mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
      {/* Destaque do dia */}
      <section className="nj-card relative overflow-hidden rounded-[28px] p-6 text-white sm:p-8" style={{ background: "linear-gradient(135deg, var(--hero, var(--accent)) 0%, color-mix(in srgb, var(--hero, var(--accent)) 55%, #000) 100%)" }}>
        <div aria-hidden className="nj-blob-a absolute -right-24 -top-24 size-[340px] rounded-full bg-white/20 blur-[80px]" />
        <div aria-hidden className="nj-blob-b absolute -bottom-32 left-1/3 size-[300px] rounded-full bg-[#e3b866]/25 blur-[90px]" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div className="min-w-0 [&_h1]:text-white [&_span]:text-white/75">
            <Greeting firstName={session.me.firstName} />
            <p className="mt-3 max-w-[560px] text-[16px] text-white/85">
              {summary.length ? <>Hoje você tem <b className="text-white">{summary.join(", ").replace(/, ([^,]*)$/, " e $1")}</b>.</> : "Nada marcado para hoje. Bom momento para adiantar o que está por vir."}
            </p>
          </div>
          {writable ? (
            <div className="flex flex-wrap gap-2">
              {quick.map((q, i) => (
                <Link key={q.label} href={q.href} className="nj-card inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-2 text-[13px] font-semibold text-white ring-1 ring-white/25 backdrop-blur-md transition-colors hover:bg-white/25" style={{ animationDelay: `${150 + i * 70}ms` }}>
                  <Plus className="size-3.5" />{q.label}
                </Link>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      {/* Indicadores */}
      <section aria-label="Indicadores" className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {kpis.map((k, i) => (
          <Link key={k.label} href={k.href} className="nj-card group rounded-[var(--radius-card)] border border-line bg-surface p-4 transition-all hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgb(0_0_0/0.06)] sm:p-5" style={{ animationDelay: `${80 + i * 70}ms` }}>
            <span className={`grid size-10 place-items-center rounded-[12px] ${k.tone}`}><k.icon className="size-5" strokeWidth={1.8} /></span>
            <p className="mt-4 text-[32px] font-bold leading-none tracking-[-0.03em] tabular-nums"><CountUp value={k.value} /></p>
            <p className="mt-1.5 text-[13px] font-medium">{k.label}</p>
            <p className="text-[12px] text-text-2 group-hover:text-accent-text">{k.note}</p>
          </Link>
        ))}
      </section>

      {/* Foco nas tarefas + linha do dia */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <section className="nj-card rounded-[var(--radius-card)] border border-line bg-surface p-5 sm:p-6" style={{ animationDelay: "200ms" }}>
          <TodayTasks officeId={office} slug={s} meId={session.me.id} tasks={focus} canWrite={writable} />
        </section>
        <div className="flex flex-col gap-6">
          <section className="nj-card rounded-[var(--radius-card)] border border-line bg-surface p-5 sm:p-6" style={{ animationDelay: "260ms" }}>
            <div className="mb-4 flex items-baseline justify-between"><h2 className="text-[17px] font-semibold">Linha do dia</h2><Link href={`/${s}/agenda`} className="text-[13px] text-accent-text hover:underline">Agenda</Link></div>
            {timeline.length ? (
              <ol className="relative ml-1.5 flex flex-col gap-4 border-l-2 border-line pl-5">
                {timeline.map((x) => (
                  <li key={x.id} className={`relative ${x.past ? "opacity-50" : ""}`}>
                    <span className={`absolute -left-[27px] top-1 size-3 rounded-full ring-4 ring-surface ${x.tone === "critical" ? "bg-critical" : x.tone === "accent" ? "bg-accent" : "bg-text-2"}`} />
                    <p className="text-[12px] font-semibold uppercase tracking-wider text-text-2">{x.time}</p>
                    <p className="text-[15px] font-medium leading-snug">{x.title}</p>
                    {x.sub ? <p className="truncate text-[13px] text-text-2">{x.sub}</p> : null}
                  </li>
                ))}
              </ol>
            ) : (
              <div className="flex items-center gap-3 rounded-[14px] bg-surface-2 p-4 text-[14px] text-text-2"><CalendarDays className="size-5 shrink-0" />Sem compromissos nem prazos hoje.</div>
            )}
          </section>
          <section className="nj-card rounded-[var(--radius-card)] border border-line bg-surface p-5 sm:p-6" style={{ animationDelay: "300ms" }}>
            <BirthdaysCard officeId={office} slug={s} list={birthdays} signature={session.me.fullName} />
          </section>
          <section className="nj-card rounded-[var(--radius-card)] border border-line bg-surface p-5 sm:p-6" style={{ animationDelay: "340ms" }}>
            <div className="mb-4 flex items-baseline justify-between"><h2 className="text-[17px] font-semibold">Tarefas da equipe</h2><Link href={`/${s}/tarefas`} className="text-[13px] text-accent-text hover:underline">Quadro</Link></div>
            <ul className="flex flex-col gap-3">
              {workload.slice(0, 6).map((w) => (
                <li key={w.id} className="flex items-center gap-3">
                  <Avatar name={w.name} src={w.avatarUrl} size={32} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2"><span className="truncate text-[14px] font-medium">{w.id === session.me.id ? "Você" : w.name.split(" ")[0]}</span><span className="shrink-0 text-[12px] text-text-2">{w.open} {w.open === 1 ? "aberta" : "abertas"}{w.late ? <span className="text-critical"> · {w.late} atrasada{w.late > 1 ? "s" : ""}</span> : null}</span></div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-field"><div className="h-full rounded-full bg-accent transition-[width] duration-700" style={{ width: `${(w.open / maxLoad) * 100}%`, opacity: 0.35 + 0.65 * (w.open / maxLoad) }} /></div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Panel title="Próximos prazos" action={<Link href={`/${s}/prazos`} className="text-[13px] text-accent-text hover:underline">Ver todos</Link>}>
          {upcomingDeadlines.data?.length ? (
            <ul className="-mx-2 flex flex-col">
              {upcomingDeadlines.data.map((d) => {
                const n = daysUntil(d.due_date);
                return (
                  <li key={d.id}>
                    <Link href={`/${s}/prazos`} className="flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-surface-2">
                      <span className={`grid w-12 shrink-0 place-items-center rounded-[12px] py-1.5 ${n <= 0 ? "bg-critical/10 text-critical" : n <= 3 ? "bg-[#fdf3e1] text-[#a07a2c] dark:bg-[#3a2e17] dark:text-[#e3b866]" : "bg-field"}`}>
                        <span className="text-[10px] font-bold uppercase">{formatDate(d.due_date, { month: "short" }).replace(".", "")}</span>
                        <span className="text-[19px] font-bold leading-none">{d.due_date.slice(8)}</span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-medium">{d.title}</span>
                        <span className="block truncate text-[12px] text-text-2">{(d.case as unknown as { title: string } | null)?.title ?? "Sem processo"}</span>
                      </span>
                      <Badge tone={n <= 0 ? "critical" : n <= 3 ? "warning" : "neutral"}>{n < 0 ? "Vencido" : n === 0 ? "Hoje" : n === 1 ? "Amanhã" : `Em ${n} dias`}</Badge>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState icon={Clock} title="Nenhum prazo em aberto" description="Cadastre prazos para ver aqui os próximos vencimentos." />
          )}
        </Panel>
        <Panel title="Agenda do mês" action={<Link href={`/${s}/agenda`} className="text-[13px] text-accent-text hover:underline">Abrir agenda</Link>}>
          <MiniCalendar marks={(monthEvents.data ?? []).map((e) => localDate(new Date(e.starts_at)))} agendaHref={`/${s}/agenda`} />
          {nextEvents.length ? (
            <ul className="mt-3 flex flex-col border-t border-line pt-2">
              {nextEvents.map((e) => (
                <li key={e.id} className="flex items-center gap-3 py-2">
                  <span className="h-8 w-[3px] rounded-full bg-accent" aria-hidden />
                  <span className="min-w-0 flex-1 truncate text-[14px]">{e.title}</span>
                  <span className="shrink-0 text-[12px] text-text-2">{formatDate(e.starts_at, { day: "2-digit", month: "short" })}{e.all_day ? "" : ` · ${hhmm(e.starts_at)}`}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </Panel>
      </div>

      {partnerCaseIds.length ? (
        <Panel title="Parcerias" action={<Link href={`/${s}/parcerias`} className="text-[13px] text-accent-text hover:underline">Abrir parcerias</Link>}>
          <div className="grid gap-5 md:grid-cols-3">
            <div>
              <p className="mb-2 text-[13px] font-medium text-text-2">Recados dos parceiros</p>
              {(partnerNotes.data ?? []).length ? (partnerNotes.data ?? []).map((n) => (
                <Link key={n.id} href={partnerHref(n.case_id as string)} className="-mx-2 mb-2 block rounded-lg px-2 py-1.5 hover:bg-surface-2">
                  <span className="block text-[13px] font-medium">{n.author_name} · {n.author_office_name}</span>
                  <span className="line-clamp-2 text-[14px]">{n.body}</span>
                </Link>
              )) : <p className="text-[14px] text-text-2">Nenhum recado novo.</p>}
            </div>
            <div>
              <p className="mb-2 text-[13px] font-medium text-text-2">Andamentos em processos de parceiros</p>
              {(partnerUpdates.data ?? []).length ? (partnerUpdates.data ?? []).map((u) => (
                <Link key={u.id} href={partnerHref(u.case_id as string)} className="-mx-2 mb-2 block rounded-lg px-2 py-1.5 hover:bg-surface-2">
                  <span className="block truncate text-[13px] font-medium">{caseTitle(u.case_id as string)} · {formatDate(u.happened_on as string)}</span>
                  <span className="line-clamp-2 text-[14px]">{u.description}</span>
                </Link>
              )) : <p className="text-[14px] text-text-2">Sem andamentos recentes.</p>}
            </div>
            <div>
              <p className="mb-2 text-[13px] font-medium text-text-2">Prazos em processos de parceiros</p>
              {(partnerDeadlines.data ?? []).length ? (partnerDeadlines.data ?? []).map((d) => (
                <Link key={d.id} href={partnerHref(d.case_id as string)} className="-mx-2 mb-2 flex justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-surface-2">
                  <span className="min-w-0"><span className="block truncate text-[14px]">{d.title}</span><span className="block truncate text-[12px] text-text-2">{caseTitle(d.case_id as string)}</span></span>
                  <span className={`shrink-0 text-[13px] ${(d.due_date as string) < today ? "text-critical" : "text-text-2"}`}>{formatDate(d.due_date as string)}</span>
                </Link>
              )) : <p className="text-[14px] text-text-2">Nenhum prazo pendente.</p>}
            </div>
          </div>
        </Panel>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title="Conversa da equipe" action={<Link href={`/${s}/conversa`} className="flex items-center gap-1 text-[13px] text-accent-text hover:underline"><MessageCircle className="size-3.5" />Abrir</Link>}>
          <ChatView officeId={office} officeSlug={s} meId={session.me.id} initial={((teamMsgs.data ?? []) as Msg[]).reverse()} compact />
        </Panel>
        {showFinance ? (
          <Panel title="Financeiro do mês" action={<Link href={`/${s}/financeiro`} className="text-[13px] text-accent-text hover:underline">Abrir</Link>}>
            {finance.length ? (
              <>
                <dl className="grid grid-cols-2 gap-4">
                  {([["Recebido", fin.received, "text-success"], ["A receber", fin.toReceive, ""], ["Despesas", fin.spent, ""], ["Em atraso", fin.overdue, fin.overdue ? "text-critical" : ""]] as const).map(([l, v, c]) => (
                    <div key={l}><dt className="text-[13px] text-text-2">{l}</dt><dd className={`text-[20px] font-bold tabular-nums tracking-[-0.02em] ${c}`}>{formatMoney(v)}</dd></div>
                  ))}
                </dl>
                <div className="mt-5 flex h-2.5 overflow-hidden rounded-full bg-field" aria-hidden>
                  <div className="bg-success" style={{ width: `${(fin.received / Math.max(1, fin.received + fin.toReceive + fin.overdue)) * 100}%` }} />
                  <div className="bg-accent/50" style={{ width: `${(fin.toReceive / Math.max(1, fin.received + fin.toReceive + fin.overdue)) * 100}%` }} />
                  <div className="bg-critical" style={{ width: `${(fin.overdue / Math.max(1, fin.received + fin.toReceive + fin.overdue)) * 100}%` }} />
                </div>
                <p className="mt-2 text-[12px] text-text-2">Recebido, a receber e em atraso neste mês</p>
              </>
            ) : (
              <EmptyState icon={Wallet} title="Nada lançado neste mês" description="Lance receitas e despesas no Financeiro, ou cadastre um contrato com parcelas." />
            )}
          </Panel>
        ) : null}
        <Panel title="Atividades recentes" className={showFinance ? "" : "lg:col-span-2"}>
          {acts.length ? (
            <ul className="-mx-2 flex flex-col">
              {acts.map((a, i) => {
                const Icon = ICONS[a.icon];
                return (
                  <li key={i}>
                    <Link href={a.href} className="flex items-start gap-3 rounded-lg px-2 py-2 hover:bg-surface-2">
                      <span className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-accent-soft text-accent-text"><Icon className="size-4" strokeWidth={1.8} aria-hidden /></span>
                      <span className="min-w-0 flex-1"><span className="line-clamp-2 text-[14px]">{a.text}</span><span className="text-[12px] text-text-2">{relativeTime(a.at)}</span></span>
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
