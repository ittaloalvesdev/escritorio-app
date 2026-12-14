"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { syncCaseDataJud, syncOfficeDataJud } from "@/modules/datajud/actions";
import { pullPublications } from "@/modules/djen/actions";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/feedback/toaster";

const plural = (n: number) => (n === 1 ? "1 andamento novo" : `${n} andamentos novos`);

export function SyncCaseButton({ caseId }: { caseId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button variant="secondary" size="sm" loading={busy} onClick={async () => {
      setBusy(true);
      const r = await syncCaseDataJud({ caseId }).catch(() => ({ ok: false as const, error: "Sem conexão." }));
      setBusy(false);
      if (!r.ok) return toast.error(("error" in r && r.error) || "Não foi possível buscar.");
      toast.success(r.data?.added ? plural(r.data.added) : "Nenhum andamento novo", { description: r.data?.status });
      router.refresh();
    }}>{busy ? null : <RefreshCw />}Buscar no DataJud</Button>
  );
}

export function SyncOfficeButton({ officeId }: { officeId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button variant="secondary" loading={busy} onClick={async () => {
      setBusy(true);
      const [r, pub] = await Promise.all([
        syncOfficeDataJud({ officeId }).catch(() => ({ ok: false as const, error: "Sem conexão." })),
        pullPublications({ officeId, days: 15 }).catch(() => null),
      ]);
      setBusy(false);
      if (pub?.ok && pub.data?.added) toast.success(`${pub.data.added} publicações novas do DJEN`);
      else if (pub?.ok && pub.data?.errors.length) toast.error(pub.data.errors[0]);
      if (!r.ok) return toast.error(("error" in r && r.error) || "Não foi possível atualizar.");
      const d = r.data!;
      if (!d.checked) return toast.info("Nenhum processo ativo com número CNJ para atualizar.");
      toast.success(`${d.checked} processos consultados: ${plural(d.added)}`, {
        description: [d.failed ? `${d.failed} com erro.` : "", d.remaining ? `Faltam ${d.remaining}; clique de novo para continuar.` : ""].filter(Boolean).join(" ") || undefined,
      });
      router.refresh();
    }}>{busy ? null : <RefreshCw />}Atualizar andamentos</Button>
  );
}
