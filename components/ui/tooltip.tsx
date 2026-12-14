"use client";

import * as T from "@radix-ui/react-tooltip";

export const TooltipProvider = ({ children }: { children: React.ReactNode }) => (
  <T.Provider delayDuration={400} skipDelayDuration={200}>{children}</T.Provider>
);

export function Tooltip({ label, side = "bottom", children }: { label: string; side?: T.TooltipContentProps["side"]; children: React.ReactNode }) {
  return (
    <T.Root>
      <T.Trigger asChild>{children}</T.Trigger>
      <T.Portal>
        <T.Content
          side={side}
          sideOffset={6}
          className="anim-fade z-50 rounded-md bg-text px-2 py-1 text-[12px] font-medium text-bg shadow-float"
        >
          {label}
        </T.Content>
      </T.Portal>
    </T.Root>
  );
}
