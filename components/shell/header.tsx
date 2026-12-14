"use client";

import Link from "next/link";
import { Bell, Building2, Check, CircleHelp, LogOut, Monitor, Moon, Plus, Search, Settings2, Sun } from "lucide-react";
import { MODULES, isAvailable, moduleHref } from "@/lib/navigation/modules";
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
import { useMe, useMyOffices, useOffice } from "./office-context";

const QUICK_CREATE = [
  { key: "clientes", label: "Cliente", path: "clientes/novo" },
  { key: "processos", label: "Processo", path: "processos/novo" },
  { key: "documentos", label: "Documento", path: "documentos" },
  { key: "agenda", label: "Compromisso", path: "agenda" },
  { key: "prazos", label: "Prazo", path: "prazos" },
  { key: "tarefas", label: "Tarefa", path: "tarefas" },
  { key: "financeiro", label: "Lançamento financeiro", path: "financeiro" },
];

export function Header({ onOpenSearch }: { onOpenSearch: () => void }) {
  const office = useOffice();
  const me = useMe();
  const offices = useMyOffices();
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
            const ok = isAvailable(m) && office.role !== "financeiro";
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
        <Tooltip label="Notificações">
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Notificações">
              <Bell strokeWidth={1.7} />
            </Button>
          </PopoverTrigger>
        </Tooltip>
        <PopoverContent className="p-0">
          <div className="border-b border-line px-4 py-3 text-[15px] font-semibold">Notificações</div>
          <EmptyState
            icon={Bell}
            title="Tudo em dia"
            description="Avisos de prazos, audiências e convites aparecem aqui quando existirem."
            className="py-8"
          />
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
            className="ml-1 grid size-9 place-items-center rounded-full bg-accent-soft text-[13px] font-semibold text-accent-text transition-opacity hover:opacity-85"
          >
            {me.initials}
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
          <DropdownMenuItem onSelect={() => (document.getElementById("form-sair") as HTMLFormElement | null)?.requestSubmit()}>
            <LogOut />Sair
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <form id="form-sair" action="/auth/sair" method="post" hidden />
    </header>
  );
}
