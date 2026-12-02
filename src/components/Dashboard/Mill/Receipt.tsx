"use client";

import { dateTimeL, fcfa, kgL, nameL, type Lang } from "@/lib/mill/i18n";

export type ReceiptData = {
  millName: string;
  intakeNumber?: string | null; // null while the ticket is still on the phone
  receivedAt: string | Date;
  farmer: { name: string; farmerNumber?: string | null; phone?: string | null };
  vehicleNumber?: string | null;
  grossKg: number;
  tareKg: number;
  netKg: number;
  rejectedKg: number;
  rejectReason?: string | null;
  acceptedKg: number;
  manualWeight?: boolean;
  grade?: { code: string; nameEn: string; nameFr: string } | null;
  unitPrice?: number | null;
  amountDue?: number | null;
  storage?: string | null;
  balance?: number | null;
  estimate?: boolean; // price not confirmed by the server yet
};

const L = (lang: Lang, en: string, fr: string) => (lang === "FR" ? fr : en);

/** Printable ticket (58/80 mm thermal printer or A4). Shown only when printing unless `visible`. */
export default function Receipt({ r, lang, currency = "XAF", visible }: { r: ReceiptData; lang: Lang; currency?: string; visible?: boolean }) {
  const iso = typeof r.receivedAt === "string" ? r.receivedAt : r.receivedAt.toISOString();
  const row = (label: string, value: string, bold?: boolean) => (
    <div className={`flex justify-between gap-4 ${bold ? "text-base font-bold" : ""}`}>
      <span>{label}</span>
      <span className="text-right">{value}</span>
    </div>
  );
  return (
    <div className={`${visible ? "block" : "hidden"} print:block mx-auto max-w-[80mm] bg-white p-3 font-mono text-[13px] leading-snug text-black`}>
      <div className="text-center text-base font-bold">{r.millName}</div>
      <div className="mb-2 text-center">
        {L(lang, "RECEPTION TICKET", "TICKET DE RÉCEPTION")}
        <br />
        <b>{r.intakeNumber || L(lang, "(number after sync)", "(numéro après synchro)")}</b>
      </div>
      {row(L(lang, "Date", "Date"), dateTimeL(iso, lang))}
      {row(L(lang, "Supplier", "Fournisseur"), r.farmer.name)}
      {r.farmer.farmerNumber && row("N°", r.farmer.farmerNumber)}
      {r.vehicleNumber && row(L(lang, "Vehicle", "Véhicule"), r.vehicleNumber)}
      <hr className="my-1 border-dashed border-black" />
      {row(L(lang, "Gross", "Brut"), kgL(r.grossKg, lang))}
      {row(L(lang, "Tare", "Tare"), kgL(r.tareKg, lang))}
      {row(L(lang, "Net", "Net"), kgL(r.netKg, lang))}
      {r.rejectedKg > 0 && row(L(lang, "Rejected", "Rejeté"), `− ${kgL(r.rejectedKg, lang)}`)}
      {r.rejectedKg > 0 && r.rejectReason && <div className="text-right text-[11px]">({r.rejectReason})</div>}
      {row(L(lang, "ACCEPTED", "ACCEPTÉ"), kgL(r.acceptedKg, lang), true)}
      {r.grade && row(L(lang, "Grade", "Qualité"), `${r.grade.code} ${nameL(r.grade, lang)}`)}
      {r.manualWeight && <div className="text-[11px]">{L(lang, "Manual weight entry", "Pesée saisie à la main")}</div>}
      {r.unitPrice != null && (
        <>
          <hr className="my-1 border-dashed border-black" />
          {row(L(lang, "Price / kg", "Prix / kg"), fcfa(r.unitPrice, lang, currency))}
          {row(L(lang, "AMOUNT DUE", "MONTANT DÛ"), fcfa(r.amountDue || 0, lang, currency), true)}
          {r.estimate && <div className="text-[11px]">{L(lang, "Estimate — confirmed after sync", "Estimation — confirmée après synchro")}</div>}
        </>
      )}
      {r.storage && row(L(lang, "Stored in", "Stocké dans"), r.storage)}
      {r.balance != null && row(L(lang, "Your balance", "Votre solde"), fcfa(r.balance, lang, currency))}
      <div className="mt-6 grid grid-cols-2 gap-4 text-center text-[11px]">
        <div className="border-t border-black pt-1">{L(lang, "Supplier", "Fournisseur")}</div>
        <div className="border-t border-black pt-1">{L(lang, "Weighbridge", "Pont-bascule")}</div>
      </div>
      <div className="mt-2 text-center">{L(lang, "Thank you.", "Merci.")}</div>
    </div>
  );
}

/** same receipt as WhatsApp / SMS text */
export const receiptText = (r: ReceiptData, lang: Lang, currency = "XAF") =>
  [
    `*${r.millName}*`,
    `${L(lang, "Receipt", "Reçu")} ${r.intakeNumber || ""}`.trim(),
    `${L(lang, "Supplier", "Fournisseur")}: ${r.farmer.name}${r.farmer.farmerNumber ? ` (${r.farmer.farmerNumber})` : ""}`,
    `${L(lang, "Date", "Date")}: ${dateTimeL(typeof r.receivedAt === "string" ? r.receivedAt : r.receivedAt.toISOString(), lang)}`,
    ...(r.vehicleNumber ? [`${L(lang, "Vehicle", "Véhicule")}: ${r.vehicleNumber}`] : []),
    `${L(lang, "Gross", "Brut")}: ${kgL(r.grossKg, lang)} · ${L(lang, "Tare", "Tare")}: ${kgL(r.tareKg, lang)}`,
    `${L(lang, "Net", "Net")}: ${kgL(r.netKg, lang)}`,
    ...(r.rejectedKg > 0 ? [`${L(lang, "Rejected", "Rejeté")}: ${kgL(r.rejectedKg, lang)}${r.rejectReason ? ` (${r.rejectReason})` : ""}`] : []),
    `*${L(lang, "Accepted", "Accepté")}: ${kgL(r.acceptedKg, lang)}*`,
    ...(r.grade ? [`${L(lang, "Grade", "Qualité")}: ${nameL(r.grade, lang)}`] : []),
    ...(r.unitPrice != null
      ? [
          `${L(lang, "Price", "Prix")}: ${fcfa(r.unitPrice, lang, currency)}/kg`,
          `*${L(lang, "Amount due", "Montant dû")}: ${fcfa(r.amountDue || 0, lang, currency)}*${r.estimate ? ` (${L(lang, "estimate", "estimation")})` : ""}`,
        ]
      : []),
    ...(r.storage ? [`${L(lang, "Stored in", "Stocké dans")}: ${r.storage}`] : []),
    L(lang, "Thank you.", "Merci."),
  ].join("\n");
