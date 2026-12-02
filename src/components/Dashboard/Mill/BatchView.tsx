"use client";

import { PageBanner, StatTile } from "@/components/Dashboard/shared/PageLayout";
import { useMillCache, useServerData } from "@/lib/mill/hooks";
import { dateTimeL, kgL, litresL, nameL, pctL, timeL, useLang } from "@/lib/mill/i18n";
import { getQueue, patchCache, queueRecord, subscribeData, uuid } from "@/lib/mill/sync";
import { can, n, type Stage } from "@/lib/mill/types";
import { Droplets, Factory, Gauge, Scale } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import PhotoCapture from "./PhotoCapture";
import { Badge, Btn, Field, FormActions, FormGrid, Input, Notice, Section, Select, Spinner, Summary, useBase } from "./ui";

type StageLog = {
  id: string;
  stageId: string;
  startedAt: string;
  endedAt?: string | null;
  quantityIn?: string | number | null;
  quantityOut?: string | number | null;
  unit: string;
  readings?: Record<string, string | number> | null;
  outOfRange?: string[] | null;
  machine?: { name: string } | null;
  notes?: string | null;
  recordedBy?: { name: string };
  _pending?: boolean;
};

const OUTPUTS = [
  { key: "KERNEL", en: "Kernels", fr: "Palmistes" },
  { key: "SHELL", en: "Shells", fr: "Coques" },
  { key: "FIBER", en: "Fiber", fr: "Fibres" },
  { key: "EFB", en: "Empty bunches (EFB)", fr: "Rafles vides" },
  { key: "SLUDGE", en: "Sludge", fr: "Boues" },
  { key: "WATER", en: "Water", fr: "Eau" },
  { key: "WASTE", en: "Other waste", fr: "Autres déchets" },
  { key: "WIP", en: "Still in process", fr: "Encore en cours" },
] as const;

const fieldsOf = (s: Stage) => (Array.isArray(s.readingFields) ? s.readingFields : []);

/** stage records saved on the phone and not sent yet */
const useLocalStages = (batchId: string) => {
  const [logs, setLogs] = useState<StageLog[]>([]);
  useEffect(() => {
    const load = async () => {
      const q = await getQueue();
      setLogs(q.filter((o) => o.path === `/mill-batches/${batchId}/stages`).map((o) => ({ ...(o.body as any), _pending: true })));
    };
    void load();
    return subscribeData(() => void load());
  }, [batchId]);
  return logs;
};

