"use client";

import { createContext, useContext, useEffect } from "react";
import type { Me, Office, OfficeLink } from "@/lib/tenant/offices";
import type { Alert } from "@/lib/data/alerts";
import type { Person } from "@/lib/data/people";

type Ctx = { office: Office; me: Me; offices: OfficeLink[]; alerts: Alert[]; people: Person[]; unread: number; isAdmin: boolean };
const OfficeContext = createContext<Ctx | null>(null);

export function OfficeProvider({ value, children }: { value: Ctx; children: React.ReactNode }) {
  // Leva o tema do escritório também ao <html>, para menus e diálogos
  // (que abrem fora do contêiner) usarem as mesmas cores.
  useEffect(() => {
    const el = document.documentElement;
    el.dataset.office = value.office.theme;
    return () => {
      delete el.dataset.office;
    };
  }, [value.office.theme]);
  return <OfficeContext.Provider value={value}>{children}</OfficeContext.Provider>;
}

function useCtx() {
  const c = useContext(OfficeContext);
  if (!c) throw new Error("Precisa estar dentro de OfficeProvider");
  return c;
}

export const useOffice = () => useCtx().office;
export const useMe = () => useCtx().me;
export const useMyOffices = () => useCtx().offices;
export const useAlerts = () => useCtx().alerts;
export const usePeople = () => useCtx().people;
export const useUnread = () => useCtx().unread;
export function usePerson(id: string | null | undefined) {
  const people = useCtx().people;
  return id ? people.find((p) => p.id === id) ?? null : null;
}
export const useIsAdmin = () => useCtx().isAdmin;
