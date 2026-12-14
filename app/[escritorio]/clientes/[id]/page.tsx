import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, Mail, MessageCircle, Pencil, Phone, Plus, Scale } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getMe, getOffice } from "@/lib/tenant/server";
import { officeLawyers } from "@/lib/data/options";
import { GenerateDocButton } from "@/components/docs/generate-button";
import { STATUS_LABEL, canDelete, canWrite, statusTone, type CaseStatus, type ClientRow } from "@/lib/supabase/types";
import { formatPhone } from "@/lib/utils/br";
import { formatCEP, formatCNJ, formatDate, formatDocument, relativeTime } from "@/lib/utils/format";
import { Avatar, Badge, Card, Info, PageBody, PageHeader } from "@/components/ui/page";
import { BackLink } from "@/components/ui/back-link";
import { Tabs } from "@/components/ui/tabs";
import { buttonVariants } from "@/components/ui/button";
import { DeleteButton } from "@/components/ui/delete-button";
import { EmptyState } from "@/components/feedback/empty-state";
import { DocumentsPanel } from "@/components/documents/documents-panel";
import { deleteClient } from "@/modules/clients/actions";

type P = Promise<{ escritorio: string; id: string }>;
const UUID = /^[0-9a-f-]{36}$/;

export async function generateMetadata({ params }: { params: P }): Promise<Metadata> {
  const { id } = await params;
  if (!UUID.test(id)) return {};
  const supabase = await createClient();
  const { data } = await supabase.from("clients").select("name").eq("id", id).maybeSingle();
  return { title: data?.name ?? "Cliente" };
}

