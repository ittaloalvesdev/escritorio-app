"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Monitor, Moon, Sun } from "lucide-react";
import type { OfficeRow, Profile, ThemeMode, ThemePreset } from "@/lib/supabase/types";
import {
  finishOnboarding,
  saveAreas,
  saveOffice,
  savePersonal,
  savePreferences,
  saveProfessional,
} from "@/modules/office/actions";
import { useTheme } from "@/components/theme/theme-provider";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { FormError } from "@/components/auth/form-bits";
import { toast } from "@/components/feedback/toaster";
import { cn } from "@/lib/utils/cn";
import { OfficeFields, PersonalFields, ProfessionalFields, type Errors, type OfficeValues } from "./forms";
import { LogoUploader } from "./logo-uploader";
import { AreasPicker, PresetPicker } from "./pickers";
import { InviteForm } from "./invite-form";

const STEPS = [
  { title: "Conta", heading: "Conta criada", text: "" },
  { title: "Dados pessoais", heading: "Seus dados", text: "Usamos seu nome na saudação e nos registros do escritório." },
  { title: "OAB", heading: "Dados profissionais", text: "Sua situação na OAB aparece no seu perfil para a equipe." },
  { title: "Escritório", heading: "Seu escritório", text: "Cada escritório tem um ambiente próprio, com dados separados." },
  { title: "Logotipo", heading: "Logotipo", text: "Aparece na barra lateral e no topo, no celular. Você pode pular e enviar depois." },
  { title: "Áreas de atuação", heading: "Áreas de atuação", text: "Ajudam a organizar processos e relatórios. Escolha quantas quiser." },
  { title: "Preferências", heading: "Preferências", text: "O tema vale para todo o escritório; a aparência é só sua." },
  { title: "Equipe", heading: "Convidar a equipe", text: "Opcional. Você também pode convidar depois, em Configurações." },
] as const;

type Props = {
  profile: Profile;
  office: (OfficeRow & { logoUrl: string | null; logoDarkUrl: string | null }) | null;
  catalog: { key: string; label: string }[];
  host: string;
  startNew: boolean;
};

