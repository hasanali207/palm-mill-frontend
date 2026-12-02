"use client";

import { PageBanner } from "@/components/Dashboard/shared/PageLayout";
import { useMillCache, useServerData } from "@/lib/mill/hooks";
import { dateTimeL, fcfa, kgL, nameL, useLang, type Lang } from "@/lib/mill/i18n";
import { queueRecord } from "@/lib/mill/sync";
import { can } from "@/lib/mill/types";
import { Scale } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import PhotoCapture from "./PhotoCapture";
import Receipt from "./Receipt";
import { Badge, btn, Btn, Field, FormActions, FormGrid, Input, Notice, Section, Spinner, useBase } from "./ui";

export default function ReceptionView() {
  const id = useSearchParams().get("id") || "";
  const cache = useMillCache();
  const base = useBase();
  const { t, lang } = useLang();
  const cur = cache?.settings.currency || "XAF";
  const money = can(cache?.me, "money");
  const { data: it, error, offline, loading, reload } = useServerData<any>(id ? `/intakes/${id}` : null);
  const { data: receipt } = useServerData<any>(it ? `/intakes/${id}/receipt` : null);

  const [fix, setFix] = useState<{ gross: string; tare: string; rejected: string; reason: string } | null>(null);

  const saveFix = async () => {
    if (!fix) return;
    if (!fix.reason.trim()) return toast.error(t("A reason is required", "Une raison est obligatoire"));
    await queueRecord({
      method: "PATCH",
      path: `/intakes/${id}`,
      body: { grossKg: Number(fix.gross), tareKg: Number(fix.tare), rejectedKg: Number(fix.rejected), reason: fix.reason.trim() },
      label: `${t("Correction", "Correction")} ${it.intakeNumber}`,
    });
    setFix(null);
    toast.success(t("Correction sent. Old values stay in the history.", "Correction envoyée. Les anciennes valeurs restent dans l'historique."));
    void reload();
  };

  const decisionBadge = (d: string) =>
    d === "REJECTED" ? (
      <Badge tone="danger">{t("Rejected", "Rejeté")}</Badge>
    ) : d === "PARTLY_REJECTED" ? (
      <Badge tone="warning">{t("Part rejected", "Rejet partiel")}</Badge>
    ) : (
      <Badge tone="success">{t("Accepted", "Accepté")}</Badge>
    );

  const farmerLang: Lang = it?.farmer?.language || "FR";
  const cell = (label: string, value: React.ReactNode, cls = "") => (
    <div>
      <div className="text-xs text-slate-500">{label}</div>
      <div className={`font-semibold text-slate-900 ${cls}`}>{value}</div>
    </div>
  );

  return (
    <div className="ui-page">
      <div className="space-y-6 print:hidden">
        <PageBanner
          eyebrow={t("Ticket", "Ticket")}
          title={it?.intakeNumber || t("Ticket", "Ticket")}
          description={it ? `${it.farmer.name} · ${dateTimeL(it.receivedAt, lang)}` : undefined}
          icon={Scale}
          actions={
            <Link href={`${base}/reception`} className="ui-btn ui-btn-banner">
              ← {t("Register", "Registre")}
            </Link>
          }
        />

        {offline && !it && <Notice>{t("Offline. This ticket opens when the phone has network.", "Hors ligne. Ce ticket s'ouvre avec le réseau.")}</Notice>}
        {error && !it && <Notice>{/not found/i.test(error) ? t("Still on the phone — not sent yet.", "Encore sur le téléphone — pas encore envoyé.") : error}</Notice>}
        {loading && !it && <Spinner />}

        {it && (
          <>
            <Section
              title={t("Weights", "Pesées")}
              action={
                <>
                  {decisionBadge(it.decision)}
                  {receipt && (
                    <>
                      <a href={receipt.whatsappUrl} target="_blank" rel="noreferrer" className={btn("primary", "sm")}>
                        WhatsApp
                      </a>
                      <a href={receipt.smsUrl} className={btn("secondary", "sm")}>
                        SMS
                      </a>
                      <Btn size="sm" variant="secondary" onClick={() => window.print()}>
                        🖨 {t("Print", "Imprimer")}
                      </Btn>
                    </>
                  )}
                </>
              }
            >
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {cell(t("Supplier", "Fournisseur"), <Link className="text-brand-700" href={`${base}/suppliers/view?id=${it.farmer.id}`}>{it.farmer.name}</Link>)}
                {cell(t("Vehicle / driver", "Véhicule / chauffeur"), [it.vehicleNumber, it.driverName].filter(Boolean).join(" · ") || "—")}
                {cell(t("Grade", "Qualité"), it.grade ? `${it.grade.code} ${nameL(it.grade, lang)}` : "—")}
                {cell(t("Storage", "Stockage"), it.storageArea ? `${it.storageArea.code} – ${it.storageArea.name}` : "—")}
                {cell(t("Gross", "Brut"), kgL(it.grossKg, lang))}
                {cell(t("Tare", "Tare"), kgL(it.tareKg, lang))}
                {cell(t("Net", "Net"), kgL(it.netKg, lang))}
                {cell(t("Rejected", "Rejeté"), `${kgL(it.rejectedKg, lang)}${it.rejectReason ? ` (${it.rejectReason})` : ""}`, "text-rose-600")}
                {cell(t("Accepted", "Accepté"), kgL(it.acceptedKg, lang), "text-emerald-700 text-lg")}
                {cell(t("Still in storage", "Encore en stock"), kgL(it.remainingKg, lang))}
                {money && cell(t("Price", "Prix"), it.unitPrice != null ? `${fcfa(it.unitPrice, lang, cur)}/kg` : t("not set", "non défini"))}
                {money && cell(t("Amount due", "Montant dû"), fcfa(it.amountDue, lang, cur))}
                {cell(t("Recorded by", "Saisi par"), it.recordedBy?.name || "—")}
                {cell(t("Weight entry", "Pesée"), it.manualWeight ? t("Manual", "Manuelle") : t("Scale", "Bascule"))}
                {it.bags != null && cell(t("Bags", "Sacs"), it.bags)}
              </div>
              {it.notes && <p className="mt-4 rounded-lg bg-slate-50 p-3 text-sm">{it.notes}</p>}
            </Section>

            {can(cache?.me, "admin") && it.status === "STORED" && Number(it.remainingKg) === Number(it.acceptedKg) && (
              <Section title={t("Correct weights", "Corriger les pesées")} subtitle={t("Owner / admin only. The old values stay in the history.", "Propriétaire / admin seulement. Les anciennes valeurs restent dans l'historique.")}>
                {!fix ? (
                  <Btn variant="secondary" onClick={() => setFix({ gross: String(Number(it.grossKg)), tare: String(Number(it.tareKg)), rejected: String(Number(it.rejectedKg)), reason: "" })}>
                    ✏️ {t("Correct", "Corriger")}
                  </Btn>
                ) : (
                  <>
                    <FormGrid>
                      <Field label={t("Gross", "Brut")}>
                        <Input type="number" value={fix.gross} onChange={(e) => setFix({ ...fix, gross: e.target.value })} />
                      </Field>
                      <Field label={t("Tare", "Tare")}>
                        <Input type="number" value={fix.tare} onChange={(e) => setFix({ ...fix, tare: e.target.value })} />
                      </Field>
                      <Field label={t("Rejected", "Rejeté")}>
                        <Input type="number" value={fix.rejected} onChange={(e) => setFix({ ...fix, rejected: e.target.value })} />
                      </Field>
                      <Field label={t("Reason", "Raison")} required>
                        <Input value={fix.reason} onChange={(e) => setFix({ ...fix, reason: e.target.value })} />
                      </Field>
                    </FormGrid>
                    <FormActions>
                      <Btn variant="secondary" onClick={() => setFix(null)}>
                        {t("Cancel", "Annuler")}
                      </Btn>
                      <Btn onClick={() => void saveFix()}>{t("Save correction", "Enregistrer")}</Btn>
                    </FormActions>
                  </>
                )}
              </Section>
            )}

            {(it.history?.length > 1 || it.batchLinks?.length > 0) && (
              <div className="grid gap-6 xl:grid-cols-2">
                {it.history?.length > 1 && (
                  <Section title={t("History", "Historique")}>
                    <ul className="space-y-2 text-sm">
                      {it.history.map((h: any) => (
                        <li key={h.id} className="rounded-lg bg-slate-50 p-3">
                          <b>{h.action}</b> · {dateTimeL(h.createdAt, lang)}
                          {h.reason && <div>{t("Reason", "Raison")}: {h.reason}</div>}
                          {h.oldData?.grossKg !== undefined && (
                            <div className="text-xs text-slate-500">
                              {t("Before", "Avant")}: {t("gross", "brut")} {h.oldData.grossKg} · {t("tare", "tare")} {h.oldData.tareKg} · {t("rejected", "rejeté")} {h.oldData.rejectedKg}
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  </Section>
                )}
                {it.batchLinks?.length > 0 && (
                  <Section title={t("Used in batches", "Utilisé dans les lots")}>
                    <ul className="space-y-1 text-sm">
                      {it.batchLinks.map((l: any) => (
                        <li key={l.id}>
                          <Link href={`${base}/batches/view?id=${l.batch.id}`} className="font-semibold text-brand-700">
                            {l.batch.batchNumber}
                          </Link>{" "}
                          · {kgL(l.quantityKg, lang)}
                        </li>
                      ))}
                    </ul>
                  </Section>
                )}
              </div>
            )}
          </>
        )}

        <Section title={t("Pictures", "Photos")}>
          <PhotoCapture entityType="INTAKE" entityId={id} serverPhotos={it?.photos || []} label={t("Add picture", "Ajouter une photo")} />
        </Section>
      </div>

      {receipt?.ticket && <Receipt r={receipt.ticket} lang={farmerLang} currency={cur} />}
    </div>
  );
}
