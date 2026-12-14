import type { Metadata } from "next";
import Link from "next/link";
import { ProductBrand } from "@/components/brand";
import { createClient } from "@/lib/supabase/server";
import { AcceptPartnerForm } from "@/components/partners/partner-client";

export const metadata: Metadata = { title: "Convite de parceria", robots: { index: false } };

type Inv = { office_name: string; office_city: string | null; inviter_name: string | null; email: string; note: string | null; expired: boolean; used: boolean };

export default async function PartnerInvite({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const next = `/parceria/${token}`;
  const valid = /^[a-f0-9]{64}$/.test(token);
  const { data } = valid ? await supabase.rpc("get_partnership_invite", { p_token: token }) : { data: null };
  const inv = (data as Inv[] | null)?.[0];

  let body: React.ReactNode;
  if (!inv) body = <p className="mt-2 text-[15px] text-text-2">Este convite não existe. Confira o link recebido.</p>;
  else if (inv.used) body = <p className="mt-2 text-[15px] text-text-2">Este convite já foi usado.</p>;
  else if (inv.expired) body = <p className="mt-2 text-[15px] text-text-2">Este convite expirou. Peça um novo a quem convidou você.</p>;
  else if (!auth.user) {
    body = (
      <>
        <p className="mt-2 text-[15px] text-text-2">Entre ou crie sua conta com o e-mail <strong className="text-text">{inv.email}</strong> para aceitar.</p>
        <div className="mt-8 flex flex-col gap-3">
          <Link href={`/criar-conta?proximo=${encodeURIComponent(next)}`} className="inline-flex h-11 items-center justify-center rounded-[var(--radius-control)] bg-accent text-[15px] font-medium text-on-accent">Criar conta</Link>
          <Link href={`/entrar?proximo=${encodeURIComponent(next)}`} className="inline-flex h-11 items-center justify-center rounded-[var(--radius-control)] bg-field text-[15px] font-medium">Já tenho conta</Link>
        </div>
      </>
    );
  } else if (inv.email !== auth.user.email?.toLowerCase()) {
    body = <p className="mt-2 text-[15px] text-text-2">Este convite foi enviado para {inv.email}. Entre com esse e-mail para aceitar.</p>;
  } else {
    const { data: mine } = await supabase.from("office_members").select("role, offices!inner(id, name)").eq("user_id", auth.user.id).eq("active", true).in("role", ["titular", "administrador", "advogado"]);
    const offices = (mine ?? []).map((m) => m.offices as unknown as { id: string; name: string });
    body = offices.length ? (
      <div className="mt-8"><AcceptPartnerForm token={token} offices={offices} /></div>
    ) : (
      <div className="mt-6 flex flex-col gap-3">
        <p className="text-[15px] text-text-2">Para aceitar, você precisa de um escritório no Nosso Jurídico. É rápido: crie o seu e depois abra este link de novo.</p>
        <Link href="/onboarding?novo=1" className="inline-flex h-11 items-center justify-center rounded-[var(--radius-control)] bg-accent text-[15px] font-medium text-on-accent">Criar meu escritório</Link>
      </div>
    );
  }

  return (
    <div data-office="padrao" className="flex min-h-dvh flex-col bg-bg text-text">
      <main className="anim-page mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center px-6 py-12">
        <div className="mb-8"><ProductBrand /></div>
        <h1 className="text-[28px] font-semibold tracking-[-0.02em]">{inv ? `Parceria com ${inv.office_name}` : "Convite de parceria"}</h1>
        {inv && !inv.used && !inv.expired ? (
          <p className="mt-2 text-[15px] text-text-2">
            {inv.inviter_name ? `${inv.inviter_name} convidou você` : "Você foi convidado(a)"} para uma parceria{inv.office_city ? ` (${inv.office_city})` : ""}. Vocês poderão compartilhar processos escolhidos, um a um, e conversar sobre eles. Nenhum dos escritórios vê os clientes, o financeiro ou os demais processos do outro.
          </p>
        ) : null}
        {inv?.note && !inv.used && !inv.expired ? <p className="mt-4 rounded-[12px] bg-field px-4 py-3 text-[14px] italic">“{inv.note}”</p> : null}
        {body}
      </main>
    </div>
  );
}
