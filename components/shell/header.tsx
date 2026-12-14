"use client";

import Link from "next/link";
import { Bell, Building2, CalendarDays, CheckSquare, HardDriveDownload, ShieldCheck, Check, CircleHelp, Clock, LogOut, Monitor, Moon, Plus, Search, Settings2, Sun } from "lucide-react";
import { MODULES, isAvailable, moduleHref } from "@/lib/navigation/modules";
import { canEditFinance } from "@/lib/supabase/types";
import { useTheme, type ThemeMode } from "@/components/theme/theme-provider";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Tooltip } from "@/components/ui/tooltip";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/feedback/empty-state";
import { OfficeLogo } from "./office-brand";
import { useAlerts, useIsAdmin, useMe, useMyOffices, useOffice, usePerson } from "./office-context";

const QUICK_CREATE = [
  { key: "clientes", label: "Cliente", path: "clientes/novo" },
  { key: "processos", label: "Processo", path: "processos/novo" },
  { key: "documentos", label: "Documento", path: "documentos" },
  { key: "agenda", label: "Compromisso", path: "agenda?novo=1" },
  { key: "prazos", label: "Prazo", path: "prazos?novo=1" },
  { key: "financeiro", label: "Lançamento financeiro", path: "financeiro?novo=1" },
  { key: "atendimento", label: "Atendimento", path: "atendimento?novo=1" },
  { key: "tarefas", label: "Tarefa", path: "tarefas" },
];

