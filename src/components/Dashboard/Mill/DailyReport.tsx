"use client";

import { PageBanner, StatTile } from "@/components/Dashboard/shared/PageLayout";
import { todayMill, useMillCache, useServerData } from "@/lib/mill/hooks";
import { fcfa, kgL, litresL, nameL, num, pctL, timeL, useLang } from "@/lib/mill/i18n";
import { queueRecord } from "@/lib/mill/sync";
import { can, hm, n } from "@/lib/mill/types";
import { BarChart3, Droplets, Factory, Gauge, Nut, Scale, Wallet, Wrench } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import PhotoCapture from "./PhotoCapture";
import PhotoGrid from "./PhotoGrid";
import { Badge, btn, Btn, Empty, Field, FormActions, FormGrid, Notice, Section, Spinner, Table, Td, TextArea, useBase } from "./ui";

const shiftDay = (day: string, by: number) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + by);
  return d.toISOString().slice(0, 10);
};

export default function DailyReport() {
  const params = useSearchParams();
  const cache = useMillCache();
  const base = useBase();
  const { t, lang } = useLang();
  const cur = cache?.settings.currency || "XAF";
  const money = can(cache?.me, "money");
  const canNote = can(cache?.me, "production");
  const today = todayMill();
  const [day, setDay] = useState(params.get("date") || today);

  const { data: r, offline, loading, error } = useServerData<any>(`/mill-reports/daily?date=${day}`);
  const { data: wa } = useServerData<any>(`/mill-reports/daily/whatsapp?date=${day}&lang=${lang}`);
  const { data: week } = useServerData<any>(`/mill-reports/range?to=${day}`);

  const [summary, setSummary] = useState("");
  const [problems, setProblems] = useState("");
  useEffect(() => {
    setSummary(r?.note?.summary || "");
    setProblems(r?.note?.problems || "");
  }, [r?.note?.summary, r?.note?.problems, r?.day]);

  const saveNote = async () => {
    if (!summary.trim() && !problems.trim()) return toast.error(t("Write something first", "Écrivez d'abord"));
    await queueRecord({ method: "PATCH", path: "/mill-reports/daily/note", body: { date: day, summary, problems }, label: `${t("Daily note", "Note du jour")} ${day}` });
    toast.success(t("Note saved", "Note enregistrée"));
  };

  const s = r?.summary;
  const stageName = (id: string) => nameL(cache?.stages.find((x) => x.id === id), lang);
  const maxKg = Math.max(1, ...(week?.days || []).map((d: any) => d.acceptedKg));

  return (
    <div className="ui-page">
      <div className="print:hidden">
        <PageBanner
          eyebrow={t("Reports", "Rapports")}
          title={t("Daily production report", "Rapport journalier de production")}
          description={t("Everything that happened at the mill, with pictures.", "Tout ce qui s'est passé à l'usine, avec photos.")}
          icon={BarChart3}
          actions={
            <>
              <button type="button" className="ui-btn ui-btn-banner" onClick={() => setDay(shiftDay(day, -1))}>
                ‹
              </button>
              <input type="date" className="ui-input !min-h-10 !w-44" value={day} max={today} onChange={(e) => e.target.value && setDay(e.target.value)} />
              <button type="button" className="ui-btn ui-btn-banner" disabled={day >= today} onClick={() => setDay(shiftDay(day, 1))}>
                ›
              </button>
              {wa?.whatsappUrl && (
                <a href={wa.whatsappUrl} target="_blank" rel="noreferrer" className="ui-btn ui-btn-banner-solid">
                  WhatsApp
                </a>
              )}
              <button type="button" className="ui-btn ui-btn-banner" onClick={() => window.print()}>
                🖨 PDF
              </button>
            </>
          }
        />
      </div>
      <h1 className="hidden text-xl font-bold print:block">
        {t("Daily report", "Rapport journalier")} {day}
      </h1>

      {offline && <Notice>{t("Offline — the report needs network.", "Hors ligne — le rapport demande le réseau.")}</Notice>}
      {error && <Notice tone="danger">{error}</Notice>}
      {loading && !r && <Spinner />}

      {s && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatTile label={t("FFB net / accepted", "Régimes net / accepté")} value={kgL(s.acceptedKg, lang)} hint={`${t("net", "net")} ${kgL(s.netKg, lang)} · ${t("rejected", "rejeté")} ${pctL(s.rejectedPct, lang)}`} icon={Scale} tone="brand" />
            <StatTile label="CPO · OER" value={kgL(s.cpoKg, lang)} hint={`OER ${pctL(s.oerPercent, lang)}${s.oilLitres ? ` · ${litresL(s.oilLitres, lang)}` : ""}`} icon={Droplets} tone="amber" />
            <StatTile label={t("Palm kernel", "Palmistes")} value={kgL(s.kernelKg, lang)} hint={`${t("recovery", "récup.")} ${pctL(s.kernelRecoveryPct, lang)}`} icon={Nut} tone="emerald" />
            <StatTile label={t("Batches worked / closed", "Lots travaillés / clôturés")} value={`${s.batchesWorked} / ${s.batchesCompleted}`} hint={s.awaitingApproval ? `⚠ ${s.awaitingApproval} ${t("to approve", "à approuver")}` : undefined} icon={Factory} tone="sky" />
            <StatTile label={t("Machines ran / down", "Machines marche / arrêt")} value={hm(s.machineRunMinutes)} hint={`${t("down", "arrêt")} ${hm(s.machineDownMinutes)} · ${s.machineDownCount}×`} icon={Wrench} tone="slate" />
            {money && (
              <>
                <StatTile label={t("Due on today's tickets", "Dû sur tickets du jour")} value={fcfa(s.amountDue, lang, cur)} icon={Wallet} tone="violet" />
                <StatTile label={t("Paid today", "Payé aujourd'hui")} value={fcfa(s.paidToday, lang, cur)} hint={s.advancesToday ? `${t("advances", "avances")} ${fcfa(s.advancesToday, lang, cur)}` : undefined} icon={Wallet} tone="emerald" />
                <StatTile label={t("Owed to suppliers", "Dû aux fournisseurs")} value={fcfa(s.owedToSuppliers, lang, cur)} icon={Wallet} tone="rose" />
              </>
            )}
            <StatTile label={t("Pictures", "Photos")} value={`📷 ${s.photoCount}`} hint={s.outOfRangeReadings ? `⚠ ${s.outOfRangeReadings} ${t("unusual readings", "relevés anormaux")}` : undefined} icon={Gauge} tone="slate" />
          </div>

          {/* manager's note (top form) */}
          <Section title={t("Manager's note", "Note du responsable")} subtitle={r.note?.updatedBy ? r.note.updatedBy.name : undefined} className="print:hidden">
            {canNote ? (
              <>
                <FormGrid>
                  <Field label={t("What happened today", "Ce qui s'est passé")} span={2}>
                    <TextArea value={summary} onChange={(e) => setSummary(e.target.value)} />
                  </Field>
                  <Field label={t("Problems", "Problèmes")} span={2}>
                    <TextArea value={problems} onChange={(e) => setProblems(e.target.value)} />
                  </Field>
                  <Field label={t("Pictures of the day", "Photos du jour")} span={4}>
                    <PhotoCapture entityType="DAILY" entityId={null} serverPhotos={r.dayPhotos} label={t("Add picture of the mill", "Ajouter une photo de l'usine")} compact />
                  </Field>
                </FormGrid>
                <FormActions>
                  <Btn onClick={() => void saveNote()}>{t("Save note", "Enregistrer la note")}</Btn>
                </FormActions>
              </>
            ) : (
              <div className="text-sm">
                <p>{r.note?.summary || "—"}</p>
                {r.note?.problems && <p className="mt-2 text-rose-700">⚠ {r.note.problems}</p>}
                <div className="mt-3">
                  <PhotoGrid photos={r.dayPhotos} />
                </div>
              </div>
            )}
          </Section>
          {r.note && (
            <div className="hidden text-sm print:block">
              <b>{t("Note", "Note")}:</b> {r.note.summary} {r.note.problems && <> · <b>{t("Problems", "Problèmes")}:</b> {r.note.problems}</>}
            </div>
          )}

          {/* reception register */}
          <Section title={t("Reception register", "Registre de réception")} bodyClass="p-0">
            {!r.intakes.length ? (
              <Empty>{t("None", "Aucune")}</Empty>
            ) : (
              <Table minWidth={900} head={[t("Ticket", "Ticket"), t("Supplier", "Fournisseur"), t("Gross", "Brut"), t("Tare", "Tare"), t("Net", "Net"), t("Rejected", "Rejeté"), t("Accepted", "Accepté"), t("Grade", "Qualité"), ...(money ? [t("Due", "Dû")] : []), "📷"]}>
                {r.intakes.map((i: any) => (
                  <tr key={i.id}>
                    <Td>
                      <Link href={`${base}/reception/view?id=${i.id}`} className="font-semibold text-brand-700">
                        {i.intakeNumber}
                      </Link>
                      <div className="text-xs text-slate-500">{timeL(i.receivedAt, lang)}</div>
                    </Td>
                    <Td>{i.farmer.name}</Td>
                    <Td className="text-right">{num(i.grossKg, lang, 0)}</Td>
                    <Td className="text-right">{num(i.tareKg, lang, 0)}</Td>
                    <Td className="text-right">{num(i.netKg, lang, 0)}</Td>
                    <Td className="text-right text-rose-600">{n(i.rejectedKg) ? num(i.rejectedKg, lang, 0) : ""}</Td>
                    <Td className="text-right font-semibold">{num(i.acceptedKg, lang, 0)}</Td>
                    <Td>{i.grade?.code || ""}</Td>
                    {money && <Td className="text-right whitespace-nowrap">{num(i.amountDue, lang, 0)}</Td>}
                    <Td className="print:hidden">{i.photos.length ? <PhotoGrid photos={i.photos} /> : ""}</Td>
                  </tr>
                ))}
              </Table>
            )}
          </Section>

          {/* production */}
          <Section title={t("Production", "Production")}>
            {!r.batches.length ? (
              <Empty>{t("No stage recorded", "Aucune étape saisie")}</Empty>
            ) : (
              <div className="grid gap-6 xl:grid-cols-2">
                {r.batches.map((b: any) => (
                  <div key={b.id} className="rounded-lg border border-slate-200 p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <Link href={`${base}/batches/view?id=${b.id}`} className="font-bold text-brand-700">
                        {b.batchNumber} {b.shift ? `· ${b.shift}` : ""}
                      </Link>
                      <Badge tone={b.status === "COMPLETED" ? "success" : b.status === "AWAITING_APPROVAL" ? "danger" : "info"}>
                        {b.status === "COMPLETED" ? t("closed", "clôturé") : b.status === "AWAITING_APPROVAL" ? t("to approve", "à approuver") : t("running", "en cours")}
                      </Badge>
                    </div>
                    <ol className="space-y-3 border-l-2 border-brand-200 pl-3">
                      {b.stages.map((st: any) => (
                        <li key={st.stage.id}>
                          <div className="text-sm font-semibold">{nameL(st.stage, lang)}</div>
                          {st.logs.map((l: any) => (
                            <div key={l.id} className={`text-xs ${Array.isArray(l.outOfRange) && l.outOfRange.length ? "text-rose-600" : "text-slate-600"}`}>
                              {timeL(l.startedAt, lang)}
                              {l.endedAt ? `–${timeL(l.endedAt, lang)}` : ""}
                              {l.machine ? ` · ${l.machine.name}` : ""}
                              {l.quantityIn != null ? ` · ${t("in", "entrée")} ${n(l.quantityIn)}` : ""}
                              {l.quantityOut != null ? ` · ${t("out", "sortie")} ${n(l.quantityOut)}` : ""} {l.unit.toLowerCase()}
                              {l.readings ? ` · ${Object.entries(l.readings).map(([k, v]) => `${k} ${v}`).join(", ")}` : ""}
                              {l.notes ? ` · ${l.notes}` : ""}
                            </div>
                          ))}
                          {st.photos.length > 0 && (
                            <div className="mt-1 print:hidden">
                              <PhotoGrid photos={st.photos} />
                            </div>
                          )}
                        </li>
                      ))}
                    </ol>
                  </div>
                ))}
              </div>
            )}
            {r.completedBatches.length > 0 && (
              <div className="mt-4 space-y-1 rounded-lg bg-emerald-50 p-3 text-sm">
                {r.completedBatches.map((b: any) => (
                  <div key={b.id}>
                    ✅ {b.batchNumber}: {kgL(b.inputKg, lang)} → CPO {b.cpoKg !== null ? kgL(b.cpoKg, lang) : "—"} · OER {pctL(b.oerPercent, lang)}
                    {b.variancePct !== null ? ` · ${t("variance", "écart")} ${pctL(b.variancePct, lang)}` : ""}
                    {b.packagedUnits ? ` · ${b.packagedUnits} × ${n(b.packageSizeL)} L` : ""}
                  </div>
                ))}
              </div>
            )}
          </Section>

          <div className="grid gap-6 xl:grid-cols-2">
            <Section title={t("Machines", "Machines")} bodyClass="p-0">
              <Table minWidth={420} head={[t("Machine", "Machine"), t("Ran", "Marche"), t("Down", "Arrêt"), "%", t("Why", "Raison")]}>
                {r.machines.machines.map((m: any) => (
                  <tr key={m.machine.id}>
                    <Td className="font-semibold">{m.machine.name}</Td>
                    <Td className="text-emerald-700">{hm(m.runMinutes)}</Td>
                    <Td className={m.downMinutes ? "text-rose-600" : ""}>{hm(m.downMinutes)}</Td>
                    <Td>{m.uptimePercent ?? "—"}</Td>
                    <Td className="text-xs">{m.downReasons.map((d: any) => d.reason).join(", ")}</Td>
                  </tr>
                ))}
              </Table>
            </Section>
            <Section title={t("Storage now", "Stock actuel")}>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {r.storage.map((a: any) => (
                  <div key={a.id} className="rounded-lg bg-slate-50 p-2 text-center">
                    <div className="font-bold">{a.code}</div>
                    <div className="text-xs text-slate-600">{kgL(a.currentKg, lang)}</div>
                  </div>
                ))}
              </div>
              {r.kernels.length > 0 && (
                <div className="mt-4 text-sm">
                  <b>{t("Palm kernel", "Palmistes")}:</b>{" "}
                  {r.kernels.map((k: any) => `${kgL(k.kernelKg, lang)}${k.nutInputKg != null ? ` / ${kgL(k.nutInputKg, lang)}` : ""}`).join(" · ")}
                </div>
              )}
            </Section>
          </div>

          {money && r.topPayables?.length > 0 && (
            <Section title={t("Biggest amounts owed", "Plus gros montants dus")} bodyClass="p-0">
              <Table minWidth={400} head={[t("Supplier", "Fournisseur"), t("Balance", "Solde"), ""]}>
                {r.topPayables.map((p: any) => (
                  <tr key={p.farmer.id}>
                    <Td>{p.farmer.name}</Td>
                    <Td className="font-semibold text-rose-600">{fcfa(p.balance, lang, cur)}</Td>
                    <Td className="text-right print:hidden">
                      <Link href={`${base}/payments?farmerId=${p.farmer.id}`} className={btn("soft", "sm")}>
                        {t("Pay", "Payer")}
                      </Link>
                    </Td>
                  </tr>
                ))}
              </Table>
            </Section>
          )}

          {r.allPhotos.length > 0 && (
            <Section title={`📷 ${t("All pictures", "Toutes les photos")} (${r.allPhotos.length})`} className="print:hidden">
              <PhotoGrid photos={r.allPhotos} big stageName={stageName} />
            </Section>
          )}
        </>
      )}

      {week?.days && (
        <Section title={t("Last 7 days", "7 derniers jours")} bodyClass="p-0">
          <Table minWidth={700} head={[t("Day", "Jour"), t("Accepted", "Accepté"), t("Rejected", "Rejeté"), "CPO", "OER", t("Kernel", "Palmistes"), ...(money ? [t("Paid", "Payé")] : []), "📷"]}>
            {week.days.map((d: any) => (
              <tr key={d.day} className={`cursor-pointer hover:bg-slate-50 ${d.day === day ? "bg-brand-50/60 font-semibold" : ""}`} onClick={() => setDay(d.day)}>
                <Td className="whitespace-nowrap">{new Date(`${d.day}T12:00:00Z`).toLocaleDateString(lang === "FR" ? "fr-FR" : "en-GB", { weekday: "short", day: "2-digit", month: "short" })}</Td>
                <Td>
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full bg-brand-500" style={{ width: `${(d.acceptedKg / maxKg) * 100}%` }} />
                    </div>
                    {kgL(d.acceptedKg, lang)}
                  </div>
                </Td>
                <Td className="text-rose-600">{d.rejectedKg ? kgL(d.rejectedKg, lang) : ""}</Td>
                <Td>{kgL(d.cpoKg, lang)}</Td>
                <Td>{pctL(d.oerPercent, lang)}</Td>
                <Td>{kgL(d.kernelKg, lang)}</Td>
                {money && <Td>{fcfa(d.paid, lang, cur)}</Td>}
                <Td>{d.photos}</Td>
              </tr>
            ))}
          </Table>
          <div className="border-t border-slate-200 px-5 py-3 text-sm">
            {t("Week", "Semaine")}: <b>{kgL(week.totals.acceptedKg, lang)}</b> · CPO <b>{kgL(week.totals.cpoKg, lang)}</b> · OER <b>{pctL(week.totals.oerPercent, lang)}</b>
          </div>
        </Section>
      )}
    </div>
  );
}
