"use client";

import { PageBanner } from "@/components/Dashboard/shared/PageLayout";
import { apiFetch, OfflineError } from "@/lib/mill/api";
import { useMillCache, useServerData } from "@/lib/mill/hooks";
import { dateTimeL, kgL, useLang } from "@/lib/mill/i18n";
import { syncNow } from "@/lib/mill/sync";
import { can, type StorageArea } from "@/lib/mill/types";
import { Boxes } from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";
import PhotoCapture from "./PhotoCapture";
import { Btn, Empty, Field, FormActions, FormGrid, Input, Modal, Section } from "./ui";

export default function Storage() {
  const cache = useMillCache();
  const { t, lang } = useLang();
  const admin = can(cache?.me, "admin");
  const [open, setOpen] = useState<StorageArea | null>(null);
  const { data: detail } = useServerData<any>(open ? `/storage-areas/${open.id}` : null);

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [cap, setCap] = useState("");

  const areas = cache?.storageAreas || [];
  const lotsOf = (id: string) => (cache?.waitingIntakes || []).filter((i) => i.storageAreaId === id);
  const total = areas.reduce((s, a) => s + Number(a.currentKg || 0), 0);

  const add = async () => {
    try {
      await apiFetch("/storage-areas", { method: "POST", body: JSON.stringify({ code, name, capacityKg: cap ? Number(cap) : null }) });
      toast.success(t("Storage area added", "Zone ajoutée"));
      setCode("");
      setName("");
      setCap("");
      void syncNow();
    } catch (e) {
      toast.error(e instanceof OfflineError ? t("Needs network.", "Réseau nécessaire.") : (e as Error).message);
    }
  };

  return (
    <div className="ui-page">
      <PageBanner
        eyebrow={t("Production", "Production")}
        title={t("Storage areas", "Zones de stockage")}
        description={`${kgL(total, lang)} ${t("of accepted fruit waiting", "de régimes acceptés en attente")}`}
        icon={Boxes}
      />

      {admin && (
        <Section title={t("Add storage area", "Ajouter une zone")}>
          <FormGrid>
            <Field label={t("Code", "Code")} required>
              <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="S9" />
            </Field>
            <Field label={t("Name", "Nom")} required>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label={t("Capacity (kg)", "Capacité (kg)")}>
              <Input type="number" value={cap} onChange={(e) => setCap(e.target.value)} />
            </Field>
          </FormGrid>
          <FormActions>
            <Btn onClick={() => void add()} disabled={!code || !name}>
              {t("Add", "Ajouter")}
            </Btn>
          </FormActions>
        </Section>
      )}

      <Section title={t("Areas", "Zones")}>
        {!areas.length ? (
          <Empty>{t("Open the app once with network to load the storage areas.", "Ouvrez l'app une fois avec réseau pour charger les zones.")}</Empty>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {areas.map((a) => {
              const lots = lotsOf(a.id);
              const pct = a.fillPercent ?? null;
              return (
                <button key={a.id} type="button" onClick={() => setOpen(a)} className="overflow-hidden rounded-xl border border-slate-200 bg-white text-left shadow-sm transition hover:shadow-md">
                  <div className="relative h-28 bg-brand-50">
                    {a.latestPhoto ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={a.latestPhoto.url} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div className="grid h-full place-items-center text-3xl font-bold text-brand-300">{a.code}</div>
                    )}
                    <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-xs font-bold">{a.code}</span>
                  </div>
                  <div className="p-3">
                    <div className="font-semibold text-slate-900">{a.name}</div>
                    <div className="text-sm text-slate-500">
                      {kgL(a.currentKg, lang)} · {lots.length} ticket(s)
                    </div>
                    {pct !== null && (
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                        <div className={`h-full ${pct > 85 ? "bg-rose-500" : "bg-brand-500"}`} style={{ width: `${pct}%` }} />
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </Section>

      {open && (
        <Modal title={`${open.code} · ${open.name}`} onClose={() => setOpen(null)} wide>
          <div className="space-y-4">
            {lotsOf(open.id).length > 0 ? (
              <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                {lotsOf(open.id).map((l) => (
                  <li key={l.id} className="flex justify-between p-3 text-sm">
                    <span>
                      <b>{l.farmer.name}</b>
                      <span className="block text-xs text-slate-500">
                        {l.intakeNumber || ""} {dateTimeL(l.receivedAt, lang)}
                        {l._pending ? ` · ${t("on phone", "sur téléphone")}` : ""}
                      </span>
                    </span>
                    <b>{kgL(l.remainingKg, lang)}</b>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">{t("Empty.", "Vide.")}</p>
            )}
            <PhotoCapture entityType="STORAGE" entityId={open.id} serverPhotos={detail?.id === open.id ? detail.photos : []} label={`${t("Picture of", "Photo de")} ${open.code}`} />
          </div>
        </Modal>
      )}
    </div>
  );
}
