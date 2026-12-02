"use client";

import { PageBanner } from "@/components/Dashboard/shared/PageLayout";
import { apiFetch, OfflineError } from "@/lib/mill/api";
import { todayMill, useMillCache, useServerData } from "@/lib/mill/hooks";
import { timeL, useLang } from "@/lib/mill/i18n";
import { patchCache, queueRecord, syncNow, uuid } from "@/lib/mill/sync";
import { can, hm, n, type Machine } from "@/lib/mill/types";
import { Wrench } from "lucide-react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import PhotoCapture from "./PhotoCapture";
import { Badge, Btn, Empty, Field, FormActions, FormGrid, Input, Modal, Notice, Section, Select, Table, Td } from "./ui";

const DOWN_REASONS = [
  { en: "No power / generator", fr: "Pas de courant / groupe" },
  { en: "Breakdown", fr: "Panne" },
  { en: "Maintenance", fr: "Entretien" },
  { en: "No fruit", fr: "Pas de régimes" },
  { en: "No fuel", fr: "Pas de carburant" },
  { en: "Waiting for workers", fr: "Attente des ouvriers" },
];

const useNow = () => {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const x = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(x);
  }, []);
  return now;
};

export default function Machines() {
  const cache = useMillCache();
  const { t, lang } = useLang();
  const now = useNow();
  const canOperate = can(cache?.me, "operator");
  const admin = can(cache?.me, "admin");
  const [day, setDay] = useState(todayMill());
  const { data: summary, offline } = useServerData<any>(`/machines/daily?date=${day}`);

  const [batchId, setBatchId] = useState("");
  const [downFor, setDownFor] = useState<Machine | null>(null);
  const [reason, setReason] = useState("0");
  const [other, setOther] = useState("");
  const [stopFor, setStopFor] = useState<Machine | null>(null);
  const [output, setOutput] = useState("");
  const [nm, setNm] = useState({ code: "", name: "", cap: "", unit: "KG" });

  const machines = cache?.machines || [];

  const setStatus = async (m: Machine, type: "RUNNING" | "DOWN", extra: Record<string, unknown> = {}) => {
    const id = uuid();
    const startedAt = new Date().toISOString();
    await queueRecord({ method: "POST", path: "/machines/events", body: { id, machineId: m.id, type, startedAt, ...extra }, label: `${m.name} – ${type === "RUNNING" ? t("started", "démarrée") : t("down", "arrêt")}` });
    await patchCache((c) => ({
      ...c,
      machines: c.machines.map((x) => (x.id === m.id ? { ...x, currentStatus: type, currentEvent: { id, type, startedAt, reason: (extra.reason as string) || null } } : x)),
    }));
  };

  const stop = async (m: Machine) => {
    if (!m.currentEvent) return;
    await queueRecord({
      method: "PATCH",
      path: `/machines/events/${m.currentEvent.id}`,
      body: { endedAt: new Date().toISOString(), ...(output ? { outputQty: n(output), outputUnit: m.capacityUnit } : {}) },
      label: `${m.name} – ${t("stopped", "arrêtée")}`,
    });
    await patchCache((c) => ({ ...c, machines: c.machines.map((x) => (x.id === m.id ? { ...x, currentStatus: "IDLE", currentEvent: null } : x)) }));
    setStopFor(null);
    setOutput("");
  };

  const addMachine = async () => {
    try {
      await apiFetch("/machines", { method: "POST", body: JSON.stringify({ code: nm.code, name: nm.name, capacityPerHr: nm.cap ? Number(nm.cap) : null, capacityUnit: nm.unit }) });
      toast.success(t("Machine added", "Machine ajoutée"));
      setNm({ code: "", name: "", cap: "", unit: "KG" });
      void syncNow();
    } catch (e) {
      toast.error(e instanceof OfflineError ? t("Needs network.", "Réseau nécessaire.") : (e as Error).message);
    }
  };

  return (
    <div className="ui-page">
      <PageBanner eyebrow={t("Production", "Production")} title={t("Machines", "Machines")} description={t("Tap Start / Down / Stop — running and down time are counted for you.", "Touchez Marche / Arrêt / Stop — les temps sont comptés pour vous.")} icon={Wrench} />

      {admin && (
        <Section title={t("Add machine", "Ajouter une machine")}>
          <FormGrid>
            <Field label={t("Code", "Code")} required>
              <Input value={nm.code} onChange={(e) => setNm({ ...nm, code: e.target.value.toUpperCase() })} placeholder="PRESS-2" />
            </Field>
            <Field label={t("Name", "Nom")} required>
              <Input value={nm.name} onChange={(e) => setNm({ ...nm, name: e.target.value })} />
            </Field>
            <Field label={t("Capacity per hour", "Capacité par heure")}>
              <Input type="number" value={nm.cap} onChange={(e) => setNm({ ...nm, cap: e.target.value })} />
            </Field>
            <Field label={t("Unit", "Unité")}>
              <Select value={nm.unit} onChange={(e) => setNm({ ...nm, unit: e.target.value })}>
                <option value="KG">kg</option>
                <option value="LITRE">{t("litre", "litre")}</option>
              </Select>
            </Field>
          </FormGrid>
          <FormActions>
            <Btn onClick={() => void addMachine()} disabled={!nm.code || !nm.name}>
              {t("Add", "Ajouter")}
            </Btn>
          </FormActions>
        </Section>
      )}

      <Section
        title={t("Machines now", "Machines maintenant")}
        action={
          canOperate && !!cache?.openBatches.length ? (
            <Select className="!min-h-9 !w-56 !py-1.5" value={batchId} onChange={(e) => setBatchId(e.target.value)}>
              <option value="">{t("Link starts to a batch…", "Lier à un lot…")}</option>
              {cache!.openBatches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.batchNumber || t("New batch", "Nouveau lot")}
                </option>
              ))}
            </Select>
          ) : undefined
        }
      >
        {!machines.length ? (
          <Empty>{t("Open the app once with network to load the machines.", "Ouvrez l'app une fois avec réseau pour charger les machines.")}</Empty>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {machines.map((m) => {
              const ev = m.currentEvent;
              const mins = ev ? Math.max(0, Math.round((now - new Date(ev.startedAt).getTime()) / 60_000)) : 0;
              return (
                <div key={m.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="mb-3 flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-900">{m.name}</div>
                      <div className="text-xs text-slate-500">{m.code}</div>
                    </div>
                    {m.currentStatus === "RUNNING" ? (
                      <Badge tone="success">● {hm(mins)}</Badge>
                    ) : m.currentStatus === "DOWN" ? (
                      <Badge tone="danger">● {hm(mins)}</Badge>
                    ) : (
                      <Badge>{t("Stopped", "Arrêtée")}</Badge>
                    )}
                  </div>
                  {m.currentStatus === "DOWN" && ev?.reason && <p className="mb-2 text-xs text-rose-600">{ev.reason}</p>}
                  {canOperate && (
                    <div className="grid grid-cols-3 gap-2">
                      <Btn size="sm" disabled={m.currentStatus === "RUNNING"} onClick={() => void setStatus(m, "RUNNING", batchId ? { batchId } : {})}>
                        ▶
                      </Btn>
                      <Btn size="sm" variant="danger-soft" disabled={m.currentStatus === "DOWN"} onClick={() => { setDownFor(m); setReason("0"); setOther(""); }}>
                        ⚠
                      </Btn>
                      <Btn size="sm" variant="secondary" disabled={m.currentStatus === "IDLE"} onClick={() => setStopFor(m)}>
                        ■
                      </Btn>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        {canOperate && <p className="mt-3 text-xs text-slate-500">▶ {t("Start", "Marche")} · ⚠ {t("Down", "Arrêt")} · ■ {t("Stop", "Stop")}</p>}
      </Section>

      <Section
        title={t("Uptime / downtime", "Marche / arrêts")}
        bodyClass="p-0"
        action={<Input type="date" className="!min-h-9 !w-44 !py-1.5" value={day} onChange={(e) => setDay(e.target.value)} />}
      >
        {!summary ? (
          <div className="p-4">{offline ? <Notice>{t("Summary needs network.", "Le résumé demande le réseau.")}</Notice> : null}</div>
        ) : (
          <>
            <div className="grid gap-3 border-b border-slate-200 p-4 text-sm sm:grid-cols-3">
              <div>
                {t("Ran", "Marche")} <b className="block text-lg text-emerald-700">{hm(summary.totals.runMinutes)}</b>
              </div>
              <div>
                {t("Down", "Arrêt")} <b className="block text-lg text-rose-600">{hm(summary.totals.downMinutes)}</b>
              </div>
              <div>
                {t("Stops", "Arrêts")} <b className="block text-lg">{summary.totals.downCount}</b>
              </div>
            </div>
            <Table head={[t("Machine", "Machine"), t("Runs", "Démarrages"), t("Ran", "Marche"), t("Down", "Arrêt"), "%", t("Output", "Produit"), t("Why down", "Raisons")]}>
              {summary.machines.map((r: any) => (
                <tr key={r.machine.id}>
                  <Td className="font-semibold">{r.machine.name}</Td>
                  <Td>{r.runCount}</Td>
                  <Td>{hm(r.runMinutes)}</Td>
                  <Td className={r.downMinutes ? "text-rose-600" : ""}>{hm(r.downMinutes)}</Td>
                  <Td>{r.uptimePercent ?? "—"}</Td>
                  <Td>
                    {r.output ? `${n(r.output)} ${r.outputUnit.toLowerCase()}` : "—"}
                    {r.possibleOutput ? <span className="block text-xs text-slate-400">/ ~{r.possibleOutput}</span> : null}
                  </Td>
                  <Td className="text-xs text-slate-600">
                    {r.downReasons.map((d: any, i: number) => (
                      <div key={i}>
                        {timeL(d.startedAt, lang)} · {hm(d.minutes)} · {d.reason}
                      </div>
                    ))}
                  </Td>
                </tr>
              ))}
            </Table>
          </>
        )}
      </Section>

      {downFor && (
        <Modal title={`${downFor.name} — ${t("down", "arrêt")}`} onClose={() => setDownFor(null)}>
          <FormGrid>
            <Field label={t("Why is it down?", "Pourquoi l'arrêt ?")} span={2}>
              <Select value={reason} onChange={(e) => setReason(e.target.value)}>
                {DOWN_REASONS.map((r, i) => (
                  <option key={r.en} value={String(i)}>
                    {lang === "FR" ? r.fr : r.en}
                  </option>
                ))}
                <option value="-1">{t("Other…", "Autre…")}</option>
              </Select>
            </Field>
            {reason === "-1" && (
              <Field label={t("Write the reason", "Écrivez la raison")} span={2}>
                <Input value={other} onChange={(e) => setOther(e.target.value)} />
              </Field>
            )}
            <Field label={t("Picture of the problem", "Photo du problème")} span={4}>
              <PhotoCapture entityType="MACHINE" entityId={downFor.id} compact />
            </Field>
          </FormGrid>
          <FormActions>
            <Btn variant="secondary" onClick={() => setDownFor(null)}>
              {t("Back", "Retour")}
            </Btn>
            <Btn
              variant="danger"
              onClick={() => {
                const r = reason === "-1" ? other.trim() : lang === "FR" ? DOWN_REASONS[Number(reason)].fr : DOWN_REASONS[Number(reason)].en;
                if (!r) return toast.error(t("Write the reason", "Écrivez la raison"));
                void setStatus(downFor, "DOWN", { reason: r }).then(() => setDownFor(null));
              }}
            >
              {t("Save: down", "Enregistrer : arrêt")}
            </Btn>
          </FormActions>
        </Modal>
      )}

      {stopFor && (
        <Modal title={`${stopFor.name} — ${t("stop", "stop")}`} onClose={() => setStopFor(null)}>
          <Field label={`${t("What did it do?", "Quantité traitée ?")} (${stopFor.capacityUnit.toLowerCase()})`} hint={t("Leave empty if you don't know", "Laisser vide si inconnu")}>
            <Input type="number" value={output} onChange={(e) => setOutput(e.target.value)} />
          </Field>
          <FormActions>
            <Btn variant="secondary" onClick={() => setStopFor(null)}>
              {t("Back", "Retour")}
            </Btn>
            <Btn onClick={() => void stop(stopFor)}>{t("Stop machine", "Arrêter")}</Btn>
          </FormActions>
        </Modal>
      )}
    </div>
  );
}
