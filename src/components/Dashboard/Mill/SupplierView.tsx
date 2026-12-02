"use client";

import { PageBanner, StatTile } from "@/components/Dashboard/shared/PageLayout";
import { useMillCache, useServerData } from "@/lib/mill/hooks";
import { dateL, dateTimeL, fcfa, kgL, nameL, pctL, useLang } from "@/lib/mill/i18n";
import { can } from "@/lib/mill/types";
import { Scale, Truck, Users, Wallet } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import PhotoCapture from "./PhotoCapture";
import { Badge, btn, Empty, Notice, Section, Spinner, Table, Td, useBase } from "./ui";

export default function SupplierView() {
  const id = useSearchParams().get("id") || "";
  const cache = useMillCache();
  const base = useBase();
  const { t, lang } = useLang();
  const cur = cache?.settings.currency || "XAF";
  const money = can(cache?.me, "money");
  const [tab, setTab] = useState<"deliveries" | "statement">("deliveries");
  const { data, offline, error, loading } = useServerData<any>(id ? `/farmers/${id}` : null);
  const { data: st } = useServerData<any>(id && money && tab === "statement" ? `/farmers/${id}/statement` : null);

  const local = cache?.farmers.find((x) => x.id === id);
  const f = data || local;
  const wa = (f?.whatsapp || f?.phone || "").replace(/\D/g, "");
  const bal = data?.balance;
  const kind = (k: string) => ({ TICKET: t("Ticket", "Ticket"), PAYMENT: t("Payment", "Paiement"), ADVANCE: t("Advance", "Avance"), DEDUCTION: t("Deduction", "Déduction") })[k] || k;

  return (
    <div className="ui-page">
      <PageBanner
        eyebrow={t("Supplier", "Fournisseur")}
        title={f?.name || "…"}
        description={f ? [f.farmerNumber, f.phone, f.village].filter(Boolean).join(" · ") : undefined}
        icon={Users}
        actions={
          f && (
            <>
              <a href={`tel:${f.phone}`} className="ui-btn ui-btn-banner">📞 {t("Call", "Appeler")}</a>
              <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" className="ui-btn ui-btn-banner">WhatsApp</a>
              <a href={`sms:${f.phone}`} className="ui-btn ui-btn-banner">SMS</a>
              {can(cache?.me, "reception") && (
                <Link href={`${base}/reception?farmerId=${id}`} className="ui-btn ui-btn-banner-solid">⚖️ {t("New ticket", "Nouveau ticket")}</Link>
              )}
              {money && (
                <Link href={`${base}/payments?farmerId=${id}`} className="ui-btn ui-btn-banner-solid">💰 {t("Pay", "Payer")}</Link>
              )}
            </>
          )
        }
      />

      {offline && <Notice>{t("Offline — showing what is saved on the phone.", "Hors ligne — données du téléphone.")}</Notice>}
      {local?._pending && !data && <Notice>{t("Still on the phone. Details appear after sending.", "Encore sur le téléphone. Détails après l'envoi.")}</Notice>}
      {error && !f && <Notice tone="danger">{error}</Notice>}
      {loading && !f && <Spinner />}

      {data && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatTile label={t("Deliveries", "Livraisons")} value={data.totals.deliveries} hint={`${t("rejected", "rejeté")} ${pctL(data.totals.rejectedPct, lang)}`} icon={Truck} tone="brand" />
          <StatTile label={t("Accepted in total", "Total accepté")} value={kgL(data.totals.acceptedKg, lang)} icon={Scale} tone="emerald" />
          {money && bal && (
            <>
              <StatTile
                label={bal.balance >= 0 ? t("Mill owes him", "L'usine lui doit") : t("Advance to work off", "Avance à rembourser")}
                value={fcfa(Math.abs(bal.balance), lang, cur)}
                icon={Wallet}
                tone={bal.balance > 0 ? "rose" : "emerald"}
              />
              <StatTile label={t("Earned / paid", "Gagné / payé")} value={fcfa(bal.earned, lang, cur)} hint={`${t("paid", "payé")} ${fcfa(bal.paid + bal.advances, lang, cur)}`} icon={Wallet} tone="slate" />
            </>
          )}
        </div>
      )}

      {data && (
        <Section title={t("Details", "Détails")}>
          <div className="grid gap-4 text-sm sm:grid-cols-2 xl:grid-cols-4">
            <div>
              <div className="text-xs text-slate-500">{t("Paid by", "Payé par")}</div>
              <b>
                {data.paymentMethod === "MOBILE_MONEY"
                  ? `${data.mobileMoneyProvider || "Mobile money"} ${data.mobileMoneyNumber || ""}`
                  : data.paymentMethod === "BANK"
                    ? `${t("Bank", "Banque")} ${data.bankAccount || ""}`
                    : t("Cash", "Espèces")}
              </b>
            </div>
            <div>
              <div className="text-xs text-slate-500">{t("Receipt language", "Langue du reçu")}</div>
              <b>{data.language === "EN" ? "English" : "Français"}</b>
            </div>
            <div className="sm:col-span-2">
              <div className="text-xs text-slate-500">{t("Price agreement", "Accord de prix")}</div>
              <b>{data.priceAgreement || "—"}</b>
            </div>
          </div>
          <div className="mt-4">
            <PhotoCapture entityType="FARMER" entityId={id} serverPhotos={(data.photos || []).filter((p: any) => p.entityType === "FARMER")} label={t("Add picture", "Ajouter une photo")} compact />
          </div>
        </Section>
      )}

      {data && (
        <Section
          bodyClass="p-0"
          title={
            <div className="ui-tabs">
              <button type="button" className={`ui-tab ${tab === "deliveries" ? "font-bold text-brand-700" : ""}`} onClick={() => setTab("deliveries")}>
                {t("Deliveries", "Livraisons")}
              </button>
              {money && (
                <button type="button" className={`ui-tab ml-4 ${tab === "statement" ? "font-bold text-brand-700" : ""}`} onClick={() => setTab("statement")}>
                  {t("Statement", "Relevé")}
                </button>
              )}
            </div>
          }
        >
          {tab === "deliveries" &&
            (!data.intakes.length ? (
              <Empty>{t("No delivery yet.", "Aucune livraison.")}</Empty>
            ) : (
              <Table head={[t("Ticket", "Ticket"), t("Date", "Date"), t("Net", "Net"), t("Rejected", "Rejeté"), t("Accepted", "Accepté"), t("Grade", "Qualité"), ...(money ? [t("Due", "Dû")] : []), ""]}>
                {data.intakes.map((i: any) => (
                  <tr key={i.id} className="hover:bg-slate-50">
                    <Td className="font-semibold">{i.intakeNumber}</Td>
                    <Td className="whitespace-nowrap">{dateTimeL(i.receivedAt, lang)}</Td>
                    <Td>{kgL(i.netKg, lang)}</Td>
                    <Td className="text-rose-600">{Number(i.rejectedKg) ? kgL(i.rejectedKg, lang) : ""}</Td>
                    <Td>
                      <Badge tone="success">{kgL(i.acceptedKg, lang)}</Badge>
                    </Td>
                    <Td>{i.grade ? nameL(i.grade, lang) : "—"}</Td>
                    {money && <Td className="whitespace-nowrap">{fcfa(i.amountDue, lang, cur)}</Td>}
                    <Td className="text-right">
                      <Link href={`${base}/reception/view?id=${i.id}`} className={btn("secondary", "sm")}>
                        {t("Open", "Ouvrir")}
                      </Link>
                    </Td>
                  </tr>
                ))}
              </Table>
            ))}

          {tab === "statement" &&
            (!st ? (
              <Spinner />
            ) : (
              <>
                <Table head={[t("Date", "Date"), t("Item", "Opération"), "+", "−", t("Balance", "Solde")]}>
                  {st.lines.map((l: any) => (
                    <tr key={l.kind + l.id} className={l.pending ? "text-slate-400" : ""}>
                      <Td className="whitespace-nowrap">{dateL(l.at, lang)}</Td>
                      <Td>
                        <div className="font-semibold">
                          {kind(l.kind)} {l.pending ? `(${t("waiting approval", "en attente")})` : ""}
                        </div>
                        <div className="text-xs text-slate-500">
                          {l.ref} · {l.detail}
                        </div>
                      </Td>
                      <Td className="whitespace-nowrap text-right">{l.credit ? fcfa(l.credit, lang, cur) : ""}</Td>
                      <Td className="whitespace-nowrap text-right">{l.debit ? fcfa(l.debit, lang, cur) : ""}</Td>
                      <Td className="whitespace-nowrap text-right font-semibold">{fcfa(l.balance, lang, cur)}</Td>
                    </tr>
                  ))}
                </Table>
                <div className="border-t border-slate-200 px-5 py-4 text-right font-bold">
                  {t("Balance due", "Solde dû")}: {fcfa(st.closing, lang, cur)}
                </div>
              </>
            ))}
        </Section>
      )}
    </div>
  );
}
