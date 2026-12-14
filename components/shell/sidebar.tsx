"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { GROUP_LABELS, MODULES, isAvailable, moduleHref, type ModuleDef } from "@/lib/navigation/modules";
import { cn } from "@/lib/utils/cn";
import { Tooltip } from "@/components/ui/tooltip";
import { OfficeLockup } from "./office-brand";
import { useOffice, useUnread } from "./office-context";

const GROUPS: ModuleDef["group"][] = ["principal", "rotina", "gestao", "mais"];

export function Sidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const office = useOffice();
  const pathname = usePathname();

  return (
    <aside
      aria-label="Navegação principal"
      className={cn(
        "sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line bg-sidebar transition-[width] duration-300 ease-[var(--ease-apple)] lg:flex",
        collapsed ? "w-[72px]" : "w-[256px]",
      )}
    >
      <div className={cn("flex h-16 items-center gap-3 px-5", collapsed && "justify-center px-0")}>
        <Link href={`/${office.slug}`} className="flex min-w-0 items-center gap-3 rounded-lg" aria-label={`${office.name}: visão geral`}>
          <OfficeLockup office={office} collapsed={collapsed} />
        </Link>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pb-4 pt-2">
        {GROUPS.map((g) => (
          <div key={g} className="mb-5 flex flex-col gap-0.5">
            {GROUP_LABELS[g] && !collapsed ? (
              <span className="px-3 pb-1.5 text-[11px] font-semibold tracking-[0.04em] text-text-2">{GROUP_LABELS[g]}</span>
            ) : null}
            {MODULES.filter((m) => m.group === g).map((m) => (
              <NavItem key={m.key} m={m} collapsed={collapsed} pathname={pathname} officeSlug={office.slug} />
            ))}
          </div>
        ))}
      </nav>

      <div className={cn("border-t border-line p-3", collapsed && "flex justify-center")}>
        <Tooltip label={collapsed ? "Expandir barra lateral" : "Recolher barra lateral"} side="right">
          <button
            type="button"
            onClick={onToggle}
            aria-label={collapsed ? "Expandir barra lateral" : "Recolher barra lateral"}
            className="flex h-9 items-center gap-2.5 rounded-lg px-3 text-[13px] text-text-2 hover:bg-field hover:text-text"
          >
            {collapsed ? <PanelLeftOpen className="size-[18px]" /> : <PanelLeftClose className="size-[18px]" />}
            {collapsed ? null : <span>Recolher</span>}
          </button>
        </Tooltip>
      </div>
    </aside>
  );
}

function NavItem({ m, collapsed, pathname, officeSlug }: { m: ModuleDef; collapsed: boolean; pathname: string; officeSlug: string }) {
  const href = moduleHref(officeSlug, m);
  const active = m.href ? pathname === href || pathname.startsWith(href + "/") : pathname === href;
  const available = isAvailable(m);
  const Icon = m.icon;
  const unread = useUnread();
  const badge = m.key === "conversa" && unread > 0 && !(m.href && pathname.startsWith(moduleHref(officeSlug, m))) ? unread : 0;

  const inner = (
    <>
      <Icon className="size-[18px] shrink-0" strokeWidth={1.7} aria-hidden />
      {collapsed ? <span className="sr-only">{m.label}</span> : <span className="truncate">{m.label}</span>}
      {badge ? <span className={cn("grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1.5 text-[11px] font-semibold text-on-accent", collapsed ? "absolute right-1.5 top-0.5 h-4 min-w-4 text-[10px]" : "ml-auto")}>{badge}</span> : null}
      {!available && !collapsed ? (
        <span className="ml-auto rounded-full border border-line px-1.5 text-[10px] font-medium text-text-2">Etapa {m.stage}</span>
      ) : null}
    </>
  );

  const cls = cn(
    "relative flex h-9 items-center gap-3 rounded-lg px-3 text-[14px] transition-colors duration-150",
    collapsed && "justify-center px-0",
    active ? "bg-accent-soft font-semibold text-accent-text" : "text-text hover:bg-field",
    !available && !active && "text-text-2",
  );

  const link = (
    <Link href={href} aria-current={active ? "page" : undefined} className={cls}>
      {inner}
    </Link>
  );

  if (collapsed) return <Tooltip label={available ? m.label : `${m.label} · chega na Etapa ${m.stage}`} side="right">{link}</Tooltip>;
  return link;
}
