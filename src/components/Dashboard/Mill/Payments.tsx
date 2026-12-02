"use client";

import { PageBanner, StatTile } from "@/components/Dashboard/shared/PageLayout";
import { MILL_NAME } from "@/lib/mill/config";
import { useMillCache, useServerData } from "@/lib/mill/hooks";
import { dateTimeL, fcfa, useLang, type Lang } from "@/lib/mill/i18n";
import { queueRecord, uuid } from "@/lib/mill/sync";
import { can, n, type Farmer } from "@/lib/mill/types";
import { HandCoins, Wallet } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import SupplierPicker from "./SupplierPicker";
import { Badge, btn, Btn, Empty, Field, FormActions, FormGrid, Input, Modal, Notice, Pager, Section, Select, Spinner, Summary, Table, Td, useBase } from "./ui";

type PayType = "PAYMENT" | "ADVANCE" | "DEDUCTION";
type Method = "CASH" | "MOBILE_MONEY" | "BANK";

export default function Payments() {
  const params = useSearchParams();
  const cache = useMillCache();
  const base = useBase();
  const { t, lang } = useLang();
  const cur = cache?.settings.currency || "XAF";
  const admin = can(cache?.me, "admin");

  const [farmerId, setFarmerId] = useState(params.get("farmerId") || "");
  const [type, setType] = useState<PayType>("PAYMENT");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<Method>("CASH");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [done, setDone] = useState<{ text: string; farmer: Farmer } | null>(null);

  const [page, setPage] = useState(1);
  const [typeFilter, setTypeFilter] = useState("");
  const { data: payables, offline, reload } = useServerData<any>(`/supplier-payments/payables`);
  const { data: hist, meta, loading, reload: reloadHist } = useServerData<any>(`/supplier-payments?page=${page}&limit=20${typeFilter ? `&type=${typeFilter}` : ""}`);

  const [voidFor, setVoidFor] = useState<any | null>(null);
  const [voidReason, setVoidReason] = useState("");

  const farmer = cache?.farmers.find((x) => x.id === farmerId);
  const balance: number | undefined = farmerId ? payables?.items?.find((r: any) => r.farmer.id === farmerId)?.balance ?? (payables ? 0 : undefined) : undefined;

  useEffect(() => {
    if (farmer?.paymentMethod) setMethod(farmer.paymentMethod);
  }, [farmer?.id, farmer?.paymentMethod]);

  const typeLabel = (x: string) => ({ PAYMENT: t("Payment", "Paiement"), ADVANCE: t("Advance", "Avance"), DEDUCTION: t("Deduction", "Déduction") })[x] || x;
  const methodLabel = (x: string) => ({ CASH: t("Cash", "Espèces"), MOBILE_MONEY: "Mobile money", BANK: t("Bank", "Banque") })[x] || x;

  const save = async () => {
    if (!farmer) return toast.error(t("Choose the supplier", "Choisissez le fournisseur"));
    const a = n(amount);
    if (!a || a <= 0) return toast.error(t("Write the amount", "Écrivez le montant"));
    if (method !== "CASH" && type !== "DEDUCTION" && !reference.trim()) return toast.error(t("Mobile money / bank needs the transaction reference", "Mobile money / banque : référence obligatoire"));
    if (type === "DEDUCTION" && !note.trim()) return toast.error(t("Write what the deduction is for", "Écrivez la raison de la déduction"));

    const body = { id: uuid(), farmerId: farmer.id, type, amount: a, method, reference: reference.trim() || null, note: note.trim() || null, paidAt: new Date().toISOString() };
    await queueRecord({ method: "POST", path: "/supplier-payments", body, label: `${typeLabel(type)} – ${farmer.name} ${fcfa(a, lang, cur)}` });

    // receipt text in the supplier's language
    const fl: Lang = farmer.language || "FR";
    const L = (en: string, fr: string) => (fl === "FR" ? fr : en);
    const text = [
      `*${MILL_NAME}*`,
      type === "PAYMENT" ? L("Payment received", "Paiement reçu") : type === "ADVANCE" ? L("Advance received", "Avance reçue") : L("Deduction", "Déduction"),
      `${L("Supplier", "Fournisseur")}: ${farmer.name}`,
      `${L("Date", "Date")}: ${dateTimeL(body.paidAt, fl)}`,
      `*${fcfa(a, fl, cur)}*`,
      `${L("Method", "Mode")}: ${fl === "FR" ? { CASH: "Espèces", MOBILE_MONEY: "Mobile money", BANK: "Banque" }[method] : { CASH: "Cash", MOBILE_MONEY: "Mobile money", BANK: "Bank" }[method]}${body.reference ? ` · ${body.reference}` : ""}`,
      ...(body.note ? [body.note] : []),
      ...(balance !== undefined && type !== "DEDUCTION" ? [`${L("Balance due to you", "Solde en votre faveur")}: ${fcfa(balance - a, fl, cur)}`] : []),
      L("Thank you.", "Merci."),
    ].join("\n");

    setDone({ text, farmer });
    toast.success(t("Saved", "Enregistré"));
    setAmount("");
    setReference("");
    setNote("");
    void reload();
    void reloadHist();
  };

  const act = async (p: any, action: "approve" | "void") => {
    if (action === "void" && !voidReason.trim()) return toast.error(t("Write the reason", "Écrivez la raison"));
    await queueRecord({
      method: "POST",
      path: `/supplier-payments/${p.id}/${action}`,
      body: action === "void" ? { reason: voidReason.trim() } : {},
      label: `${action === "void" ? t("Void", "Annuler") : t("Approve", "Approuver")} ${p.paymentNumber}`,
    });
    setVoidFor(null);
    setVoidReason("");
    void reload();
    void reloadHist();
  };

  return (
    <div className="ui-page">
      <PageBanner
        eyebrow={t("Money", "Argent")}
        title={t("Supplier payments", "Paiements fournisseurs")}
        description={t("Payments, advances and deductions in FCFA. Nothing is deleted — mistakes are voided with a reason.", "Paiements, avances et déductions en FCFA. Rien n'est supprimé — les erreurs sont annulées avec une raison.")}
        icon={Wallet}
      />

      {payables?.totals && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatTile label={t("Owed to suppliers", "Dû aux fournisseurs")} value={fcfa(payables.totals.owedToSuppliers, lang, cur)} icon={Wallet} tone="rose" />
          <StatTile label={t("Advances not worked off", "Avances non remboursées")} value={fcfa(payables.totals.advancesOutstanding, lang, cur)} icon={HandCoins} tone="amber" />
          {hist?.totals && (
            <>
              <StatTile label={t("Payments (list)", "Paiements (liste)")} value={fcfa(hist.totals.payments, lang, cur)} tone="emerald" />
              <StatTile label={t("Deductions (list)", "Déductions (liste)")} value={fcfa(hist.totals.deductions, lang, cur)} tone="slate" />
            </>
          )}
        </div>
      )}

      {/* ---------------- create (top) ---------------- */}
      <Section title={t("Record money", "Enregistrer un mouvement")}>
        {type === "DEDUCTION" && !admin && cache?.settings.deductionNeedsApproval && (
          <div className="mb-4">
            <Notice>{t("A deduction waits for the owner's approval.", "Une déduction attend l'approbation du propriétaire.")}</Notice>
          </div>
        )}
        <FormGrid>
          <Field label={t("Supplier", "Fournisseur")} required>
            <SupplierPicker value={farmerId} onChange={setFarmerId} />
          </Field>
          <Field label={t("Type", "Type")}>
            <Select value={type} onChange={(e) => setType(e.target.value as PayType)}>
              <option value="PAYMENT">{t("Payment", "Paiement")}</option>
              <option value="ADVANCE">{t("Advance", "Avance")}</option>
              <option value="DEDUCTION">{t("Deduction", "Déduction")}</option>
            </Select>
          </Field>
          <Field label={`${t("Amount", "Montant")} (FCFA)`} required>
            <div className="flex gap-2">
              <Input type="number" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} />
              {type === "PAYMENT" && balance !== undefined && balance > 0 && (
                <Btn variant="soft" onClick={() => setAmount(String(Math.round(balance)))}>
                  {t("All", "Tout")}
                </Btn>
              )}
            </div>
          </Field>
          <Field label={t("Method", "Mode")}>
            <Select value={method} onChange={(e) => setMethod(e.target.value as Method)} disabled={type === "DEDUCTION"}>
              <option value="CASH">{t("Cash", "Espèces")}</option>
              <option value="MOBILE_MONEY">Mobile money</option>
              <option value="BANK">{t("Bank", "Banque")}</option>
            </Select>
          </Field>
          <Field label={t("Reference", "Référence")} required={method !== "CASH" && type !== "DEDUCTION"} hint={method === "MOBILE_MONEY" ? t("Transaction ID", "ID de transaction") : undefined}>
            <Input value={reference} onChange={(e) => setReference(e.target.value)} disabled={type === "DEDUCTION"} />
          </Field>
          <Field label={t("Note", "Note")} required={type === "DEDUCTION"} span={3}>
            <Input value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </FormGrid>
        {farmer && balance !== undefined && (
          <Summary
            items={[
              { label: balance >= 0 ? t("Mill owes", "L'usine doit") : t("Advance", "Avance"), value: fcfa(Math.abs(balance), lang, cur), tone: balance > 0 ? "bad" : "good" },
              { label: t("After this", "Après"), value: fcfa(balance - (type === "DEDUCTION" || type === "PAYMENT" || type === "ADVANCE" ? n(amount) : 0), lang, cur) },
            ]}
          />
        )}
        <FormActions left={offline ? t("Offline — saved on the phone, sent later.", "Hors ligne — gardé sur le téléphone, envoyé plus tard.") : undefined}>
          <Btn onClick={() => void save()}>{t("Save", "Enregistrer")}</Btn>
        </FormActions>
      </Section>

      {/* ---------------- lists (bottom) ---------------- */}
      <Section title={t("Suppliers to pay", "Fournisseurs à payer")} bodyClass="p-0">
        {!payables ? (
          offline ? <div className="p-4"><Notice>{t("Needs network.", "Réseau nécessaire.")}</Notice></div> : <Spinner />
        ) : !payables.items.length ? (
          <Empty>{t("Nobody is waiting for money.", "Personne n'attend de paiement.")}</Empty>
        ) : (
          <Table head={[t("Supplier", "Fournisseur"), t("Paid by", "Payé par"), t("Earned", "Gagné"), t("Paid + advances", "Payé + avances"), t("Deductions", "Déductions"), t("Balance", "Solde"), ""]}>
            {payables.items.map((r: any) => (
              <tr key={r.farmer.id} className="hover:bg-slate-50">
                <Td>
                  <Link href={`${base}/suppliers/view?id=${r.farmer.id}`} className="font-semibold text-slate-900 hover:text-brand-700">
                    {r.farmer.name}
                  </Link>
                  <div className="text-xs text-slate-500">{r.farmer.phone}</div>
                </Td>
                <Td>
                  {methodLabel(r.farmer.paymentMethod)} {r.farmer.mobileMoneyNumber || ""}
                </Td>
                <Td className="whitespace-nowrap">{fcfa(r.earned, lang, cur)}</Td>
                <Td className="whitespace-nowrap">{fcfa(r.paid + r.advances, lang, cur)}</Td>
                <Td className="whitespace-nowrap">{fcfa(r.deductions, lang, cur)}</Td>
                <Td className={`whitespace-nowrap font-bold ${r.balance > 0 ? "text-rose-600" : "text-emerald-700"}`}>
                  {r.balance < 0 ? "−" : ""}
                  {fcfa(Math.abs(r.balance), lang, cur)}
                </Td>
                <Td className="text-right">
                  {r.balance > 0 && (
                    <Btn
                      size="sm"
                      variant="soft"
                      onClick={() => {
                        setFarmerId(r.farmer.id);
                        setType("PAYMENT");
                        setAmount(String(Math.round(r.balance)));
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                    >
                      {t("Pay", "Payer")}
                    </Btn>
                  )}
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Section>

      <Section
        title={t("Money movements", "Mouvements")}
        bodyClass="p-0"
        action={
          <Select className="!min-h-9 !w-44 !py-1.5" value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}>
            <option value="">{t("All types", "Tous types")}</option>
            <option value="PAYMENT">{t("Payments", "Paiements")}</option>
            <option value="ADVANCE">{t("Advances", "Avances")}</option>
            <option value="DEDUCTION">{t("Deductions", "Déductions")}</option>
          </Select>
        }
      >
        {loading && !hist ? (
          <Spinner />
        ) : !hist?.items?.length ? (
          <Empty>{t("No payments yet.", "Aucun paiement.")}</Empty>
        ) : (
          <>
            <Table head={[t("No.", "N°"), t("Date", "Date"), t("Supplier", "Fournisseur"), t("Type", "Type"), t("Method", "Mode"), t("Amount", "Montant"), t("Status", "Statut"), t("By", "Par"), ""]} minWidth={980}>
              {hist.items.map((p: any) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <Td className="font-semibold">{p.paymentNumber}</Td>
                  <Td className="whitespace-nowrap">{dateTimeL(p.paidAt, lang)}</Td>
                  <Td>{p.farmer.name}</Td>
                  <Td>
                    {typeLabel(p.type)}
                    {p.note && <div className="text-xs text-slate-500">{p.note}</div>}
                  </Td>
                  <Td>
                    {methodLabel(p.method)}
                    {p.reference && <div className="text-xs text-slate-500">{p.reference}</div>}
                  </Td>
                  <Td className={`whitespace-nowrap font-semibold ${p.status === "VOID" ? "text-slate-400 line-through" : ""}`}>{fcfa(p.amount, lang, cur)}</Td>
                  <Td>
                    {p.status === "PENDING" ? (
                      <Badge tone="warning">{t("Waiting approval", "En attente")}</Badge>
                    ) : p.status === "VOID" ? (
                      <Badge tone="danger">{t("Void", "Annulé")}</Badge>
                    ) : (
                      <Badge tone="success">{t("Approved", "Approuvé")}</Badge>
                    )}
                  </Td>
                  <Td className="text-xs">{p.recordedBy?.name}</Td>
                  <Td className="whitespace-nowrap text-right">
                    {admin && p.status !== "VOID" && (
                      <div className="flex justify-end gap-2">
                        {p.status === "PENDING" && (
                          <Btn size="sm" variant="soft" onClick={() => void act(p, "approve")}>
                            {t("Approve", "Approuver")}
                          </Btn>
                        )}
                        <Btn size="sm" variant="danger-soft" onClick={() => setVoidFor(p)}>
                          {t("Void", "Annuler")}
                        </Btn>
                      </div>
                    )}
                  </Td>
                </tr>
              ))}
            </Table>
            {meta && <Pager page={meta.page} limit={meta.limit} total={meta.total} onPage={setPage} />}
          </>
        )}
      </Section>

      {done && (
        <Modal title={t("Saved ✅", "Enregistré ✅")} onClose={() => setDone(null)}>
          <pre className="mb-4 whitespace-pre-wrap rounded-lg bg-slate-50 p-3 font-sans text-sm">{done.text}</pre>
          <div className="grid gap-2 sm:grid-cols-2">
            <a href={`https://wa.me/${(done.farmer.whatsapp || done.farmer.phone).replace(/\D/g, "")}?text=${encodeURIComponent(done.text)}`} target="_blank" rel="noreferrer" className={btn("primary")}>
              WhatsApp
            </a>
            <a href={`sms:${done.farmer.phone}?body=${encodeURIComponent(done.text.replace(/\*/g, ""))}`} className={btn("secondary")}>
              SMS
            </a>
          </div>
        </Modal>
      )}

      {voidFor && (
        <Modal title={`${t("Void", "Annuler")} ${voidFor.paymentNumber}`} onClose={() => setVoidFor(null)}>
          <Field label={t("Reason", "Raison")} required>
            <Input value={voidReason} onChange={(e) => setVoidReason(e.target.value)} />
          </Field>
          <FormActions>
            <Btn variant="secondary" onClick={() => setVoidFor(null)}>
              {t("Back", "Retour")}
            </Btn>
            <Btn variant="danger" onClick={() => void act(voidFor, "void")}>
              {t("Void payment", "Annuler le paiement")}
            </Btn>
          </FormActions>
        </Modal>
      )}
    </div>
  );
}
