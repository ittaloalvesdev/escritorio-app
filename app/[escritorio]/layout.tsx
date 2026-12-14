import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getMe, getMyOffices, getOffice } from "@/lib/tenant/server";
import { OfficeProvider } from "@/components/shell/office-context";
import { AppShell } from "@/components/shell/app-shell";
import { ThemeSync } from "@/components/theme/theme-sync";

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
  if (!ctx) notFound();
  const offices = await getMyOffices();

  return (
    <div data-office={ctx.office.theme} className="min-h-dvh bg-bg text-text">
      <ThemeSync mode={session.profile.theme_mode} />
      <OfficeProvider value={{ office: ctx.office, me: session.me, offices: offices.map(({ slug, name }) => ({ slug, name })) }}>
        <AppShell>{children}</AppShell>
      </OfficeProvider>
    </div>
  );
}
