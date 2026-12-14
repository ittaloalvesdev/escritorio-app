/** Diário de Justiça Eletrônico Nacional (DJEN/CNJ): comunicações publicadas por número da OAB. */
export type DjenParty = { name: string; polo: string | null };
export type DjenItem = {
  id: string; date: string; tribunal: string; number: string; cls: string | null; organ: string | null; type: string | null;
  text: string; link: string | null; parties: DjenParty[];
};

const strip = (html: string) =>
  html.replace(/<br\s*\/?>/gi, "\n").replace(/<\/p>/gi, "\n").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();

type Raw = Record<string, unknown>;
const sentence = (s: string | null) => (s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : null);
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

function normalize(r: Raw): DjenItem | null {
  const number = String(r.numero_processo ?? r.numeroProcesso ?? r.numeroprocessocommascara ?? "").replace(/\D/g, "");
  if (number.length !== 20) return null;
  const date = String(r.data_disponibilizacao ?? r.datadisponibilizacao ?? r.dataDisponibilizacao ?? "").slice(0, 10);
  const lawyers = new Set(
    (Array.isArray(r.destinatarioadvogados) ? (r.destinatarioadvogados as Raw[]) : [])
      .map((a) => str((a.advogado as Raw | undefined)?.nome) ?? str(a.nome))
      .filter((n): n is string => !!n)
      .map((n) => n.toLowerCase()),
  );
  const parties = Array.isArray(r.destinatarios)
    ? (r.destinatarios as Raw[]).map((d) => ({ name: str(d.nome) ?? "", polo: str(d.polo) })).filter((d) => d.name && !lawyers.has(d.name.toLowerCase()))
    : [];
  return {
    id: String(r.id ?? r.hash ?? `${number}-${date}`),
    date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : new Date().toISOString().slice(0, 10),
    tribunal: str(r.siglaTribunal) ?? "",
    number,
    cls: sentence(str(r.nomeClasse)),
    organ: str(r.nomeOrgao),
    type: str(r.tipoComunicacao) ?? str(r.tipoDocumento),
    text: strip(String(r.texto ?? "")).slice(0, 4000),
    link: str(r.link),
    parties,
  };
}

export type DjenResult = { ok: true; items: DjenItem[]; truncated: boolean } | { ok: false; error: string };

export async function fetchDjen(oab: string, uf: string, from: string, to: string): Promise<DjenResult> {
  const items: DjenItem[] = [];
  const seen = new Set<string>();
  const MAX_PAGES = 20;
  for (let page = 1; page <= MAX_PAGES; page++) {
    const qs = new URLSearchParams({ numeroOab: oab, ufOab: uf, dataDisponibilizacaoInicio: from, dataDisponibilizacaoFim: to, pagina: String(page), itensPorPagina: "50" });
    let res: Response;
    try {
      res = await fetch(`https://comunicaapi.pje.jus.br/api/v1/comunicacao?${qs}`, { headers: { Accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(25000) });
    } catch {
      return { ok: false, error: "O DJEN não respondeu. Tente de novo em alguns minutos." };
    }
    if (res.status === 403) return { ok: false, error: "O DJEN recusou a consulta (ele só atende servidores no Brasil)." };
    if (res.status === 429 || res.status >= 500) {
      if (page > 1) return { ok: true, items, truncated: true };
      return { ok: false, error: "O DJEN está instável agora. Tente de novo em alguns minutos." };
    }
    if (!res.ok) return { ok: false, error: `O DJEN devolveu um erro (${res.status}).` };
    const body = (await res.json().catch(() => null)) as { items?: Raw[]; count?: number } | null;
    const list = body?.items ?? [];
    for (const r of list) {
      const it = normalize(r);
      if (it && !seen.has(it.id)) { seen.add(it.id); items.push(it); }
    }
    if (list.length < 50) return { ok: true, items, truncated: false };
    await new Promise((r) => setTimeout(r, 400));
  }
  return { ok: true, items, truncated: true };
}
