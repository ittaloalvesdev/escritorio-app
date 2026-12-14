"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { toast } from "@/components/feedback/toaster";

/** Botão de excluir com confirmação; redireciona depois, se pedido. */
export function DeleteButton({
  action,
  id,
  title,
  description,
  success,
  redirectTo,
  label = "Excluir",
  size = "md",
}: {
  action: (input: { id: string }) => Promise<{ ok: boolean; error?: string }>;
  id: string;
  title: string;
  description: string;
  success: string;
  redirectTo?: string;
  label?: string;
  size?: "sm" | "md";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" size={size} onClick={() => setOpen(true)} className="text-critical hover:text-critical">
        <Trash2 />{label}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={title}
        description={description}
        confirmLabel="Excluir"
        destructive
        onConfirm={async () => {
          const r = await action({ id });
          if (!r.ok) {
            toast.error(r.error ?? "Não foi possível excluir.");
            return;
          }
          toast.success(success);
          if (redirectTo) router.replace(redirectTo);
          router.refresh();
        }}
      />
    </>
  );
}