export default async function ClientPage({ params, searchParams }: { params: P; searchParams: Promise<{ aba?: string }> }) {
  const { escritorio, id } = await params;
  const ctx = await getOffice(escritorio);
  if (!ctx || !UUID.test(id)) notFound();
  const tab = (await searchParams).aba ?? "resumo";
  const supabase = await createClient();
  const { data: c } = await supabase.from("clients").select("*").eq("id", id).eq("office_id", ctx.office.id).is("deleted_at", null).maybeSingle<ClientRow>();
  if (!c) notFound();

  const [{ data: cases }, { data: docs }, lawyers, session] = await Promise.all([
    supabase.from("cases").select("id, title, number, status, updated_at").eq("client_id", id).is("deleted_at", null).order("updated_at", { ascending: false }),
    supabase.from("documents").select("id, name, size_bytes, mime_type, created_at, case:cases(id, title)").eq("client_id", id).is("deleted_at", null).order("created_at", { ascending: false }),
    officeLawyers(ctx.office.id),
    getMe(),
  ]);

  const base = `/${ctx.office.slug}/clientes/${id}`;
  const writable = canWrite(ctx.office.role);
  const whats = c.phone ? `https://wa.me/55${c.phone}` : null;
  const address = [c.street && `${c.street}${c.number ? `, ${c.number}` : ""}`, c.complement, c.district, c.city && `${c.city}${c.uf ? `/${c.uf}` : ""}`, c.cep && `CEP ${formatCEP(c.cep)}`]
    .filter(Boolean)
    .join(" · ");

  return (
    <PageBody>
      <PageHeader
        back={<BackLink href={`/${ctx.office.slug}/clientes`} label="Clientes" />}
        title={
          <span className="flex items-center gap-4">
            <Avatar name={c.name} size={52} />
            <span className="min-w-0">{c.name}</span>
          </span>
        }
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <Badge>{c.kind === "pf" ? "Pessoa física" : "Pessoa jurídica"}</Badge>
            {c.document ? <span>{formatDocument(c.document)}</span> : null}
            <span>· Atualizado {relativeTime(c.updated_at).toLowerCase()}</span>
          </span>
        }
        actions={
          <>
            {canDelete(ctx.office.role) ? (
              <DeleteButton
                action={deleteClient}
                id={c.id}
                title={`Excluir ${c.name}?`}
                description="O cliente sai das listas e da busca. Os processos e documentos ligados a ele também deixam de aparecer."
                success="Cliente excluído"
                redirectTo={`/${ctx.office.slug}/clientes`}
              />
            ) : null}
            {writable && session ? (
              <GenerateDocButton officeId={ctx.office.id} clients={[{ value: c.id, label: c.name }]} cases={(cases ?? []).map((k) => ({ value: k.id, label: k.title }))} lawyers={lawyers} meId={session.me.id} preset={{ template: "procuracao", clientId: c.id }} />
            ) : null}
            {writable ? <Link href={`${base}/editar`} className={buttonVariants({ variant: "secondary" })}><Pencil />Editar</Link> : null}
            {writable ? <Link href={`/${ctx.office.slug}/processos/novo?cliente=${c.id}`} className={buttonVariants()}><Plus />Novo processo</Link> : null}
          </>
        }
      />

      {(c.phone || c.email) && (
        <div className="flex flex-wrap gap-2">
          {c.phone ? <a href={`tel:+55${c.phone}`} className={buttonVariants({ variant: "secondary", size: "sm" })}><Phone />{formatPhone(c.phone)}</a> : null}
          {whats ? <a href={whats} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "secondary", size: "sm" })}><MessageCircle />WhatsApp</a> : null}
          {c.email ? <a href={`mailto:${c.email}`} className={buttonVariants({ variant: "secondary", size: "sm" })}><Mail />{c.email}</a> : null}
        </div>
      )}

      <Tabs
        current={tab}
        tabs={[
          { key: "resumo", label: "Resumo", href: base },
          { key: "processos", label: "Processos", href: `${base}?aba=processos`, count: cases?.length },
          { key: "documentos", label: "Documentos", href: `${base}?aba=documentos`, count: docs?.length },
        ]}
      />

      {tab === "resumo" && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <Card className="p-5 sm:p-6">
            <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
              <Info label={c.kind === "pf" ? "CPF" : "CNPJ"} value={formatDocument(c.document)} />
              <Info label="RG" value={c.rg} />
              <Info label="Nascimento" value={formatDate(c.birth_date)} />
              <Info label="Estado civil" value={c.marital_status} />
              <Info label="Profissão" value={c.profession} />
              <Info label="Pessoa de contato" value={c.contact_name} />
              <Info label="Outro telefone" value={c.phone2 ? formatPhone(c.phone2) : null} />
              <Info label="Endereço" value={address} className="sm:col-span-2" />
              <Info label="Como chegou" value={c.origin} />
              <Info label="LGPD" value={c.lgpd_consent_at ? `Cliente informado em ${formatDate(c.lgpd_consent_at)}` : "Ainda não registrado"} />
              <Info label="Observações" value={c.notes ? <span className="whitespace-pre-line">{c.notes}</span> : null} className="sm:col-span-2" />
            </dl>
          </Card>
          <Card className="p-5 sm:p-6">
            <h2 className="mb-3 text-[15px] font-semibold">Processos</h2>
            {cases?.length ? (
              <ul className="-mx-2 flex flex-col">
                {cases.slice(0, 5).map((k) => (
                  <li key={k.id}>
                    <Link href={`/${ctx.office.slug}/processos/${k.id}`} className="flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-surface-2">
                      <span className="min-w-0 flex-1 truncate text-[14px]">{k.title}</span>
                      <Badge tone={statusTone(k.status as CaseStatus)}>{STATUS_LABEL[k.status as CaseStatus]}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[14px] text-text-2">Nenhum processo ainda.</p>
            )}
          </Card>
        </div>
      )}

      {tab === "processos" && (
        <Card className="overflow-hidden">
          {cases?.length ? (
            <ul className="divide-y divide-line">
              {cases.map((k) => (
                <li key={k.id}>
                  <Link href={`/${ctx.office.slug}/processos/${k.id}`} className="flex items-center gap-4 px-5 py-3.5 hover:bg-surface-2">
                    <Scale className="size-5 shrink-0 text-text-2" strokeWidth={1.6} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-medium">{k.title}</span>
                      <span className="block truncate text-[13px] text-text-2">{k.number ? formatCNJ(k.number) : "Sem número"}</span>
                    </span>
                    <Badge tone={statusTone(k.status as CaseStatus)}>{STATUS_LABEL[k.status as CaseStatus]}</Badge>
                    <ChevronRight className="size-4 text-text-2" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={Scale}
              title="Nenhum processo deste cliente"
              description="Cadastre o processo para acompanhar andamentos e documentos."
              action={writable ? <Link href={`/${ctx.office.slug}/processos/novo?cliente=${c.id}`} className={buttonVariants()}><Plus />Novo processo</Link> : undefined}
            />
          )}
        </Card>
      )}

      {tab === "documentos" && (
        <DocumentsPanel
          officeId={ctx.office.id}
          officeSlug={ctx.office.slug}
          clientId={c.id}
          docs={(docs ?? []).map((d) => ({ ...d, case: d.case as unknown as { id: string; title: string } | null }))}
          canWrite={writable}
          canDelete={canDelete(ctx.office.role)}
          showLinks
        />
      )}
    </PageBody>
  );
}
