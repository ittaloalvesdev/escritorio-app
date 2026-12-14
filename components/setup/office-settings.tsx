"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import type { OfficeRow, ThemePreset } from "@/lib/supabase/types";
import { ROLE_LABEL, type OfficeRole } from "@/lib/supabase/types";
import { revokeInvitation, saveAreas, saveOffice, savePreferences } from "@/modules/office/actions";
import { useTheme } from "@/components/theme/theme-provider";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/auth/form-bits";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { toast } from "@/components/feedback/toaster";
import { OfficeFields, type Errors, type OfficeValues } from "./forms";
import { LetterheadManager } from "@/components/docs/letterhead-manager";
import type { Margins } from "@/lib/docs/letterhead-import";
import { LogoUploader } from "./logo-uploader";
import { AreasPicker, PresetPicker } from "./pickers";
import { InviteForm } from "./invite-form";

type Member = { user_id: string; role: OfficeRole; name: string };
type Invite = { id: string; email: string; role: OfficeRole; expires_at: string; accepted_at: string | null };

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="px-1">
        <h2 className="text-[17px] font-semibold">{title}</h2>
        {description ? <p className="mt-0.5 text-[13px] text-text-2">{description}</p> : null}
      </div>
      <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5 sm:p-6">{children}</div>
    </section>
  );
}

export function OfficeSettings({
  office,
  logoUrl,
  letterheadUrl,
  logoDarkUrl,
  catalog,
  members,
  invites,
  host,
}: {
  office: OfficeRow;
  logoUrl: string | null;
  letterheadUrl?: string | null;
  logoDarkUrl: string | null;
  catalog: { key: string; label: string }[];
  members: Member[];
  invites: Invite[];
  host: string;
}) {
  const router = useRouter();
  const { mode } = useTheme();
  const [v, setV] = useState<OfficeValues>({
    name: office.name, slug: office.slug, tagline: office.tagline ?? "", cnpj: office.cnpj ?? "",
    email: office.email ?? "", phone: office.phone ?? "", city: office.city ?? "", uf: office.uf ?? "",
  });
  const [errors, setErrors] = useState<Errors>();
  const [formError, setFormError] = useState<string>();
  const [savingData, setSavingData] = useState(false);
  const [areas, setAreas] = useState(office.practice_areas);
  const [preset, setPreset] = useState<ThemePreset>(office.theme_preset);
  const [revoking, setRevoking] = useState<Invite | null>(null);

  async function saveData() {
    setSavingData(true);
    setErrors(undefined);
    setFormError(undefined);
    const r = await saveOffice({ id: office.id, ...v });
    setSavingData(false);
    if (!r.ok) {
      setErrors(r.fieldErrors);
      setFormError(r.error ?? "Confira os campos destacados.");
      return;
    }
    toast.success("Dados do escritório salvos");
    router.refresh();
  }

  const pending = invites.filter((i) => !i.accepted_at && new Date(i.expires_at) > new Date());

  return (
    <div className="flex flex-col gap-10">
      <Section title="Dados do escritório">
        <div className="flex flex-col gap-5">
          <FormError message={formError} />
          <OfficeFields v={v} set={(p) => setV({ ...v, ...p })} errors={errors} slugLocked host={host} />
          <div className="flex justify-end"><Button onClick={saveData} loading={savingData}>Salvar dados</Button></div>
        </div>
      </Section>

      <Section title="Logotipo">
        <div className="grid gap-5 sm:grid-cols-2">
          <LogoUploader officeId={office.id} kind="light" label="Versão principal" hint="Para fundo claro." initialUrl={logoUrl} />
          <LogoUploader officeId={office.id} kind="dark" label="Versão para fundo escuro" hint="Opcional." initialUrl={office.logo_dark_path ? logoDarkUrl : null} dark />
        </div>
      </Section>

      <Section title="Papel timbrado do escritório" description="Usado nos documentos de quem não enviou um timbrado pessoal.">
        <LetterheadManager scope="office" officeId={office.id} initialUrl={letterheadUrl ?? null} initialMargins={(office as { letterhead_margins?: Margins | null }).letterhead_margins ?? null} fallbackNote="Sem arquivo próprio, usamos o padrão do escritório, se houver." />
      </Section>

      <Section title="Tema do escritório" description="Vale para todas as pessoas do escritório.">
        <div className="flex flex-col gap-5">
          <PresetPicker value={preset} onChange={setPreset} />
          <div className="flex justify-end">
            <Button
              onClick={async () => {
                const r = await savePreferences({ officeId: office.id, preset, mode, reminderDays: office.deadline_reminder_days });
                if (r.ok) {
                  toast.success("Tema aplicado");
                  router.refresh();
                } else toast.error(r.error ?? "Não foi possível salvar.");
              }}
              disabled={preset === office.theme_preset}
            >
              Aplicar tema
            </Button>
          </div>
        </div>
      </Section>

      <Section title="Áreas de atuação">
        <div className="flex flex-col gap-5">
          <AreasPicker catalog={catalog} value={areas} onChange={setAreas} />
          <div className="flex justify-end">
            <Button
              variant="secondary"
              onClick={async () => {
                const r = await saveAreas({ officeId: office.id, areas });
                if (r.ok) toast.success("Áreas salvas");
                else toast.error(r.error ?? "Não foi possível salvar.");
              }}
            >
              Salvar áreas
            </Button>
          </div>
        </div>
      </Section>

      <Section title="Pessoas" description="Gestão completa de papéis e permissões chega na Etapa 6.">
        <ul className="-my-2 divide-y divide-line">
          {members.map((m) => (
            <li key={m.user_id} className="flex items-center justify-between gap-3 py-3">
              <span className="truncate text-[15px]">{m.name}</span>
              <span className="shrink-0 text-[13px] text-text-2">{ROLE_LABEL[m.role]}</span>
            </li>
          ))}
          {pending.map((i) => (
            <li key={i.id} className="flex items-center justify-between gap-3 py-3">
              <span className="min-w-0">
                <span className="block truncate text-[15px]">{i.email}</span>
                <span className="text-[12px] text-text-2">Convite pendente · {ROLE_LABEL[i.role]}</span>
              </span>
              <Button variant="ghost" size="sm" onClick={() => setRevoking(i)}><Trash2 />Cancelar</Button>
            </li>
          ))}
        </ul>
        <div className="mt-6 border-t border-line pt-5">
          <p className="mb-3 text-[14px] font-medium">Convidar alguém</p>
          <InviteForm officeId={office.id} onCreated={() => router.refresh()} />
        </div>
      </Section>

      <ConfirmDialog
        open={!!revoking}
        onOpenChange={(o) => !o && setRevoking(null)}
        title="Cancelar este convite?"
        description={revoking ? `O link enviado para ${revoking.email} deixa de funcionar.` : ""}
        confirmLabel="Cancelar convite"
        destructive
        onConfirm={async () => {
          if (!revoking) return;
          const r = await revokeInvitation({ id: revoking.id });
          if (r.ok) {
            toast.success("Convite cancelado");
            router.refresh();
          } else toast.error(r.ok ? "" : r.error ?? "Não foi possível cancelar.");
        }}
      />
    </div>
  );
}
