import "server-only";
import { PDFDocument, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { SERIF_BOLD, SERIF_REGULAR } from "./fonts";
import {
  AlignmentType, Document, Footer, Header, HorizontalPositionRelativeFrom, ImageRun, Packer, Paragraph, TextRun,
  TextWrappingType, VerticalPositionRelativeFrom, convertMillimetersToTwip,
} from "docx";
import type { Block, Run } from "./templates";

export type Letterhead = { image: Uint8Array | null; imageType: "jpg" | "png"; margins: { top: number; right: number; bottom: number; left: number }; font: string };

const CM = 28.3465; // pontos por centímetro
const A4 = { w: 595.28, h: 841.89 };
const SIZE = 12;
const LEAD = SIZE * 1.5;


const safe = (s: string) => s.replace(/\t/g, " ");

type Word = { text: string; bold: boolean; w: number; space: number };

function words(line: Run[], reg: PDFFont, bold: PDFFont): Word[] {
  const out: Word[] = [];
  for (const r of line) {
    const f = r.bold ? bold : reg;
    const parts = safe(r.text).split(/(\s+)/);
    for (const p of parts) {
      if (!p) continue;
      if (/^\s+$/.test(p)) { if (out.length) out[out.length - 1].space = f.widthOfTextAtSize(" ", SIZE); continue; }
      out.push({ text: p, bold: r.bold, w: f.widthOfTextAtSize(p, SIZE), space: 0 });
    }
  }
  return out;
}

export async function renderPdf(blocks: Block[], lh: Letterhead): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const reg = await pdf.embedFont(Buffer.from(SERIF_REGULAR, "base64"), { subset: true });
  const bold = await pdf.embedFont(Buffer.from(SERIF_BOLD, "base64"), { subset: true });
  let bg: PDFImage | null = null;
  if (lh.image) bg = lh.imageType === "png" ? await pdf.embedPng(lh.image) : await pdf.embedJpg(lh.image);
  const m = { top: lh.margins.top * CM, right: lh.margins.right * CM, bottom: lh.margins.bottom * CM, left: lh.margins.left * CM };
  const width = A4.w - m.left - m.right;
  let page: PDFPage = null as unknown as PDFPage;
  let y = 0;
  const newPage = () => {
    page = pdf.addPage([A4.w, A4.h]);
    if (bg) page.drawImage(bg, { x: 0, y: 0, width: A4.w, height: A4.h });
    y = A4.h - m.top;
  };
  newPage();
  const ensure = (h: number) => { if (y - h < m.bottom) newPage(); };

  for (const b of blocks) {
    if (b.kind === "title") ensure(LEAD * 3);
    if (b.kind === "center") ensure(LEAD * b.lines.length);
    for (const line of b.lines) {
      const ws = words(line, reg, bold);
      if (!ws.length) { y -= LEAD; continue; }
      // quebra em linhas
      const rows: Word[][] = [];
      let cur: Word[] = []; let curW = 0;
      for (const w of ws) {
        const add = cur.length ? cur[cur.length - 1].space : 0;
        if (cur.length && curW + add + w.w > width) { rows.push(cur); cur = []; curW = 0; }
        curW += (cur.length ? add : 0) + w.w; cur.push(w);
      }
      if (cur.length) rows.push(cur);
      rows.forEach((row, i) => {
        ensure(LEAD);
        const natural = row.reduce((a, w, j) => a + w.w + (j < row.length - 1 ? w.space : 0), 0);
        const gaps = row.slice(0, -1).filter((w) => w.space > 0).length;
        const last = i === rows.length - 1;
        let x = m.left;
        let gap = 0;
        if (b.kind !== "para") x = m.left + (width - natural) / 2;
        else if (!last && gaps > 0) gap = (width - natural) / gaps;
        y -= SIZE;
        row.forEach((w, j) => {
          page.drawText(w.text, { x, y, size: SIZE, font: w.bold ? bold : reg });
          x += w.w + (j < row.length - 1 && w.space > 0 ? w.space + gap : 0);
        });
        y -= LEAD - SIZE;
      });
    }
    y -= b.kind === "title" ? LEAD : LEAD * 0.6;
  }
  pdf.setTitle(blocks[0]?.lines[0]?.map((r) => r.text).join("") ?? "Documento");
  pdf.setProducer("Nosso Jurídico");
  return pdf.save();
}

export async function renderDocx(blocks: Block[], lh: Letterhead): Promise<Uint8Array> {
  const mm = (cm: number) => convertMillimetersToTwip(cm * 10);
  const bg = lh.image
    ? new Paragraph({
        children: [new ImageRun({
          type: lh.imageType, data: lh.image, transformation: { width: 794, height: 1123 },
          floating: {
            horizontalPosition: { relative: HorizontalPositionRelativeFrom.PAGE, offset: 0 },
            verticalPosition: { relative: VerticalPositionRelativeFrom.PAGE, offset: 0 },
            behindDocument: true, allowOverlap: true, wrap: { type: TextWrappingType.NONE },
          },
        })],
      })
    : new Paragraph({});
  const children: Paragraph[] = [];
  for (const b of blocks) {
    b.lines.forEach((line, i) => {
      children.push(new Paragraph({
        alignment: b.kind === "para" ? AlignmentType.JUSTIFIED : AlignmentType.CENTER,
        spacing: { line: 360, after: i === b.lines.length - 1 ? (b.kind === "title" ? 360 : 200) : 0 },
        children: line.map((r) => new TextRun({ text: r.text, bold: r.bold || b.kind === "title" })),
      }));
    });
  }
  const doc = new Document({
    creator: "Nosso Jurídico",
    styles: { default: { document: { run: { font: lh.font, size: 24 } } } },
    sections: [{
      properties: {
        page: {
          size: { width: mm(21), height: mm(29.7) },
          margin: { top: mm(lh.margins.top), right: mm(lh.margins.right), bottom: mm(lh.margins.bottom), left: mm(lh.margins.left), header: mm(0.5), footer: mm(0.5) },
        },
      },
      headers: { default: new Header({ children: [bg] }) },
      footers: { default: new Footer({ children: [new Paragraph({})] }) },
      children,
    }],
  });
  return new Uint8Array(await Packer.toBuffer(doc));
}
