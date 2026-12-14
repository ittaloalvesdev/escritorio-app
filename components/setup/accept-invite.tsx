"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { acceptInvitation } from "@/modules/office/actions";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/auth/form-bits";

export function AcceptInviteButton({ token }: { token: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  return (
    <div className="flex flex-col gap-3">
      <FormError message={error} />
      <Button
        size="lg"
        className="w-full"
        loading={busy}
        onClick={async () => {
          setBusy(true);
          const r = await acceptInvitation(token);
          if (r.ok && r.data) {
            router.replace(`/${r.data.slug}`);
            router.refresh();
          } else {
            setBusy(false);
            setError(r.ok ? undefined : r.error);
          }
        }}
      >
        Aceitar convite
      </Button>
    </div>
  );
}
