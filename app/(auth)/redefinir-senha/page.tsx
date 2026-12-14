import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { NewPasswordForm } from "@/components/auth/reset-forms";

export const metadata: Metadata = { title: "Nova senha" };

export default async function Page() {
  if (!(await getUser())) redirect("/recuperar-senha");
  return (
    <>
      <h1 className="text-[28px] font-semibold tracking-[-0.02em]">Nova senha</h1>
      <p className="mb-7 mt-1.5 text-[15px] text-text-2">Escolha a senha que vai usar daqui em diante.</p>
      <NewPasswordForm />
    </>
  );
}
