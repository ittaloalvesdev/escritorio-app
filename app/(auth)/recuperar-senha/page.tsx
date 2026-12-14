import type { Metadata } from "next";
import { RequestResetForm } from "@/components/auth/reset-forms";

export const metadata: Metadata = { title: "Recuperar senha" };

export default function Page() {
  return (
    <>
      <h1 className="text-[28px] font-semibold tracking-[-0.02em]">Recuperar senha</h1>
      <p className="mb-7 mt-1.5 text-[15px] text-text-2">Enviaremos um link para você criar uma nova senha.</p>
      <RequestResetForm />
    </>
  );
}
