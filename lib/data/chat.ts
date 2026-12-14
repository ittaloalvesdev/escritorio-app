import "server-only";
import { createClient } from "@/lib/supabase/server";

/** Mensagens da conversa geral que a pessoa ainda não viu. */
export async function unreadCount(officeId: string, userId: string): Promise<number> {
  const supabase = await createClient();
  const { data: read } = await supabase.from("chat_reads").select("read_at").eq("office_id", officeId).eq("user_id", userId).maybeSingle();
  let q = supabase.from("team_messages").select("id", { count: "exact", head: true }).eq("office_id", officeId).is("case_id", null).is("deleted_at", null).neq("author_id", userId);
  if (read?.read_at) q = q.gt("created_at", read.read_at);
  const { count } = await q;
  return Math.min(count ?? 0, 99);
}
