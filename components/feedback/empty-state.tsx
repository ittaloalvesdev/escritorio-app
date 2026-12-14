import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils/cn";

/** Estado vazio: diz o que vai aparecer ali e qual o próximo passo. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-10 text-center", className)}>
      <span className="grid size-12 place-items-center rounded-2xl bg-accent-soft text-accent-text">
        <Icon className="size-[22px]" strokeWidth={1.6} aria-hidden />
      </span>
      <p className="mt-4 text-[15px] font-semibold">{title}</p>
      <p className="mt-1 max-w-sm text-[13px] leading-relaxed text-text-2">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
