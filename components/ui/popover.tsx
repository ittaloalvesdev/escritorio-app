"use client";

import * as P from "@radix-ui/react-popover";
import { cn } from "@/lib/utils/cn";

export const Popover = P.Root;
export const PopoverTrigger = P.Trigger;

export function PopoverContent({ className, align = "end", ...props }: P.PopoverContentProps) {
  return (
    <P.Portal>
      <P.Content
        align={align}
        sideOffset={8}
        className={cn("anim-pop z-50 w-80 rounded-xl border border-line bg-surface p-4 text-text shadow-float outline-none", className)}
        {...props}
      />
    </P.Portal>
  );
}
