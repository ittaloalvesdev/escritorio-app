import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ProductBrand } from "@/components/brand";
import { CodeGenerator, GrantButton, RevokeButton, SuspendButton } from "@/components/admin/admin-client";

export const metadata: Metadata = { title: "Painel da plataforma", robots: { index: false } };

type Off = { id: string; name: string; slug: string; city: string | null; uf: string | null; created_at: string; suspended_at: string | null; titular_name: string | null; titular_email: string | null; members: number; clients: number; cases: number; last_activity: string | null };
type Usr = { id: string; full_name: string | null; email: string; created_at: string; last_sign_in_at: string | null; access_granted_at: string | null; code: string | null; offices: string | null; is_admin: boolean };
type Code = { id: string; code: string; max_uses: number; uses: number; expires_at: string | null; note: string | null; created_at: string; revoked_at: string | null };

const d = (s: string | null) => (s ? new Date(s).toLocaleDateString("pt-BR", { timeZone: "America/Fortaleza" }) : "—");
const dt = (s: string | null) => (s ? new Date(s).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Fortaleza" }) : "nunca");

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_platform_admin");
  if (!isAdmin) notFound();
  const tab = (await searchParams).aba ?? "escritorios";
  const [{ data: offices }, { data: users }, { data: codes }] = await Promise.all([supabase.rpc("admin_offices"), supabase.rpc("admin_users"), supabase.rpc("admin_codes")]);
  const O = (offices ?? []) as Off[], U = (users ?? []) as Usr[], C = (codes ?? []) as Code[];
  const now = Date.now();
  const stats = [
    ["Escritórios", O.length], ["Ativos (7 dias)", O.filter((o) => o.last_activity && now - new Date(o.last_activity).getTime() < 7 * 864e5).length],
    ["Usuários", U.length], ["Sem acesso liberado", U.filter((u) => !u.access_granted_at).length],
    ["Códigos disponíveis", C.filter((c) => !c.revoked_at && c.uses < c.max_uses && (!c.expires_at || new Date(c.expires_at).getTime() > now)).length],
  ] as const;
  const tabs = [["escritorios", "Escritórios"], ["usuarios", "Usuários"], ["codigos", "Códigos de acesso"]];
  const th = "px-4 py-3 text-left text-[12px] font-semibold uppercase tracking-wider text-text-2";
  const td = "px-4 py-3 text-[14px] align-top";

  return (
    <div data-office="padrao" className="min-h-dvh bg-bg text-text" style={{ ["--accent" as string]: "#2f6bff" }}>
      <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-line bg-bar px-6 backdrop-blur-xl">
        <div className="flex items-center gap-4"><ProductBrand size={32} /><span className="rounded-full bg-[#0b1f3a] px-3 py-1 text-[12px] font-semibold text-white">Painel da plataforma</span></div>
        <Link href="/" className="text-[14px] font-medium text-accent-text hover:underline">Voltar ao sistema</Link>
      </header>
      <main className="mx-auto max-w-[1300px] px-6 py-8">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
          {stats.map(([l, v]) => <div key={l} className="rounded-[var(--radius-card)] border border-line bg-surface p-5"><p className="text-[13px] text-text-2">{l}</p><p className="mt-1 text-[32px] font-bold tabular-nums">{v}</p></div>)}
        </div>
        <nav className="mt-8 flex gap-1 border-b border-line">
          {tabs.map(([k, l]) => <Link key={k} href={`/admin?aba=${k}`} className={`-mb-px border-b-2 px-4 py-2.5 text-[14px] font-medium ${tab === k ? "border-accent text-text" : "border-transparent text-text-2"}`}>{l}</Link>)}
        </nav>
        <div className="mt-6 overflow-x-auto rounded-[var(--radius-card)] border border-line bg-surface">
          {tab === "escritorios" ? (
            <table className="w-full min-w-[960px]">
              <thead className="border-b border-line"><tr><th className={th}>Escritório</th><th className={th}>Titular</th><th className={th}>Equipe</th><th className={th}>Clientes</th><th className={th}>Processos</th><th className={th}>Criado</th><th className={th}>Último uso</th><th className={th}></th></tr></thead>
              <tbody className="divide-y divide-line">
                {O.map((o) => (
                  <tr key={o.id} className={o.suspended_at ? "opacity-60" : ""}>
                    <td className={td}><p className="font-semibold">{o.name}</p><p className="text-[12px] text-text-2">/{o.slug}{o.city ? ` · ${o.city}/${o.uf ?? ""}` : ""}{o.suspended_at ? " · SUSPENSO" : ""}</p></td>
                    <td className={td}><p>{o.titular_name ?? "—"}</p><p className="text-[12px] text-text-2">{o.titular_email}</p></td>
                    <td className={td}>{o.members}</td><td className={td}>{o.clients}</td><td className={td}>{o.cases}</td>
                    <td className={td}>{d(o.created_at)}</td><td className={td}>{dt(o.last_activity)}</td>
                    <td className={td}><SuspendButton officeId={o.id} suspended={!!o.suspended_at} name={o.name} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : tab === "usuarios" ? (
            <table className="w-full min-w-[960px]">
              <thead className="border-b border-line"><tr><th className={th}>Pessoa</th><th className={th}>Escritórios</th><th className={th}>Cadastro</th><th className={th}>Último acesso</th><th className={th}>Acesso</th></tr></thead>
              <tbody className="divide-y divide-line">
                {U.map((u) => (
                  <tr key={u.id}>
                    <td className={td}><p className="font-semibold">{u.full_name ?? "Sem nome"}{u.is_admin ? " · admin" : ""}</p><p className="text-[12px] text-text-2">{u.email}</p></td>
                    <td className={td}>{u.offices ?? <span className="text-text-2">nenhum</span>}</td>
                    <td className={td}>{d(u.created_at)}</td><td className={td}>{dt(u.last_sign_in_at)}</td>
                    <td className={td}>{u.access_granted_at ? <span className="text-success">Liberado{u.code ? ` · ${u.code}` : ""}</span> : <GrantButton userId={u.id} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="p-6">
              <h2 className="mb-1 text-[17px] font-semibold">Gerar códigos de acesso</h2>
              <p className="mb-5 text-[14px] text-text-2">Envie um código para cada cliente que contratar. Sem código, a pessoa até cria a conta, mas não consegue abrir um escritório. Quem entra por convite de um escritório não precisa de código.</p>
              <CodeGenerator />
              <table className="mt-8 w-full min-w-[800px]">
                <thead className="border-b border-line"><tr><th className={th}>Código</th><th className={th}>Anotação</th><th className={th}>Usos</th><th className={th}>Validade</th><th className={th}>Situação</th><th className={th}></th></tr></thead>
                <tbody className="divide-y divide-line">
                  {C.map((c) => {
                    const st = c.revoked_at ? "Cancelado" : c.uses >= c.max_uses ? "Usado" : c.expires_at && new Date(c.expires_at).getTime() < now ? "Expirado" : "Disponível";
                    return (
                      <tr key={c.id}>
                        <td className={`${td} font-mono font-semibold tracking-wider`}>{c.code}</td><td className={td}>{c.note ?? "—"}</td>
                        <td className={td}>{c.uses}/{c.max_uses}</td><td className={td}>{c.expires_at ? d(c.expires_at) : "sem validade"}</td>
                        <td className={`${td} ${st === "Disponível" ? "text-success" : "text-text-2"}`}>{st}</td>
                        <td className={td}>{st === "Disponível" ? <RevokeButton id={c.id} /> : null}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
