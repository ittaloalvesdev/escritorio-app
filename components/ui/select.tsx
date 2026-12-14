import { ChevronDown } from "lucide-react";
import { useId } from "react";
import { cn } from "@/lib/utils/cn";

/** Lista de opções nativa (melhor no celular), com o visual dos campos. */
export function SelectField({
  label,
  error,
  hint,
  options,
  placeholder,
  className,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  error?: string;
  hint?: string;
  options: { value: string; label: string }[];
  placeholder?: string;
}) {
  const id = useId();
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-[13px] font-medium">{label}</label>
      <div className="relative">
        <select
          id={id}
          aria-invalid={!!error || undefined}
          aria-describedby={error || hint ? `${id}-d` : undefined}
          className="h-10 w-full appearance-none rounded-[var(--radius-control)] border border-line bg-surface pl-3 pr-9 text-[15px] text-text outline-none transition-[border-color,box-shadow] focus:border-accent focus:ring-4 focus:ring-accent/15 aria-[invalid=true]:border-critical"
          {...props}
        >
          {placeholder ? <option value="">{placeholder}</option> : null}
          {options.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-text-2" aria-hidden />
      </div>
      {error ? <p id={`${id}-d`} className="text-[12px] text-critical">{error}</p> : hint ? <p id={`${id}-d`} className="text-[12px] text-text-2">{hint}</p> : null}
    </div>
  );
}
