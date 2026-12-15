import { createClient } from "@/lib/supabase/server";
import { SuspendedOffice } from "@/components/shell/suspended";
import { TaskReminders } from "@/components/tasks/task-reminders";
import { officePeople } from "@/lib/data/people";
import { unreadCount } from "@/lib/data/chat";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getMe, getMyOffices, getOffice } from "@/lib/tenant/server";
import { officeAlerts } from "@/lib/data/alerts";
import { OfficeProvider } from "@/components/shell/office-context";
import { AppShell } from "@/components/shell/app-shell";
import { ThemeSync } from "@/components/theme/theme-sync";
import { paletteCss } from "@/lib/theme/palette";

type Params = Promise<{ escritorio: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const ctx = await getOffice((await params).escritorio);
  return ctx ? { title: { default: ctx.office.name, template: `%s · ${ctx.office.name}` } } : {};
}

export default async function OfficeLayout({ children, params }: { children: React.ReactNode; params: Params }) {
  const { escritorio } = await params;
  const session = await getMe();
  if (!session) redirect(`/entrar?proximo=/${escritorio}`);
  const ctx = await getOffice(escritorio);
  // Escritório inexistente e escritório de outra pessoa dão a mesma resposta.
  if (!ctx) {
    const supabase = await createClient();
    const { data: suspended } = await supabase.rpc("office_suspended", { p_slug: escritorio });
    if (suspended) return <SuspendedOffice />;
    notFound();
  }
  const supa = await createClient();
  const [offices, people, unread, { data: isAdmin }, alerts] = await Promise.all([getMyOffices(), officePeople(ctx.office.id), unreadCount(ctx.office.id, session.me.id), supa.rpc("is_platform_admin"), officeAlerts(ctx.office.id, ctx.office.slug, ctx.row.deadline_reminder_days, { manager: ctx.office.role === "titular" || ctx.office.role === "administrador", last: (ctx.row as { last_backup_at?: string | null }).last_backup_at ?? null }, session.me.id)]);

  const pal = session.me.palette;
  const theme = (pal ? "pessoal" : ctx.office.theme) as typeof ctx.office.theme;
  const brandFont = ctx.office.theme === "ardosia" ? `"Josefin Sans", var(--font-ui)` : ctx.office.theme === "marinho" ? `"Cormorant Garamond", Georgia, serif` : "var(--font-ui)";
  return (
    <div data-office={theme} className="min-h-dvh bg-bg text-text">
      {pal ? <style id="paleta-pessoal" dangerouslySetInnerHTML={{ __html: paletteCss(pal) + `[data-office="pessoal"]{--font-brand:${brandFont};--brand-tracking:${ctx.office.theme === "ardosia" ? "0.28em" : "0"}}` }} /> : null}
      <ThemeSync mode={session.profile.theme_mode} />
      <OfficeProvider value={{ office: { ...ctx.office, theme }, me: session.me, offices: offices.map(({ slug, name }) => ({ slug, name })), alerts, people, unread, isAdmin: !!isAdmin }}>
        <AppShell>{children}</AppShell>
        <TaskReminders officeId={ctx.office.id} slug={ctx.office.slug} meId={session.me.id} />
      </OfficeProvider>
    </div>
  );
}
