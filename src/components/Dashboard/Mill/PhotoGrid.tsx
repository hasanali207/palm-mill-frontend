"use client";

import { useState } from "react";
import { dateL, timeL, useLang } from "@/lib/mill/i18n";
import type { Photo } from "@/lib/mill/types";

/** Thumbnails; tap one to see it full screen and swipe with ‹ › */
/** stageName: optional (stageId) => label, to show the stage on big thumbnails */
export default function PhotoGrid({
  photos,
  waiting = [],
  big,
  stageName,
}: {
  photos: Photo[];
  waiting?: string[];
  big?: boolean;
  stageName?: (stageId: string) => string;
}) {
  const { t, lang } = useLang();
  const [index, setIndex] = useState<number | null>(null);
  const all = [
    ...photos.map((p) => ({
      url: p.url,
      caption: p.caption,
      takenAt: p.takenAt,
      stage: p.stageId && stageName ? stageName(p.stageId) : null,
      by: p.uploadedBy?.name,
      waiting: false,
    })),
    ...waiting.map((url) => ({ url, caption: null, takenAt: null as string | null, stage: null as string | null, by: undefined, waiting: true })),
  ];
  if (!all.length) return null;

  const cur = index !== null ? all[index] : null;

  return (
    <>
      <div className={`grid gap-2 ${big ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-4 sm:grid-cols-6"}`}>
        {all.map((p, i) => (
          <button key={p.url + i} onClick={() => setIndex(i)} className="relative aspect-square overflow-hidden rounded-xl bg-stone-200">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.url} alt={p.caption || t("mill picture", "photo de l'usine")} loading="lazy" className="h-full w-full object-cover" />
            {p.waiting && (
              <span className="absolute inset-x-0 bottom-0 bg-black/60 py-0.5 text-center text-[10px] font-semibold text-white">{t("on phone", "sur téléphone")}</span>
            )}
            {big && p.takenAt && (
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2 pb-1 pt-4 text-left text-xs text-white">
                {timeL(p.takenAt, lang)} {p.stage ? `· ${p.stage}` : ""}
              </span>
            )}
          </button>
        ))}
      </div>

      {cur && index !== null && (
        <div className="fixed inset-0 z-50 flex flex-col bg-black/95" onClick={() => setIndex(null)}>
          <div className="flex items-center justify-between p-3 text-sm text-white">
            <span>
              {index + 1} / {all.length}
              {cur.takenAt && ` · ${dateL(cur.takenAt, lang)} ${timeL(cur.takenAt, lang)}`}
              {cur.stage && ` · ${cur.stage}`}
              {cur.by && ` · ${cur.by}`}
            </span>
            <button className="rounded-full bg-white/20 px-3 py-1 text-lg">✕</button>
          </div>
          <div className="relative flex flex-1 items-center justify-center" onClick={(e) => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cur.url} alt="" className="max-h-full max-w-full object-contain" />
            {index > 0 && (
              <button onClick={() => setIndex(index - 1)} className="absolute left-2 rounded-full bg-white/20 px-4 py-3 text-2xl text-white">
                ‹
              </button>
            )}
            {index < all.length - 1 && (
              <button onClick={() => setIndex(index + 1)} className="absolute right-2 rounded-full bg-white/20 px-4 py-3 text-2xl text-white">
                ›
              </button>
            )}
          </div>
          {cur.caption && <p className="p-3 text-center text-white">{cur.caption}</p>}
        </div>
      )}
    </>
  );
}
