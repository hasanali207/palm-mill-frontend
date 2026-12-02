"use client";

import { useEffect, useState } from "react";
import { useSyncState } from "@/lib/mill/hooks";
import { useLang } from "@/lib/mill/i18n";
import { discardItem, getPhotoQueue, getQueue, retryFailed, syncNow, type QueueOp, type QueuedPhoto } from "@/lib/mill/sync";

/** Always on top: tells the manager if things are on the phone or already sent. */
export default function SyncBar() {
  const s = useSyncState();
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const [ops, setOps] = useState<QueueOp[]>([]);
  const [photos, setPhotos] = useState<QueuedPhoto[]>([]);

  useEffect(() => {
    if (!open) return;
    Promise.all([getQueue(), getPhotoQueue()]).then(([o, p]) => {
      setOps(o);
      setPhotos(p);
    });
  }, [open, s.pendingRecords, s.pendingPhotos, s.failed]);

  const waiting = s.pendingRecords + s.pendingPhotos;

  let tone = "bg-emerald-600";
  let text = t("Online · everything sent", "En ligne · tout est envoyé");
  if (!s.online) {
    tone = "bg-stone-700";
    text = waiting ? t(`Offline · ${waiting} saved on phone, will send later`, `Hors ligne · ${waiting} sur le téléphone, envoi plus tard`) : t("Offline · you can keep working", "Hors ligne · vous pouvez continuer");
  } else if (s.needLogin) {
    tone = "bg-rose-600";
    text = t(`Signed out · ${waiting} kept on phone — sign in again to send`, `Session expirée · ${waiting} gardé(s) — reconnectez-vous pour envoyer`);
  } else if (s.syncing) {
    tone = "bg-sky-600";
    text = t(`Sending… ${waiting} left`, `Envoi… reste ${waiting}`);
  } else if (s.failed) {
    tone = "bg-red-600";
    text = t(`${s.failed} could not be sent · tap to see`, `${s.failed} non envoyé(s) · touchez pour voir`);
  } else if (waiting) {
    tone = "bg-amber-600";
    text = t(`${waiting} waiting to send`, `${waiting} en attente d'envoi`);
  }

  return (
    <div className="relative z-20">
      <button onClick={() => setOpen((o) => !o)} className={`flex w-full items-center justify-center gap-2 px-3 py-2 text-sm font-semibold text-white ${tone}`}>
        <span className={`h-2 w-2 rounded-full bg-white ${s.syncing ? "animate-pulse" : ""}`} />
        {text}
        {s.pendingPhotos > 0 && <span className="rounded-full bg-white/20 px-2">📷 {s.pendingPhotos}</span>}
      </button>

      {open && (
        <div className="max-h-[60vh] overflow-y-auto border-b border-stone-200 bg-white p-4 shadow-lg">
          <div className="mb-3 flex gap-2">
            <button onClick={() => void syncNow()} className="flex-1 rounded-xl bg-sky-600 py-3 font-semibold text-white">
              {t("Send now", "Envoyer maintenant")}
            </button>
            {s.failed > 0 && (
              <button onClick={() => void retryFailed()} className="flex-1 rounded-xl bg-amber-600 py-3 font-semibold text-white">
                {t("Try failed again", "Réessayer")}
              </button>
            )}
          </div>

          {s.lastError && <p className="mb-3 rounded-lg bg-red-50 p-2 text-sm text-red-800">{s.lastError}</p>}

          {!ops.length && !photos.length && <p className="text-center text-sm text-stone-500">{t("Nothing waiting on this phone.", "Rien en attente sur ce téléphone.")}</p>}

          <ul className="space-y-2">
            {ops.map((o) => (
              <li key={o.key} className="flex items-start gap-2 rounded-xl bg-stone-50 p-3 text-sm">
                <span>{o.status === "failed" ? "⚠️" : "⏳"}</span>
                <div className="flex-1">
                  <div className="font-semibold text-stone-800">{o.label}</div>
                  <div className="text-xs text-stone-500">{new Date(o.createdAt).toLocaleString()}</div>
                  {o.error && <div className="text-xs text-red-700">{o.error}</div>}
                </div>
                {o.status === "failed" && (
                  <button
                    onClick={() => confirm(t("Delete this record from the phone? It will not be sent.", "Supprimer cet enregistrement du téléphone ? Il ne sera pas envoyé.")) && discardItem("queue", o.key).then(() => setOps((x) => x.filter((y) => y.key !== o.key)))}
                    className="text-xs font-semibold text-red-700"
                  >
                    {t("Delete", "Supprimer")}
                  </button>
                )}
              </li>
            ))}
            {photos.map((p) => (
              <li key={p.id} className="flex items-center gap-2 rounded-xl bg-stone-50 p-3 text-sm">
                <span>{p.status === "failed" ? "⚠️" : "📷"}</span>
                <div className="flex-1">
                  <div className="font-semibold text-stone-800">
                    {t("Picture", "Photo")} · {p.entityType.toLowerCase()}
                  </div>
                  <div className="text-xs text-stone-500">{Math.round(p.blob.size / 1024)} KB</div>
                  {p.error && <div className="text-xs text-red-700">{p.error}</div>}
                </div>
                {p.status === "failed" && (
                  <button
                    onClick={() => confirm(t("Delete this picture from the phone?", "Supprimer cette photo du téléphone ?")) && discardItem("photos", p.id).then(() => setPhotos((x) => x.filter((y) => y.id !== p.id)))}
                    className="text-xs font-semibold text-red-700"
                  >
                    {t("Delete", "Supprimer")}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
