import { forwardRef, useId } from "react";
import { cn } from "@/lib/utils/cn";

type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input({ className, ...props }, ref) {
  return (
    <input
      ref={ref}
      className={cn(
        "h-10 w-full rounded-[var(--radius-control)] border border-line bg-surface px-3 text-[15px] text-text placeholder:text-text-2/80",
        "transition-[border-color,box-shadow] duration-150 outline-none",
        "focus:border-accent focus:ring-4 focus:ring-accent/15",
        "aria-[invalid=true]:border-critical aria-[invalid=true]:focus:ring-critical/15",
        className,
      )}
      {...props}
    />
  );
});

type FieldProps = InputProps & { label: string; hint?: string; error?: string; inputClassName?: string };

/** Campo com rótulo, dica e mensagem de erro ligados por id (acessível). */
export function Field({ label, hint, error, id, className, inputClassName, ...props }: FieldProps) {
  const auto = useId();
  const inputId = id ?? auto;
  const descId = `${inputId}-desc`;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={inputId} className="text-[13px] font-medium text-text">
        {label}
      </label>
      <Input id={inputId} className={inputClassName} aria-invalid={!!error || undefined} aria-describedby={hint || error ? descId : undefined} {...props} />
      {error ? (
        <p id={descId} className="text-[12px] text-critical">{error}</p>
      ) : hint ? (
        <p id={descId} className="text-[12px] text-text-2">{hint}</p>
      ) : null}
    </div>
  );
}
