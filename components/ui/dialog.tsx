"use client";

import * as D from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;

export function DialogContent({
  className,
  children,
  title,
  description,
  hideClose,
  ...props
}: D.DialogContentProps & { title: string; description?: string; hideClose?: boolean }) {
  return (
    <D.Portal>
      <D.Overlay className="anim-fade fixed inset-0 z-50 bg-overlay backdrop-blur-[2px]" />
      <D.Content
        className={cn(
          "anim-pop fixed left-1/2 top-1/2 z-50 w-[min(92vw,440px)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-line bg-surface p-6 text-text shadow-float outline-none",
          className,
        )}
        {...props}
      >
        <D.Title className="text-[17px] font-semibold">{title}</D.Title>
        {description ? <D.Description className="mt-1.5 text-[14px] leading-relaxed text-text-2">{description}</D.Description> : <D.Description className="sr-only">{title}</D.Description>}
        <div className="mt-5">{children}</div>
        {hideClose ? null : (
          <D.Close aria-label="Fechar" className="absolute right-3 top-3 grid size-8 place-items-center rounded-full text-text-2 hover:bg-field">
            <X className="size-4" />
          </D.Close>
        )}
      </D.Content>
    </D.Portal>
  );
}
