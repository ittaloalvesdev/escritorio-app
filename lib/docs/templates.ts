/**
 * Modelos de documentos. O texto usa uma marcação simples, que o advogado pode editar:
 *  - "# Título" no primeiro parágrafo: título centralizado em negrito;
 *  - "**texto**": negrito;
 *  - "> " no início do parágrafo: centralizado (data, assinaturas);
 *  - parágrafos separados por linha em branco; "[...]" marca o que falta preencher.
 */
export type TemplateKey = "contrato" | "procuracao" | "hipossuficiencia";
export const TEMPLATES: { key: TemplateKey; label: string; file: string }[] = [
  { key: "contrato", label: "Contrato de honorários", file: "Contrato de honorários" },
  { key: "procuracao", label: "Procuração", file: "Procuração" },
  { key: "hipossuficiencia", label: "Declaração de hipossuficiência", file: "Declaração de hipossuficiência" },
];

export type DocData = {
  client: {
    kind: "pf" | "pj"; name: string; document: string | null; rg: string | null; profession: string | null; marital_status: string | null;
    street: string | null; number: string | null; complement: string | null; district: string | null; city: string | null; uf: string | null; cep: string | null;
    email: string | null; phone: string | null; contact_name: string | null;
  };
  lawyer: { name: string; oab: string | null; email: string | null };
  office: { name: string; city: string | null; uf: string | null; email: string | null; phone: string | null };
  caseInfo: { title: string; number: string | null; court: string | null } | null;
  fee: { type: "fixo" | "mensal" | "exito" | "misto"; total: string | null; installments: number; firstDue: string | null; successPercent: string | null } | null;
  object: string;
  date: Date;
};

const MISSING = (what: string) => `[${what}]`;
const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

function fmtDoc(d: string | null, kind: "pf" | "pj") {
  if (!d) return MISSING(kind === "pj" ? "CNPJ" : "CPF");
  return d.length === 11 ? d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4") : d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
}
function address(c: DocData["client"]) {
  if (!c.street && !c.city) return `residente e domiciliado(a) em ${MISSING("endereço completo")}`;
  const parts = [
    c.street ? `${c.street}${c.number ? `, nº ${c.number}` : ", s/n"}` : MISSING("rua e número"),
    c.complement, c.district ? `bairro ${c.district}` : null,
    `${c.city ?? MISSING("cidade")}/${c.uf ?? MISSING("UF")}`,
    c.cep ? `CEP ${c.cep.replace(/(\d{5})(\d{3})/, "$1-$2")}` : null,
  ].filter(Boolean);
  return `${c.kind === "pj" ? "com sede na" : "residente e domiciliado(a) na"} ${parts.join(", ")}`;
}
export function qualify(c: DocData["client"]) {
  if (c.kind === "pj") {
    return `**${c.name.toUpperCase()}**, pessoa jurídica de direito privado, inscrita no CNPJ sob o nº ${fmtDoc(c.document, "pj")}, ${address(c)}${c.contact_name ? `, neste ato representada por ${c.contact_name}` : `, neste ato representada por ${MISSING("representante legal")}`}${c.email ? `, e-mail ${c.email}` : ""}`;
  }
  return `**${c.name.toUpperCase()}**, brasileiro(a), ${c.marital_status?.toLowerCase() || MISSING("estado civil")}, ${c.profession?.toLowerCase() || MISSING("profissão")}, portador(a) do RG nº ${c.rg || MISSING("RG")}, inscrito(a) no CPF sob o nº ${fmtDoc(c.document, "pf")}, ${address(c)}${c.email ? `, e-mail ${c.email}` : ""}`;
}
function lawyerQ(d: DocData) {
  const place = d.office.city ? `${d.office.city}/${d.office.uf ?? ""}` : MISSING("cidade do escritório");
  return `**${d.lawyer.name.toUpperCase()}**, advogado(a) inscrito(a) na ${d.lawyer.oab ?? MISSING("OAB/UF e número")}, com escritório profissional em ${place}${d.lawyer.email || d.office.email ? `, e-mail ${d.lawyer.email || d.office.email}` : ""}`;
}
const place = (d: DocData) => (d.office.city ? `${d.office.city}${d.office.uf ? `/${d.office.uf}` : ""}` : MISSING("cidade"));
const dateLine = (d: DocData) => `> ${place(d)}, ${d.date.getDate()} de ${MONTHS[d.date.getMonth()]} de ${d.date.getFullYear()}.`;
const sign = (name: string, extra: string) => `> ______________________________________\n> **${name.toUpperCase()}**\n> ${extra}`;
const ORD = ["PRIMEIRA", "SEGUNDA", "TERCEIRA", "QUARTA", "QUINTA", "SEXTA", "SÉTIMA", "OITAVA", "NONA", "DÉCIMA", "DÉCIMA PRIMEIRA", "DÉCIMA SEGUNDA"];

