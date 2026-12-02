"use client";

import { PageBanner } from "@/components/Dashboard/shared/PageLayout";
import { apiFetch, OfflineError } from "@/lib/mill/api";
import { useServerData } from "@/lib/mill/hooks";
import { dateL, fcfa, nameL, useLang } from "@/lib/mill/i18n";
import { syncNow } from "@/lib/mill/sync";
import type { Grade, ReadingField, Stage } from "@/lib/mill/types";
import { Cog } from "lucide-react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Badge, Btn, Empty, Field, FormActions, FormGrid, Input, Modal, Section, Select, Table, Td } from "./ui";

/* Owner / admin only. Settings change the rules for everyone, so they go
   straight to the server (network needed) and errors show at once. */

export default function MillSettings() {
  const { t, lang } = useLang();

  const { data: settings, reload: reloadSettings } = useServerData<any>(`/mill-config/settings`);
  const { data: grades, reload: reloadGrades } = useServerData<Grade[]>(`/mill-config/grades?includeInactive=true`);
  const { data: prices, reload: reloadPrices } = useServerData<any[]>(`/mill-config/prices`);
  const { data: stages, reload: reloadStages } = useServerData<Stage[]>(`/mill-config/stages?includeInactive=true`);

  const call = async (path: string, method: string, body: unknown, ok: string, after?: () => void) => {
    try {
      await apiFetch(path, { method, body: JSON.stringify(body) });
      toast.success(ok);
      after?.();
      void syncNow(); // phones get the new stages / grades / prices
      return true;
    } catch (e) {
      toast.error(e instanceof OfflineError ? t("Needs network.", "Réseau nécessaire.") : (e as Error).message);
      return false;
    }
  };

  // ---------------- general
  const [g, setG] = useState({ tol: "", maxGross: "", currency: "XAF", ded: true });
  useEffect(() => {
    if (settings) setG({ tol: settings.massBalanceTolerancePct ?? "", maxGross: String(settings.maxGrossKg ?? ""), currency: settings.currency || "XAF", ded: Boolean(settings.deductionNeedsApproval) });
  }, [settings]);

  // ---------------- prices
  const [p, setP] = useState({ gradeId: "", price: "", from: "", note: "" });
  const [endFor, setEndFor] = useState<any | null>(null);
  const [endReason, setEndReason] = useState("");

  // ---------------- grades
  const [gr, setGr] = useState({ code: "", en: "", fr: "", order: "" });

  // ---------------- stages
  const [st, setSt] = useState({ code: "", en: "", fr: "", line: "MAIN" as "MAIN" | "KERNEL", unit: "KG", required: true });
  const [editing, setEditing] = useState<Stage | null>(null);
  const [fields, setFields] = useState<ReadingField[]>([]);

  const gradeName = (id: string | null) => (id ? nameL(grades?.find((x) => x.id === id), lang) || "?" : t("All grades", "Toutes qualités"));
  const byLine = (line: "MAIN" | "KERNEL") => (stages || []).filter((s) => s.line === line).sort((a, b) => a.sortOrder - b.sortOrder);

  const move = (line: "MAIN" | "KERNEL", id: string, dir: -1 | 1) => {
    const ids = byLine(line).map((s) => s.id);
    const i = ids.indexOf(id);
    const j = i + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    void call("/mill-config/stages/reorder", "PATCH", { ids }, t("Order saved", "Ordre enregistré"), reloadStages);
  };

  const fieldRow = (f: ReadingField, i: number) => {
    const upd = (patch: Partial<ReadingField>) => setFields((x) => x.map((y, j) => (j === i ? { ...y, ...patch } : y)));
    return (
      <div key={i} className="rounded-lg border border-slate-200 p-3">
        <FormGrid>
          <Field label={t("Key", "Clé")} hint="tempC, pressureBar…">
            <Input value={f.key} onChange={(e) => upd({ key: e.target.value.replace(/[^a-zA-Z0-9_]/g, "") })} />
          </Field>
          <Field label="English">
            <Input value={f.labelEn} onChange={(e) => upd({ labelEn: e.target.value })} />
          </Field>
          <Field label="Français">
            <Input value={f.labelFr} onChange={(e) => upd({ labelFr: e.target.value })} />
          </Field>
          <Field label={t("Unit", "Unité")}>
            <Input value={f.unit || ""} onChange={(e) => upd({ unit: e.target.value })} placeholder="°C, bar, min" />
          </Field>
          <Field label={t("Type", "Type")}>
            <Select value={f.type} onChange={(e) => upd({ type: e.target.value as "number" | "text" })}>
              <option value="number">{t("Number", "Nombre")}</option>
              <option value="text">{t("Text", "Texte")}</option>
            </Select>
          </Field>
          <Field label="Min" hint={t("Only flags, never blocks", "Signale seulement")}>
            <Input type="number" value={f.min ?? ""} onChange={(e) => upd({ min: e.target.value === "" ? null : Number(e.target.value) })} />
          </Field>
          <Field label="Max">
            <Input type="number" value={f.max ?? ""} onChange={(e) => upd({ max: e.target.value === "" ? null : Number(e.target.value) })} />
          </Field>
          <Field label={"\u00a0"}>
            <Btn variant="danger-soft" className="w-full" onClick={() => setFields((x) => x.filter((_, j) => j !== i))}>
              {t("Remove", "Retirer")}
            </Btn>
          </Field>
        </FormGrid>
      </div>
    );
  };

  return (
    <div className="ui-page">
      <PageBanner eyebrow={t("Owner", "Propriétaire")} title={t("Mill settings", "Paramètres de l'usine")} description={t("Prices, grades, stages and limits. Nothing is hard-coded.", "Prix, qualités, étapes et limites. Rien n'est figé.")} icon={Cog} />

      {/* ---------------- general ---------------- */}
      <Section title={t("General", "Général")}>
        <FormGrid>
          <Field label={t("Mass balance tolerance (%)", "Tolérance bilan matière (%)")} hint={t("Above this, closing a batch needs a reason + your approval. Empty = no check.", "Au-delà : raison + votre approbation. Vide = pas de contrôle.")}>
            <Input type="number" value={g.tol} onChange={(e) => setG({ ...g, tol: e.target.value })} />
          </Field>
          <Field label={t("Highest possible gross (kg)", "Brut maximum (kg)")} hint={t("Weights above are refused", "Au-dessus : refusé")}>
            <Input type="number" value={g.maxGross} onChange={(e) => setG({ ...g, maxGross: e.target.value })} />
          </Field>
          <Field label={t("Currency", "Devise")}>
            <Input value={g.currency} maxLength={3} onChange={(e) => setG({ ...g, currency: e.target.value.toUpperCase() })} />
          </Field>
          <Field label={t("Deductions", "Déductions")}>
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input type="checkbox" className="h-5 w-5" checked={g.ded} onChange={(e) => setG({ ...g, ded: e.target.checked })} />
              {t("Cashier deductions need my approval", "Approbation des déductions du caissier")}
            </label>
          </Field>
        </FormGrid>
        <FormActions>
          <Btn
            onClick={() =>
              void call(
                "/mill-config/settings",
                "PATCH",
                { massBalanceTolerancePct: g.tol === "" ? null : Number(g.tol), maxGrossKg: Number(g.maxGross), currency: g.currency, deductionNeedsApproval: g.ded },
                t("Settings saved", "Paramètres enregistrés"),
                reloadSettings,
              )
            }
          >
            {t("Save", "Enregistrer")}
          </Btn>
        </FormActions>
      </Section>

      {/* ---------------- prices ---------------- */}
      <Section title={t("FFB prices (per kg)", "Prix des régimes (par kg)")} subtitle={t("A new price closes the old one on its start date. Old tickets keep their price.", "Un nouveau prix ferme l'ancien. Les anciens tickets gardent leur prix.")} bodyClass="p-0">
        <div className="border-b border-slate-200 p-5">
          <FormGrid>
            <Field label={t("Grade", "Qualité")}>
              <Select value={p.gradeId} onChange={(e) => setP({ ...p, gradeId: e.target.value })}>
                <option value="">{t("All grades", "Toutes qualités")}</option>
                {(grades || [])
                  .filter((x) => x.isActive)
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.code} · {nameL(x, lang)}
                    </option>
                  ))}
              </Select>
            </Field>
            <Field label="FCFA / kg" required>
              <Input type="number" value={p.price} onChange={(e) => setP({ ...p, price: e.target.value })} />
            </Field>
            <Field label={t("From", "À partir du")} hint={t("Empty = now", "Vide = maintenant")}>
              <Input type="date" value={p.from} onChange={(e) => setP({ ...p, from: e.target.value })} />
            </Field>
            <Field label={t("Note", "Note")}>
              <Input value={p.note} onChange={(e) => setP({ ...p, note: e.target.value })} />
            </Field>
          </FormGrid>
          <FormActions>
            <Btn
              disabled={!p.price}
              onClick={() =>
                void call(
                  "/mill-config/prices",
                  "POST",
                  { gradeId: p.gradeId || null, pricePerKg: Number(p.price), note: p.note || null, effectiveFrom: p.from ? new Date(`${p.from}T00:00:00+01:00`).toISOString() : undefined },
                  t("Price saved", "Prix enregistré"),
                  () => {
                    setP({ gradeId: "", price: "", from: "", note: "" });
                    void reloadPrices();
                  },
                )
              }
            >
              + {t("Add price", "Ajouter un prix")}
            </Btn>
          </FormActions>
        </div>
        {!prices?.length ? (
          <Empty>{t("No price yet — tickets show 0 FCFA due.", "Aucun prix — les tickets afficheront 0 FCFA.")}</Empty>
        ) : (
          <Table minWidth={640} head={[t("Grade", "Qualité"), t("Price / kg", "Prix / kg"), t("From", "Du"), t("To", "Au"), t("Status", "Statut"), ""]}>
            {prices.map((x) => (
              <tr key={x.id}>
                <Td>{gradeName(x.gradeId)}</Td>
                <Td className="font-semibold">{fcfa(x.pricePerKg, lang, settings?.currency)}</Td>
                <Td>{dateL(x.effectiveFrom, lang)}</Td>
                <Td>{x.effectiveTo ? dateL(x.effectiveTo, lang) : "—"}</Td>
                <Td>{x.inForce ? <Badge tone="success">{t("In force", "En vigueur")}</Badge> : <Badge>{t("Planned", "Prévu")}</Badge>}</Td>
                <Td className="text-right">
                  <Btn size="sm" variant="danger-soft" onClick={() => setEndFor(x)}>
                    {t("End", "Arrêter")}
                  </Btn>
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Section>

      {/* ---------------- grades ---------------- */}
      <Section title={t("Fruit grades", "Qualités des régimes")} bodyClass="p-0">
        <div className="border-b border-slate-200 p-5">
          <FormGrid>
            <Field label={t("Code", "Code")} required>
              <Input value={gr.code} onChange={(e) => setGr({ ...gr, code: e.target.value.toUpperCase() })} placeholder="A" />
            </Field>
            <Field label="English" required>
              <Input value={gr.en} onChange={(e) => setGr({ ...gr, en: e.target.value })} />
            </Field>
            <Field label="Français">
              <Input value={gr.fr} onChange={(e) => setGr({ ...gr, fr: e.target.value })} />
            </Field>
            <Field label={t("Order", "Ordre")}>
              <Input type="number" value={gr.order} onChange={(e) => setGr({ ...gr, order: e.target.value })} />
            </Field>
          </FormGrid>
          <FormActions>
            <Btn
              disabled={!gr.code || !gr.en}
              onClick={() =>
                void call("/mill-config/grades", "POST", { code: gr.code, nameEn: gr.en, nameFr: gr.fr, sortOrder: Number(gr.order) || 0 }, t("Grade added", "Qualité ajoutée"), () => {
                  setGr({ code: "", en: "", fr: "", order: "" });
                  void reloadGrades();
                })
              }
            >
              + {t("Add grade", "Ajouter une qualité")}
            </Btn>
          </FormActions>
        </div>
        <Table minWidth={520} head={[t("Code", "Code"), "English", "Français", t("Status", "Statut"), ""]}>
          {(grades || []).map((x) => (
            <tr key={x.id}>
              <Td className="font-semibold">{x.code}</Td>
              <Td>{x.nameEn}</Td>
              <Td>{x.nameFr}</Td>
              <Td>{x.isActive ? <Badge tone="success">{t("On", "Actif")}</Badge> : <Badge>{t("Off", "Inactif")}</Badge>}</Td>
              <Td className="text-right">
                <Btn size="sm" variant="secondary" onClick={() => void call(`/mill-config/grades/${x.id}`, "PATCH", { isActive: !x.isActive }, t("Saved", "Enregistré"), reloadGrades)}>
                  {x.isActive ? t("Switch off", "Désactiver") : t("Switch on", "Activer")}
                </Btn>
              </Td>
            </tr>
          ))}
        </Table>
      </Section>

      {/* ---------------- stages ---------------- */}
      <Section title={t("Process stages", "Étapes de production")} subtitle={t("Set them as your mill really works. Min/max only flag unusual readings — set them with your equipment supplier.", "Comme votre usine travaille vraiment. Min/max signalent seulement — à fixer avec votre fournisseur.")} bodyClass="p-0">
        <div className="border-b border-slate-200 p-5">
          <FormGrid>
            <Field label={t("Code", "Code")} required hint="CURING, SIFTING…">
              <Input value={st.code} onChange={(e) => setSt({ ...st, code: e.target.value.toUpperCase() })} />
            </Field>
            <Field label="English" required>
              <Input value={st.en} onChange={(e) => setSt({ ...st, en: e.target.value })} />
            </Field>
            <Field label="Français">
              <Input value={st.fr} onChange={(e) => setSt({ ...st, fr: e.target.value })} />
            </Field>
            <Field label={t("Line", "Ligne")}>
              <Select value={st.line} onChange={(e) => setSt({ ...st, line: e.target.value as "MAIN" | "KERNEL" })}>
                <option value="MAIN">{t("Oil line", "Ligne huile")}</option>
                <option value="KERNEL">{t("Kernel branch", "Branche palmistes")}</option>
              </Select>
            </Field>
            <Field label={t("Default unit", "Unité")}>
              <Select value={st.unit} onChange={(e) => setSt({ ...st, unit: e.target.value })}>
                <option value="KG">kg</option>
                <option value="LITRE">{t("litre", "litre")}</option>
              </Select>
            </Field>
            <Field label={t("Required", "Obligatoire")}>
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <input type="checkbox" className="h-5 w-5" checked={st.required} onChange={(e) => setSt({ ...st, required: e.target.checked })} />
                {t("Must be recorded in every batch", "À saisir dans chaque lot")}
              </label>
            </Field>
          </FormGrid>
          <FormActions left={t("A new stage is added at the end — move it with ▲▼.", "Une nouvelle étape va à la fin — déplacez-la avec ▲▼.")}>
            <Btn
              disabled={!st.code || !st.en}
              onClick={() =>
                void call("/mill-config/stages", "POST", { code: st.code, nameEn: st.en, nameFr: st.fr, line: st.line, defaultUnit: st.unit, isRequired: st.required }, t("Stage added", "Étape ajoutée"), () => {
                  setSt({ code: "", en: "", fr: "", line: "MAIN", unit: "KG", required: true });
                  void reloadStages();
                })
              }
            >
              + {t("Add stage", "Ajouter l'étape")}
            </Btn>
          </FormActions>
        </div>

        {(["MAIN", "KERNEL"] as const).map((line) => (
          <div key={line}>
            <div className="bg-slate-50 px-5 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{line === "MAIN" ? t("Oil line", "Ligne huile") : t("Kernel branch", "Branche palmistes")}</div>
            <Table minWidth={760} head={["", t("Stage", "Étape"), t("Code", "Code"), t("Readings", "Relevés"), t("Status", "Statut"), ""]}>
              {byLine(line).map((s, i, arr) => (
                <tr key={s.id} className={s.isActive ? "" : "opacity-50"}>
                  <Td className="whitespace-nowrap">
                    <button type="button" disabled={i === 0} onClick={() => move(line, s.id, -1)} className="px-1 text-slate-500 disabled:opacity-20">
                      ▲
                    </button>
                    <button type="button" disabled={i === arr.length - 1} onClick={() => move(line, s.id, 1)} className="px-1 text-slate-500 disabled:opacity-20">
                      ▼
                    </button>
                  </Td>
                  <Td className="font-semibold">
                    {nameL(s, lang)} {s.isRequired && <Badge tone="warning">{t("required", "obligatoire")}</Badge>}
                  </Td>
                  <Td className="text-xs">{s.code}</Td>
                  <Td className="text-xs">{(Array.isArray(s.readingFields) ? s.readingFields : []).map((f) => `${f.key}${f.unit ? ` (${f.unit})` : ""}`).join(", ") || "—"}</Td>
                  <Td>{s.isActive ? <Badge tone="success">{t("On", "Actif")}</Badge> : <Badge>{t("Off", "Inactif")}</Badge>}</Td>
                  <Td className="whitespace-nowrap text-right">
                    <div className="flex justify-end gap-2">
                      <Btn
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setEditing(s);
                          setFields(Array.isArray(s.readingFields) ? s.readingFields : []);
                        }}
                      >
                        {t("Readings", "Relevés")}
                      </Btn>
                      <Btn size="sm" variant="ghost" onClick={() => void call(`/mill-config/stages/${s.id}`, "PATCH", { isRequired: !s.isRequired }, t("Saved", "Enregistré"), reloadStages)}>
                        {s.isRequired ? t("Optional", "Facultatif") : t("Required", "Obligatoire")}
                      </Btn>
                      <Btn size="sm" variant={s.isActive ? "danger-soft" : "soft"} onClick={() => void call(`/mill-config/stages/${s.id}`, "PATCH", { isActive: !s.isActive }, t("Saved", "Enregistré"), reloadStages)}>
                        {s.isActive ? t("Off", "Désactiver") : t("On", "Activer")}
                      </Btn>
                    </div>
                  </Td>
                </tr>
              ))}
            </Table>
          </div>
        ))}
      </Section>

      {endFor && (
        <Modal title={t("End this price", "Arrêter ce prix")} onClose={() => setEndFor(null)}>
          <Field label={t("Reason", "Raison")} required>
            <Input value={endReason} onChange={(e) => setEndReason(e.target.value)} />
          </Field>
          <FormActions>
            <Btn variant="secondary" onClick={() => setEndFor(null)}>
              {t("Back", "Retour")}
            </Btn>
            <Btn
              variant="danger"
              onClick={() =>
                void call(`/mill-config/prices/${endFor.id}/end`, "POST", { reason: endReason }, t("Price ended", "Prix arrêté"), () => {
                  setEndFor(null);
                  setEndReason("");
                  void reloadPrices();
                })
              }
            >
              {t("End price", "Arrêter")}
            </Btn>
          </FormActions>
        </Modal>
      )}

      {editing && (
        <Modal title={`${t("Readings", "Relevés")} · ${nameL(editing, lang)}`} onClose={() => setEditing(null)} wide>
          <div className="space-y-3">
            {fields.map(fieldRow)}
            <Btn variant="secondary" onClick={() => setFields((x) => [...x, { key: "", labelEn: "", labelFr: "", unit: "", type: "number", min: null, max: null }])}>
              + {t("Reading", "Relevé")}
            </Btn>
          </div>
          <FormActions>
            <Btn variant="secondary" onClick={() => setEditing(null)}>
              {t("Cancel", "Annuler")}
            </Btn>
            <Btn
              onClick={() =>
                void call(`/mill-config/stages/${editing.id}`, "PATCH", { readingFields: fields.filter((f) => f.key) }, t("Readings saved", "Relevés enregistrés"), () => {
                  setEditing(null);
                  void reloadStages();
                })
              }
            >
              {t("Save readings", "Enregistrer")}
            </Btn>
          </FormActions>
        </Modal>
      )}
    </div>
  );
}
