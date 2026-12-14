/** Integração com a API Pública do DataJud (CNJ): capa e movimentações de processos públicos. */
const UF = ["", "ac", "al", "ap", "am", "ba", "ce", "df", "es", "go", "ma", "mt", "ms", "mg", "pa", "pb", "pr", "pe", "pi", "rj", "rn", "rs", "ro", "rr", "sc", "se", "sp", "to"];
// Chave pública divulgada pelo CNJ na wiki do DataJud. Se o CNJ trocar, defina DATAJUD_API_KEY na Vercel.
const PUBLIC_KEY = "TXpyMllLSUJIOW84aDU4bldtY2M6ZnQxaTN0WkxRcENaanQzWU9aRGw2dw==";

/** Descobre o tribunal pelo número CNJ (NNNNNNN-DD.AAAA.J.TR.OOOO). */
export function tribunalAlias(number: string): string | null {
  const d = number.replace(/\D/g, "");
  if (d.length !== 20) return null;
  const j = d[13];
  const tr = Number(d.slice(14, 16));
  switch (j) {
    case "3": return "stj";
    case "4": return tr >= 1 && tr <= 6 ? `trf${tr}` : null;
    case "5": return tr === 0 ? "tst" : tr <= 24 ? `trt${tr}` : null;
    case "6": return UF[tr] ? `tre-${UF[tr]}` : null;
    case "7": return "stm";
    case "8": return UF[tr] ? (UF[tr] === "df" ? "tjdft" : `tj${UF[tr]}`) : null;
    case "9": return ({ 13: "tjmmg", 21: "tjmrs", 26: "tjmsp" } as Record<number, string>)[tr] ?? null;
    default: return null;
  }
}

export type Movement = { key: string; date: string; text: string };
type Raw = { codigo?: number; nome?: string; dataHora?: string; complementosTabelados?: { nome?: string; descricao?: string }[] };
type Hit = { _source: { grau?: string; movimentos?: Raw[]; classe?: { nome?: string }; orgaoJulgador?: { nome?: string }; dataHoraUltimaAtualizacao?: string } };

export type DataJudResult =
  | { ok: true; found: false }
  | { ok: true; found: true; movements: Movement[]; summary: string }
  | { ok: false; error: string };

const GRAU: Record<string, string> = { G1: "1º grau", G2: "2º grau", JE: "Juizado", TR: "Turma Recursal", SUP: "Tribunal superior" };

export async function fetchDataJud(number: string): Promise<DataJudResult> {
  const alias = tribunalAlias(number);
  if (!alias) return { ok: false, error: "Não reconheci o tribunal por este número CNJ." };
  const key = process.env.DATAJUD_API_KEY || PUBLIC_KEY;
  let res: Response;
  try {
    res = await fetch(`https://api-publica.datajud.cnj.jus.br/api_publica_${alias}/_search`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `APIKey ${key}` },
      body: JSON.stringify({ size: 10, query: { match: { numeroProcesso: number.replace(/\D/g, "") } } }),
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    return { ok: false, error: "O DataJud não respondeu. Tente de novo em alguns minutos." };
  }
  if (res.status === 401 || res.status === 403) return { ok: false, error: "A chave do DataJud foi trocada pelo CNJ. Atualize DATAJUD_API_KEY na Vercel." };
  if (!res.ok) return { ok: false, error: `O DataJud devolveu um erro (${res.status}).` };
  const body = (await res.json()) as { hits?: { hits?: Hit[] } };
  const hits = body.hits?.hits ?? [];
  if (!hits.length) return { ok: true, found: false };
  const seen = new Set<string>();
  const movements: Movement[] = [];
  for (const h of hits) {
    const grau = h._source.grau ?? "";
    for (const m of h._source.movimentos ?? []) {
      if (!m.dataHora || !m.nome) continue;
      const key = `${grau}|${m.codigo ?? ""}|${m.dataHora}|${m.nome}`.slice(0, 300);
      if (seen.has(key)) continue;
      seen.add(key);
      const extra = (m.complementosTabelados ?? []).map((c) => c.nome).filter((x): x is string => !!x && x !== m.nome);
      const text = `${m.nome}${extra.length ? ` (${extra.join(", ")})` : ""}${hits.length > 1 && GRAU[grau] ? ` · ${GRAU[grau]}` : ""}`.slice(0, 1000);
      const date = new Date(m.dataHora).toLocaleDateString("sv-SE", { timeZone: "America/Fortaleza" });
      movements.push({ key, date, text });
    }
  }
  const first = hits[0]._source;
  const summary = [first.classe?.nome, first.orgaoJulgador?.nome].filter(Boolean).join(" · ").slice(0, 200);
  return { ok: true, found: true, movements, summary };
}
