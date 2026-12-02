"use client";

import {
  PDF,
  drawFooters,
  drawLetterhead,
  drawPill,
  drawStamp,
  ensureSpace,
  getCompanyProfile,
  label,
  lastTableY,
  pdfDate,
  pdfMoney,
  pdfNumber,
  pdfText,
  safeFileName,
  setDraw,
  setFill,
  setInk,
  tint,
  type Rgb,
} from "./brand";

/* ==========================================================================
   Order invoice (A4 portrait).
   Pass the order from GET /api/v1/orders/:id — it includes client, items,
   payments and salesRep.
   ========================================================================== */

export type InvoiceOrder = {
  orderNumber: string;
  status: string;
  orderDate: string;
  promisedDeliveryDate?: string | null;
  discount: string | number;
  deliveryFee: string | number;
  deliveryAddress?: string | null;
  deliveryInstructions?: string | null;
  notes?: string | null;
  cancellationReason?: string | null;
  client?: {
    name?: string;
    phone?: string;
    email?: string | null;
    city?: string;
    deliveryAddress?: string;
  } | null;
  salesRep?: { name?: string } | null;
  items: {
    quantity: number;
    unitPrice: string | number;
    blockType?: { name?: string; size?: string | null } | null;
    blockTypeId?: string;
  }[];
  payments?: {
    paymentNumber?: string;
    type: string;
    status: string;
    method?: string;
    amount: string | number;
    paymentDate?: string;
    reference?: string | null;
  }[];
};

const STATUS_COLOR: Record<string, Rgb> = {
  DELIVERED: PDF.green,
  CANCELLED: PDF.red,
  READY_FOR_DELIVERY: [14, 138, 131],
  IN_PRODUCTION: PDF.amber,
  CURING: PDF.amber,
};

const METHOD: Record<string, string> = {
  CASH: "Cash",
  MTN_MOBILE_MONEY: "MTN Mobile Money",
  ORANGE_MONEY: "Orange Money",
  BANK_TRANSFER: "Bank transfer",
};

