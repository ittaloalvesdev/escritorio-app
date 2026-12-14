"use client";

import { useState } from "react";
import { FolderOpen, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { Skeleton } from "@/components/feedback/skeleton";
import { EmptyState } from "@/components/feedback/empty-state";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { toast } from "@/components/feedback/toaster";

const SWATCHES = [
  ["Fundo", "--bg"], ["Superfície", "--surface"], ["Campo", "--field"], ["Linha", "--line"],
  ["Texto", "--text"], ["Texto secundário", "--text-2"], ["Acento", "--accent"], ["Acento suave", "--accent-soft"],
  ["Alerta", "--critical"], ["Atenção", "--warning"], ["Sucesso", "--success"],
] as const;

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5 sm:p-6">
      <h2 className="mb-4 text-[17px] font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export function DesignShowcase() {
  const [confirm, setConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [email, setEmail] = useState("");
  const emailError = email && !/^\S+@\S+\.\S+$/.test(email) ? "Confira o e-mail digitado." : undefined;

  return (
    <div className="flex flex-col gap-6">
      <Block title="Cores">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {SWATCHES.map(([name, v]) => (
            <li key={v} className="flex items-center gap-3">
              <span className="size-10 shrink-0 rounded-[10px] border border-line" style={{ background: `var(${v})` }} />
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-medium">{name}</span>
                <code className="text-[11px] text-text-2">{v}</code>
              </span>
            </li>
          ))}
        </ul>
      </Block>

      <Block title="Tipografia">
        <div className="flex flex-col gap-3">
          <p className="text-[34px] font-semibold leading-tight tracking-[-0.02em]">Título da página</p>
          <p className="text-[22px] font-semibold tracking-[-0.01em]">Título de seção</p>
          <p className="text-[17px] font-semibold">Título de painel</p>
          <p className="max-w-prose text-[15px] leading-relaxed">Texto de leitura em Inter, 15 px, com altura de linha confortável para fichas, andamentos e anotações.</p>
          <p className="text-[13px] text-text-2">Legenda e rótulos em texto secundário, 13 px.</p>
        </div>
      </Block>

      <Block title="Botões">
        <div className="flex flex-wrap items-center gap-3">
          <Button><Plus />Novo processo</Button>
          <Button variant="secondary">Cancelar</Button>
          <Button variant="ghost">Ver todos</Button>
          <Button variant="destructive"><Trash2 />Excluir</Button>
          <Button
            loading={saving}
            onClick={() => {
              setSaving(true);
              setTimeout(() => {
                setSaving(false);
                toast.success("Alterações salvas");
              }, 1200);
            }}
          >
            Salvar
          </Button>
          <Button disabled>Indisponível</Button>
        </div>
      </Block>

      <Block title="Campos">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome completo" placeholder="Como no documento" />
          <Field label="E-mail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nome@exemplo.com" hint="Usado para avisos de prazos." error={emailError} />
        </div>
      </Block>

      <Block title="Retorno ao usuário">
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => toast.success("Cliente salvo")}>Aviso de sucesso</Button>
          <Button variant="secondary" onClick={() => toast.error("Não foi possível salvar. Tente de novo.")}>Aviso de erro</Button>
          <Button variant="secondary" onClick={() => setConfirm(true)}>Pedir confirmação</Button>
        </div>
        <ConfirmDialog
          open={confirm}
          onOpenChange={setConfirm}
          title="Excluir este documento?"
          description="Ele vai para a lixeira do escritório e pode ser recuperado por 30 dias."
          confirmLabel="Excluir"
          destructive
          onConfirm={() => new Promise<void>((r) => setTimeout(() => { toast("Exemplo: nada foi excluído"); r(); }, 700))}
        />
      </Block>

      <div className="grid gap-6 md:grid-cols-2">
        <Block title="Carregando">
          <div className="flex flex-col gap-3">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="mt-2 h-24 w-full rounded-xl" />
          </div>
        </Block>
        <Block title="Estado vazio">
          <EmptyState icon={FolderOpen} title="Nenhum documento" description="Arraste arquivos para cá ou use o botão Novo." />
        </Block>
      </div>

      <p className="text-[13px] text-text-2">Atalho da busca: <Kbd>⌘K</Kbd></p>
    </div>
  );
}
