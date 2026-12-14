"use client";

import { Command } from "cmdk";
import * as D from "@radix-ui/react-dialog";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, FileText, Loader2, Monitor, Moon, Scale, Search, Sun, User } from "lucide-react";
import { searchOffice, type SearchHit } from "@/modules/search/actions";
import { formatCNJ } from "@/lib/utils/format";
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

  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  // Busca nos dados do escritório com uma pequena espera entre as teclas.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setHits([]);
      return;
    }
    setLoading(true);
    let alive = true;
    const t = setTimeout(async () => {
      const r = await searchOffice(office.id, q).catch(() => []);
      if (alive) {
        setHits(r);
        setLoading(false);
      }
    }, 200);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [query, office.id]);

  const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const matches = (label: string) => !query.trim() || norm(label).includes(norm(query.trim()));
  const hitHref = (h: SearchHit) =>
    h.kind === "cliente" ? `/${office.slug}/clientes/${h.id}` : h.kind === "processo" ? `/${office.slug}/processos/${h.id}` : `/${office.slug}/documentos?q=${encodeURIComponent(h.title)}`;
  const HIT_ICON = { cliente: User, processo: Scale, documento: FileText } as const;
  const HIT_GROUP = { cliente: "Clientes", processo: "Processos", documento: "Documentos" } as const;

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
          <Command label="Busca global" loop shouldFilter={false}>
            <div className="flex items-center gap-3 border-b border-line px-4">
              {loading ? <Loader2 className="size-[18px] animate-spin text-text-2" aria-hidden /> : <Search className="size-[18px] text-text-2" aria-hidden />}
              <Command.Input
                autoFocus
                value={query}
                onValueChange={setQuery}
                placeholder="Buscar clientes, processos, documentos e módulos"
                className="h-14 flex-1 bg-transparent text-[16px] text-text outline-none placeholder:text-text-2"
              />
            </div>
            <Command.List className="max-h-[52vh] overflow-y-auto p-2">
              <Command.Empty className="px-3 py-8 text-center text-[14px] text-text-2">{loading ? "Buscando…" : "Nada encontrado."}</Command.Empty>
              {(["cliente", "processo", "documento"] as const).map((kind) => {
                const list = hits.filter((h) => h.kind === kind);
                if (!list.length) return null;
                const Icon = HIT_ICON[kind];
                return (
                  <Command.Group key={kind} heading={HIT_GROUP[kind]} className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:text-[12px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-text-2">
                    {list.map((h) => (
                      <Command.Item key={h.id} value={`${kind}-${h.id}`} onSelect={() => go(hitHref(h))} className={item}>
                        <Icon strokeWidth={1.7} />
                        <span className="min-w-0 flex-1 truncate">{h.title}</span>
                        {h.subtitle ? <span className="max-w-[40%] truncate text-[12px] opacity-70">{/^\d{20}$/.test(h.subtitle) ? formatCNJ(h.subtitle) : h.subtitle}</span> : null}
                      </Command.Item>
                    ))}
                  </Command.Group>
                );
              })}
              {MODULES.some((m) => matches(m.label)) ? (
              <Command.Group heading="Ir para" className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:text-[12px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-text-2">
                {MODULES.filter((m) => matches(m.label)).map((m) => {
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
              ) : null}
              {["Modo claro", "Modo escuro", "Aparência automática"].some(matches) ? (
              <Command.Group heading="Aparência" className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:text-[12px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-text-2">
                {matches("Modo claro") ? <Command.Item value="Modo claro" onSelect={() => { setMode("light"); onOpenChange(false); }} className={item}><Sun />Modo claro</Command.Item> : null}
                {matches("Modo escuro") ? <Command.Item value="Modo escuro" onSelect={() => { setMode("dark"); onOpenChange(false); }} className={item}><Moon />Modo escuro</Command.Item> : null}
                {matches("Aparência automática") ? <Command.Item value="Aparência automática" onSelect={() => { setMode("system"); onOpenChange(false); }} className={item}><Monitor />Automático (igual ao sistema)</Command.Item> : null}
              </Command.Group>
              ) : null}
              {offices.length > 1 ? (
                <Command.Group heading="Escritórios" className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:text-[12px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-text-2">
                  {offices.filter((o) => o.slug !== office.slug && matches(`Escritório ${o.name}`)).map((o) => (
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
