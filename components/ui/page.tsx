import { cn } from "@/lib/utils/cn";
import { initials } from "@/lib/utils/br";

/** Cabeçalho de página: título grande, subtítulo e ações à direita. */
export function PageHeader({ title, subtitle, actions, back }: { title: React.ReactNode; subtitle?: React.ReactNode; actions?: React.ReactNode; back?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      {back}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.02em] sm:text-[32px]">{title}</h1>
          {subtitle ? <div className="mt-1 text-[14px] text-text-2">{subtitle}</div> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </div>
  );
}

export function PageBody({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("anim-page mx-auto flex w-full max-w-[1240px] flex-col gap-6 px-4 py-8 sm:px-6 lg:px-10 lg:py-10", className)}>{children}</div>;
}

export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return <section className={cn("rounded-[var(--radius-card)] border border-line bg-surface", className)}>{children}</section>;
}

export function Avatar({ name, size = 36, className, src }: { name: string; size?: number; className?: string; src?: string | null }) {
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt="" aria-hidden width={size} height={size} className={cn("shrink-0 rounded-full object-cover ring-1 ring-line", className)} style={{ width: size, height: size }} />
    );
  }
  return (
    <span
      aria-hidden
      className={cn("grid shrink-0 place-items-center rounded-full bg-accent-soft font-semibold text-accent-text", className)}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}
    >
      {initials(name)}
    </span>
  );
}

const TONES = {
  neutral: "bg-field text-text-2",
  accent: "bg-accent-soft text-accent-text",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  critical: "bg-critical-soft text-critical",
} as const;

export function Badge({ tone = "neutral", children }: { tone?: keyof typeof TONES; children: React.ReactNode }) {
  return <span className={cn("inline-flex h-6 items-center whitespace-nowrap rounded-full px-2.5 text-[12px] font-medium", TONES[tone])}>{children}</span>;
}

/** Par rótulo/valor para fichas (some quando o valor está vazio). */
export function Info({ label, value, className }: { label: string; value: React.ReactNode; className?: string }) {
  if (value == null || value === "") return null;
  return (
    <div className={cn("flex flex-col gap-0.5", className)}>
      <dt className="text-[12px] text-text-2">{label}</dt>
      <dd className="text-[15px] [overflow-wrap:anywhere]">{value}</dd>
    </div>
  );
}
