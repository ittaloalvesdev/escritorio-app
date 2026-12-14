"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckSquare, ListPlus, MessageCircle, MoreHorizontal, Pencil, Send, Trash2 } from "lucide-react";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { editMessage, markRead, messageToTask, sendMessage, type Msg } from "@/modules/chat/actions";
import { usePeople } from "@/components/shell/office-context";
import { Avatar } from "@/components/ui/page";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/feedback/empty-state";
import { toast } from "@/components/feedback/toaster";
import { cn } from "@/lib/utils/cn";

const time = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Fortaleza" });
const day = (iso: string) => {
  const d = new Date(iso).toLocaleDateString("sv-SE", { timeZone: "America/Fortaleza" });
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Fortaleza" });
  const yest = new Date(Date.now() - 86400000).toLocaleDateString("sv-SE", { timeZone: "America/Fortaleza" });
  return d === today ? "Hoje" : d === yest ? "Ontem" : new Date(iso).toLocaleDateString("pt-BR", { day: "numeric", month: "long", timeZone: "America/Fortaleza" });
};

function linkify(text: string) {
  return text.split(/(https?:\/\/[^\s]+)/g).map((part, i) =>
    /^https?:\/\//.test(part) ? <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="text-accent-text underline">{part}</a> : part);
}

export function ChatView({ officeId, officeSlug, caseId = null, meId, initial, compact, placeholder }: {
  officeId: string; officeSlug: string; caseId?: string | null; meId: string; initial: Msg[]; compact?: boolean; placeholder?: string;
}) {
  const router = useRouter();
  const people = usePeople();
  const person = (id: string) => people.find((p) => p.id === id);
  const [msgs, setMsgs] = useState<Msg[]>(initial);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [taskFor, setTaskFor] = useState<Msg | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => { setMsgs(initial); }, [initial]);
  useEffect(() => {
    const sb = createBrowserSupabase();
    let ch: ReturnType<typeof sb.channel> | null = null;
    let alive = true;
    const upsert = (row: Msg & { deleted_at?: string | null }) => {
      if (!row.id || (row.case_id ?? null) !== caseId) return;
      setMsgs((list) => {
        if (row.deleted_at) return list.filter((m) => m.id !== row.id);
        const i = list.findIndex((m) => m.id === row.id);
        if (i >= 0) { const next = list.slice(); next[i] = { ...list[i], ...row }; return next; }
        const next = [...list, row].sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
        return compact ? next.slice(-6) : next;
      });
    };
    (async () => {
      // O canal em tempo real precisa do token da sessão para respeitar as regras de acesso.
      const { data } = await sb.auth.getSession();
      if (!alive) return;
      if (data.session) sb.realtime.setAuth(data.session.access_token);
      ch = sb.channel(`chat:${officeId}:${caseId ?? "geral"}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "team_messages", filter: `office_id=eq.${officeId}` }, (payload: { new: unknown }) => upsert((payload.new ?? {}) as Msg))
        .subscribe();
    })();
    // Reserva: confere mensagens novas a cada 20 s, caso a conexão em tempo real caia.
    const poll = setInterval(async () => {
      if (document.hidden) return;
      let q = sb.from("team_messages").select("id, author_id, body, created_at, edited_at, task_id, case_id").eq("office_id", officeId).is("deleted_at", null).order("created_at", { ascending: false }).limit(20);
      q = caseId ? q.eq("case_id", caseId) : q.is("case_id", null);
      const { data } = await q;
      for (const row of (data ?? []).reverse()) upsert(row as Msg);
    }, 20000);
    return () => { alive = false; clearInterval(poll); if (ch) void sb.removeChannel(ch); };
  }, [officeId, caseId, compact]);
  useEffect(() => {
    if (!compact) end.current?.scrollIntoView({ block: "end" });
    if (!caseId) void markRead({ officeId });
  }, [msgs.length, compact, caseId, officeId]);

  async function send() {
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    const r = await sendMessage({ officeId, caseId, body }).catch(() => null);
    setBusy(false);
    if (!r?.ok || !r.data) return toast.error((r && !r.ok && r.error) || "Não foi possível enviar.");
    setText("");
    setMsgs((list) => (list.some((m) => m.id === r.data!.id) ? list : compact ? [...list, r.data!].slice(-6) : [...list, r.data!]));
  }

  const groups = useMemo(() => {
    const out: { day: string; items: Msg[] }[] = [];
    for (const m of msgs) {
      const d = day(m.created_at);
      if (!out.length || out[out.length - 1].day !== d) out.push({ day: d, items: [] });
      out[out.length - 1].items.push(m);
    }
    return out;
  }, [msgs]);

  return (
    <div className={cn("flex flex-col", !compact && "min-h-[60dvh]")}>
      <div className={cn("flex-1", !compact && "max-h-[calc(100dvh-300px)] min-h-[300px] overflow-y-auto pr-1")}>
        {msgs.length === 0 ? (
          compact ? <p className="py-4 text-[14px] text-text-2">Nenhuma mensagem ainda. Dê um recado para a equipe.</p>
            : <EmptyState icon={MessageCircle} title={caseId ? "Nenhum comentário neste processo" : "Comece a conversa"} description={caseId ? "Registre aqui combinados, dúvidas e recados sobre este processo. Todos do escritório veem." : "Recados, combinados e pedidos para a equipe. Qualquer mensagem pode virar tarefa."} />
        ) : groups.map((g) => (
          <div key={g.day} className="flex flex-col gap-1">
            {!compact ? <p className="sticky top-0 z-[1] mx-auto my-2 rounded-full bg-surface-2 px-3 py-1 text-[12px] font-medium text-text-2">{g.day}</p> : null}
            {g.items.map((m, i) => {
              const who = person(m.author_id);
              const mine = m.author_id === meId;
              const cont = i > 0 && g.items[i - 1].author_id === m.author_id && new Date(m.created_at).getTime() - new Date(g.items[i - 1].created_at).getTime() < 5 * 60000;
              return (
                <div key={m.id} className={cn("group flex gap-3 rounded-[10px] px-2 py-1.5 hover:bg-surface-2", cont && "pt-0")}>
                  <div className="w-9 shrink-0">{cont ? null : <Avatar name={who?.name ?? "?"} src={who?.avatarUrl} size={36} />}</div>
                  <div className="min-w-0 flex-1">
                    {!cont ? (
                      <p className="flex items-baseline gap-2 text-[14px]">
                        <span className="font-semibold">{who?.name ?? "Ex-integrante"}</span>
                        <span className="text-[12px] text-text-2">{compact ? `${day(m.created_at)}, ` : ""}{time(m.created_at)}</span>
                      </p>
                    ) : null}
                    {editing === m.id ? (
                      <form className="mt-1 flex gap-2" onSubmit={async (e) => {
                        e.preventDefault();
                        const r = await editMessage({ id: m.id, body: editText });
                        if (!r.ok) return toast.error(r.error ?? "Não foi possível editar.");
                        setMsgs((l) => l.map((x) => (x.id === m.id ? { ...x, body: editText.trim(), edited_at: new Date().toISOString() } : x))); setEditing(null);
                      }}>
                        <input autoFocus value={editText} onChange={(e) => setEditText(e.target.value)} aria-label="Editar mensagem" className="h-9 flex-1 rounded-[var(--radius-control)] border border-line bg-surface px-3 text-[14px]" />
                        <Button size="sm" type="submit">Salvar</Button><Button size="sm" variant="ghost" type="button" onClick={() => setEditing(null)}>Cancelar</Button>
                      </form>
                    ) : (
                      <p className={cn("whitespace-pre-wrap break-words text-[15px] leading-relaxed", compact && "line-clamp-3")}>{linkify(m.body)}{m.edited_at ? <span className="ml-1 text-[12px] text-text-2">(editada)</span> : null}</p>
                    )}
                    {m.task_id ? (
                      <Link href={`/${officeSlug}/tarefas`} className="mt-1 inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-[12px] font-medium text-accent-text"><CheckSquare className="size-3.5" />Virou tarefa</Link>
                    ) : null}
                  </div>
                  {!compact ? (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button type="button" aria-label="Opções da mensagem" className="grid size-8 shrink-0 place-items-center rounded-lg text-text-2 opacity-0 hover:bg-field focus:opacity-100 group-hover:opacity-100 max-sm:opacity-100"><MoreHorizontal className="size-4" /></button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {!m.task_id ? <DropdownMenuItem onSelect={() => setTaskFor(m)}><ListPlus />Transformar em tarefa</DropdownMenuItem> : null}
                        {mine ? <DropdownMenuItem onSelect={() => { setEditing(m.id); setEditText(m.body); }}><Pencil />Editar</DropdownMenuItem> : null}
                        {mine ? <DropdownMenuItem className="text-critical" onSelect={async () => { const r = await editMessage({ id: m.id, body: null }); if (r.ok) setMsgs((l) => l.filter((x) => x.id !== m.id)); }}><Trash2 />Apagar</DropdownMenuItem> : null}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : null}
                </div>
              );
            })}
          </div>
        ))}
        <div ref={end} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); void send(); }} className={cn("mt-3 flex items-end gap-2", !compact && "border-t border-line pt-3")}>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={compact ? 1 : 2} maxLength={4000} aria-label="Mensagem"
          placeholder={placeholder ?? (caseId ? "Comentar neste processo…" : "Escreva para a equipe…")}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }}
          className="min-h-10 flex-1 resize-none rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2 text-[15px] outline-none focus:border-accent focus:ring-4 focus:ring-accent/15" />
        <Button type="submit" size="icon" aria-label="Enviar" loading={busy} disabled={!text.trim()}>{busy ? null : <Send />}</Button>
      </form>
      {taskFor ? <TaskDialog officeId={officeId} msg={taskFor} onClose={() => setTaskFor(null)} onDone={(taskId) => { setMsgs((l) => l.map((x) => (x.id === taskFor.id ? { ...x, task_id: taskId } : x))); setTaskFor(null); router.refresh(); }} /> : null}
    </div>
  );
}

function TaskDialog({ officeId, msg, onClose, onDone }: { officeId: string; msg: Msg; onClose: () => void; onDone: (id: string) => void }) {
  const people = usePeople().filter((p) => p.active);
  const [title, setTitle] = useState(msg.body.split("\n")[0].slice(0, 200));
  const [assignee, setAssignee] = useState("");
  const [due, setDue] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title="Transformar em tarefa" className="w-[min(94vw,480px)]">
        <form className="flex flex-col gap-4" onSubmit={async (e) => {
          e.preventDefault(); setBusy(true);
          const r = await messageToTask({ officeId, messageId: msg.id, title, assigneeId: assignee || null, dueDate: due || null });
          setBusy(false);
          if (!r.ok || !r.data) return toast.error((!r.ok && r.error) || "Não foi possível criar.");
          toast.success("Tarefa criada"); onDone(r.data.taskId);
        }}>
          <Field label="Tarefa" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
          <div className="grid grid-cols-2 gap-3">
            <SelectField label="Responsável" value={assignee} onChange={(e) => setAssignee(e.target.value)} options={people.map((p) => ({ value: p.id, label: p.name }))} placeholder="Ninguém" />
            <Field label="Prazo" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
          </div>
          <p className="text-[13px] text-text-2">A mensagem vai junto, nas observações da tarefa.</p>
          <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button><Button type="submit" loading={busy}>Criar tarefa</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
