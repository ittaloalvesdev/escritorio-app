"use client";

import { Command } from "cmdk";
import * as D from "@radix-ui/react-dialog";
import { useRouter } from "next/navigation";
import { Building2, Monitor, Moon, Search, Sun } from "lucide-react";
import { MODULES, isAvailable, moduleHref } from "@/lib/navigation/modules";
import { useTheme } from "@/components/theme/theme-provider";
import { useMyOffices, useOffice } from "./office-context";

/**
 * Busca global (⌘K). Nesta etapa navega entre módulos e muda a aparência;
 * a partir da Etapa 3 passa a buscar clientes, processos e documentos.
 */
export function CommandMenu({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter();
  const office = useOffice();
  const offices = useMyOffices();
  const { setMode } = useTheme();

  const go = (href: string) => {
    onOpenChange(false);
    router.push(href);
  };

  const item =
    "flex h-10 cursor-default items-center gap-3 rounded-lg px-3 text-[14px] text-text data-[selected=true]:bg-accent data-[selected=true]:text-on-accent [&_svg]:size-[17px] [&_svg]:shrink-0";

  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="anim-fade fixed inset-0 z-50 bg-overlay backdrop-blur-[2px]" />
        <D.Content className="anim-pop fixed left-1/2 top-[14vh] z-50 w-[min(92vw,600px)] -translate-x-1/2 overflow-hidden rounded-2xl border border-line bg-surface shadow-float outline-none">
          <D.Title className="sr-only">Busca global</D.Title>
          <D.Description className="sr-only">Digite para buscar módulos e ações</D.Description>
          <Command label="Busca global" loop>
            <div className="flex items-center gap-3 border-b border-line px-4">
              <Search className="size-[18px] text-text-2" aria-hidden />
              <Command.Input
                autoFocus
                placeholder="Buscar módulos e ações"
                className="h-14 flex-1 bg-transparent text-[16px] text-text outline-none placeholder:text-text-2"
              />
            </div>
            <Command.List className="max-h-[52vh] overflow-y-auto p-2">
              <Command.Empty className="px-3 py-8 text-center text-[14px] text-text-2">Nada encontrado.</Command.Empty>
              <Command.Group heading="Ir para" className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:text-[12px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-text-2">
                {MODULES.map((m) => {
                  const Icon = m.icon;
                  return (
                    <Command.Item key={m.key} value={m.label} onSelect={() => go(moduleHref(office.slug, m))} className={item}>
                      <Icon strokeWidth={1.7} />
                      <span className="flex-1">{m.label}</span>
                      {!isAvailable(m) ? <span className="text-[12px] opacity-70">Etapa {m.stage}</span> : null}
                    </Command.Item>
                  );
                })}
              </Command.Group>
              <Command.Group heading="Aparência" className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:text-[12px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-text-2">
                <Command.Item value="Modo claro" onSelect={() => { setMode("light"); onOpenChange(false); }} className={item}><Sun />Modo claro</Command.Item>
                <Command.Item value="Modo escuro" onSelect={() => { setMode("dark"); onOpenChange(false); }} className={item}><Moon />Modo escuro</Command.Item>
                <Command.Item value="Aparência automática" onSelect={() => { setMode("system"); onOpenChange(false); }} className={item}><Monitor />Automático (igual ao sistema)</Command.Item>
              </Command.Group>
              {offices.length > 1 ? (
                <Command.Group heading="Escritórios" className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:text-[12px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-text-2">
                  {offices.filter((o) => o.slug !== office.slug).map((o) => (
                    <Command.Item key={o.slug} value={`Escritório ${o.name}`} onSelect={() => go(`/${o.slug}`)} className={item}>
                      <Building2 strokeWidth={1.7} />Abrir {o.name}
                    </Command.Item>
                  ))}
                </Command.Group>
              ) : null}
            </Command.List>
          </Command>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