export function OnboardingWizard({ profile, office: initialOffice, catalog, host, startNew }: Props) {
  const router = useRouter();
  const { setMode, mode: currentMode } = useTheme();
  const profileDone = !!profile.full_name && !!profile.oab_status;
  const [step, setStep] = useState(() => (initialOffice ? 4 : startNew && profileDone ? 3 : 1));
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Errors>();
  const [formError, setFormError] = useState<string>();

  const [personal, setPersonal] = useState({
    full_name: profile.full_name ?? "",
    preferred_name: profile.preferred_name ?? "",
    cpf: profile.cpf ?? "",
    phone: profile.phone ?? "",
  });
  const [pro, setPro] = useState({ oab_status: profile.oab_status ?? "", oab_number: profile.oab_number ?? "", oab_uf: profile.oab_uf ?? "" });
  const [officeId, setOfficeId] = useState<string | null>(initialOffice?.id ?? null);
  const [officeSlug, setOfficeSlug] = useState<string | null>(initialOffice?.slug ?? null);
  const [off, setOff] = useState<OfficeValues>({
    name: initialOffice?.name ?? "",
    slug: initialOffice?.slug ?? "",
    tagline: initialOffice?.tagline ?? "",
    cnpj: initialOffice?.cnpj ?? "",
    email: initialOffice?.email ?? "",
    phone: initialOffice?.phone ?? "",
    city: initialOffice?.city ?? "",
    uf: initialOffice?.uf ?? "",
  });
  const [areas, setAreas] = useState<string[]>(initialOffice?.practice_areas ?? []);
  const [preset, setPreset] = useState<ThemePreset>(initialOffice?.theme_preset ?? "padrao");
  const [mode, setModeLocal] = useState<ThemeMode>(currentMode);
  const [reminder, setReminder] = useState(initialOffice?.deadline_reminder_days ?? 3);

  const go = (n: number) => {
    setErrors(undefined);
    setFormError(undefined);
    setStep(n);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  async function run(fn: () => Promise<{ ok: boolean; error?: string; fieldErrors?: Record<string, string> }>, next: number) {
    setBusy(true);
    setErrors(undefined);
    setFormError(undefined);
    try {
      const r = await fn();
      if (!r.ok) {
        setErrors(r.fieldErrors);
        setFormError(r.error ?? (r.fieldErrors ? "Confira os campos destacados." : undefined));
        return;
      }
      go(next);
    } catch {
      setFormError("Sem conexão com o servidor. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  async function continueStep() {
    switch (step) {
      case 1:
        return run(() => savePersonal(personal), 2);
      case 2:
        return run(() => saveProfessional(pro), 3);
      case 3:
        return run(async () => {
          const r = await saveOffice({ id: officeId, ...off });
          if (r.ok && r.data) {
            setOfficeId(r.data.id);
            setOfficeSlug(r.data.slug);
          }
          return r;
        }, 4);
      case 4:
        return go(5);
      case 5:
        return run(() => saveAreas({ officeId, areas }), 6);
      case 6:
        return run(async () => {
          const r = await savePreferences({ officeId, preset, mode, reminderDays: reminder });
          if (r.ok) setMode(mode);
          return r;
        }, 7);
      case 7:
        setBusy(true);
        const r = await finishOnboarding();
        if (!r.ok) {
          setBusy(false);
          return setFormError(r.error);
        }
        toast.success("Escritório pronto");
        router.replace(`/${officeSlug}`);
        router.refresh();
    }
  }

  const current = STEPS[step];
  const progress = Math.round((step / (STEPS.length - 1)) * 100);

  return (
    <div data-office={step >= 6 ? preset : "padrao"} className="min-h-dvh bg-bg text-text transition-colors duration-300">
      <div className="mx-auto grid max-w-[1040px] gap-10 px-5 py-8 lg:grid-cols-[220px_1fr] lg:py-16">
        {/* Passos (desktop) */}
        <nav aria-label="Etapas do cadastro" className="hidden lg:block">
          <p className="mb-5 text-[13px] font-semibold text-text-2">Configurar escritório</p>
          <ol className="flex flex-col gap-1">
            {STEPS.map((s, i) => {
              const done = i < step;
              const active = i === step;
              return (
                <li key={s.title} className={cn("flex h-9 items-center gap-3 rounded-lg px-2 text-[14px]", active ? "font-semibold text-text" : done ? "text-text" : "text-text-2")}>
                  <span
                    className={cn(
                      "grid size-6 shrink-0 place-items-center rounded-full text-[12px] font-semibold transition-colors",
                      done ? "bg-accent text-on-accent" : active ? "border-2 border-accent text-accent-text" : "border border-line text-text-2",
                    )}
                    aria-hidden
                  >
                    {done ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
                  </span>
                  <span>{s.title}</span>
                  {active ? <span className="sr-only">(etapa atual)</span> : null}
                </li>
              );
            })}
          </ol>
        </nav>

        <main className="min-w-0">
          {/* Progresso (celular) */}
          <div className="mb-6 lg:hidden">
            <p className="text-[13px] text-text-2">Etapa {step + 1} de {STEPS.length} · {current.title}</p>
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-field">
              <div className="h-full rounded-full bg-accent transition-[width] duration-500 ease-[var(--ease-apple)]" style={{ width: `${progress}%` }} />
            </div>
          </div>

          <div key={step} className="anim-page">
            <h1 className="text-[28px] font-semibold tracking-[-0.02em] sm:text-[32px]">{current.heading}</h1>
            {current.text ? <p className="mt-1.5 max-w-xl text-[15px] text-text-2">{current.text}</p> : null}

            <div className="mt-8 flex flex-col gap-5">
              <FormError message={formError} />

              {step === 1 && <PersonalFields v={personal} set={(p) => setPersonal({ ...personal, ...p })} errors={errors} />}
              {step === 2 && <ProfessionalFields v={pro} set={(p) => setPro({ ...pro, ...p })} errors={errors} />}
              {step === 3 && <OfficeFields v={off} set={(p) => setOff({ ...off, ...p })} errors={errors} slugLocked={!!officeId} host={host} />}
              {step === 4 && officeId && (
                <div className="grid gap-5 sm:grid-cols-2">
                  <LogoUploader officeId={officeId} kind="light" label="Versão principal" hint="Para fundo claro." initialUrl={initialOffice?.logoUrl} />
                  <LogoUploader officeId={officeId} kind="dark" label="Versão para fundo escuro" hint="Opcional. Sem ela, usamos a principal." initialUrl={initialOffice?.logo_dark_path ? initialOffice.logoDarkUrl : null} dark />
                </div>
              )}
              {step === 5 && <AreasPicker catalog={catalog} value={areas} onChange={setAreas} />}
              {step === 6 && (
                <div className="flex flex-col gap-7">
                  <div className="flex flex-col gap-3">
                    <p className="text-[13px] font-medium">Tema do escritório</p>
                    <PresetPicker value={preset} onChange={setPreset} />
                  </div>
                  <div className="flex flex-col gap-3">
                    <p className="text-[13px] font-medium">Sua aparência</p>
                    <Segmented<ThemeMode>
                      label="Aparência"
                      value={mode}
                      onChange={(m) => {
                        setModeLocal(m);
                        setMode(m);
                      }}
                      options={[
                        { value: "light", label: "Claro", icon: <Sun /> },
                        { value: "dark", label: "Escuro", icon: <Moon /> },
                        { value: "system", label: "Automático", icon: <Monitor /> },
                      ]}
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <label htmlFor="reminder" className="text-[13px] font-medium">Avisar sobre prazos com antecedência de</label>
                    <div className="flex items-center gap-3">
                      <input
                        id="reminder"
                        type="range"
                        min={0}
                        max={10}
                        value={reminder}
                        onChange={(e) => setReminder(Number(e.target.value))}
                        className="w-56 accent-[var(--accent)]"
                      />
                      <span className="text-[15px] tabular-nums">{reminder === 0 ? "só no dia" : `${reminder} ${reminder === 1 ? "dia útil" : "dias úteis"}`}</span>
                    </div>
                  </div>
                </div>
              )}
              {step === 7 && officeId && <InviteForm officeId={officeId} />}
            </div>

            <div className="mt-10 flex items-center gap-3 border-t border-line pt-6">
              {step > 1 && !(step === 3 && startNew && profileDone && !officeId) ? (
                <Button type="button" variant="ghost" onClick={() => go(step - 1)} disabled={busy}>Voltar</Button>
              ) : null}
              <div className="flex-1" />
              <Button type="button" onClick={continueStep} loading={busy}>
                {step === 7 ? "Concluir" : step === 3 && !officeId ? "Criar escritório" : "Continuar"}
              </Button>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
