"use client";

import { Toaster as Sonner } from "sonner";
import { useTheme } from "@/components/theme/theme-provider";

export { toast } from "sonner";

/** Notificações discretas no canto, com as cores do escritório. */
export function Toaster() {
  const { resolved } = useTheme();
  return (
    <Sonner
      theme={resolved}
      position="bottom-right"
      gap={8}
      toastOptions={{
        style: {
          background: "var(--surface)",
          color: "var(--text)",
          border: "1px solid var(--line)",
          borderRadius: 12,
          boxShadow: "var(--shadow)",
          fontFamily: "var(--font-ui)",
          fontSize: 14,
        },
      }}
    />
  );
}