export default function BatchView() {
  const id = useSearchParams().get("id") || "";
  const cache = useMillCache();
  const base = useBase();
  const { t, lang } = useLang();
  const me = cache?.me;
  const isAdmin = can(me, "admin");
  const { data: batch, offline, loading, reload } = useServerData<any>(id ? `/mill-batches/${id}` : null);
  const localLogs = useLocalStages(id);

  const cached = cache?.openBatches.find((b) => b.id === id);
  const status: string = batch?.status || (cached ? "IN_PROGRESS" : "");
  const running = status === "IN_PROGRESS";
  const inputKg = n(batch?.inputKg ?? cached?.inputKg);
  const currentStageId: string | null = batch?.currentStageId ?? cached?.currentStageId ?? null;

  const stages: Stage[] = batch?.timeline?.map((x: any) => x.stage) || cache?.stages || [];
  const main = stages.filter((s) => s.line === "MAIN");
  const kernel = stages.filter((s) => s.line === "KERNEL");
  const curIdx = main.findIndex((s) => s.id === currentStageId);

  const serverLogs: StageLog[] = batch?.stages || [];
  const serverIds = new Set(serverLogs.map((l) => l.id));
  const allLogs = [...serverLogs, ...localLogs.filter((l) => !serverIds.has(l.id))];

  // ---------------- stage form
  const [form, setForm] = useState<string | null>(null);
  const [sf, setSf] = useState({ qIn: "", qOut: "", unit: "KG", machineId: "", notes: "", finished: true });
  const [readings, setReadings] = useState<Record<string, string>>({});

  const openForm = (s: Stage) => {
    setForm(s.id);
    setSf({ qIn: "", qOut: "", unit: s.defaultUnit, machineId: "", notes: "", finished: true });
    setReadings({});
  };

  const saveStage = async (s: Stage) => {
    const r: Record<string, string | number> = {};
    for (const f of fieldsOf(s)) {
      const v = readings[f.key];
      if (v === undefined || v === "") continue;
      if (f.type === "number" && !Number.isFinite(Number(v))) return toast.error(`${nameL({ nameEn: f.labelEn, nameFr: f.labelFr }, lang)}: ${t("number only", "nombre uniquement")}`);
      r[f.key] = f.type === "number" ? Number(v) : v;
    }
    const now = new Date().toISOString();
    await queueRecord({
      method: "POST",
      path: `/mill-batches/${id}/stages`,
      body: {
        id: uuid(),
        stageId: s.id,
        machineId: sf.machineId || null,
        startedAt: now,
        endedAt: sf.finished ? now : null,
        quantityIn: sf.qIn ? n(sf.qIn) : null,
        quantityOut: sf.qOut ? n(sf.qOut) : null,
        unit: sf.unit,
        readings: Object.keys(r).length ? r : null,
        notes: sf.notes.trim() || null,
      },
      label: `${batch?.batchNumber || t("Batch", "Lot")} – ${nameL(s, lang)}`,
    });
    if (s.line === "MAIN") {
      await patchCache((c) => ({
        ...c,
        openBatches: c.openBatches.map((b) => {
          if (b.id !== id) return b;
          const cur = c.stages.find((x) => x.id === b.currentStageId);
          return !cur || s.sortOrder > cur.sortOrder ? { ...b, currentStageId: s.id } : b;
        }),
      }));
    }
    setForm(null);
    toast.success(t("Stage saved", "Étape enregistrée"));
  };

  const finishLog = async (log: StageLog) => {
    await queueRecord({ method: "PATCH", path: `/mill-batches/${id}/stages/${log.id}`, body: { endedAt: new Date().toISOString() }, label: `${batch?.batchNumber || t("Batch", "Lot")} – ${t("end stage", "fin d'étape")}` });
    void reload();
  };

  // ---------------- close form
  const [closing, setClosing] = useState(false);
  const [cf, setCf] = useState({ cpo: "", oil: "", units: "", size: "20", varianceReason: "", missingReason: "" });
  const [outputs, setOutputs] = useState<Record<string, string>>({});
  const outSum = Object.values(outputs).reduce((s, v) => s + n(v), 0);
  const cpoN = cf.cpo === "" ? null : n(cf.cpo);
  const varianceKg = cpoN === null ? null : Math.round((inputKg - cpoN - outSum) * 100) / 100;
  const variancePct = varianceKg === null || !inputKg ? null : Math.round((varianceKg / inputKg) * 10000) / 100;
  const oer = cpoN === null || !inputKg ? null : Math.round((cpoN / inputKg) * 10000) / 100;
  const tol = cache?.settings.massBalanceTolerancePct ?? batch?.yield?.tolerancePct ?? null;
  const over = tol !== null && variancePct !== null && Math.abs(variancePct) > tol;
  const done = new Set(allLogs.map((l) => l.stageId));
  const missing = main.filter((s) => s.isActive && s.isRequired && !done.has(s.id));

  const close = async () => {
    if (cf.cpo === "" && cf.oil === "") return toast.error(t("Write the CPO kg (weighed) or the litres", "Écrivez le CPO en kg (pesé) ou les litres"));
    if (over && !cf.varianceReason.trim()) return toast.error(t("Variance is above tolerance — write the reason", "Écart au-dessus de la tolérance — écrivez la raison"));
    if (missing.length && !cf.missingReason.trim()) return toast.error(t("Some stages were not recorded — write why", "Des étapes manquent — écrivez pourquoi"));
    await queueRecord({
      method: "POST",
      path: `/mill-batches/${id}/complete`,
      body: {
        cpoKg: cf.cpo === "" ? null : n(cf.cpo),
        oilLitres: cf.oil === "" ? null : n(cf.oil),
        packagedUnits: cf.units ? n(cf.units) : null,
        packageSizeL: cf.size ? n(cf.size) : null,
        outputs: Object.entries(outputs).filter(([, v]) => v !== "").map(([type, v]) => ({ type, quantityKg: n(v) })),
        varianceReason: cf.varianceReason.trim() || null,
        missingStagesReason: missing.length ? cf.missingReason.trim() : null,
        completedAt: new Date().toISOString(),
      },
      label: `${batch?.batchNumber || t("Batch", "Lot")} – ${t("close", "clôture")}`,
    });
    await patchCache((c) => ({ ...c, openBatches: c.openBatches.filter((b) => b.id !== id) }));
    setClosing(false);
    toast.success((over || missing.length) && !isAdmin ? t("Sent — the owner must approve.", "Envoyé — le propriétaire doit approuver.") : t("Batch closed.", "Lot clôturé."));
    void reload();
  };

  // ---------------- owner
  const [adminNote, setAdminNote] = useState("");
  const adminAction = async (action: "approve" | "reopen") => {
    if (action === "reopen" && !adminNote.trim()) return toast.error(t("Write the reason", "Écrivez la raison"));
    await queueRecord({ method: "POST", path: `/mill-batches/${id}/${action}`, body: action === "approve" ? { note: adminNote.trim() || null } : { reason: adminNote.trim() }, label: `${batch?.batchNumber} – ${action}` });
    setAdminNote("");
    void reload();
  };

  const y = batch?.yield;

  const stageCard = (s: Stage, i: number, reachedIdx: number) => {
    const logs = allLogs.filter((l) => l.stageId === s.id);
    const photos = (batch?.timeline || []).find((x: any) => x.stage.id === s.id)?.photos || [];
    const reached = (s.line === "MAIN" && i <= reachedIdx) || logs.length > 0;
    const fields = fieldsOf(s);
    return (
      <li key={s.id} className="relative pl-8">
        <span className={`absolute left-0 top-5 grid h-6 w-6 place-items-center rounded-full text-xs font-bold text-white ${reached ? "bg-brand-600" : "bg-slate-300"}`}>{i + 1}</span>
        <Section
          title={
            <span>
              {nameL(s, lang)} {!s.isActive && <Badge>{t("off", "désactivé")}</Badge>} {s.isRequired && s.line === "MAIN" && !logs.length && running && <Badge tone="warning">{t("required", "obligatoire")}</Badge>}
            </span>
          }
          action={
            running && can(me, "operator") && form !== s.id && s.isActive ? (
              <Btn size="sm" variant="soft" onClick={() => openForm(s)}>
                + {t("Record", "Saisir")}
              </Btn>
            ) : undefined
          }
        >
          {logs.length > 0 && (
            <div className="mb-3 space-y-2">
              {logs.map((l) => (
                <div key={l.id} className="rounded-lg bg-slate-50 p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">
                      {timeL(l.startedAt, lang)} {l.endedAt ? `→ ${timeL(l.endedAt, lang)}` : `→ ${t("running", "en cours")}`}
                      {l.machine ? ` · ${l.machine.name}` : ""}
                      {l.quantityIn != null && ` · ${t("in", "entrée")} ${n(l.quantityIn)} ${l.unit.toLowerCase()}`}
                      {l.quantityOut != null && ` · ${t("out", "sortie")} ${n(l.quantityOut)} ${l.unit.toLowerCase()}`}
                    </span>
                    {l._pending ? (
                      <Badge tone="warning">{t("on phone", "sur téléphone")}</Badge>
                    ) : (
                      !l.endedAt &&
                      running && (
                        <Btn size="sm" variant="secondary" onClick={() => void finishLog(l)}>
                          {t("Finish now", "Terminer")}
                        </Btn>
                      )
                    )}
                  </div>
                  {l.readings && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {Object.entries(l.readings).map(([k, v]) => {
                        const f = fields.find((x) => x.key === k);
                        const bad = l.outOfRange?.includes(k);
                        return (
                          <Badge key={k} tone={bad ? "danger" : "neutral"}>
                            {f ? nameL({ nameEn: f.labelEn, nameFr: f.labelFr }, lang) : k}: {v}
                            {f?.unit ? ` ${f.unit}` : ""} {bad ? "⚠" : ""}
                          </Badge>
                        );
                      })}
                    </div>
                  )}
                  {l.notes && <div className="mt-1 text-slate-600">{l.notes}</div>}
                  {l.recordedBy && <div className="mt-1 text-xs text-slate-400">{l.recordedBy.name}</div>}
                </div>
              ))}
            </div>
          )}

          {form === s.id && (
            <div className="mb-3 rounded-lg border border-brand-100 bg-brand-50/40 p-4">
              <FormGrid>
                <Field label={t("Quantity in", "Quantité entrée")}>
                  <Input type="number" inputMode="decimal" value={sf.qIn} onChange={(e) => setSf({ ...sf, qIn: e.target.value })} />
                </Field>
                <Field label={t("Quantity out", "Quantité sortie")}>
                  <Input type="number" inputMode="decimal" value={sf.qOut} onChange={(e) => setSf({ ...sf, qOut: e.target.value })} />
                </Field>
                <Field label={t("Unit", "Unité")}>
                  <Select value={sf.unit} onChange={(e) => setSf({ ...sf, unit: e.target.value })}>
                    <option value="KG">kg</option>
                    <option value="LITRE">{t("litre", "litre")}</option>
                    <option value="BAG">{t("bag", "sac")}</option>
                    <option value="UNIT">{t("unit", "unité")}</option>
                  </Select>
                </Field>
                <Field label={t("Machine", "Machine")}>
                  <Select value={sf.machineId} onChange={(e) => setSf({ ...sf, machineId: e.target.value })}>
                    <option value="">—</option>
                    {(cache?.machines || []).map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                {fields.map((f) => (
                  <Field
                    key={f.key}
                    label={`${nameL({ nameEn: f.labelEn, nameFr: f.labelFr }, lang)}${f.unit ? ` (${f.unit})` : ""}`}
                    hint={f.min != null || f.max != null ? `${f.min ?? "…"} – ${f.max ?? "…"}` : undefined}
                  >
                    <Input type={f.type === "number" ? "number" : "text"} value={readings[f.key] || ""} onChange={(e) => setReadings((r) => ({ ...r, [f.key]: e.target.value }))} />
                  </Field>
                ))}
                <Field label={t("Note / stoppage", "Note / arrêt")} span={3}>
                  <Input value={sf.notes} onChange={(e) => setSf({ ...sf, notes: e.target.value })} />
                </Field>
                <Field label={t("Status", "Statut")}>
                  <label className="flex min-h-11 items-center gap-2 text-sm">
                    <input type="checkbox" className="h-5 w-5" checked={sf.finished} onChange={(e) => setSf({ ...sf, finished: e.target.checked })} />
                    {t("Stage finished", "Étape terminée")}
                  </label>
                </Field>
              </FormGrid>
              <FormActions>
                <Btn variant="secondary" onClick={() => setForm(null)}>
                  {t("Cancel", "Annuler")}
                </Btn>
                <Btn onClick={() => void saveStage(s)}>{t("Save stage", "Enregistrer")}</Btn>
              </FormActions>
            </div>
          )}

          {(running || photos.length > 0) && <PhotoCapture entityType="BATCH" entityId={id} stageId={s.id} serverPhotos={photos} label={`${t("Picture", "Photo")} · ${nameL(s, lang)}`} compact />}
        </Section>
      </li>
    );
  };

  return (
    <div className="ui-page">
      <PageBanner
        eyebrow={t("Batch", "Lot")}
        title={batch?.batchNumber || t("New batch (on phone)", "Nouveau lot (sur téléphone)")}
        description={batch || cached ? `${t("Started", "Démarré")} ${dateTimeL(batch?.startedAt || cached?.startedAt, lang)}${batch?.shift || cached?.shift ? ` · ${batch?.shift || cached?.shift}` : ""}` : undefined}
        icon={Factory}
        actions={
          <Link href={`${base}/batches`} className="ui-btn ui-btn-banner">
            ← {t("All batches", "Tous les lots")}
          </Link>
        }
      />

      {offline && <Notice>{t("Offline — you can still record stages and pictures. They are sent later.", "Hors ligne — vous pouvez saisir étapes et photos. Envoi plus tard.")}</Notice>}
      {loading && !batch && !cached && <Spinner />}

      {(batch || cached) && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatTile label={t("FFB in", "Régimes entrés")} value={kgL(inputKg, lang)} icon={Scale} tone="brand" hint={status === "IN_PROGRESS" ? nameL(main[curIdx], lang) || t("Not started", "Pas commencé") : undefined} />
          <StatTile label="CPO" value={y?.cpoKg != null ? kgL(y.cpoKg, lang) : "—"} hint={y?.oilLitres != null ? litresL(y.oilLitres, lang) : undefined} icon={Droplets} tone="amber" />
          <StatTile label="OER" value={pctL(y?.oerPercent, lang)} hint={y?.kernelRecoveryPct != null ? `${t("kernel", "palmiste")} ${pctL(y.kernelRecoveryPct, lang)}` : undefined} icon={Gauge} tone="emerald" />
          <StatTile
            label={t("Variance", "Écart")}
            value={y?.varianceKg != null ? `${pctL(y.variancePct, lang)}` : "—"}
            hint={y?.varianceKg != null ? kgL(y.varianceKg, lang) : undefined}
            tone={y?.tolerancePct != null && y?.variancePct != null && Math.abs(y.variancePct) > y.tolerancePct ? "rose" : "slate"}
          />
        </div>
      )}

      {status === "AWAITING_APPROVAL" && <Notice tone="danger">{t("Closed with a high variance or missing stages — waiting for the owner.", "Clôturé avec un écart élevé ou des étapes manquantes — en attente du propriétaire.")}</Notice>}
      {batch?.outOfRangeCount > 0 && <Notice tone="danger">⚠ {batch.outOfRangeCount} {t("reading(s) outside the set range", "relevé(s) hors plage")}</Notice>}
      {(batch?.varianceReason || batch?.missingStagesReason) && (
        <Notice tone="info">
          {batch.varianceReason && (
            <div>
              {t("Variance reason", "Raison de l'écart")}: {batch.varianceReason}
            </div>
          )}
          {batch.missingStagesReason && (
            <div>
              {t("Missing stages", "Étapes manquantes")}: {batch.missingStagesReason}
            </div>
          )}
          {batch.approvedBy && (
            <div className="text-xs">
              {t("Approved by", "Approuvé par")} {batch.approvedBy.name} · {dateTimeL(batch.approvedAt, lang)}
            </div>
          )}
        </Notice>
      )}

      {!!batch?.intakes?.length && (
        <Section title={`${t("Fruit from", "Régimes de")} ${batch.intakes.length} ticket(s)`}>
          <div className="flex flex-wrap gap-2 text-sm">
            {batch.intakes.map((l: any) => (
              <Badge key={l.id} tone="neutral">
                {l.intake.intakeNumber} · {l.intake.farmer.name} · {kgL(l.quantityKg, lang)}
              </Badge>
            ))}
          </div>
        </Section>
      )}

      <div>
        <h2 className="mb-3 font-semibold text-slate-800">{t("Oil line", "Ligne huile")}</h2>
        <ol className="space-y-4">{main.map((s, i) => stageCard(s, i, curIdx))}</ol>
      </div>
      {kernel.length > 0 && (
        <div>
          <h2 className="mb-3 font-semibold text-slate-800">🥜 {t("Kernel branch (parallel)", "Branche palmistes (parallèle)")}</h2>
          <ol className="space-y-4">{kernel.map((s, i) => stageCard(s, i, -1))}</ol>
        </div>
      )}

      {running && can(me, "production") && (
        <Section title={t("Close batch — measured outputs", "Clôturer le lot — sorties mesurées")}>
          {!closing ? (
            <Btn onClick={() => setClosing(true)}>✅ {t("Record outputs", "Saisir les sorties")}</Btn>
          ) : (
            <>
              <FormGrid>
                <Field label={t("CPO weighed (kg)", "CPO pesé (kg)")} hint={t("Needed for OER", "Nécessaire pour l'OER")}>
                  <Input type="number" value={cf.cpo} onChange={(e) => setCf({ ...cf, cpo: e.target.value })} />
                </Field>
                <Field label={t("Oil (litres)", "Huile (litres)")}>
                  <Input type="number" value={cf.oil} onChange={(e) => setCf({ ...cf, oil: e.target.value })} />
                </Field>
                <Field label={t("Containers packed", "Bidons remplis")}>
                  <Input type="number" value={cf.units} onChange={(e) => setCf({ ...cf, units: e.target.value })} />
                </Field>
                <Field label={t("Size of one (L)", "Taille d'un (L)")}>
                  <Input type="number" value={cf.size} onChange={(e) => setCf({ ...cf, size: e.target.value })} />
                </Field>
                {OUTPUTS.map((o) => (
                  <Field key={o.key} label={`${lang === "FR" ? o.fr : o.en} (kg)`}>
                    <Input type="number" value={outputs[o.key] || ""} onChange={(e) => setOutputs((x) => ({ ...x, [o.key]: e.target.value }))} />
                  </Field>
                ))}
                {over && (
                  <Field label={t("Why is the variance high?", "Pourquoi cet écart ?")} required span={2}>
                    <Input value={cf.varianceReason} onChange={(e) => setCf({ ...cf, varianceReason: e.target.value })} />
                  </Field>
                )}
                {missing.length > 0 && (
                  <Field label={`${t("Not recorded", "Non saisi")}: ${missing.map((m) => nameL(m, lang)).join(", ")} — ${t("why?", "pourquoi ?")}`} required span={2}>
                    <Input value={cf.missingReason} onChange={(e) => setCf({ ...cf, missingReason: e.target.value })} />
                  </Field>
                )}
              </FormGrid>
              <Summary
                items={[
                  { label: t("Input", "Entrée"), value: kgL(inputKg, lang) },
                  { label: t("Outputs (CPO + by-products)", "Sorties (CPO + sous-produits)"), value: cpoN === null ? "—" : kgL(cpoN + outSum, lang) },
                  { label: `${t("Variance", "Écart")}${tol !== null ? ` (±${tol} %)` : ""}`, value: varianceKg === null ? t("weigh the CPO", "pesez le CPO") : `${kgL(varianceKg, lang)} · ${pctL(variancePct, lang)}`, tone: over ? "bad" : "default" },
                  { label: "OER", value: pctL(oer, lang), tone: "good" },
                ]}
              />
              <FormActions left={(over || missing.length > 0) && !isAdmin ? t("The owner will have to approve this batch.", "Le propriétaire devra approuver ce lot.") : undefined}>
                <Btn variant="secondary" onClick={() => setClosing(false)}>
                  {t("Cancel", "Annuler")}
                </Btn>
                <Btn onClick={() => void close()}>{t("Close batch", "Clôturer")}</Btn>
              </FormActions>
            </>
          )}
        </Section>
      )}

      {isAdmin && (status === "AWAITING_APPROVAL" || status === "COMPLETED") && (
        <Section title={t("Owner", "Propriétaire")}>
          <FormGrid>
            <Field label={t("Note / reason", "Note / raison")} span={4}>
              <Input value={adminNote} onChange={(e) => setAdminNote(e.target.value)} />
            </Field>
          </FormGrid>
          <FormActions>
            <Btn variant="secondary" onClick={() => void adminAction("reopen")}>
              {t("Re-open", "Rouvrir")}
            </Btn>
            {status === "AWAITING_APPROVAL" && <Btn onClick={() => void adminAction("approve")}>{t("Approve", "Approuver")}</Btn>}
          </FormActions>
        </Section>
      )}
    </div>
  );
}