function feeText(d: DocData): string[] {
  const f = d.fee;
  if (!f) return [`Pelos serviços ora contratados, o(a) CONTRATANTE pagará ao(à) CONTRATADO(A) honorários no valor de ${MISSING("valor e forma de pagamento")}.`];
  const out: string[] = [];
  if (f.type !== "exito") {
    const total = f.total ?? MISSING("valor");
    if (f.type === "mensal") out.push(`Pelos serviços ora contratados, o(a) CONTRATANTE pagará ao(à) CONTRATADO(A) honorários mensais, somando ${total} no período contratado${f.installments > 1 ? `, em ${f.installments} parcelas mensais` : ""}${f.firstDue ? `, a primeira com vencimento em ${f.firstDue}` : ""}.`);
    else out.push(`Pelos serviços ora contratados, o(a) CONTRATANTE pagará ao(à) CONTRATADO(A) honorários no valor total de ${total}${f.installments > 1 ? `, divididos em ${f.installments} parcelas mensais e sucessivas` : ", em parcela única"}${f.firstDue ? `, com ${f.installments > 1 ? "a primeira " : ""}vencimento em ${f.firstDue}` : ""}.`);
  }
  if (f.type === "exito" || f.type === "misto") {
    out.push(`${f.type === "misto" ? "Além disso, em" : "Em"} caso de êxito, o(a) CONTRATANTE pagará ao(à) CONTRATADO(A) o percentual de ${f.successPercent ? `${f.successPercent}%` : MISSING("percentual")} sobre o proveito econômico obtido, seja por decisão judicial, acordo ou pagamento administrativo, devido no momento do recebimento.`);
  }
  return out;
}

