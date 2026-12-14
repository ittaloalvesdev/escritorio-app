/**
 * Converte o timbrado enviado (imagem da página ou arquivo do Word) em uma imagem A4
 * e lê as margens. Roda no navegador: desenha as imagens do cabeçalho e do rodapé
 * do .docx em um canvas, nas posições do Word.
 */
import { unzipSync, strFromU8 } from "fflate";

export type Margins = { top: number; right: number; bottom: number; left: number };
export type ImportedLetterhead = { blob: Blob; margins: Margins | null; warnings: string[]; previewUrl: string };

const W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const R_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const EMU_PER_TWIP = 635;
const PX_W = 1654; // A4 a 200 dpi

const byLocal = (el: Element | Document, name: string) => Array.from(el.getElementsByTagNameNS("*", name));
const attr = (el: Element | undefined | null, name: string) => (el ? el.getAttributeNS(W_NS, name) ?? el.getAttribute(`w:${name}`) : null);

function rels(files: Record<string, Uint8Array>, part: string): Record<string, string> {
  const dir = part.slice(0, part.lastIndexOf("/") + 1);
  const relPath = `${dir}_rels/${part.slice(dir.length)}.rels`;
  const raw = files[relPath];
  if (!raw) return {};
  const xml = new DOMParser().parseFromString(strFromU8(raw), "application/xml");
  const out: Record<string, string> = {};
  for (const r of Array.from(xml.getElementsByTagName("Relationship"))) {
    const target = r.getAttribute("Target") ?? "";
    out[r.getAttribute("Id") ?? ""] = target.startsWith("/") ? target.slice(1) : `${dir}${target}`.replace(/[^/]+\/\.\.\//g, "");
  }
  return out;
}

async function loadImage(bytes: Uint8Array, path: string): Promise<HTMLImageElement> {
  const ext = path.split(".").pop()?.toLowerCase();
  const type = ext === "png" ? "image/png" : ext === "gif" ? "image/gif" : ext === "bmp" ? "image/bmp" : ext === "svg" ? "image/svg+xml" : "image/jpeg";
  const url = URL.createObjectURL(new Blob([bytes.slice().buffer as ArrayBuffer], { type }));
  const img = new Image();
  await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
  return img;
}

async function fromDocx(file: File): Promise<{ canvas: HTMLCanvasElement; margins: Margins; warnings: string[] }> {
  const files = unzipSync(new Uint8Array(await file.arrayBuffer()));
  const docXml = files["word/document.xml"];
  if (!docXml) throw new Error("Este arquivo não parece um .docx do Word.");
  const doc = new DOMParser().parseFromString(strFromU8(docXml), "application/xml");
  const sect = byLocal(doc, "sectPr").pop();
  const pgSz = sect ? byLocal(sect, "pgSz")[0] : undefined;
  const pgMar = sect ? byLocal(sect, "pgMar")[0] : undefined;
  const tw = (v: string | null, d: number) => (v && !Number.isNaN(Number(v)) ? Number(v) : d);
  const page = { w: tw(attr(pgSz, "w"), 11906), h: tw(attr(pgSz, "h"), 16838) };
  const mar = { top: tw(attr(pgMar, "top"), 1701), right: tw(attr(pgMar, "right"), 1134), bottom: tw(attr(pgMar, "bottom"), 1134), left: tw(attr(pgMar, "left"), 1701), header: tw(attr(pgMar, "header"), 709), footer: tw(attr(pgMar, "footer"), 709) };
  const E = (twips: number) => twips * EMU_PER_TWIP;
  const P = { w: E(page.w), h: E(page.h) };
  const scale = PX_W / P.w;
  const canvas = document.createElement("canvas");
  canvas.width = PX_W; canvas.height = Math.round(P.h * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  const warnings: string[] = [];

  const docRels = rels(files, "word/document.xml");
  const parts: { path: string; kind: "header" | "footer" | "body" }[] = [];
  if (sect) {
    for (const k of ["headerReference", "footerReference"] as const) {
      const refs = byLocal(sect, k);
      const def = refs.find((r) => attr(r, "type") === "default") ?? refs[0];
      const id = def ? def.getAttributeNS(R_NS, "id") ?? def.getAttribute("r:id") : null;
      if (id && docRels[id]) parts.push({ path: docRels[id], kind: k === "headerReference" ? "header" : "footer" });
    }
  }
  if (!parts.length) Object.keys(files).filter((f) => /^word\/(header|footer)\d*\.xml$/.test(f)).forEach((f) => parts.push({ path: f, kind: f.includes("header") ? "header" : "footer" }));
  parts.push({ path: "word/document.xml", kind: "body" });

  let drawn = 0;
  for (const part of parts) {
    const raw = files[part.path];
    if (!raw) continue;
    const xml = part.path === "word/document.xml" ? doc : new DOMParser().parseFromString(strFromU8(raw), "application/xml");
    const r = rels(files, part.path);
    let inlineY = part.kind === "header" ? E(mar.header) : 0;
    const drawings = [...byLocal(xml, "anchor"), ...byLocal(xml, "inline")];
    for (const d of drawings) {
      const isAnchor = d.localName === "anchor";
      if (part.kind === "body" && !(isAnchor && d.getAttribute("behindDoc") === "1")) continue;
      const blip = byLocal(d, "blip")[0];
      const embed = blip?.getAttributeNS(R_NS, "embed") ?? blip?.getAttribute("r:embed");
      const media = embed ? r[embed] : null;
      if (!media || !files[media]) continue;
      if (/\.(emf|wmf)$/i.test(media)) { warnings.push("Uma imagem do timbrado está em formato antigo do Word (EMF/WMF) e ficou de fora. Salve o timbrado como PDF ou imagem e envie a imagem da página."); continue; }
      const ext = byLocal(d, "extent")[0];
      const cx = Number(ext?.getAttribute("cx") ?? 0), cy = Number(ext?.getAttribute("cy") ?? 0);
      if (!cx || !cy) continue;
      let x: number, y: number;
      if (isAnchor) {
        const ph = byLocal(d, "positionH")[0], pv = byLocal(d, "positionV")[0];
        const hRel = ph?.getAttribute("relativeFrom") ?? "column";
        const hArea = hRel === "page" ? [0, P.w] : [E(mar.left), P.w - E(mar.right)];
        const hOff = byLocal(ph ?? d, "posOffset")[0]?.textContent, hAlign = byLocal(ph ?? d, "align")[0]?.textContent;
        x = hOff != null ? hArea[0] + Number(hOff) : hAlign === "center" ? (hArea[0] + hArea[1] - cx) / 2 : hAlign === "right" ? hArea[1] - cx : hArea[0];
        const vRel = pv?.getAttribute("relativeFrom") ?? "paragraph";
        const vArea = vRel === "page" ? [0, P.h] : vRel === "margin" ? [E(mar.top), P.h - E(mar.bottom)] : vRel === "topMargin" ? [0, E(mar.top)] : vRel === "bottomMargin" ? [P.h - E(mar.bottom), P.h]
          : part.kind === "footer" ? [P.h - E(mar.footer) - cy, P.h] : part.kind === "header" ? [E(mar.header), P.h] : [E(mar.top), P.h];
        const vOff = byLocal(pv ?? d, "posOffset")[0]?.textContent, vAlign = byLocal(pv ?? d, "align")[0]?.textContent;
        y = vOff != null ? vArea[0] + Number(vOff) : vAlign === "center" ? (vArea[0] + vArea[1] - cy) / 2 : vAlign === "bottom" ? vArea[1] - cy : vArea[0];
      } else {
        let p: Element | null = d; while (p && p.localName !== "p") p = p.parentElement;
        const jc = p ? attr(byLocal(p, "jc")[0], "val") : null;
        x = jc === "center" ? (P.w - cx) / 2 : jc === "right" || jc === "end" ? P.w - E(mar.right) - cx : E(mar.left);
        if (part.kind === "footer") y = P.h - E(mar.footer) - cy;
        else { y = inlineY; inlineY += cy; }
      }
      try {
        const img = await loadImage(files[media], media);
        ctx.drawImage(img, x * scale, y * scale, cx * scale, cy * scale);
        drawn++;
      } catch { warnings.push("Uma das imagens do timbrado não pôde ser lida."); }
    }
    if (part.kind !== "body" && byLocal(xml, "t").some((t) => (t.textContent ?? "").trim())) {
      warnings.push(`O ${part.kind === "header" ? "cabeçalho" : "rodapé"} tem texto digitado, que não entra na imagem. Se ele for importante, envie o timbrado como imagem da página.`);
    }
  }
  if (!drawn) throw new Error("Não achei imagens no cabeçalho ou no rodapé deste arquivo. Envie a imagem da página timbrada (PNG ou JPG).");
  const cm = (t: number) => Math.round((t / 567) * 10) / 10;
  return { canvas, margins: { top: cm(mar.top), right: cm(mar.right), bottom: cm(mar.bottom), left: cm(mar.left) }, warnings: [...new Set(warnings)] };
}

export async function importLetterhead(file: File): Promise<ImportedLetterhead> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".doc")) throw new Error("Arquivos .doc antigos não são aceitos. No Word, use Salvar como → .docx, ou envie a imagem da página.");
  if (name.endsWith(".docx")) {
    const { canvas, margins, warnings } = await fromDocx(file);
    let blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/png"));
    if (!blob || blob.size > 4.5 * 1024 * 1024) blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.9));
    if (!blob) throw new Error("Não foi possível montar a imagem do timbrado.");
    return { blob, margins, warnings, previewUrl: URL.createObjectURL(blob) };
  }
  if (!["image/png", "image/jpeg"].includes(file.type)) throw new Error("Envie o arquivo do Word (.docx) ou a imagem da página (PNG ou JPG).");
  if (file.size > 5 * 1024 * 1024) throw new Error("A imagem passa de 5 MB.");
  const img = await loadImage(new Uint8Array(await file.arrayBuffer()), file.name);
  const ratio = img.naturalHeight / img.naturalWidth;
  const warnings = ratio < 1.3 || ratio > 1.5 ? ["A imagem não tem o formato de uma folha A4 em pé: ela será esticada para a página inteira."] : [];
  return { blob: file, margins: null, warnings, previewUrl: URL.createObjectURL(file) };
}
