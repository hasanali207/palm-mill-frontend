"use client";

import {
  PDF,
  drawFooters,
  drawLetterhead,
  getCompanyProfile,
  pdfDate,
  pdfNumber,
  pdfText,
  safeFileName,
  setDraw,
  setFill,
  setInk,
  tint,
} from "./brand";

/* ==========================================================================
   Branded table report (A4 landscape by default).
   Used by Reports (orders / payments) and the Payments list export.
   ========================================================================== */

export type ReportCell = string | number;

export type ReportPdfInput = {
  title: string; // "Orders report"
  fileName: string; // without .pdf
  head: string[];
  body: ReportCell[][];
  numeric?: number[]; // column indexes printed right-aligned with thousands
  totals?: number[]; // numeric columns to sum in the footer row
  period?: { from?: string; to?: string };
  filters?: string[]; // "Status: Delivered", "Client: …"
  summary?: { label: string; value: string; tone?: "accent" | "green" | "red" | "ink" }[];
  orientation?: "portrait" | "landscape";
};

export async function getReportPdfBlob(input: ReportPdfInput): Promise<{ blob: Blob; fileName: string }> {
  const [{ jsPDF }, { default: autoTable }, company] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
    getCompanyProfile(),
  ]);

  const doc = new jsPDF({ unit: "pt", format: "a4", orientation: input.orientation ?? "landscape" });
  const M = 36;
  const pageW = doc.internal.pageSize.getWidth();
  const numeric = new Set(input.numeric ?? []);

  const periodText =
    input.period?.from || input.period?.to
      ? `${input.period.from ? pdfDate(input.period.from) : "Start"} - ${input.period.to ? pdfDate(input.period.to) : "Today"}`
      : "All dates";

  let y = drawLetterhead(doc, company, {
    title: input.title,
    margin: M,
    compact: true,
    lines: [
      ["Period", periodText],
      ["Records", pdfNumber(input.body.length)],
    ],
  });

  // ---------- filter chips ----------
  if (input.filters?.length) {
    let x = M;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    for (const f of input.filters) {
      const t = pdfText(f);
      const w = doc.getTextWidth(t) + 16;
      if (x + w > pageW - M) break;
      setFill(doc, PDF.mist);
      setDraw(doc, PDF.line);
      doc.roundedRect(x, y - 10, w, 16, 8, 8, "FD");
      setInk(doc, PDF.text);
      doc.text(t, x + 8, y + 1);
      x += w + 6;
    }
    y += 18;
  }

  // ---------- summary cards ----------
  if (input.summary?.length) {
    const n = input.summary.length;
    const gap = 10;
    const w = (pageW - M * 2 - gap * (n - 1)) / n;
    input.summary.forEach((s, i) => {
      const x = M + i * (w + gap);
      const c =
        s.tone === "green"
          ? PDF.green
          : s.tone === "red"
            ? PDF.red
            : s.tone === "accent"
              ? company.accent
              : PDF.forest;
      setFill(doc, tint(c, 0.92));
      doc.roundedRect(x, y, w, 42, 6, 6, "F");
      setFill(doc, c);
      doc.rect(x, y + 10, 2.5, 22, "F");
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      setInk(doc, PDF.muted);
      doc.text(pdfText(s.label.toUpperCase()), x + 12, y + 16);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      setInk(doc, c);
      doc.text(pdfText(s.value), x + 12, y + 33);
    });
    y += 56;
  }

  // ---------- table ----------
  const totalsRow =
    input.totals?.length && input.body.length
      ? input.head.map((_, i) =>
          i === 0
            ? "TOTAL"
            : input.totals!.includes(i)
              ? pdfNumber(input.body.reduce((s, r) => s + (Number(r[i]) || 0), 0))
              : "",
        )
      : null;

  autoTable(doc, {
    startY: y,
    margin: { left: M, right: M, bottom: 46, top: 40 },
    head: [input.head.map(pdfText)],
    body: input.body.map((r) =>
      r.map((c, i) => (numeric.has(i) && typeof c === "number" ? pdfNumber(c) : pdfText(c))),
    ),
    foot: totalsRow ? [totalsRow] : undefined,
    showFoot: "lastPage",
    theme: "plain",
    styles: { font: "helvetica", fontSize: 7.5, cellPadding: 5, textColor: PDF.text, overflow: "linebreak" },
    headStyles: { fillColor: PDF.sage, textColor: PDF.forest, fontStyle: "bold", fontSize: 7 },
    footStyles: { fillColor: PDF.forest, textColor: PDF.white, fontStyle: "bold", fontSize: 7.5 },
    rowPageBreak: "avoid",
    alternateRowStyles: { fillColor: PDF.mist },
    // numbers, references and dates never wrap; text columns share the rest
    columnStyles: Object.fromEntries([
      [0, { cellWidth: "wrap" as const }],
      ...[...numeric].map((i) => [i, { halign: "right" as const, cellWidth: "wrap" as const }]),
    ]),
    didParseCell: (d) => {
      if (numeric.has(d.column.index)) d.cell.styles.halign = "right";
      // bold totals are a little wider than the body numbers: never wrap them
      if (d.section === "foot") d.cell.styles.overflow = "visible";
      if (d.section === "body" && d.column.index === 0) {
        d.cell.styles.fontStyle = "bold";
        d.cell.styles.textColor = PDF.ink;
      }
    },
    didDrawCell: (d) => {
      if (d.section === "head") {
        setDraw(doc, company.accent);
        doc.setLineWidth(1.2);
        doc.line(d.cell.x, d.cell.y + d.cell.height, d.cell.x + d.cell.width, d.cell.y + d.cell.height);
        doc.setLineWidth(0.5);
      }
    },
  });

  drawFooters(doc, company, `${company.name}  |  ${input.title}`, M);

  return { blob: doc.output("blob"), fileName: safeFileName(`${input.fileName}.pdf`) };
}