export function Header({ onOpenSearch }: { onOpenSearch: () => void }) {
  const office = useOffice();
  const me = useMe();
  const offices = useMyOffices();
  const alerts = useAlerts();
  const myPhoto = usePerson(me.id)?.avatarUrl ?? null;
  const isAdmin = useIsAdmin();
  const urgent = alerts.filter((a) => a.urgent).length;
  const { mode, setMode } = useTheme();

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-line bg-bar px-4 backdrop-blur-xl backdrop-saturate-150 sm:px-6 lg:px-8">
      <Link href={`/${office.slug}`} className="mr-1 lg:hidden" aria-label={`${office.name}: visão geral`}>
        <OfficeLogo office={office} size={28} />
      </Link>

      <button
        type="button"
        onClick={onOpenSearch}
        className="flex h-9 min-w-0 flex-1 items-center gap-2.5 rounded-[var(--radius-control)] bg-field px-3 text-left text-[14px] text-text-2 transition-colors hover:text-text sm:max-w-[420px]"
      >
        <Search className="size-4 shrink-0" aria-hidden />
        <span className="flex-1 truncate">Buscar</span>
        <Kbd className="hidden sm:inline-flex">⌘K</Kbd>
      </button>

      <div className="flex-1" />

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="md" className="max-sm:size-9 max-sm:px-0" aria-label="Criar novo">
            <Plus strokeWidth={2.2} />
            <span className="max-sm:sr-only">Novo</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuLabel>Criar</DropdownMenuLabel>
          {QUICK_CREATE.map((q) => {
            const m = MODULES.find((x) => x.key === q.key)!;
            const ok = isAvailable(m) && (q.key === "financeiro" ? canEditFinance(office.role) : office.role !== "financeiro");
            return (
              <DropdownMenuItem key={q.key} disabled={!ok} asChild={ok}>
                {ok ? (
                  <Link href={`/${office.slug}/${q.path}`}>{q.label}</Link>
                ) : (
                  <>
                    <span className="flex-1">{q.label}</span>
                    <span className="text-[11px]">Etapa {m.stage}</span>
                  </>
                )}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>

      <Popover>
        <Tooltip label="Avisos">
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={alerts.length ? `Avisos: ${alerts.length}` : "Avisos"} className="relative">
              <Bell strokeWidth={1.7} />
              {alerts.length ? (
                <span className={`absolute right-1 top-1 grid min-w-4 place-items-center rounded-full px-1 text-[10px] font-semibold leading-4 text-white ${urgent ? "bg-critical" : "bg-accent"}`}>
                  {alerts.length > 9 ? "9+" : alerts.length}
                </span>
              ) : null}
            </Button>
          </PopoverTrigger>
        </Tooltip>
        <PopoverContent className="w-[min(92vw,360px)] p-0">
          <div className="border-b border-line px-4 py-3 text-[15px] font-semibold">Avisos</div>
          {alerts.length ? (
            <ul className="max-h-[60vh] overflow-y-auto py-1">
              {alerts.map((a) => (
                <li key={a.id}>
                  <Link href={a.href} className="flex items-start gap-3 px-4 py-2.5 hover:bg-surface-2">
                    {a.kind === "prazo" ? <Clock className={`mt-0.5 size-4 shrink-0 ${a.urgent ? "text-critical" : "text-warning"}`} /> : a.kind === "backup" ? <HardDriveDownload className="mt-0.5 size-4 shrink-0 text-warning" /> : a.kind === "tarefa" ? <CheckSquare className={`mt-0.5 size-4 shrink-0 ${a.urgent ? "text-critical" : "text-accent-text"}`} /> : <CalendarDays className="mt-0.5 size-4 shrink-0 text-accent-text" />}
                    <span className="min-w-0">
                      <span className="block truncate text-[14px]">{a.title}</span>
                      <span className={`text-[12px] ${a.urgent ? "font-medium text-critical" : "text-text-2"}`}>{a.when}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={Bell} title="Tudo em dia" description="Prazos perto do vencimento e compromissos de hoje e amanhã aparecem aqui." className="py-8" />
          )}
        </PopoverContent>
      </Popover>

      <Popover>
        <Tooltip label="Ajuda">
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Ajuda" className="max-sm:hidden">
              <CircleHelp strokeWidth={1.7} />
            </Button>
          </PopoverTrigger>
        </Tooltip>
        <PopoverContent>
          <p className="text-[15px] font-semibold">Atalhos de teclado</p>
          <dl className="mt-3 flex flex-col gap-2.5 text-[14px]">
            <div className="flex items-center justify-between"><dt className="text-text-2">Busca global</dt><dd><Kbd>⌘K</Kbd></dd></div>
            <div className="flex items-center justify-between"><dt className="text-text-2">Recolher a barra lateral</dt><dd><Kbd>⌘\</Kbd></dd></div>
          </dl>
          <p className="mt-4 border-t border-line pt-3 text-[12px] leading-relaxed text-text-2">
            No Windows, use Ctrl no lugar de ⌘.
          </p>
        </PopoverContent>
      </Popover>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Perfil e preferências"
            className="ml-1 grid size-9 place-items-center overflow-hidden rounded-full bg-accent-soft text-[13px] font-semibold text-accent-text transition-opacity hover:opacity-85"
          >
            {myPhoto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={myPhoto} alt="" className="size-full object-cover" />
            ) : me.initials}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-64">
          <div className="px-2.5 pb-2 pt-1.5">
            <p className="truncate text-[14px] font-semibold">{me.fullName}</p>
            <p className="truncate text-[12px] text-text-2">{me.email}</p>
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuLabel>Aparência</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={mode} onValueChange={(v) => setMode(v as ThemeMode)}>
            <DropdownMenuRadioItem value="light"><Sun />Claro</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="dark"><Moon />Escuro</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="system"><Monitor />Automático</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
          {offices.length > 1 ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>Escritórios</DropdownMenuLabel>
              {offices.map((o) => (
                <DropdownMenuItem key={o.slug} asChild>
                  <Link href={`/${o.slug}`}>
                    <Building2 />
                    <span className="flex-1">{o.name}</span>
                    {o.slug === office.slug ? <Check /> : null}
                  </Link>
                </DropdownMenuItem>
              ))}
            </>
          ) : null}
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href={`/${office.slug}/configuracoes`}><Settings2 />Configurações</Link>
          </DropdownMenuItem>
          {isAdmin ? (
            <DropdownMenuItem asChild>
              <Link href="/admin"><ShieldCheck />Painel da plataforma</Link>
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem onSelect={() => (document.getElementById("form-sair") as HTMLFormElement | null)?.requestSubmit()}>
            <LogOut />Sair
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <form id="form-sair" action="/auth/sair" method="post" hidden />
    </header>
  );
}
