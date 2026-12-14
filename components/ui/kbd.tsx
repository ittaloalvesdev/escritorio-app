import { cn } from "@/lib/utils/cn";

export function Kbd({ className, ...props }: React.HTMLAttributes<HTMLElement>) {
  return (
    <kbd
      className={cn("inline-flex h-5 items-center rounded-[5px] border border-line px-1.5 font-sans text-[11px] font-medium text-text-2", className)}
      {...props}
    />
  );
}
