"use server";

import { z } from "zod";
import { db, type Result } from "@/modules/shared";
import { formatCNJ, formatDate } from "@/lib/utils/format";

const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";

const SYSTEM = `Você é o assistente jurídico do sistema Nosso Jurídico, usado por advogados brasileiros.
Regras:
- Responda em português do Brasil, com linguagem técnica e clara.
- Use só o que está no contexto do processo, nos documentos enviados e no seu conhecimento geral do direito brasileiro.
- Nunca invente jurisprudência, número de processo, súmula ou artigo. Se não tiver certeza de uma referência, diga que é preciso conferir.
- Aponte o que falta de informação para uma resposta segura.
- Rascunhos de peças são pontos de partida: marque com [COMPLETAR] o que o advogado precisa preencher.
- Termine lembrando, em uma linha, que o texto deve ser revisado pelo advogado responsável.`;

export async function assistantAvailable() {
  return !!process.env.ANTHROPIC_API_KEY;
}

type Msg = { role: "user" | "assistant"; text: string };

/**
 * Envia a pergunta ao modelo com o contexto do processo escolhido e, se
 * pedido, os PDFs do processo. Só vai o que a pessoa escolheu; cada uso
 * fica registrado (sem o conteúdo).
 */
export async function askAssistant(input: unknown): Promise<Result<{ text: string }>> {
  const p = z
    .object({
      officeId: z.string().uuid(),
      caseId: z.string().uuid().nullable().optional(),
      documentIds: z.array(z.string().uuid()).max(3).default([]),
      history: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(20000) })).max(12).default([]),
      prompt: z.string().trim().min(2, "Escreva sua pergunta.").max(8000),
      action: z.string().max(40).default("pergunta"),
    })
    .safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Pedido inválido." };
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return { ok: false, error: "O assistente ainda não foi ativado neste site." };
  const { supabase, user } = await db();
  if (!user) return { ok: false, error: "Sua sessão expirou." };
  const v = p.data;

  // Contexto do processo (o RLS garante que é do escritório da pessoa)
  let context = "";
  if (v.caseId) {
    const [{ data: k }, { data: updates }, { data: parties }] = await Promise.all([
      supabase.from("cases").select("title, number, court, court_unit, action_class, side, opposing_party, status, notes, client:clients(name)").eq("id", v.caseId).eq("office_id", v.officeId).maybeSingle(),
      supabase.from("case_updates").select("happened_on, description").eq("case_id", v.caseId).order("happened_on", { ascending: false }).limit(40),
      supabase.from("case_parties").select("name, role").eq("case_id", v.caseId),
    ]);
    if (!k) return { ok: false, error: "Processo não encontrado." };
    const client = (k.client as unknown as { name: string } | null)?.name;
    context = [
      `PROCESSO: ${k.title}`,
      k.number ? `Número: ${formatCNJ(k.number)}` : "Sem número",
      [k.court, k.court_unit].filter(Boolean).join(" · "),
      k.action_class ? `Classe: ${k.action_class}` : "",
      client ? `Cliente: ${client}${k.side ? ` (polo ${k.side})` : ""}` : "",
      k.opposing_party ? `Parte contrária: ${k.opposing_party}` : "",
      parties?.length ? `Outras partes: ${parties.map((x) => `${x.name} (${x.role})`).join("; ")}` : "",
      `Situação: ${k.status}`,
      k.notes ? `Anotações internas: ${k.notes}` : "",
      updates?.length ? `ANDAMENTOS (mais recentes primeiro):\n${updates.map((u) => `- ${formatDate(u.happened_on)}: ${u.description}`).join("\n")}` : "Sem andamentos registrados.",
    ].filter(Boolean).join("\n");
  }

  // PDFs escolhidos (até 3, até 8 MB cada)
  const docBlocks: unknown[] = [];
  const skipped: string[] = [];
  if (v.documentIds.length) {
    const { data: docs } = await supabase.from("documents").select("id, name, storage_path, mime_type, size_bytes").in("id", v.documentIds).eq("office_id", v.officeId).is("deleted_at", null);
    for (const d of docs ?? []) {
      if (d.mime_type !== "application/pdf" || d.size_bytes > 8 * 1024 * 1024) {
        skipped.push(d.name);
        continue;
      }
      const { data: blob } = await supabase.storage.from("office-files").download(d.storage_path);
      if (!blob) continue;
      docBlocks.push({ type: "document", title: d.name, source: { type: "base64", media_type: "application/pdf", data: Buffer.from(await blob.arrayBuffer()).toString("base64") } });
    }
  }

  const messages = [
    ...v.history.map((m) => ({ role: m.role, content: m.text })),
    {
      role: "user",
      content: [
        ...docBlocks,
        { type: "text", text: [context && `<contexto>\n${context}\n</contexto>`, v.prompt].filter(Boolean).join("\n\n") },
      ],
    },
  ];

  let res: Response;
  try {
    res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model: MODEL, max_tokens: 4000, system: SYSTEM, messages }),
      signal: AbortSignal.timeout(120000),
    });
  } catch {
    return { ok: false, error: "O assistente demorou para responder. Tente de novo." };
  }
  if (!res.ok) {
    return { ok: false, error: res.status === 429 ? "Muitos pedidos seguidos. Aguarde um pouco." : "O assistente não respondeu agora. Tente de novo." };
  }
  const json = (await res.json()) as { content: { type: string; text?: string }[]; usage?: { input_tokens: number; output_tokens: number } };
  const text = json.content.filter((c) => c.type === "text").map((c) => c.text).join("\n").trim();

  await supabase.from("ai_usage").insert({
    office_id: v.officeId, user_id: user.id, case_id: v.caseId ?? null, action: v.action,
    input_tokens: json.usage?.input_tokens ?? null, output_tokens: json.usage?.output_tokens ?? null,
  });

  const note = skipped.length ? `\n\n_(Não li: ${skipped.join(", ")} — só PDFs de até 8 MB.)_` : "";
  return { ok: true, data: { text: text + note } };
}
