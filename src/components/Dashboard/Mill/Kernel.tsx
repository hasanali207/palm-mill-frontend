"use client";

import { PageBanner } from "@/components/Dashboard/shared/PageLayout";
import { todayMill, useMillCache, useServerData } from "@/lib/mill/hooks";
import { kgL, litresL, pctL, timeL, useLang } from "@/lib/mill/i18n";
import { queueRecord, uuid } from "@/lib/mill/sync";
import { can, n, pctOf } from "@/lib/mill/types";
import { Nut } from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";
import PhotoCapture from "./PhotoCapture";
import { Btn, Empty, Field, FormActions, FormGrid, Input, Pager, Section, Select, Spinner, Summary, Table, Td } from "./ui";

const empty = { batchId: "", nut: "", kernel: "", shell: "", cracked: "", oil: "", bags: "", notes: "" };

export default function Kernel() {
  const cache = useMillCache();
  const { t, lang } = useLang();
  const [f, setF] = useState(empty);
  const [id, setId] = useState(() => uuid());
  const set = (k: keyof typeof empty, v: string) => setF((x) => ({ ...x, [k]: v }));

  const [day, setDay] = useState(todayMill());
  const [page, setPage] = useState(1);
  const { data, meta, loading } = useServerData<any>(`/kernels?date=${day}&page=${page}&limit=20`);

  const ker = pctOf(f.kernel === "" ? null : n(f.kernel), f.nut === "" ? null : n(f.nut));

  const save = async () => {
    if (f.kernel === "" || n(f.kernel) < 0) return toast.error(t("Write the kernel kg", "Écrivez les kg de palmistes"));
    await queueRecord({
      method: "POST",
      path: "/kernels",
      body: {
        id,
        recordDate: new Date().toISOString(),
        batchId: f.batchId || null,
        nutInputKg: f.nut ? n(f.nut) : null,
        kernelKg: n(f.kernel),
        shellKg: f.shell ? n(f.shell) : null,
        crackedKg: f.cracked ? n(f.cracked) : null,
        kernelOilL: f.oil ? n(f.oil) : null,
        bagsPacked: f.bags ? n(f.bags) : null,
        notes: f.notes.trim() || null,
      },
      label: `${t("Palm kernel", "Palmistes")} – ${f.kernel} kg`,
    });
    toast.success(t("Saved", "Enregistré"));
    setF(empty);
    setId(uuid());
  };

  return (
    <div className="ui-page">
      <PageBanner eyebrow={t("Production", "Production")} title={t("Palm kernel", "Palmistes")} description={t("Nuts in → kernels and shells out", "Noix entrées → amandes et coques sorties")} icon={Nut} />

      {can(cache?.me, "operator") && (
        <Section title={t("New kernel record", "Nouvelle saisie palmistes")}>
          <FormGrid>
            <Field label={t("Batch (optional)", "Lot (facultatif)")}>
              <Select value={f.batchId} onChange={(e) => set("batchId", e.target.value)}>
                <option value="">—</option>
                {(cache?.openBatches || []).map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.batchNumber || t("New batch", "Nouveau lot")} · {kgL(b.inputKg, lang)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t("Nuts in (kg)", "Noix entrées (kg)")} hint={t("Needed for recovery %", "Nécessaire pour le taux")}>
              <Input type="number" value={f.nut} onChange={(e) => set("nut", e.target.value)} />
            </Field>
            <Field label={t("Kernels out (kg)", "Amandes sorties (kg)")} required>
              <Input type="number" value={f.kernel} onChange={(e) => set("kernel", e.target.value)} />
            </Field>
            <Field label={t("Shells (kg)", "Coques (kg)")}>
              <Input type="number" value={f.shell} onChange={(e) => set("shell", e.target.value)} />
            </Field>
            <Field label={t("Cracked (kg)", "Concassés (kg)")}>
              <Input type="number" value={f.cracked} onChange={(e) => set("cracked", e.target.value)} />
            </Field>
            <Field label={t("Kernel oil (L)", "Huile palmiste (L)")}>
              <Input type="number" value={f.oil} onChange={(e) => set("oil", e.target.value)} />
            </Field>
            <Field label={t("Bags packed", "Sacs remplis")}>
              <Input type="number" value={f.bags} onChange={(e) => set("bags", e.target.value)} />
            </Field>
            <Field label={t("Note", "Note")}>
              <Input value={f.notes} onChange={(e) => set("notes", e.target.value)} />
            </Field>
            <Field label={t("Picture", "Photo")} span={4}>
              <PhotoCapture entityType="KERNEL" entityId={id} label={t("Picture of the kernels", "Photo des palmistes")} compact />
            </Field>
          </FormGrid>
          <Summary items={[{ label: t("Kernel recovery", "Taux de récupération"), value: pctL(ker, lang), tone: "good" }]} />
          <FormActions left={ker === null ? t("Recovery % only when both weights are measured.", "Taux seulement si les deux poids sont mesurés.") : undefined}>
            <Btn onClick={() => void save()}>{t("Save", "Enregistrer")}</Btn>
          </FormActions>
        </Section>
      )}

      <Section
        title={t("Records", "Saisies")}
        bodyClass="p-0"
        action={<Input type="date" className="!min-h-9 !w-44 !py-1.5" value={day} onChange={(e) => { setDay(e.target.value); setPage(1); }} />}
      >
        {data?.totals && (
          <div className="grid gap-3 border-b border-slate-200 p-4 text-sm sm:grid-cols-2 xl:grid-cols-4">
            <div>
              {t("Kernels", "Amandes")} <b className="block text-lg">{kgL(data.totals.kernelKg, lang)}</b>
            </div>
            <div>
              {t("Shells", "Coques")} <b className="block text-lg">{kgL(data.totals.shellKg, lang)}</b>
            </div>
            <div>
              {t("Recovery", "Récupération")} <b className="block text-lg">{pctL(data.totals.kernelRecoveryPct, lang)}</b>
            </div>
            <div>
              {t("Kernel oil", "Huile palmiste")} <b className="block text-lg">{litresL(data.totals.kernelOilL, lang)}</b>
            </div>
          </div>
        )}
        {loading && !data ? (
          <Spinner />
        ) : !data?.items?.length ? (
          <Empty>{t("No kernel record for this day.", "Aucune saisie ce jour.")}</Empty>
        ) : (
          <>
            <Table head={[t("Time", "Heure"), t("Batch", "Lot"), t("Nuts in", "Noix"), t("Kernels", "Amandes"), t("Shells", "Coques"), t("Kernel oil", "Huile"), t("Bags", "Sacs"), t("Note", "Note"), t("By", "Par")]}>
              {data.items.map((k: any) => (
                <tr key={k.id} className="hover:bg-slate-50">
                  <Td>{timeL(k.recordDate, lang)}</Td>
                  <Td>{k.batch?.batchNumber || "—"}</Td>
                  <Td>{k.nutInputKg != null ? kgL(k.nutInputKg, lang) : "—"}</Td>
                  <Td className="font-semibold">{kgL(k.kernelKg, lang)}</Td>
                  <Td>{k.shellKg != null ? kgL(k.shellKg, lang) : "—"}</Td>
                  <Td>{k.kernelOilL != null ? litresL(k.kernelOilL, lang) : "—"}</Td>
                  <Td>{k.bagsPacked ?? "—"}</Td>
                  <Td>{k.notes || ""}</Td>
                  <Td className="text-xs">{k.recordedBy?.name}</Td>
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
