"use client";

import { PageBanner } from "@/components/Dashboard/shared/PageLayout";
import { todayMill, useMillCache, useServerData } from "@/lib/mill/hooks";
import { fcfa, kgL, nameL, num, timeL, useLang, type Lang } from "@/lib/mill/i18n";
import { patchCache, queueRecord, uuid } from "@/lib/mill/sync";
import { can, guessPrice, n, type Farmer } from "@/lib/mill/types";
import { Scale } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import PhotoCapture from "./PhotoCapture";
import Receipt, { receiptText, type ReceiptData } from "./Receipt";
import SupplierPicker from "./SupplierPicker";
import {
  Badge,
  btn,
  Btn,
  Empty,
  Field,
  FormActions,
  FormGrid,
  Input,
  Modal,
  Notice,
  Pager,
  Section,
  Select,
  Spinner,
  Summary,
  Table,
  Td,
  useBase,
} from "./ui";
import { MILL_NAME } from "@/lib/mill/config";

const REJECT_REASONS = [
  { en: "Unripe bunches", fr: "Régimes pas mûrs" },
  { en: "Rotten / damaged", fr: "Pourris / abîmés" },
  { en: "Long stalks", fr: "Pédoncules longs" },
  { en: "Dirt / stones", fr: "Terre / cailloux" },
  { en: "Empty bunches", fr: "Rafles vides" },
];

const empty = { vehicle: "", driver: "", gross: "", tare: "", gradeId: "", rejected: "", rejectReason: "", areaId: "", bags: "", notes: "" };

