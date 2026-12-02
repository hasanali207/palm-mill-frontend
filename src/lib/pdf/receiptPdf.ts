"use client";

import {
  PDF,
  drawFooters,
  drawLetterhead,
  drawStamp,
  getCompanyProfile,
  label,
  pdfDate,
  pdfMoney,
  pdfText,
  safeFileName,
  setDraw,
  setFill,
  setInk,
  tint,
} from "./brand";

/* ==========================================================================
   Payment / refund receipt (A5 portrait).
   `order` is optional — when given (GET /api/v1/orders/:id) the receipt also
   shows the order total, paid to date and balance.
   ========================================================================== */

export type ReceiptPayment = {
  paymentNumber: string;
  type: string; // PAYMENT | REFUND
  status: string;
  method: string;
  amount: string | number;
  paymentDate: string;
  reference?: string | null;
  notes?: string | null;
  order?: { orderNumber: string; client?: { name: string } } | null;
  receivedBy?: { name: string } | null;
};

export type ReceiptOrderSummary = {
  total?: number;
  paid?: number;
  outstanding?: number;
  client?: { name?: string; phone?: string } | null;
};

const METHOD: Record<string, string> = {
  CASH: "Cash",
  MTN_MOBILE_MONEY: "MTN Mobile Money",
  ORANGE_MONEY: "Orange Money",
  BANK_TRANSFER: "Bank transfer",
};

export async function getReceiptPdfBlob(
  payment: ReceiptPayment,
  order?: ReceiptOrderSummary | null,
): Promise<{ blob: Blob; fileName: string }> {
  const [{ jsPDF }, company] = await Promise.all([import("jspdf"), getCompanyProfile()]);

  const doc = new jsPDF({ unit: "pt", format: "a5" });
  const M = 32;
  const pageW = doc.internal.pageSize.getWidth();
  const isRefund = payment.type === "REFUND";
  const color = isRefund ? PDF.red : PDF.green;

  let y = drawLetterhead(doc, company, {
    title: isRefund ? "Refund receipt" : "Receipt",
    margin: M,
    compact: true,
    lines: [
      ["No.", payment.paymentNumber],
      ["Date", pdfDate(payment.paymentDate)],
    ],
  });

  // ---------- amount card ----------
  const cardH = 70;
  setFill(doc, tint(color, 0.9));
  doc.roundedRect(M, y, pageW - M * 2, cardH, 8, 8, "F");
  setFill(doc, color);
  doc.rect(M, y + 14, 3, cardH - 28, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  setInk(doc, PDF.muted);
  doc.text(isRefund ? "AMOUNT REFUNDED" : "AMOUNT RECEIVED", M + 16, y + 22);

  doc.setFontSize(22);
  setInk(doc, color);
  doc.text(`${isRefund ? "- " : ""}${pdfMoney(payment.amount)}`, M + 16, y + 48);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  setInk(doc, PDF.text);
  doc.text(pdfText(`via ${METHOD[payment.method] || label(payment.method)}`), pageW - M - 14, y + 48, {
    align: "right",
  });

  y += cardH + 22;

  // ---------- details ----------
  const rows: [string, string][] = [
    ["Received from", order?.client?.name || payment.order?.client?.name || "-"],
    ...(order?.client?.phone ? ([["Phone", order.client.phone]] as [string, string][]) : []),
    ["For order", payment.order?.orderNumber || "-"],
    ["Payment method", METHOD[payment.method] || label(payment.method)],
    ["Reference", payment.reference || "-"],
    ["Received by", payment.receivedBy?.name || "-"],
    ["Status", label(payment.status)],
  ];

  doc.setFontSize(9.5);
  for (const [k, v] of rows) {
    doc.setFont("helvetica", "normal");
    setInk(doc, PDF.muted);
    doc.text(k, M, y);
    doc.setFont("helvetica", "bold");
    setInk(doc, PDF.ink);
    doc.text(pdfText(v), pageW - M, y, { align: "right", maxWidth: pageW - M * 2 - 110 });
    y += 8;
    setDraw(doc, PDF.line);
    doc.setLineWidth(0.5);
    doc.setLineDashPattern([2, 2], 0);
    doc.line(M, y, pageW - M, y);
    doc.setLineDashPattern([], 0);
    y += 14;
  }

  // ---------- order balance ----------
  if (order && order.total !== undefined) {
    y += 4;
    const boxH = 58;
    setFill(doc, PDF.mist);
    setDraw(doc, PDF.line);
    doc.roundedRect(M, y, pageW - M * 2, boxH, 6, 6, "FD");
    const colW = (pageW - M * 2) / 3;
    const cols: [string, number, typeof PDF.ink][] = [
      ["Order total", order.total ?? 0, PDF.ink],
      ["Paid to date", order.paid ?? 0, PDF.green],
      [
        "Balance",
        Math.max(0, order.outstanding ?? 0),
        (order.outstanding ?? 0) > 0 ? company.accent : PDF.green,
      ],
    ];
    cols.forEach(([k, v, c], i) => {
      const cx = M + colW * i + colW / 2;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      setInk(doc, PDF.muted);
      doc.text(k.toUpperCase(), cx, y + 22, { align: "center" });
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.5);
      setInk(doc, c);
      doc.text(pdfMoney(v), cx, y + 40, { align: "center" });
    });
    y += boxH + 16;
  }

  if (payment.notes) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8.5);
    setInk(doc, PDF.muted);
    doc.text(doc.splitTextToSize(pdfText(`Note: ${payment.notes}`), pageW - M * 2).slice(0, 3), M, y);
  }

  if (payment.status !== "COMPLETED") {
    drawStamp(doc, label(payment.status).toUpperCase(), pageW / 2, 330, PDF.amber);
  }

  // ---------- signature ----------
  const sigY = doc.internal.pageSize.getHeight() - 78;
  setDraw(doc, PDF.line);
  doc.setLineWidth(0.8);
  doc.line(pageW - M - 140, sigY, pageW - M, sigY);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  setInk(doc, PDF.muted);
  doc.text("Authorised signature", pageW - M, sigY + 11, { align: "right" });

  drawFooters(doc, company, "Keep this receipt as proof of payment.", M);

  return {
    blob: doc.output("blob"),
    fileName: safeFileName(`${isRefund ? "refund" : "receipt"}-${payment.paymentNumber}.pdf`),
  };
}