export function buildText(key: TemplateKey, d: DocData): string {
  const c = d.client;
  const caseRef = d.caseInfo
    ? `${d.caseInfo.title}${d.caseInfo.number ? `, processo nº ${d.caseInfo.number}` : ""}${d.caseInfo.court ? `, em trâmite no(a) ${d.caseInfo.court}` : ""}`
    : null;
  const object = d.object.trim() || (caseRef ? `o patrocínio da causa ${caseRef}` : MISSING("descrever o serviço contratado"));
  const docLine = c.kind === "pj" ? `CNPJ ${fmtDoc(c.document, "pj")}` : `CPF ${fmtDoc(c.document, "pf")}`;

  if (key === "procuracao") {
    return [
      "# PROCURAÇÃO AD JUDICIA ET EXTRA",
      `**OUTORGANTE:** ${qualify(c)}.`,
      `**OUTORGADO(A):** ${lawyerQ(d)}.`,
      `**PODERES:** pelo presente instrumento, o(a) OUTORGANTE nomeia e constitui o(a) OUTORGADO(A) seu(sua) procurador(a), conferindo-lhe os poderes da cláusula ad judicia et extra para o foro em geral, em qualquer juízo, instância ou tribunal, podendo propor as ações competentes e defendê-lo(a) nas contrárias, seguindo umas e outras até final decisão, usando os recursos legais e acompanhando-os, conferindo-lhe ainda os poderes especiais para confessar, reconhecer a procedência do pedido, transigir, desistir, renunciar ao direito sobre o qual se funda a ação, receber, dar quitação, firmar compromisso e assinar declaração de hipossuficiência econômica (art. 105 do Código de Processo Civil), podendo ainda substabelecer esta a outrem, com ou sem reserva de iguais poderes.`,
      `**FINALIDADE:** ${d.object.trim() || (caseRef ? `atuar em ${caseRef}` : MISSING("finalidade específica, se houver"))}.`,
      dateLine(d),
      sign(c.name, docLine),
    ].join("\n\n");
  }

  if (key === "hipossuficiencia") {
    return [
      "# DECLARAÇÃO DE HIPOSSUFICIÊNCIA ECONÔMICA",
      `${qualify(c)}, **DECLARA**, para os devidos fins e sob as penas da lei, que não possui condições de arcar com as custas processuais e os honorários advocatícios sem prejuízo do próprio sustento e do sustento de sua família, razão pela qual requer os benefícios da gratuidade da justiça, nos termos dos arts. 98 e 99 do Código de Processo Civil.`,
      "Declara, ainda, estar ciente de que a falsidade desta declaração pode sujeitá-lo(a) às sanções civis, administrativas e penais cabíveis.",
      dateLine(d),
      sign(c.name, docLine),
    ].join("\n\n");
  }

  let n = 0;
  const clause = (title: string, ...paras: string[]) => [`**CLÁUSULA ${ORD[n++]} – ${title}**`, ...paras];
  return [
    "# CONTRATO DE PRESTAÇÃO DE SERVIÇOS ADVOCATÍCIOS E HONORÁRIOS",
    `**CONTRATANTE:** ${qualify(c)}.`,
    `**CONTRATADO(A):** ${lawyerQ(d)}.`,
    "As partes acima identificadas têm, entre si, justo e acertado o presente contrato de prestação de serviços advocatícios, que se regerá pelas cláusulas seguintes e pela Lei nº 8.906/1994 (Estatuto da Advocacia e da OAB).",
    ...clause("DO OBJETO", `O presente contrato tem por objeto a prestação de serviços advocatícios pelo(a) CONTRATADO(A) ao(à) CONTRATANTE, consistentes em ${object}.`),
    ...clause("DOS HONORÁRIOS", ...feeText(d), "O atraso no pagamento de qualquer parcela sujeitará o(a) CONTRATANTE à multa de 2% (dois por cento), juros de mora de 1% (um por cento) ao mês e correção monetária, podendo o(a) CONTRATADO(A) considerar vencidas as demais parcelas."),
    ...clause("DOS HONORÁRIOS DE SUCUMBÊNCIA", "Os honorários de sucumbência, se houver, pertencem exclusivamente ao(à) CONTRATADO(A), nos termos do art. 23 da Lei nº 8.906/1994, e não se confundem com os honorários ora contratados."),
    ...clause("DAS DESPESAS", "As custas processuais, taxas, emolumentos, perícias, cópias, deslocamentos e demais despesas necessárias ao andamento dos serviços correrão por conta do(a) CONTRATANTE, salvo concessão da gratuidade da justiça."),
    ...clause("DAS OBRIGAÇÕES DO(A) CONTRATANTE", "O(A) CONTRATANTE compromete-se a fornecer, com veracidade e no prazo solicitado, os documentos e as informações necessários ao bom desempenho dos serviços, e a manter atualizados seus dados de contato."),
    ...clause("DA NATUREZA DA OBRIGAÇÃO", "A obrigação do(a) CONTRATADO(A) é de meio, e não de resultado, comprometendo-se a empregar todo o zelo e a técnica necessários à defesa dos interesses do(a) CONTRATANTE."),
    ...clause("DA RESCISÃO", "O presente contrato poderá ser rescindido por qualquer das partes, mediante comunicação por escrito. Em caso de revogação do mandato ou rescisão sem culpa do(a) CONTRATADO(A), serão devidos os honorários proporcionais aos serviços já prestados, sem prejuízo dos honorários de sucumbência."),
    ...clause("DO TÍTULO EXECUTIVO", "Este contrato constitui título executivo extrajudicial, nos termos do art. 24 da Lei nº 8.906/1994."),
    ...clause("DA PROTEÇÃO DE DADOS", "O(A) CONTRATANTE autoriza o tratamento de seus dados pessoais pelo(a) CONTRATADO(A) exclusivamente para a execução deste contrato e o exercício regular de direitos em processo judicial ou administrativo, nos termos da Lei nº 13.709/2018 (LGPD)."),
    ...clause("DO FORO", `Fica eleito o foro da comarca de ${place(d)} para dirimir quaisquer dúvidas oriundas do presente contrato.`),
    "E, por estarem assim justas e contratadas, as partes assinam o presente instrumento em duas vias de igual teor e forma, na presença de duas testemunhas.",
    dateLine(d),
    sign(c.name, `CONTRATANTE · ${docLine}`),
    sign(d.lawyer.name, `CONTRATADO(A) · ${d.lawyer.oab ?? MISSING("OAB")}`),
    "**TESTEMUNHAS:**",
    "1. ____________________________________  CPF: ____________________\n\n2. ____________________________________  CPF: ____________________",
  ].join("\n\n");
}

// ---------- Marcação -> blocos para PDF e Word ----------
export type Run = { text: string; bold: boolean };
export type Block = { kind: "title" | "center" | "para"; lines: Run[][] };

function runs(text: string): Run[] {
  const out: Run[] = [];
  text.split(/(\*\*[^*]+\*\*)/g).forEach((part) => {
    if (!part) return;
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) out.push({ text: part.slice(2, -2), bold: true });
    else out.push({ text: part, bold: false });
  });
  return out;
}

export function parse(text: string): Block[] {
  return text.replace(/\r/g, "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).map((p, i) => {
    if (i === 0 && p.startsWith("# ")) return { kind: "title" as const, lines: [[{ text: p.slice(2).trim(), bold: true }]] };
    const lines = p.split("\n");
    if (lines.every((l) => l.startsWith(">"))) return { kind: "center" as const, lines: lines.map((l) => runs(l.replace(/^>\s?/, ""))) };
    return { kind: "para" as const, lines: lines.map((l) => runs(l)) };
  });
}