export default function Reception() {
  const params = useSearchParams();
  const cache = useMillCache();
  const base = useBase();
  const { t, lang } = useLang();
  const cur = cache?.settings.currency || "XAF";
  const money = can(cache?.me, "money");
  const canWrite = can(cache?.me, "reception");

  // ---------------- form
  const [farmerId, setFarmerId] = useState(params.get("farmerId") || "");
  const [f, setF] = useState(empty);
  const [ticketId, setTicketId] = useState(() => uuid());
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState<{ receipt: ReceiptData; farmer: Farmer } | null>(null);
  const set = (k: keyof typeof empty, v: string) => setF((x) => ({ ...x, [k]: v }));

  const farmer = cache?.farmers.find((x) => x.id === farmerId);
  const areas = cache?.storageAreas || [];
  const grades = cache?.grades || [];
  const maxGross = cache?.settings.maxGrossKg || 80000;

  const g = n(f.gross);
  const ta = n(f.tare);
  const net = g > ta ? Math.round((g - ta) * 100) / 100 : 0;
  const rej = n(f.rejected);
  const accepted = Math.max(0, Math.round((net - rej) * 100) / 100);
  const price = guessPrice(cache?.prices || [], f.gradeId || null);
  const estimate = price !== null ? Math.round(accepted * price) : null;

  // ---------------- list
  const [day, setDay] = useState(todayMill());
  const [search, setSearch] = useState("");
  const [decision, setDecision] = useState("");
  const [page, setPage] = useState(1);
  const qs = new URLSearchParams({ date: day, page: String(page), limit: "20", ...(search && { searchTerm: search }), ...(decision && { decision }) });
  const { data: list, meta, loading, offline, error } = useServerData<any>(`/intakes?${qs}`);

  const save = async () => {
    if (!farmer) return toast.error(t("Choose the supplier", "Choisissez le fournisseur"));
    if (!g) return toast.error(t("Write the gross weight", "Écrivez le poids brut"));
    if (g > maxGross) return toast.error(t(`Gross is above ${maxGross} kg — check the scale`, `Brut au-dessus de ${maxGross} kg — vérifiez la bascule`));
    if (ta >= g) return toast.error(t("Tare must be less than gross", "La tare doit être inférieure au brut"));
    if (rej > net) return toast.error(t("Rejected is more than net", "Le rejet dépasse le net"));
    if (rej > 0 && !f.rejectReason.trim()) return toast.error(t("Write why fruit was rejected", "Écrivez la raison du rejet"));
    if (accepted > 0 && !f.areaId) return toast.error(t("Choose the storage area", "Choisissez la zone de stockage"));

    setSaving(true);
    try {
      const area = areas.find((a) => a.id === f.areaId);
      const grade = grades.find((x) => x.id === f.gradeId) || null;
      const receivedAt = new Date().toISOString();
      const body = {
        id: ticketId,
        farmerId: farmer.id,
        storageAreaId: accepted > 0 ? f.areaId : null,
        vehicleNumber: f.vehicle.trim() || null,
        driverName: f.driver.trim() || null,
        grossKg: g,
        tareKg: ta,
        rejectedKg: rej,
        rejectReason: rej > 0 ? f.rejectReason.trim() : null,
        gradeId: f.gradeId || null,
        bags: f.bags ? n(f.bags) : null,
        notes: f.notes.trim() || null,
        receivedAt,
        manualWeight: true,
      };
      await queueRecord({ method: "POST", path: "/intakes", body, label: `${t("Ticket", "Ticket")} – ${farmer.name} ${accepted} kg` });

      if (accepted > 0) {
        await patchCache((c) => ({
          ...c,
          waitingIntakes: [
            ...c.waitingIntakes,
            { id: ticketId, receivedAt, acceptedKg: accepted, remainingKg: accepted, storageAreaId: f.areaId, farmer: { id: farmer.id, name: farmer.name }, _pending: true },
          ],
          storageAreas: c.storageAreas.map((a) => (a.id === f.areaId ? { ...a, currentKg: n(a.currentKg) + accepted, lotsWaiting: a.lotsWaiting + 1 } : a)),
        }));
      }

      setDone({
        farmer,
        receipt: {
          millName: MILL_NAME,
          intakeNumber: null,
          receivedAt,
          farmer: { name: farmer.name, farmerNumber: farmer.farmerNumber, phone: farmer.phone },
          vehicleNumber: body.vehicleNumber?.toUpperCase(),
          grossKg: g,
          tareKg: ta,
          netKg: net,
          rejectedKg: rej,
          rejectReason: body.rejectReason,
          acceptedKg: accepted,
          manualWeight: true,
          grade,
          unitPrice: price,
          amountDue: estimate,
          storage: area ? `${area.code} – ${area.name}` : null,
          estimate: true,
        },
      });
      toast.success(t("Ticket saved", "Ticket enregistré"));
      setFarmerId("");
      setF(empty);
      setTicketId(uuid());
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="ui-page">
      <PageBanner
        eyebrow={t("Reception", "Réception")}
        title={t("Weighbridge tickets", "Tickets de pont-bascule")}
        description={t("Gross, tare, grade and rejects for every delivery. Works without network.", "Brut, tare, qualité et rejets pour chaque livraison. Fonctionne sans réseau.")}
        icon={Scale}
      />

      {/* ---------------- create (top) ---------------- */}
      {canWrite && (
        <Section title={t("New ticket", "Nouveau ticket")} subtitle={t("Manual weight entry — shown on the ticket", "Pesée saisie à la main — indiquée sur le ticket")}>
          <FormGrid>
            <Field label={t("Supplier", "Fournisseur")} required>
              <SupplierPicker value={farmerId} onChange={setFarmerId} />
            </Field>
            <Field label={t("Vehicle no.", "N° véhicule")}>
              <Input value={f.vehicle} onChange={(e) => set("vehicle", e.target.value.toUpperCase())} placeholder="LT 123 AB" />
            </Field>
            <Field label={t("Driver", "Chauffeur")}>
              <Input value={f.driver} onChange={(e) => set("driver", e.target.value)} />
            </Field>
            <Field label={t("Grade", "Qualité")}>
              <Select value={f.gradeId} onChange={(e) => set("gradeId", e.target.value)}>
                <option value="">—</option>
                {grades.map((gr) => (
                  <option key={gr.id} value={gr.id}>
                    {gr.code} · {nameL(gr, lang)}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label={`${t("Gross (full)", "Brut (plein)")} kg`} required>
              <Input type="number" inputMode="decimal" min="0" step="0.1" value={f.gross} onChange={(e) => set("gross", e.target.value)} />
            </Field>
            <Field label={`${t("Tare (empty)", "Tare (vide)")} kg`} hint={t("0 if weighed without truck", "0 si pesé sans camion")}>
              <Input type="number" inputMode="decimal" min="0" step="0.1" value={f.tare} onChange={(e) => set("tare", e.target.value)} />
            </Field>
            <Field label={`${t("Rejected", "Rejeté")} kg`}>
              <Input type="number" inputMode="decimal" min="0" step="0.1" value={f.rejected} onChange={(e) => set("rejected", e.target.value)} />
            </Field>
            <Field label={t("Reject reason", "Raison du rejet")} required={rej > 0}>
              <Input list="reject-reasons" value={f.rejectReason} onChange={(e) => set("rejectReason", e.target.value)} disabled={rej <= 0} />
              <datalist id="reject-reasons">
                {REJECT_REASONS.map((r) => (
                  <option key={r.en} value={lang === "FR" ? r.fr : r.en} />
                ))}
              </datalist>
            </Field>

            <Field label={t("Storage area", "Zone de stockage")} required={accepted > 0}>
              <Select value={f.areaId} onChange={(e) => set("areaId", e.target.value)} disabled={accepted <= 0}>
                <option value="">—</option>
                {areas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.code} · {a.name} ({kgL(a.currentKg, lang)})
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t("Bags", "Sacs")}>
              <Input type="number" inputMode="numeric" min="0" value={f.bags} onChange={(e) => set("bags", e.target.value)} />
            </Field>
            <Field label={t("Note", "Note")} span={2}>
              <Input value={f.notes} onChange={(e) => set("notes", e.target.value)} />
            </Field>

            <Field label={t("Pictures of the fruit / truck", "Photos des régimes / du camion")} span={4}>
              <PhotoCapture entityType="INTAKE" entityId={ticketId} label={t("Take picture", "Prendre une photo")} compact />
            </Field>
          </FormGrid>

          <Summary
            items={[
              { label: t("Net", "Net"), value: kgL(net, lang), tone: g && ta >= g ? "bad" : "default" },
              { label: t("Accepted", "Accepté"), value: kgL(accepted, lang), tone: "good" },
              { label: t("Price / kg", "Prix / kg"), value: price !== null ? fcfa(price, lang, cur) : t("not set", "non défini"), tone: price === null ? "bad" : "default" },
              { label: t("Amount due (estimate)", "Montant dû (estimation)"), value: estimate !== null ? fcfa(estimate, lang, cur) : "—" },
            ]}
          />

          <FormActions left={t("The server confirms the price when the ticket is sent.", "Le serveur confirme le prix à l'envoi.")}>
            <Btn variant="secondary" onClick={() => { setF(empty); setFarmerId(""); }}>
              {t("Clear", "Effacer")}
            </Btn>
            <Btn onClick={() => void save()} disabled={saving}>
              {saving ? t("Saving…", "Enregistrement…") : t("Save ticket", "Enregistrer le ticket")}
            </Btn>
          </FormActions>
        </Section>
      )}

      {/* ---------------- list (bottom) ---------------- */}
      <Section
        title={t("Reception register", "Registre de réception")}
        bodyClass="p-0"
        action={
          list?.totals && (
            <span className="text-sm text-slate-500">
              {t("Net", "Net")} <b>{kgL(list.totals.netKg, lang)}</b> · {t("Accepted", "Accepté")} <b className="text-emerald-700">{kgL(list.totals.acceptedKg, lang)}</b> · {t("Rejected", "Rejeté")}{" "}
              <b className="text-rose-600">{kgL(list.totals.rejectedKg, lang)}</b>
              {money && (
                <>
                  {" "}
                  · <b>{fcfa(list.totals.amountDue, lang, cur)}</b>
                </>
              )}
            </span>
          )
        }
      >
        <div className="border-b border-slate-200 p-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Input type="search" placeholder={t("Ticket, supplier, vehicle…", "Ticket, fournisseur, véhicule…")} value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
            <Input type="date" value={day} onChange={(e) => { setDay(e.target.value); setPage(1); }} />
            <Select value={decision} onChange={(e) => { setDecision(e.target.value); setPage(1); }}>
              <option value="">{t("All decisions", "Toutes décisions")}</option>
              <option value="ACCEPTED">{t("Accepted", "Accepté")}</option>
              <option value="PARTLY_REJECTED">{t("Part rejected", "Rejet partiel")}</option>
              <option value="REJECTED">{t("Rejected", "Rejeté")}</option>
            </Select>
          </div>
        </div>

        {offline && <div className="p-4"><Notice>{t("Offline — new tickets are saved on the phone; the list needs network.", "Hors ligne — les tickets sont gardés sur le téléphone ; la liste demande le réseau.")}</Notice></div>}
        {error && <div className="p-4"><Notice tone="danger">{error}</Notice></div>}

        {loading && !list ? (
          <Spinner />
        ) : !list?.items?.length ? (
          <Empty>{t("No ticket for this day.", "Aucun ticket ce jour.")}</Empty>
        ) : (
          <>
            <Table
              minWidth={1050}
              head={[
                t("Ticket", "Ticket"),
                t("Supplier", "Fournisseur"),
                t("Vehicle", "Véhicule"),
                t("Gross", "Brut"),
                t("Tare", "Tare"),
                t("Net", "Net"),
                t("Rejected", "Rejeté"),
                t("Accepted", "Accepté"),
                t("Grade", "Qualité"),
                t("Storage", "Stock"),
                ...(money ? [t("Due", "Dû")] : []),
                "",
              ]}
            >
              {list.items.map((i: any) => (
                <tr key={i.id} className="hover:bg-slate-50">
                  <Td>
                    <div className="font-semibold text-slate-900">{i.intakeNumber}</div>
                    <div className="text-xs text-slate-500">{timeL(i.receivedAt, lang)}</div>
                  </Td>
                  <Td>{i.farmer.name}</Td>
                  <Td className="whitespace-nowrap">{i.vehicleNumber || "—"}</Td>
                  <Td className="text-right">{num(i.grossKg, lang)}</Td>
                  <Td className="text-right">{num(i.tareKg, lang)}</Td>
                  <Td className="text-right">{num(i.netKg, lang)}</Td>
                  <Td className="text-right text-rose-600">{n(i.rejectedKg) ? num(i.rejectedKg, lang) : ""}</Td>
                  <Td className="text-right">
                    <Badge tone={i.decision === "REJECTED" ? "danger" : i.decision === "PARTLY_REJECTED" ? "warning" : "success"}>{kgL(i.acceptedKg, lang)}</Badge>
                  </Td>
                  <Td>{i.grade?.code || "—"}</Td>
                  <Td>{i.storageArea?.code || "—"}</Td>
                  {money && <Td className="text-right whitespace-nowrap">{fcfa(i.amountDue, lang, cur)}</Td>}
                  <Td className="text-right whitespace-nowrap">
                    {i.photoCount > 0 && <span className="mr-2 text-xs text-slate-500">📷 {i.photoCount}</span>}
                    <Link href={`${base}/reception/view?id=${i.id}`} className={btn("secondary", "sm")}>
                      {t("Open", "Ouvrir")}
                    </Link>
                  </Td>
                </tr>
              ))}
            </Table>
            {meta && <Pager page={meta.page} limit={meta.limit} total={meta.total} onPage={setPage} />}
          </>
        )}
      </Section>

      {/* ---------------- receipt after saving ---------------- */}
      {done && <ReceiptModal done={done} currency={cur} onClose={() => setDone(null)} />}
    </div>
  );
}

function ReceiptModal({ done, currency, onClose }: { done: { receipt: ReceiptData; farmer: Farmer }; currency: string; onClose: () => void }) {
  const { t } = useLang();
  const fl: Lang = done.farmer.language || "FR"; // receipt in the supplier's language
  const text = receiptText(done.receipt, fl, currency);
  const phone = (done.farmer.whatsapp || done.farmer.phone).replace(/\D/g, "");
  return (
    <>
      <div className="print:hidden">
        <Modal title={t("Ticket saved ✅", "Ticket enregistré ✅")} onClose={onClose}>
          <pre className="mb-4 whitespace-pre-wrap rounded-lg bg-slate-50 p-3 font-sans text-sm">{text}</pre>
          <div className="grid gap-2 sm:grid-cols-3">
            <a href={`https://wa.me/${phone}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" className={btn("primary")}>
              WhatsApp
            </a>
            <a href={`sms:${done.farmer.phone}?body=${encodeURIComponent(text.replace(/\*/g, ""))}`} className={btn("secondary")}>
              SMS
            </a>
            <Btn variant="secondary" onClick={() => window.print()}>
              🖨 {t("Print", "Imprimer")}
            </Btn>
          </div>
        </Modal>
      </div>
      <Receipt r={done.receipt} lang={fl} currency={currency} />
    </>
  );
}
