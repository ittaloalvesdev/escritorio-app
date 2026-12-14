import Link from "next/link";
import { ChevronLeft } from "lucide-react";

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="flex w-fit items-center gap-0.5 text-[14px] text-accent-text hover:underline">
      <ChevronLeft className="size-4" aria-hidden />
      {label}
    </Link>
  );
}
