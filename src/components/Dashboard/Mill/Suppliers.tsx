"use client";

import { PageBanner } from "@/components/Dashboard/shared/PageLayout";
import { useMillCache, useServerData } from "@/lib/mill/hooks";
import { fcfa, useLang } from "@/lib/mill/i18n";
import { patchCache, queueRecord, uuid } from "@/lib/mill/sync";
import { can, phoneOk } from "@/lib/mill/types";
import { Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";
import PhotoCapture from "./PhotoCapture";
import { Badge, btn, Btn, Empty, Field, FormActions, FormGrid, Input, Notice, Pager, Section, Select, Spinner, Table, Td, useBase } from "./ui";

const empty = {
  name: "",
  phone: "",
  whatsapp: "",
  village: "",
  language: "FR" as "FR" | "EN",
  paymentMethod: "CASH" as "CASH" | "MOBILE_MONEY" | "BANK",
  momoProvider: "MTN",
  momoNumber: "",
  bank: "",
  agreement: "",
};

export default function Suppliers() {
  const cache = useMillCache();
  const base = useBase();
  const { t, lang } = useLang();
  const cur = cache?.settings.currency || "XAF";
  const money = can(cache?.me, "money");
  const canWrite = can(cache?.me, "reception") || money;

  const [f, setF] = useState(empty);
  const [newId, setNewId] = useState(() => uuid());
  const set = <K extends keyof typeof empty>(k: K, v: (typeof empty)[K]) => setF((x) => ({ ...x, [k]: v }));

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const qs = new URLSearchParams({ page: String(page), limit: "20", ...(search && { searchTerm: search }) });
  const { data, meta, loading, offline } = useServerData<any[]>(`/farmers?${qs}`);

  // offline: list from the phone's copy
  const s = search.trim().toLowerCase();
  const local = (cache?.farmers || []).filter((x) => !s || [x.name, x.phone, x.village, x.farmerNumber].some((v) => v?.toLowerCase().includes(s)));
  const pending = (cache?.farmers || []).filter((x) => x._pending);
  const rows: any[] = offline && !data ? local.slice((page - 1) * 20, page * 20) : [...(page === 1 && !s ? pending : []), ...(data || [])];
  const total = offline && !data ? local.length : meta?.total || 0;

  const save = async () => {
    if (!f.name.trim()) return toast.error(t("Write the supplier's name", "Écrivez le nom du fournisseur"));
    if (!phoneOk(f.phone)) return toast.error(t("Phone number looks wrong (6XX XX XX XX)", "Numéro incorrect (6XX XX XX XX)"));
    if (f.whatsapp && !phoneOk(f.whatsapp)) return toast.error(t("WhatsApp number looks wrong", "Numéro WhatsApp incorrect"));
    if (f.paymentMethod === "MOBILE_MONEY" && f.momoNumber && !phoneOk(f.momoNumber)) return toast.error(t("Mobile money number looks wrong", "Numéro mobile money incorrect"));

    const wa = f.whatsapp || f.phone;
    const body = {
      id: newId,
      name: f.name.trim(),
      phone: f.phone,
      whatsapp: wa,
      village: f.village.trim() || null,
      language: f.language,
      paymentMethod: f.paymentMethod,
      mobileMoneyProvider: f.paymentMethod === "MOBILE_MONEY" ? f.momoProvider : null,
      mobileMoneyNumber: f.paymentMethod === "MOBILE_MONEY" ? f.momoNumber || f.phone : null,
      bankAccount: f.paymentMethod === "BANK" ? f.bank.trim() || null : null,
      priceAgreement: f.agreement.trim() || null,
    };
    await queueRecord({ method: "POST", path: "/farmers", body, label: `${t("Supplier", "Fournisseur")} – ${body.name}` });
    await patchCache((c) => ({
      ...c,
      farmers: [{ id: newId, name: body.name, phone: f.phone, whatsapp: wa, village: body.village, language: f.language, paymentMethod: f.paymentMethod, _pending: true }, ...c.farmers],
    }));
    toast.success(`${body.name} ${t("saved", "enregistré")}`);
    setF(empty);
    setNewId(uuid());
  };

  const payLabel = (m?: string) => ({ CASH: t("Cash", "Espèces"), MOBILE_MONEY: "Mobile money", BANK: t("Bank", "Banque") })[m || "CASH"] || m;

  return (
    <div className="ui-page">
      <PageBanner
        eyebrow={t("Suppliers", "Fournisseurs")}
        title={t("Farmers & plantations", "Planteurs et plantations")}
        description={t("Name, phone, WhatsApp, how they are paid. No email needed.", "Nom, téléphone, WhatsApp, mode de paiement. Pas besoin d'email.")}
        icon={Users}
      />

      {/* ---------------- create (top) ---------------- */}
      {canWrite && (
        <Section title={t("Register supplier", "Enregistrer un fournisseur")}>
          <FormGrid>
            <Field label={t("Name", "Nom")} required>
              <Input value={f.name} onChange={(e) => set("name", e.target.value)} autoComplete="off" />
            </Field>
            <Field label={t("Phone", "Téléphone")} required hint="6XX XX XX XX">
              <Input type="tel" inputMode="tel" value={f.phone} onChange={(e) => set("phone", e.target.value)} />
            </Field>
            <Field label="WhatsApp" hint={t("Empty = same as phone", "Vide = même numéro")}>
              <Input type="tel" inputMode="tel" value={f.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} />
            </Field>
            <Field label={t("Village / source", "Village / provenance")}>
              <Input value={f.village} onChange={(e) => set("village", e.target.value)} />
            </Field>

            <Field label={t("Receipt language", "Langue du reçu")}>
              <Select value={f.language} onChange={(e) => set("language", e.target.value as "FR" | "EN")}>
                <option value="FR">Français</option>
                <option value="EN">English</option>
              </Select>
            </Field>
            <Field label={t("Paid by", "Payé par")}>
              <Select value={f.paymentMethod} onChange={(e) => set("paymentMethod", e.target.value as typeof f.paymentMethod)}>
                <option value="CASH">{t("Cash", "Espèces")}</option>
                <option value="MOBILE_MONEY">Mobile money</option>
                <option value="BANK">{t("Bank", "Banque")}</option>
              </Select>
            </Field>
            {f.paymentMethod === "BANK" ? (
              <Field label={t("Bank account", "Compte bancaire")} span={2}>
                <Input value={f.bank} onChange={(e) => set("bank", e.target.value)} />
              </Field>
            ) : (
              <>
                <Field label={t("Operator", "Opérateur")}>
                  <Select value={f.momoProvider} onChange={(e) => set("momoProvider", e.target.value)} disabled={f.paymentMethod !== "MOBILE_MONEY"}>
                    <option value="MTN">MTN MoMo</option>
                    <option value="ORANGE">Orange Money</option>
                  </Select>
                </Field>
                <Field label={t("Mobile money no.", "N° mobile money")} hint={t("Empty = same as phone", "Vide = même numéro")}>
                  <Input type="tel" value={f.momoNumber} onChange={(e) => set("momoNumber", e.target.value)} disabled={f.paymentMethod !== "MOBILE_MONEY"} />
                </Field>
              </>
            )}

            <Field label={t("Price agreement (note)", "Accord de prix (note)")} span={2}>
              <Input value={f.agreement} onChange={(e) => set("agreement", e.target.value)} />
            </Field>
            <Field label={t("Supplier picture", "Photo du fournisseur")} span={2}>
              <PhotoCapture entityType="FARMER" entityId={newId} label={t("Take picture", "Prendre une photo")} compact />
            </Field>
          </FormGrid>
          <FormActions>
            <Btn variant="secondary" onClick={() => setF(empty)}>
              {t("Clear", "Effacer")}
            </Btn>
            <Btn onClick={() => void save()}>{t("Save supplier", "Enregistrer")}</Btn>
          </FormActions>
        </Section>
      )}

      {/* ---------------- list (bottom) ---------------- */}
      <Section title={t("All suppliers", "Tous les fournisseurs")} bodyClass="p-0" action={<span className="text-sm text-slate-500">{total}</span>}>
        <div className="border-b border-slate-200 p-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="sm:col-span-2">
              <Input type="search" placeholder={t("Name, phone, village…", "Nom, téléphone, village…")} value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
            </div>
          </div>
        </div>
        {offline && <div className="p-4"><Notice>{t("Offline — showing the list saved on the phone.", "Hors ligne — liste du téléphone.")}</Notice></div>}

        {loading && !data && !offline ? (
          <Spinner />
        ) : !rows.length ? (
          <Empty>{t("No supplier yet.", "Aucun fournisseur.")}</Empty>
        ) : (
          <>
            <Table head={[t("Supplier", "Fournisseur"), t("Phone", "Téléphone"), t("Village", "Village"), t("Paid by", "Payé par"), t("Deliveries", "Livraisons"), ...(money ? [t("Balance", "Solde")] : []), ""]}>
              {rows.map((x) => (
                <tr key={x.id} className="hover:bg-slate-50">
                  <Td>
                    <div className="flex items-center gap-3">
                      <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-brand-50 text-sm font-bold text-brand-700">
                        {x.photoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={x.photoUrl} alt="" className="h-full w-full object-cover" />
                        ) : (
                          x.name.charAt(0).toUpperCase()
                        )}
                      </span>
                      <div>
                        <div className="font-semibold text-slate-900">{x.name}</div>
                        <div className="text-xs text-slate-500">{x._pending ? <Badge tone="warning">{t("on phone", "sur téléphone")}</Badge> : x.farmerNumber}</div>
                      </div>
                    </div>
                  </Td>
                  <Td className="whitespace-nowrap">{x.phone}</Td>
                  <Td>{x.village || "—"}</Td>
                  <Td>{payLabel(x.paymentMethod)}</Td>
                  <Td>{x._count?.intakes ?? "—"}</Td>
                  {money && (
                    <Td className={`whitespace-nowrap font-semibold ${x.balance > 0 ? "text-rose-600" : "text-slate-700"}`}>{x.balance !== undefined ? fcfa(x.balance, lang, cur) : "—"}</Td>
                  )}
                  <Td className="whitespace-nowrap text-right">
                    <div className="flex justify-end gap-2">
                      {can(cache?.me, "reception") && (
                        <Link href={`${base}/reception?farmerId=${x.id}`} className={btn("soft", "sm")}>
                          ⚖️ {t("Ticket", "Ticket")}
                        </Link>
                      )}
                      <Link href={`${base}/suppliers/view?id=${x.id}`} className={btn("secondary", "sm")}>
                        {t("Open", "Ouvrir")}
                      </Link>
                    </div>
                  </Td>
                </tr>
              ))}
            </Table>
            <Pager page={page} limit={20} total={total} onPage={setPage} />
          </>
        )}
      </Section>
    </div>
  );
}