export async function getInvoicePdfBlob(order: InvoiceOrder): Promise<{ blob: Blob; fileName: string }> {
  const [{ jsPDF }, { default: autoTable }, company] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
    getCompanyProfile(),
  ]);

  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const M = 40;
  const pageW = doc.internal.pageSize.getWidth();
  const contentW = pageW - M * 2;
  const accent = company.accent;

  // ---------------- maths (same as the backend) ----------------
  const subtotal = order.items.reduce((s, i) => s + Number(i.unitPrice) * i.quantity, 0);
  const discount = Number(order.discount || 0);
  const deliveryFee = Number(order.deliveryFee || 0);
  const total = subtotal - discount + deliveryFee;
  const completed = (order.payments ?? []).filter((p) => p.status === "COMPLETED");
  const paid = completed.reduce(
    (s, p) => s + (p.type === "PAYMENT" ? Number(p.amount) : p.type === "REFUND" ? -Number(p.amount) : 0),
    0,
  );
  const balance = total - paid;
  const cancelled = order.status === "CANCELLED";

  // ---------------- letterhead ----------------
  let y = drawLetterhead(doc, company, {
    title: "Invoice",
    lines: [
      ["Invoice No.", `INV-${order.orderNumber}`],
      ["Order date", pdfDate(order.orderDate)],
      ...(order.promisedDeliveryDate
        ? ([["Delivery by", pdfDate(order.promisedDeliveryDate)]] as [string, string][])
        : []),
    ],
  });

  drawPill(doc, label(order.status), pageW - M, y - 4, STATUS_COLOR[order.status] ?? PDF.forest, "right");

  // ---------------- address cards ----------------
  const gap = 14;
  const cardW = (contentW - gap * 2) / 3;
  const cardTop = y + 8;

  const cards: { title: string; lines: string[] }[] = [
    {
      title: "Bill to",
      lines: [
        order.client?.name || "Customer",
        order.client?.phone || "",
        order.client?.email || "",
        order.client?.city || "",
      ].filter(Boolean),
    },
    {
      title: "Deliver to",
      lines: [
        order.deliveryAddress || order.client?.deliveryAddress || "-",
        order.deliveryInstructions || "",
      ].filter(Boolean),
    },
    {
      title: "Order details",
      lines: [
        `Order: ${order.orderNumber}`,
        `Items: ${order.items.length} type(s), ${pdfNumber(order.items.reduce((s, i) => s + i.quantity, 0))} blocks`,
        order.salesRep?.name ? `Sales rep: ${order.salesRep.name}` : "",
      ].filter(Boolean),
    },
  ];

  // measure tallest card first
  doc.setFontSize(9);
  const wrapped = cards.map((c) =>
    c.lines.flatMap((line, i) => {
      doc.setFont("helvetica", i === 0 ? "bold" : "normal");
      return (doc.splitTextToSize(pdfText(line), cardW - 20) as string[]).map((t) => ({ t, bold: i === 0 }));
    }),
  );
  const cardH = Math.max(...wrapped.map((w) => w.length)) * 12 + 34;

  cards.forEach((card, idx) => {
    const x = M + idx * (cardW + gap);
    setFill(doc, PDF.mist);
    setDraw(doc, PDF.line);
    doc.roundedRect(x, cardTop, cardW, cardH, 6, 6, "FD");
    setFill(doc, idx === 0 ? accent : PDF.forest);
    doc.rect(x, cardTop + 10, 2.5, 12, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    setInk(doc, PDF.muted);
    doc.text(card.title.toUpperCase(), x + 12, cardTop + 19);

    let ly = cardTop + 34;
    doc.setFontSize(9);
    for (const line of wrapped[idx]) {
      doc.setFont("helvetica", line.bold ? "bold" : "normal");
      setInk(doc, line.bold ? PDF.ink : PDF.text);
      doc.text(line.t, x + 12, ly);
      ly += 12;
    }
  });

  y = cardTop + cardH + 22;

  // ---------------- items ----------------
  autoTable(doc, {
    startY: y,
    margin: { left: M, right: M, bottom: 50 },
    head: [["#", "Description", "Qty", "Unit price", "Amount"]],
    body: order.items.map((item, i) => [
      String(i + 1),
      pdfText(
        [
          item.blockType?.name || item.blockTypeId || "Block",
          item.blockType?.size ? `(${item.blockType.size})` : "",
        ]
          .filter(Boolean)
          .join(" "),
      ),
      pdfNumber(item.quantity),
      pdfMoney(item.unitPrice),
      pdfMoney(Number(item.unitPrice) * item.quantity),
    ]),
    theme: "plain",
    styles: {
      font: "helvetica",
      fontSize: 9,
      cellPadding: { top: 8, bottom: 8, left: 8, right: 8 },
      textColor: PDF.text,
    },
    headStyles: { fillColor: PDF.sage, textColor: PDF.forest, fontStyle: "bold", fontSize: 8 },
    alternateRowStyles: { fillColor: PDF.mist },
    columnStyles: {
      0: { cellWidth: 28, halign: "center", textColor: PDF.muted },
      1: { cellWidth: "auto", fontStyle: "bold", textColor: PDF.ink },
      2: { cellWidth: 60, halign: "right" },
      3: { cellWidth: 95, halign: "right" },
      4: { cellWidth: 105, halign: "right", fontStyle: "bold", textColor: PDF.ink },
    },
    didParseCell: (d) => {
      if (d.section === "head" && d.column.index >= 2) d.cell.styles.halign = "right";
      if (d.section === "head" && d.column.index === 0) d.cell.styles.halign = "center";
    },
    didDrawCell: (d) => {
      if (d.section === "head" && d.row.index === 0) {
        setDraw(doc, accent);
        doc.setLineWidth(1.5);
        doc.line(d.cell.x, d.cell.y + d.cell.height, d.cell.x + d.cell.width, d.cell.y + d.cell.height);
        doc.setLineWidth(0.5);
      }
    },
  });

  y = lastTableY(doc) + 18;

  // ---------------- totals (right) + payment info (left) ----------------
  y = ensureSpace(doc, y, 170);
  const boxW = 230;
  const boxX = pageW - M - boxW;
  const rows: [string, string, "normal" | "muted"][] = [
    ["Subtotal", pdfMoney(subtotal), "normal"],
    ["Discount", discount ? `- ${pdfMoney(discount)}` : pdfMoney(0), "muted"],
    ["Delivery fee", pdfMoney(deliveryFee), "muted"],
  ];

  let ty = y;
  doc.setFontSize(9.5);
  for (const [k, v] of rows) {
    doc.setFont("helvetica", "normal");
    setInk(doc, PDF.muted);
    doc.text(k, boxX + 10, ty + 10);
    setInk(doc, PDF.ink);
    doc.text(v, pageW - M - 10, ty + 10, { align: "right" });
    ty += 18;
  }

  // grand total band
  setFill(doc, PDF.forest);
  doc.roundedRect(boxX, ty, boxW, 30, 5, 5, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  setInk(doc, PDF.white);
  doc.text("TOTAL", boxX + 12, ty + 19);
  doc.setFontSize(12.5);
  doc.text(pdfMoney(total), pageW - M - 12, ty + 19.5, { align: "right" });
  ty += 42;

  doc.setFontSize(9.5);
  doc.setFont("helvetica", "normal");
  setInk(doc, PDF.muted);
  doc.text("Paid", boxX + 10, ty);
  setInk(doc, PDF.green);
  doc.setFont("helvetica", "bold");
  doc.text(pdfMoney(paid), pageW - M - 10, ty, { align: "right" });
  ty += 8;

  const due = Math.max(0, balance);
  setFill(doc, due > 0 ? tint(accent, 0.88) : tint(PDF.green, 0.87));
  doc.roundedRect(boxX, ty, boxW, 28, 5, 5, "F");
  setInk(doc, due > 0 ? accent : PDF.green);
  doc.setFontSize(10);
  doc.text(due > 0 ? "BALANCE DUE" : "FULLY PAID", boxX + 12, ty + 18);
  doc.setFontSize(12);
  doc.text(pdfMoney(due), pageW - M - 12, ty + 18.5, { align: "right" });
  ty += 28;

  // left column: how to pay / notes
  const leftW = contentW - boxW - 24;
  let ly = y + 4;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  setInk(doc, PDF.muted);
  doc.text("PAYMENT METHODS", M, ly);
  ly += 13;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  setInk(doc, PDF.text);
  doc.text("Cash, MTN Mobile Money, Orange Money or bank transfer.", M, ly, { maxWidth: leftW });
  ly += 12;
  doc.text(pdfText(`Please quote INV-${order.orderNumber} as the reference.`), M, ly, { maxWidth: leftW });
  ly += 20;

  const noteText =
    cancelled && order.cancellationReason ? `Cancelled: ${order.cancellationReason}` : order.notes;
  if (noteText) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    setInk(doc, PDF.muted);
    doc.text("NOTES", M, ly);
    ly += 13;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    setInk(doc, PDF.text);
    const lines = (doc.splitTextToSize(pdfText(noteText), leftW) as string[]).slice(0, 6);
    doc.text(lines, M, ly);
    ly += lines.length * 11;
  }

  if (cancelled) drawStamp(doc, "CANCELLED", M + leftW / 2, y + 70, PDF.red);
  else if (due <= 0 && total > 0) drawStamp(doc, "PAID", M + leftW / 2, y + 70, PDF.green);

  y = Math.max(ty, ly) + 26;

  // ---------------- payment history ----------------
  if (completed.length) {
    y = ensureSpace(doc, y, 80);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    setInk(doc, PDF.forest);
    doc.text("Payment history", M, y);
    y += 8;

    autoTable(doc, {
      startY: y,
      margin: { left: M, right: M, bottom: 50 },
      head: [["Date", "Receipt", "Method", "Reference", "Amount"]],
      body: completed.map((p) => [
        pdfDate(p.paymentDate),
        pdfText(p.paymentNumber || "-"),
        METHOD[p.method || ""] || label(p.method),
        pdfText(p.reference || "-"),
        `${p.type === "REFUND" ? "- " : ""}${pdfMoney(p.amount)}`,
      ]),
      theme: "plain",
      styles: { fontSize: 8.5, cellPadding: 6, textColor: PDF.text },
      headStyles: { fillColor: PDF.mist, textColor: PDF.muted, fontStyle: "bold", fontSize: 7.5 },
      columnStyles: { 4: { halign: "right", fontStyle: "bold", textColor: PDF.ink } },
      didParseCell: (d) => {
        if (d.column.index === 4 && d.section === "head") d.cell.styles.halign = "right";
        if (d.section === "body" && String(d.cell.raw).startsWith("- ")) d.cell.styles.textColor = PDF.red;
      },
      didDrawCell: (d) => {
        if (d.section === "body") {
          setDraw(doc, PDF.line);
          doc.line(d.cell.x, d.cell.y + d.cell.height, d.cell.x + d.cell.width, d.cell.y + d.cell.height);
        }
      },
    });
    y = lastTableY(doc) + 24;
  }

  // ---------------- signatures ----------------
  y = ensureSpace(doc, y, 60);
  y = Math.max(y, doc.internal.pageSize.getHeight() - 110);
  const sigW = 170;
  setDraw(doc, PDF.line);
  doc.setLineWidth(0.8);
  doc.line(M, y, M + sigW, y);
  doc.line(pageW - M - sigW, y, pageW - M, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  setInk(doc, PDF.muted);
  doc.text("Customer signature", M, y + 12);
  doc.text(pdfText(`For ${company.name}`), pageW - M, y + 12, { align: "right" });

  drawFooters(doc, company, `Thank you for building with ${company.name}.`);

  return {
    blob: doc.output("blob"),
    fileName: safeFileName(`invoice-${order.orderNumber}.pdf`),
  };
}
