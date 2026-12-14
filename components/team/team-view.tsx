"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { OfficeRole } from "@/lib/supabase/types";
import { ROLE_LABEL } from "@/lib/supabase/types";
import { updateMember } from "@/modules/team/actions";
import { Avatar } from "@/components/ui/page";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { toast } from "@/components/feedback/toaster";
import { InviteForm } from "@/components/setup/invite-form";

type Member = { user_id: string; name: string; role: OfficeRole; active: boolean; oab: string | null; avatarUrl?: string | null };

const PERMS: [OfficeRole, string][] = [
  ["titular", "Tudo, inclusive equipe, dados do escritório e titulares."],
  ["administrador", "Tudo, menos mexer nos titulares."],
  ["advogado", "Cadastra e exclui clientes, processos, prazos e documentos; vê o financeiro."],
  ["estagiario", "Cadastra e edita, mas não exclui; não vê o financeiro."],
  ["financeiro", "Cuida do financeiro e dos contratos; só consulta o resto."],
];

export function TeamView({ officeId, members, meId, canManage, isTitular }: { officeId: string; members: Member[]; meId: string; canManage: boolean; isTitular: boolean }) {
  const router = useRouter();
  const [removing, setRemoving] = useState<Member | null>(null);
  async function change(m: Member, patch: { role?: OfficeRole; active?: boolean }) {
    const r = await updateMember({ officeId, userId: m.user_id, ...patch });
    if (!r.ok) return toast.error(r.error ?? "Não foi possível alterar.");
    toast.success("Equipe atualizada");
    router.refresh();
  }
  const active = members.filter((m) => m.active);
  const inactive = members.filter((m) => !m.active);
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex flex-col gap-6">
        <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
          {active.map((m) => {
            const editable = canManage && m.user_id !== meId && (isTitular || m.role !== "titular");
            return (
              <li key={m.user_id} className="flex flex-wrap items-center gap-3 px-4 py-3.5 sm:px-5">
                <Avatar name={m.name} src={m.avatarUrl} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-medium">{m.name}{m.user_id === meId ? " (você)" : ""}</p>
                  <p className="truncate text-[13px] text-text-2">{m.oab ?? "Sem OAB informada"}</p>
                </div>
                {editable ? (
                  <select aria-label={`Papel de ${m.name}`} value={m.role} onChange={(e) => change(m, { role: e.target.value as OfficeRole })}
                    className="h-9 rounded-[var(--radius-control)] border border-line bg-surface px-2.5 text-[14px]">
                    {(Object.keys(ROLE_LABEL) as OfficeRole[]).filter((r) => isTitular || r !== "titular").map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                  </select>
                ) : (
                  <span className="text-[14px] text-text-2">{ROLE_LABEL[m.role]}</span>
                )}
                {editable ? <Button variant="ghost" size="sm" className="text-critical" onClick={() => setRemoving(m)}>Remover acesso</Button> : null}
              </li>
            );
          })}
        </ul>
        {inactive.length && canManage ? (
          <div className="flex flex-col gap-2">
            <h2 className="px-1 text-[13px] font-semibold text-text-2">Sem acesso</h2>
            <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
              {inactive.map((m) => (
                <li key={m.user_id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  <Avatar name={m.name} src={m.avatarUrl} />
                  <span className="min-w-0 flex-1 truncate text-[15px] text-text-2">{m.name}</span>
                  <Button variant="secondary" size="sm" onClick={() => change(m, { active: true })}>Devolver acesso</Button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {canManage ? (
          <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
            <h2 className="mb-3 text-[15px] font-semibold">Convidar pessoas</h2>
            <InviteForm officeId={officeId} onCreated={() => router.refresh()} />
          </section>
        ) : null}
      </div>
      <aside className="h-fit rounded-[var(--radius-card)] border border-line bg-surface p-5">
        <h2 className="mb-3 text-[15px] font-semibold">O que cada papel pode fazer</h2>
        <dl className="flex flex-col gap-3">
          {PERMS.map(([r, d]) => (
            <div key={r}><dt className="text-[14px] font-medium">{ROLE_LABEL[r]}</dt><dd className="text-[13px] leading-snug text-text-2">{d}</dd></div>
          ))}
        </dl>
      </aside>
      <ConfirmDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)} title={`Remover o acesso de ${removing?.name ?? ""}?`}
        description="A pessoa deixa de ver o escritório na hora. O que ela cadastrou continua. Dá para devolver o acesso depois." confirmLabel="Remover acesso" destructive
        onConfirm={async () => { if (removing) await change(removing, { active: false }); }} />
    </div>
  );
}
