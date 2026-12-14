"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme, type ThemeMode } from "@/components/theme/theme-provider";
import { Segmented } from "@/components/ui/segmented";
import { toast } from "@/components/feedback/toaster";

const LABEL: Record<ThemeMode, string> = { light: "claro", dark: "escuro", system: "automático" };

export function AppearanceSettings() {
  const { mode, setMode } = useTheme();
  return (
    <Segmented<ThemeMode>
      label="Aparência"
      value={mode}
      onChange={(v) => {
        setMode(v);
        toast.success(`Aparência: ${LABEL[v]}`);
      }}
      options={[
        { value: "light", label: "Claro", icon: <Sun /> },
        { value: "dark", label: "Escuro", icon: <Moon /> },
        { value: "system", label: "Automático", icon: <Monitor /> },
      ]}
    />
  );
}
