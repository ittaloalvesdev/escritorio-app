import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMe, getOffice } from "@/lib/tenant/server";
import { canDelete, canWrite, type TaskRow } from "@/lib/supabase/types";
import { agendaOptions } from "@/lib/data/options";
import { PageBody, PageHeader } from "@/components/ui/page";
import { TaskBoard, type TaskItem } from "@/components/tasks/task-board";
import { TrelloImport } from "@/components/tasks/trello-import";

export const metadata: Metadata = { title: "Tarefas" };

export default async function TasksPage({ params }: { params: Promise<{ escritorio: string }> }) {
  const [ctx, session] = await Promise.all([getOffice((await params).escritorio), getMe()]);
  if (!ctx || !session) notFound();
  const supabase = await createClient();
  const since = new Date(Date.now() - 30 * 86400000).toISOString();
  const [{ data }, opts] = await Promise.all([
    supabase
      .from("tasks")
      .select("*, case:cases(title), assignee:profiles!tasks_assignee_id_fkey(full_name)")
      .eq("office_id", ctx.office.id)
      .is("deleted_at", null)
      .or(`status.neq.feita,done_at.gte.${since}`)
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(500),
    agendaOptions(ctx.office.id),
  ]);
  const tasks: TaskItem[] = (data ?? []).map((t) => ({
    ...(t as TaskRow),
    case_title: (t.case as unknown as { title: string } | null)?.title ?? null,
    assignee_name: (t.assignee as unknown as { full_name: string | null } | null)?.full_name ?? null,
  }));
  return (
    <PageBody>
      <PageHeader title="Tarefas" subtitle="As concluídas somem do quadro depois de 30 dias." actions={canWrite(ctx.office.role) ? <TrelloImport officeId={ctx.office.id} cases={opts.cases} /> : undefined} />
      <TaskBoard
        officeId={ctx.office.id}
        officeSlug={ctx.office.slug}
        tasks={tasks}
        cases={opts.cases}
        members={opts.members}
        canWrite={canWrite(ctx.office.role)}
        canDelete={canDelete(ctx.office.role)}
        meId={session.me.id}
      />
    </PageBody>
  );
}
