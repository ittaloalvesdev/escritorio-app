"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { moveTask } from "@/modules/agenda/actions";
import { isoDate, todayLocal } from "@/lib/utils/quick-task";
import { toast } from "@/components/feedback/toaster";

const KEY = "nj-lembretes";

/** Enquanto o sistema está aberto, avisa no horário dos lembretes e dá o resumo do dia. */
export function TaskReminders({ officeId, slug, meId }: { officeId: string; slug: string; meId: string }) {
  const router = useRouter();
  useEffect(() => {
    const sb = createBrowserSupabase();
    let fired: Record<string, number> = {};
    try { fired = JSON.parse(localStorage.getItem(KEY) ?? "{}"); } catch { /* sem armazenamento */ }
    const save = () => { try { const cut = Date.now() - 3 * 864e5; for (const k of Object.keys(fired)) if (fired[k] < cut) delete fired[k]; localStorage.setItem(KEY, JSON.stringify(fired)); } catch { /* sem armazenamento */ } };

    async function tick() {
      const now = Date.now();
      const { data } = await sb.from("tasks").select("id, title, remind_at, due_date").eq("office_id", officeId).eq("assignee_id", meId).neq("status", "feita").is("deleted_at", null)
        .gte("remind_at", new Date(now - 10 * 60e3).toISOString()).lte("remind_at", new Date(now + 30e3).toISOString());
      for (const t of data ?? []) {
        const key = `${t.id}:${t.remind_at}`;
        if (fired[key]) continue;
        fired[key] = now; save();
        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          const n = new Notification("Lembrete de tarefa", { body: t.title as string, tag: key });
          n.onclick = () => { window.focus(); router.push(`/${slug}/tarefas`); };
        }
        toast(`⏰ ${t.title}`, { duration: 15000, description: "Lembrete de tarefa", action: { label: "Concluir", onClick: async () => { const r = await moveTask({ id: t.id, status: "feita" }); if (r.ok) { toast.success("Tarefa concluída"); router.refresh(); } } } });
      }
      // Resumo do dia, uma vez por dia a partir das 7h
      const today = isoDate(todayLocal());
      if (todayLocal().getHours() >= 7 && !fired[`dia:${today}`]) {
        fired[`dia:${today}`] = now; save();
        const { count } = await sb.from("tasks").select("id", { count: "exact", head: true }).eq("office_id", officeId).eq("assignee_id", meId).neq("status", "feita").is("deleted_at", null).lte("due_date", today);
        if (count) toast(`Você tem ${count} ${count === 1 ? "tarefa" : "tarefas"} para hoje`, { duration: 10000, action: { label: "Ver", onClick: () => router.push(`/${slug}/tarefas`) } });
      }
    }
    const first = setTimeout(tick, 4000);
    const id = setInterval(tick, 45000);
    return () => { clearTimeout(first); clearInterval(id); };
  }, [officeId, slug, meId, router]);
  return null;
}
