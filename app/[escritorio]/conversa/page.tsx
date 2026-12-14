import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMe, getOffice } from "@/lib/tenant/server";
import { officePeople } from "@/lib/data/people";
import { PageBody, PageHeader, Avatar } from "@/components/ui/page";
import { ChatView } from "@/components/chat/chat-view";
import type { Msg } from "@/modules/chat/actions";

export const metadata: Metadata = { title: "Conversa da equipe" };

export default async function ChatPage({ params }: { params: Promise<{ escritorio: string }> }) {
  const [ctx, session] = await Promise.all([getOffice((await params).escritorio), getMe()]);
  if (!ctx || !session) notFound();
  const supabase = await createClient();
  const [{ data }, people] = await Promise.all([
    supabase.from("team_messages").select("id, author_id, body, created_at, edited_at, task_id, case_id").eq("office_id", ctx.office.id).is("case_id", null).is("deleted_at", null).order("created_at", { ascending: false }).limit(200),
    officePeople(ctx.office.id),
  ]);
  const active = people.filter((p) => p.active);
  return (
    <PageBody className="max-w-[900px]">
      <PageHeader
        title="Conversa da equipe"
        subtitle="Recados e combinados do escritório. Passe o mouse numa mensagem para transformá-la em tarefa."
        actions={
          <span className="flex -space-x-2" title={active.map((p) => p.name).join(", ")}>
            {active.slice(0, 6).map((p) => <Avatar key={p.id} name={p.name} src={p.avatarUrl} size={32} className="ring-2 ring-bg" />)}
          </span>
        }
      />
      <div className="rounded-[var(--radius-card)] border border-line bg-surface p-4 sm:p-5">
        <ChatView officeId={ctx.office.id} officeSlug={ctx.office.slug} meId={session.me.id} initial={((data ?? []) as Msg[]).reverse()} />
      </div>
    </PageBody>
  );
}
