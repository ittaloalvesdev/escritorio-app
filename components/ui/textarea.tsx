import { useId } from "react";
import { cn } from "@/lib/utils/cn";

export function TextareaField({ label, error, hint, className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; error?: string; hint?: string }) {
  const id = useId();
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-[13px] font-medium">{label}</label>
      <textarea
        id={id}
        aria-invalid={!!error || undefined}
        className="min-h-24 w-full resize-y rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2.5 text-[15px] leading-relaxed text-text outline-none transition-[border-color,box-shadow] placeholder:text-text-2/80 focus:border-accent focus:ring-4 focus:ring-accent/15 aria-[invalid=true]:border-critical"
        {...props}
      />
      {error ? <p className="text-[12px] text-critical">{error}</p> : hint ? <p className="text-[12px] text-text-2">{hint}</p> : null}
    </div>
  );
}
