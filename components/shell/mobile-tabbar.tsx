"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import * as D from "@radix-ui/react-dialog";
import { Ellipsis } from "lucide-react";
import { MODULES, isAvailable, moduleHref, type ModuleDef } from "@/lib/navigation/modules";
import { cn } from "@/lib/utils/cn";
import { useOffice } from "./office-context";

/** Navegação de celular e tablet: abas fixas embaixo, como no iOS. */
export function MobileTabBar() {
  const office = useOffice();
  const pathname = usePathname();
  const [more, setMore] = useState(false);
  const tabs = MODULES.filter((m) => m.mobileTab);
  const isActive = (m: ModuleDef) => {
    const href = moduleHref(office.slug, m);
    return m.href ? pathname.startsWith(href) : pathname === href;
  };
  const moreActive = !tabs.some(isActive);

  return (
    <>
      <nav
        aria-label="Navegação principal"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bar pb-[env(safe-area-inset-bottom)] backdrop-blur-xl backdrop-saturate-150 lg:hidden"
      >
        <ul className="mx-auto grid h-[58px] max-w-xl grid-cols-5">
          {tabs.map((m) => {
            const Icon = m.icon;
            const on = isActive(m);
            return (
              <li key={m.key}>
                <Link
                  href={moduleHref(office.slug, m)}
                  aria-current={on ? "page" : undefined}
                  className={cn("flex h-full flex-col items-center justify-center gap-1 text-[10.5px] font-medium", on ? "text-accent-text" : "text-text-2")}
                >
                  <Icon className="size-[22px]" strokeWidth={on ? 2 : 1.6} aria-hidden />
                  {m.label}
                </Link>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              onClick={() => setMore(true)}
              className={cn("flex h-full w-full flex-col items-center justify-center gap-1 text-[10.5px] font-medium", moreActive ? "text-accent-text" : "text-text-2")}
            >
              <Ellipsis className="size-[22px]" strokeWidth={1.6} aria-hidden />
              Mais
            </button>
          </li>
        </ul>
      </nav>

      <D.Root open={more} onOpenChange={setMore}>
        <D.Portal>
          <D.Overlay className="anim-fade fixed inset-0 z-50 bg-overlay lg:hidden" />
          <D.Content className="anim-page fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto rounded-t-[22px] border-t border-line bg-surface px-4 pb-[calc(env(safe-area-inset-bottom)+16px)] pt-2 outline-none lg:hidden">
            <div className="mx-auto mb-3 mt-1 h-1.5 w-10 rounded-full bg-line" aria-hidden />
            <D.Title className="px-2 pb-2 text-[17px] font-semibold">Todos os módulos</D.Title>
            <D.Description className="sr-only">Escolha um módulo para abrir</D.Description>
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {MODULES.map((m) => {
                const Icon = m.icon;
                return (
                  <li key={m.key}>
                    <Link
                      href={moduleHref(office.slug, m)}
                      onClick={() => setMore(false)}
                      className={cn(
                        "flex h-[88px] flex-col items-center justify-center gap-2 rounded-2xl bg-surface-2 text-center text-[12.5px] font-medium",
                        isAvailable(m) ? "text-text" : "text-text-2",
                      )}
                    >
                      <Icon className="size-6" strokeWidth={1.6} aria-hidden />
                      <span className="leading-tight">{m.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </D.Content>
        </D.Portal>
      </D.Root>
    </>
  );
}
