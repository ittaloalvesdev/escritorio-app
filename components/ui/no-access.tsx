import { Lock } from "lucide-react";
import { EmptyState } from "@/components/feedback/empty-state";

export function NoAccess({ what }: { what: string }) {
  return (
    <div className="mx-auto max-w-md py-24">
      <EmptyState icon={Lock} title="Sem acesso" description={`Seu papel no escritório não permite ver ${what}. Fale com o titular se precisar.`} />
    </div>
  );
}
