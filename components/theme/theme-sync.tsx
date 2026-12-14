"use client";

import { useEffect } from "react";
import { useTheme, type ThemeMode } from "./theme-provider";

/** Ao entrar, aplica a aparência salva na conta (vale em qualquer aparelho). */
export function ThemeSync({ mode }: { mode: ThemeMode }) {
  const { syncMode } = useTheme();
  useEffect(() => {
    syncMode(mode);
  }, [mode, syncMode]);
  return null;
}
