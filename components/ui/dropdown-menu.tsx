"use client";

import * as D from "@radix-ui/react-dropdown-menu";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export const DropdownMenu = D.Root;
export const DropdownMenuTrigger = D.Trigger;
export const DropdownMenuGroup = D.Group;
export const DropdownMenuRadioGroup = D.RadioGroup;

export function DropdownMenuContent({ className, align = "end", ...props }: D.DropdownMenuContentProps) {
  return (
    <D.Portal>
      <D.Content
        align={align}
        sideOffset={8}
        className={cn(
          "anim-pop z-50 min-w-56 rounded-xl border border-line bg-surface p-1.5 text-text shadow-float",
          className,
        )}
        {...props}
      />
    </D.Portal>
  );
}

const itemBase =
  "relative flex h-9 cursor-default select-none items-center gap-2.5 rounded-lg px-2.5 text-[14px] outline-none data-[highlighted]:bg-accent data-[highlighted]:text-on-accent data-[disabled]:opacity-45 [&_svg]:size-4 [&_svg]:shrink-0";

export function DropdownMenuItem({ className, ...props }: D.DropdownMenuItemProps) {
  return <D.Item className={cn(itemBase, className)} {...props} />;
}

export function DropdownMenuRadioItem({ className, children, ...props }: D.DropdownMenuRadioItemProps) {
  return (
    <D.RadioItem className={cn(itemBase, "pl-8", className)} {...props}>
      <D.ItemIndicator className="absolute left-2.5 inline-flex">
        <Check />
      </D.ItemIndicator>
      {children}
    </D.RadioItem>
  );
}

export function DropdownMenuLabel({ className, ...props }: D.DropdownMenuLabelProps) {
  return <D.Label className={cn("px-2.5 pb-1 pt-2 text-[12px] font-medium text-text-2", className)} {...props} />;
}

export function DropdownMenuSeparator({ className, ...props }: D.DropdownMenuSeparatorProps) {
  return <D.Separator className={cn("-mx-1.5 my-1.5 h-px bg-line", className)} {...props} />;
}
