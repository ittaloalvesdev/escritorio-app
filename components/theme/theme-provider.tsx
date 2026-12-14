"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { THEME_STORAGE_KEY } from "./theme-script";
import { saveThemeMode } from "@/modules/account/actions";

export type ThemeMode = "light" | "dark" | "system";

type Ctx = {
  mode: ThemeMode;
  resolved: "light" | "dark";
  /** Muda a aparência e salva na conta (quando conectado). */
  setMode: (m: ThemeMode) => void;
  /** Aplica a preferência que veio da conta, sem salvar de novo. */
  syncMode: (m: ThemeMode) => void;
};

const ThemeContext = createContext<Ctx | null>(null);

function resolve(mode: ThemeMode): "light" | "dark" {
  if (mode === "system") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return mode;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>("system");
  const [resolved, setResolved] = useState<"light" | "dark">("light");

  useEffect(() => {
    const saved = (localStorage.getItem(THEME_STORAGE_KEY) as ThemeMode | null) ?? "system";
    setModeState(saved);
    setResolved(resolve(saved));
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = resolved;
  }, [resolved]);

  useEffect(() => {
    if (mode !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => setResolved(resolve("system"));
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [mode]);

  const syncMode = useCallback((m: ThemeMode) => {
    localStorage.setItem(THEME_STORAGE_KEY, m);
    setModeState(m);
    setResolved(resolve(m));
  }, []);

  const setMode = useCallback(
    (m: ThemeMode) => {
      syncMode(m);
      void saveThemeMode(m).catch(() => {});
    },
    [syncMode],
  );

  return <ThemeContext.Provider value={{ mode, resolved, setMode, syncMode }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme precisa estar dentro de ThemeProvider");
  return ctx;
}
