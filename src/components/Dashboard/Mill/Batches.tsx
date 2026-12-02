"use client";

import { PageBanner } from "@/components/Dashboard/shared/PageLayout";
import { useMillCache, useServerData } from "@/lib/mill/hooks";
import { dateL, dateTimeL, kgL, nameL, pctL, useLang } from "@/lib/mill/i18n";
import { patchCache, queueRecord, uuid } from "@/lib/mill/sync";
import { can, n } from "@/lib/mill/types";
import { Factory } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import { Badge, btn, Btn, Empty, Field, FormActions, FormGrid, Input, Notice, Pager, Section, Select, Spinner, Summary, Table, Td, useBase } from "./ui";

export default function Batches() {
  const router = useRouter();
  const cache = useMillCache();
  const base = useBase();
  const { t, lang } = useLang();
  const canStart = can(cache?.me, "production");

  const [picked, setPicked] = useState<Record<string, string>>({});
  const [shift, setShift] = useState("DAY");
  const [notes, setNotes] = useState("");

  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const { data: list, meta, loading, offline } = useServerData<any[]>(`/mill-batches?page=${page}&limit=20${status ? `&status=${status}` : ""}`);

  const lots = cache?.waitingIntakes || [];
  const stages = cache?.stages || [];
  const main = stages.filter((s) => s.line === "MAIN");
  const areaCode = (id: string | null) => cache?.storageAreas.find((a) => a.id === id)?.code || "";
  const stageName = (id: string | null) => nameL(stages.find((s) => s.id === id), lang) || t("Not started", "Pas commencé");
  const totalPicked = Object.values(picked).reduce((s, v) => s + n(v), 0);
  const pendingBatches = (cache?.openBatches || []).filter((b) => b._pending);

  const toggle = (id: string, remaining: number) =>
    setPicked((p) => {
      const next = { ...p };
      if (next[id] !== undefined) delete next[id];
      else next[id] = String(remaining);
      return next;
    });

  const start = async () => {
    const lines = Object.entries(picked).map(([intakeId, q]) => ({ intakeId, quantityKg: n(q) }));
    if (!lines.length) return toast.error(t("Tick at least one ticket", "Cochez au moins un ticket"));
    for (const l of lines) {
      const lot = lots.find((x) => x.id === l.intakeId)!;
      if (!l.quantityKg || l.quantityKg > n(lot.remainingKg)) return toast.error(`${lot.farmer.name}: ${t("only", "seulement")} ${kgL(lot.remainingKg, lang)}`);
    }
    const id = uuid();
    const startedAt = new Date().toISOString();
    await queueRecord({ method: "POST", path: "/mill-batches", body: { id, startedAt, shift, intakes: lines, notes: notes.trim() || null }, label: `${t("New batch", "Nouveau lot")} – ${totalPicked} kg` });
    await patchCache((c) => {
      const used = new Map(lines.map((l) => [l.intakeId, l.quantityKg]));
      return {
        ...c,
        openBatches: [{ id, startedAt, shift, currentStageId: null, inputKg: totalPicked, _pending: true }, ...c.openBatches],
        waitingIntakes: c.waitingIntakes.map((i) => (used.has(i.id) ? { ...i, remainingKg: n(i.remainingKg) - used.get(i.id)! } : i)).filter((i) => n(i.remainingKg) > 0),
        storageAreas: c.storageAreas.map((a) => {
          const minus = lines.reduce((s, l) => s + (lots.find((x) => x.id === l.intakeId)?.storageAreaId === a.id ? l.quantityKg : 0), 0);
          return minus ? { ...a, currentKg: Math.max(0, n(a.currentKg) - minus) } : a;
        }),
      };
    });
    toast.success(t("Batch started", "Lot démarré"));
    router.push(`${base}/batches/view?id=${id}`);
  };

  const statusBadge = (s: string) =>
    s === "COMPLETED" ? (
      <Badge tone="success">{t("Closed", "Clôturé")}</Badge>
    ) : s === "AWAITING_APPROVAL" ? (
      <Badge tone="danger">{t("To approve", "À approuver")}</Badge>
    ) : s === "CANCELLED" ? (
      <Badge tone="neutral">{t("Cancelled", "Annulé")}</Badge>
    ) : (
      <Badge tone="info">{t("Running", "En cours")}</Badge>
    );

  return (
    <div className="ui-page">
      <PageBanner
        eyebrow={t("Production", "Production")}
        title={t("Batches & stages", "Lots et étapes")}
        description={main.map((s) => nameL(s, lang)).join(" → ")}
        icon={Factory}
      />

      {/* ---------------- create (top) ---------------- */}
      {canStart && (
        <Section title={t("Start a batch", "Démarrer un lot")} subtitle={t("Tick the accepted fruit taken out of storage", "Cochez les régimes acceptés sortis du stock")}>
          <FormGrid>
            <Field label={t("Shift", "Équipe")}>
              <Select value={shift} onChange={(e) => setShift(e.target.value)}>
                <option value="DAY">{t("Day", "Jour")}</option>
                <option value="NIGHT">{t("Night", "Nuit")}</option>
              </Select>
            </Field>
            <Field label={t("Note", "Note")} span={3}>
              <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
            </Field>
          </FormGrid>

          <div className="mt-4 overflow-hidden rounded-lg border border-slate-200">
            {!lots.length ? (
              <Empty>{t("No accepted fruit waiting in storage.", "Aucun régime accepté en stock.")}</Empty>
            ) : (
              <Table head={["", t("Ticket", "Ticket"), t("Supplier", "Fournisseur"), t("Storage", "Stock"), t("Received", "Reçu"), t("Left", "Reste"), t("Take (kg)", "Prendre (kg)")]} minWidth={720}>
                {lots.map((l) => {
                  const on = picked[l.id] !== undefined;
                  return (
                    <tr key={l.id} className={on ? "bg-brand-50/60" : "hover:bg-slate-50"}>
                      <Td>
                        <input type="checkbox" className="h-5 w-5 accent-[var(--primary)]" checked={on} onChange={() => toggle(l.id, n(l.remainingKg))} />
                      </Td>
                      <Td className="font-semibold">{l.intakeNumber || <Badge tone="warning">{t("on phone", "sur téléphone")}</Badge>}</Td>
                      <Td>{l.farmer.name}</Td>
                      <Td>{areaCode(l.storageAreaId)}</Td>
                      <Td className="whitespace-nowrap">{dateL(l.receivedAt, lang)}</Td>
                      <Td className="whitespace-nowrap">{kgL(l.remainingKg, lang)}</Td>
                      <Td>
                        <Input className="!min-h-9 !w-32 !py-1.5" type="number" disabled={!on} value={picked[l.id] ?? ""} onChange={(e) => setPicked((p) => ({ ...p, [l.id]: e.target.value }))} />
                      </Td>
                    </tr>
                  );
                })}
              </Table>
            )}
          </div>

          <Summary items={[{ label: t("Tickets", "Tickets"), value: Object.keys(picked).length }, { label: t("FFB into the batch", "Régimes dans le lot"), value: kgL(totalPicked, lang), tone: "good" }]} />
          <FormActions>
            <Btn variant="secondary" onClick={() => setPicked({})}>
              {t("Clear", "Effacer")}
            </Btn>
            <Btn onClick={() => void start()}>{t("Start batch", "Démarrer le lot")}</Btn>
          </FormActions>
        </Section>
      )}

      {/* ---------------- list (bottom) ---------------- */}
      <Section
        title={t("All batches", "Tous les lots")}
        bodyClass="p-0"
        action={
          <Select className="!min-h-9 !w-48 !py-1.5" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">{t("All", "Tous")}</option>
            <option value="IN_PROGRESS">{t("Running", "En cours")}</option>
            <option value="AWAITING_APPROVAL">{t("To approve", "À approuver")}</option>
            <option value="COMPLETED">{t("Closed", "Clôturés")}</option>
            <option value="CANCELLED">{t("Cancelled", "Annulés")}</option>
          </Select>
        }
      >
        {offline && <div className="p-4"><Notice>{t("Offline — running batches from the phone are shown; stages can still be recorded.", "Hors ligne — lots en cours du téléphone ; les étapes peuvent être saisies.")}</Notice></div>}
        {loading && !list && !offline ? (
          <Spinner />
        ) : (
          <>
            <Table head={[t("Batch", "Lot"), t("Started", "Démarré"), t("Shift", "Équipe"), t("FFB in", "Régimes"), t("Stage", "Étape"), t("Status", "Statut"), "CPO", "OER", t("Variance", "Écart"), ""]} minWidth={1000}>
              {[...(page === 1 ? pendingBatches : []), ...(offline && !list ? (cache?.openBatches || []).filter((b) => !b._pending) : list || [])].map((b: any) => (
                <tr key={b.id} className="hover:bg-slate-50">
                  <Td className="font-semibold">{b.batchNumber || <Badge tone="warning">{t("on phone", "sur téléphone")}</Badge>}</Td>
                  <Td className="whitespace-nowrap">{dateTimeL(b.startedAt, lang)}</Td>
                  <Td>{b.shift || "—"}</Td>
                  <Td className="whitespace-nowrap">{kgL(b.inputKg, lang)}</Td>
                  <Td>{b.currentStage ? nameL(b.currentStage, lang) : stageName(b.currentStageId)}</Td>
                  <Td>{statusBadge(b.status || "IN_PROGRESS")}</Td>
                  <Td className="whitespace-nowrap">{b.cpoKg != null ? kgL(b.cpoKg, lang) : "—"}</Td>
                  <Td>{pctL(b.oerPercent == null ? null : Number(b.oerPercent), lang)}</Td>
                  <Td>{pctL(b.variancePct == null ? null : Number(b.variancePct), lang)}</Td>
                  <Td className="text-right">
                    <Link href={`${base}/batches/view?id=${b.id}`} className={btn("secondary", "sm")}>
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
    </div>
  );
}
