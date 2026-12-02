"use client";

import { useEffect, useRef, useState } from "react";
import { getLocalPhotos, queuePhoto, subscribeData } from "@/lib/mill/sync";
import { useLang } from "@/lib/mill/i18n";
import type { Photo, PhotoEntity } from "@/lib/mill/types";
import PhotoGrid from "./PhotoGrid";

type Props = {
  entityType: PhotoEntity;
  entityId: string | null;
  stageId?: string | null;
  /** pictures already on the server */
  serverPhotos?: Photo[];
  label?: string;
  /** smaller button (inside lists) */
  compact?: boolean;
};

/**
 * Camera button + thumbnails.
 * Opens the back camera on phones. Pictures are shrunk and stored on the
 * phone first, then uploaded automatically when there is network.
 */
export default function PhotoCapture({ entityType, entityId, stageId, serverPhotos = [], label, compact }: Props) {
  const { t } = useLang();
  const input = useRef<HTMLInputElement>(null);
  const [local, setLocal] = useState<{ id: string; url: string }[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    let urls: string[] = [];
    const load = async () => {
      const items = await getLocalPhotos(entityType, entityId, stageId || undefined);
      urls.forEach((u) => URL.revokeObjectURL(u));
      const next = items.map((p) => ({ id: p.id, url: URL.createObjectURL(p.blob) }));
      urls = next.map((x) => x.url);
      if (alive) setLocal(next);
    };
    void load();
    const off = subscribeData(() => void load());
    return () => {
      alive = false;
      off();
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [entityType, entityId, stageId]);

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      for (const f of Array.from(files)) {
        if (!f.type.startsWith("image/")) continue;
        await queuePhoto(f, { entityType, entityId, stageId: stageId || null });
      }
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  const serverIds = new Set(serverPhotos.map((p) => p.id));
  const waiting = local.filter((l) => !serverIds.has(l.id));

  return (
    <div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        multiple
        hidden
        onChange={(e) => void onFiles(e.target.files)}
      />
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        className={`flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-brand-300 bg-brand-50 font-semibold text-brand-800 hover:bg-brand-100 ${compact ? "py-2 text-sm" : "py-3 text-sm"}`}
      >
        <span className="text-xl">📷</span>
        {busy ? t("Saving…", "Enregistrement…") : label || t("Take picture", "Prendre une photo")}
      </button>

      {(serverPhotos.length > 0 || waiting.length > 0) && (
        <div className="mt-3">
          <PhotoGrid photos={serverPhotos} waiting={waiting.map((w) => w.url)} />
        </div>
      )}
    </div>
  );
}
