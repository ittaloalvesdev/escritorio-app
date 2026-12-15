import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getMe, getOffice } from "@/lib/tenant/server";
import { LetterheadManager } from "@/components/docs/letterhead-manager";
import { AvatarUploader } from "@/components/setup/avatar-uploader";
import { PaletteSettings } from "@/components/setup/palette-settings";
import { officePeople } from "@/lib/data/people";
import type { OfficeRole } from "@/lib/supabase/types";
import { AppearanceSettings } from "@/components/dashboard/appearance-settings";
import { OfficeSettings } from "@/components/setup/office-settings";
import { HolidaysManager } from "@/components/setup/holidays-manager";
import { BackupPanel } from "@/components/backup/backup-panel";
import { officeHolidays } from "@/lib/data/options";

export const metadata: Metadata = { title: "Configurações" };

export default async function Settings({ params }: { params: Promise<{ escritorio: string }> }) {
  const ctx = await getOffice((await params).escritorio);
  if (!ctx) notFound();
  const canManage = ctx.office.role === "titular" || ctx.office.role === "administrador";
  const supabase = await createClient();
  const session = await getMe();
  const { data: myProfile } = session ? await supabase.from("profiles").select("letterhead_path, letterhead_margins").eq("id", session.me.id).maybeSingle() : { data: null };
  const myLetterheadUrl = myProfile?.letterhead_path ? (await supabase.storage.from("user-assets").createSignedUrl(myProfile.letterhead_path, 3600)).data?.signedUrl ?? null : null;

  let manage: React.ReactNode = null;
  let holidaysBlock: React.ReactNode = null;
  let backupBlock: React.ReactNode = null;
  if (canManage) {
    holidaysBlock = (
      <section className="flex flex-col gap-3">
        <h2 className="px-1 text-[17px] font-semibold">Feriados locais</h2>
        <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5 sm:p-6">
          <HolidaysManager officeId={ctx.office.id} holidays={await officeHolidays(ctx.office.id)} />
        </div>
      </section>
    );
    backupBlock = (
      <section id="backup" className="flex scroll-mt-20 flex-col gap-3">
        <h2 className="px-1 text-[17px] font-semibold">Backup</h2>
        <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5 sm:p-6">
          <BackupPanel officeId={ctx.office.id} officeSlug={ctx.office.slug} officeName={ctx.office.name} lastBackup={(ctx.row as { last_backup_at?: string | null }).last_backup_at ?? null} />
        </div>
      </section>
    );
    const [{ data: catalog }, { data: members }, { data: invites }] = await Promise.all([
      supabase.from("practice_area_catalog").select("key, label").order("sort"),
      supabase.from("office_members").select("user_id, role, profiles!office_members_profile_fk(full_name)").eq("office_id", ctx.row.id).eq("active", true),
      supabase.from("invitations").select("id, email, role, expires_at, accepted_at").eq("office_id", ctx.row.id).order("created_at", { ascending: false }),
    ]);
    const lhPath = (ctx.row as { letterhead_path?: string | null }).letterhead_path;
    const letterheadUrl = lhPath ? (await supabase.storage.from("office-assets").createSignedUrl(lhPath, 3600)).data?.signedUrl ?? null : null;
    manage = (
      <OfficeSettings
        office={ctx.row}
        letterheadUrl={letterheadUrl}
        logoUrl={ctx.office.logoUrl}
        logoDarkUrl={ctx.office.logoDarkUrl}
        catalog={catalog ?? []}
        members={(members ?? []).map((m) => ({
          user_id: m.user_id as string,
          role: m.role as OfficeRole,
          name: ((m as unknown as { profiles: { full_name: string | null } }).profiles?.full_name) || "Sem nome",
        }))}
        invites={(invites ?? []) as never}
        host={(await headers()).get("host") ?? ""}
      />
    );
  }

  return (
    <div className="anim-page mx-auto flex w-full max-w-[760px] flex-col gap-10 px-4 py-8 sm:px-6 lg:py-10">
      <h1 className="text-[28px] font-semibold tracking-[-0.02em] sm:text-[34px]">Configurações</h1>

      <section className="flex flex-col gap-3">
        <h2 className="px-1 text-[17px] font-semibold">Sua aparência</h2>
        <div className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <p className="text-[13px] text-text-2">Automático segue o modo claro ou escuro do seu aparelho. Fica salvo na sua conta.</p>
          <AppearanceSettings />
        </div>
      </section>

      {session ? (
        <section id="cores" className="flex scroll-mt-20 flex-col gap-3">
          <h2 className="px-1 text-[17px] font-semibold">Minhas cores</h2>
          <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5 sm:p-6">
            <PaletteSettings initial={session.me.palette ?? null} officeTheme={ctx.office.theme} officeName={ctx.office.name} />
          </div>
        </section>
      ) : null}

      {session ? (
        <section className="flex flex-col gap-3">
          <h2 className="px-1 text-[17px] font-semibold">Minha foto</h2>
          <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5 sm:p-6">
            <AvatarUploader userId={session.me.id} name={session.me.fullName} initialUrl={(await officePeople(ctx.office.id)).find((p) => p.id === session.me.id)?.avatarUrl ?? null} />
          </div>
        </section>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="px-1 text-[17px] font-semibold">Meu papel timbrado</h2>
        <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5 sm:p-6">
          <LetterheadManager scope="me" officeId={ctx.office.id} initialUrl={myLetterheadUrl} initialMargins={myProfile?.letterhead_margins ?? null}
            fallbackNote="Sem arquivo seu, os documentos que você assina usam o timbrado do escritório." />
        </div>
      </section>

      {manage ?? (
        <p className="px-1 text-[14px] text-text-2">Os dados do escritório só podem ser alterados pelo titular ou por um administrador.</p>
      )}

      {holidaysBlock}
      {backupBlock}

      <Link href={`/${ctx.office.slug}/configuracoes/sistema-de-design`} className="flex items-center justify-between rounded-[var(--radius-card)] border border-line bg-surface px-5 py-4 transition-colors hover:bg-surface-2 sm:px-6">
        <span>
          <span className="block text-[15px] font-medium">Sistema de design</span>
          <span className="mt-0.5 block text-[13px] text-text-2">Cores, tipografia e componentes deste escritório.</span>
        </span>
        <ChevronRight className="size-5 text-text-2" aria-hidden />
      </Link>
    </div>
  );
}
