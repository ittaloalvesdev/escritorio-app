import { Skeleton } from "@/components/feedback/skeleton";

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 py-8 sm:px-6 lg:px-10 lg:py-10" aria-busy aria-label="Carregando">
      <Skeleton className="h-4 w-48" />
      <Skeleton className="mt-3 h-9 w-72" />
      <Skeleton className="mt-8 h-[124px] w-full rounded-[var(--radius-card)]" />
      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <Skeleton className="h-72 rounded-[var(--radius-card)]" />
        <Skeleton className="h-72 rounded-[var(--radius-card)]" />
      </div>
    </div>
  );
}
