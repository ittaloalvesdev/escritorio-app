import type { Metadata } from "next";
import Link from "next/link";
import { Scale } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { ROLE_LABEL, type OfficeRole } from "@/lib/supabase/types";
import { AcceptInviteButton } from "@/components/setup/accept-invite";

export const metadata: Metadata = { title: "Convite", robots: { index: false } };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const next = `/convite/${token}`;

  let body: React.ReactNode;
  if (!auth.user) {
    body = (
      <>
        <h1 className="text-[28px] font-semibold tracking-[-0.02em]">Você recebeu um convite</h1>
        <p className="mt-2 text-[15px] text-text-2">Entre ou crie sua conta com o e-mail que recebeu o convite para ver de qual escritório ele é.</p>
        <div className="mt-8 flex flex-col gap-3">
          <Link href={`/criar-conta?proximo=${encodeURIComponent(next)}`} className="inline-flex h-11 items-center justify-center rounded-[var(--radius-control)] bg-accent text-[15px] font-medium text-on-accent">Criar conta</Link>
          <Link href={`/entrar?proximo=${encodeURIComponent(next)}`} className="inline-flex h-11 items-center justify-center rounded-[var(--radius-control)] bg-field text-[15px] font-medium">Já tenho conta</Link>
        </div>
      </>
    );
  } else {
    const valid = /^[a-f0-9]{64}$/.test(token);
    const { data } = valid ? await supabase.rpc("get_invitation", { p_token: token }) : { data: null };
    const inv = (data as { office_name: string; role: OfficeRole; email: string; expired: boolean; accepted: boolean }[] | null)?.[0];
    const problem = !inv
      ? "Este convite não existe. Confira o link recebido."
      : inv.accepted
        ? "Este convite já foi usado."
        : inv.expired
          ? "Este convite expirou. Peça um novo a quem convidou você."
          : inv.email !== auth.user.email?.toLowerCase()
            ? `Este convite foi enviado para ${inv.email}. Entre com esse e-mail para aceitar.`
            : null;
    body = (
      <>
        <h1 className="text-[28px] font-semibold tracking-[-0.02em]">{inv && !problem ? inv.office_name : "Convite"}</h1>
        {problem ? (
          <p className="mt-2 text-[15px] text-text-2">{problem}</p>
        ) : (
          <>
            <p className="mt-2 text-[15px] text-text-2">
              Você foi convidado(a) como <strong className="text-text">{ROLE_LABEL[inv!.role].toLowerCase()}</strong>.
            </p>
            <div className="mt-8"><AcceptInviteButton token={token} /></div>
          </>
        )}
        <Link href="/" className="mt-6 inline-block text-[14px] text-accent-text hover:underline">Ir para o início</Link>
      </>
    );
  }

  return (
    <div data-office="padrao" className="flex min-h-dvh flex-col bg-bg text-text">
      <main className="anim-page mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center px-6 py-12">
        <div className="mb-8 flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-[10px] bg-text text-bg"><Scale className="size-[18px]" strokeWidth={1.8} aria-hidden /></span>
          <span className="text-[17px] font-semibold">Escritório</span>
        </div>
        {body}
      </main>
    </div>
  );
}
