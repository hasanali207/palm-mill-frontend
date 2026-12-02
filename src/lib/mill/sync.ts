"use client";

import { apiFetch, AuthError, OfflineError, RetryLaterError, ServerError } from "./api";
import { PHOTO_MAX_SIDE, PHOTO_QUALITY } from "./config";
import { askPersistentStorage, idb } from "./db";
import { adoptServerLang } from "./i18n";
import type { Bootstrap, PhotoEntity } from "./types";

/* ==========================================================================
   OFFLINE ENGINE
   Every save goes to the phone first (IndexedDB), then to the server.
   - No network?  It waits and sends automatically when the network returns.
   - Each record carries an id made on the phone, so sending twice never
     creates duplicates (the server returns the existing row).
   ========================================================================== */

export type QueueOp = {
  key: string;
  method: "POST" | "PATCH" | "PUT";
  path: string;
  body: Record<string, unknown>;
  label: string; // shown to the manager: "Intake – Mama Ngono 120 kg"
  createdAt: number;
  tries: number;
  status: "pending" | "failed";
  error?: string;
};

export type QueuedPhoto = {
  id: string;
  blob: Blob;
  entityType: PhotoEntity;
  entityId: string | null;
  stageId?: string | null;
  caption?: string | null;
  takenAt: string;
  createdAt: number;
  tries: number;
  status: "pending" | "failed";
  error?: string;
};

export type SyncState = {
  online: boolean;
  syncing: boolean;
  pendingRecords: number;
  pendingPhotos: number;
  failed: number;
  lastSyncAt: number | null;
  lastError: string | null;
  needLogin: boolean;
};

const MAX_TRIES = 3;

export const uuid = (): string => {
  const c: Crypto | undefined = typeof crypto !== "undefined" ? crypto : undefined;
  if (c && typeof c.randomUUID === "function") return c.randomUUID();
  // old Android browsers / http (randomUUID needs https)
  const b = new Uint8Array(16);
  if (c) c.getRandomValues(b);
  else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};

// --------------------------------------------------------------------------
// state + listeners
// --------------------------------------------------------------------------

let state: SyncState = {
  online: true, // real value is set in startAutoSync (same text on server and phone first render)
  syncing: false,
  pendingRecords: 0,
  pendingPhotos: 0,
  failed: 0,
  lastSyncAt: null,
  lastError: null,
  needLogin: false,
};

const listeners = new Set<(s: SyncState) => void>();
const dataListeners = new Set<() => void>();

const setState = (patch: Partial<SyncState>) => {
  state = { ...state, ...patch };
  listeners.forEach((fn) => fn(state));
};

export const getSyncState = () => state;

export const subscribeSync = (fn: (s: SyncState) => void) => {
  listeners.add(fn);
  fn(state);
  return () => {
    listeners.delete(fn);
  };
};

/** pages re-read their data when the cache changes */
export const subscribeData = (fn: () => void) => {
  dataListeners.add(fn);
  return () => {
    dataListeners.delete(fn);
  };
};
const emitData = () => dataListeners.forEach((fn) => fn());

const recount = async () => {
  const [ops, photos] = await Promise.all([idb.all<QueueOp>("queue"), idb.all<QueuedPhoto>("photos")]);
  setState({
    pendingRecords: ops.filter((o) => o.status === "pending").length,
    pendingPhotos: photos.filter((p) => p.status === "pending").length,
    failed: ops.filter((o) => o.status === "failed").length + photos.filter((p) => p.status === "failed").length,
  });
};

// --------------------------------------------------------------------------
// cache (last known server data + things saved offline)
// --------------------------------------------------------------------------

const EMPTY: Bootstrap = {
  serverTime: "",
  farmers: [],
  storageAreas: [],
  machines: [],
  openBatches: [],
  waitingIntakes: [],
  stages: [],
  grades: [],
  prices: [],
  settings: { currency: "XAF", massBalanceTolerancePct: null, maxGrossKg: 80000, deductionNeedsApproval: true },
  me: null,
};

export const getCache = async (): Promise<Bootstrap> => ({
  ...EMPTY,
  ...((await idb.get<Bootstrap>("cache", "bootstrap")) || {}),
});

export const patchCache = async (fn: (c: Bootstrap) => Bootstrap) => {
  const next = fn(await getCache());
  await idb.put("cache", next, "bootstrap");
  emitData();
};

/** download fresh lists; keeps offline-created rows that are not on the server yet */
export const refreshCache = async () => {
  const res = await apiFetch<Bootstrap>("/mill-sync/bootstrap");
  adoptServerLang(res.data.me?.preferredLocale);
  const old = await getCache();
  const keep = <T extends { id: string; _pending?: boolean }>(fresh: T[], prev: T[]) => {
    const ids = new Set(fresh.map((x) => x.id));
    return [...prev.filter((x) => x._pending && !ids.has(x.id)), ...fresh];
  };
  await idb.put(
    "cache",
    {
      ...res.data,
      farmers: keep(res.data.farmers, old.farmers),
      openBatches: keep(res.data.openBatches, old.openBatches),
      waitingIntakes: keep(res.data.waitingIntakes, old.waitingIntakes),
    },
    "bootstrap",
  );
  emitData();
};

// --------------------------------------------------------------------------
// pictures: shrink on the phone (a 4 MB camera photo becomes ~250 KB)
// --------------------------------------------------------------------------

export const compressImage = async (file: Blob): Promise<Blob> => {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions);
    const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, w, h);
    bitmap.close?.();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", PHOTO_QUALITY));
    return blob && blob.size < file.size ? blob : file;
  } catch {
    return file; // very old browser: send as is
  }
};

// --------------------------------------------------------------------------
// public: save things
// --------------------------------------------------------------------------

export const queueRecord = async (op: Omit<QueueOp, "key" | "createdAt" | "tries" | "status">) => {
  const item: QueueOp = { ...op, key: uuid(), createdAt: Date.now(), tries: 0, status: "pending" };
  await idb.put("queue", item);
  await recount();
  void syncNow();
  return item;
};

export const queuePhoto = async (
  file: Blob,
  meta: { entityType: PhotoEntity; entityId: string | null; stageId?: string | null; caption?: string | null },
) => {
  const blob = await compressImage(file);
  const item: QueuedPhoto = {
    id: uuid(),
    blob,
    ...meta,
    takenAt: new Date().toISOString(),
    createdAt: Date.now(),
    tries: 0,
    status: "pending",
  };
  await idb.put("photos", item);
  await recount();
  emitData();
  void syncNow();
  return item;
};

/** pictures still on the phone for one record (to show them before upload) */
export const getLocalPhotos = async (entityType: PhotoEntity, entityId: string | null, stageId?: string) =>
  (await idb.all<QueuedPhoto>("photos")).filter(
    (p) => p.entityType === entityType && p.entityId === entityId && (!stageId || p.stageId === stageId),
  );

export const getQueue = () => idb.all<QueueOp>("queue");
export const getPhotoQueue = () => idb.all<QueuedPhoto>("photos");

export const retryFailed = async () => {
  for (const op of await idb.all<QueueOp>("queue")) {
    if (op.status === "failed") await idb.put("queue", { ...op, status: "pending", tries: 0 });
  }
  for (const p of await idb.all<QueuedPhoto>("photos")) {
    if (p.status === "failed") await idb.put("photos", { ...p, status: "pending", tries: 0 });
  }
  await recount();
  void syncNow();
};

export const discardItem = async (store: "queue" | "photos", key: string) => {
  await idb.del(store, key);
  await recount();
  emitData();
};

// --------------------------------------------------------------------------
// the sync loop
// --------------------------------------------------------------------------

let running: Promise<void> | null = null;

export const syncNow = (): Promise<void> => {
  if (running) return running;
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    setState({ online: false });
    return Promise.resolve();
  }
  running = (async () => {
    setState({ syncing: true, lastError: null });
    let offline = false;
    let busy = false; // server rate limit / expired login: pause, keep "online"
    let needLogin = false;

    try {
      // 1) records, oldest first (a farmer must exist before his intake)
      for (const op of await idb.all<QueueOp>("queue")) {
        if (op.status !== "pending") continue;
        try {
          await apiFetch(op.path, { method: op.method, body: JSON.stringify(op.body) });
          await idb.del("queue", op.key);
        } catch (err) {
          if (err instanceof OfflineError) {
            offline = true;
            busy = err instanceof RetryLaterError || err instanceof AuthError;
            needLogin = err instanceof AuthError;
            break;
          }
          const tries = op.tries + 1;
          const message = err instanceof ServerError ? err.message : String(err);
          await idb.put("queue", {
            ...op,
            tries,
            error: message,
            status: tries >= MAX_TRIES ? "failed" : "pending",
          });
          setState({ lastError: `${op.label}: ${message}` });
        }
        await recount();
      }

      // 2) pictures
      if (!offline) {
        for (const p of await idb.all<QueuedPhoto>("photos")) {
          if (p.status !== "pending") continue;
          const form = new FormData();
          form.append("file", p.blob, `${p.id}.jpg`);
          form.append("id", p.id);
          form.append("entityType", p.entityType);
          if (p.entityId) form.append("entityId", p.entityId);
          if (p.stageId) form.append("stageId", p.stageId);
          if (p.caption) form.append("caption", p.caption);
          form.append("takenAt", p.takenAt);
          try {
            await apiFetch("/mill-photos", { method: "POST", body: form });
            await idb.del("photos", p.id);
          } catch (err) {
            if (err instanceof OfflineError) {
              offline = true;
              busy = err instanceof RetryLaterError || err instanceof AuthError;
              needLogin = err instanceof AuthError;
              break;
            }
            const tries = p.tries + 1;
            const message = err instanceof ServerError ? err.message : String(err);
            await idb.put("photos", {
              ...p,
              tries,
              error: message,
              status: tries >= MAX_TRIES ? "failed" : "pending",
            });
            setState({ lastError: `Picture: ${message}` });
          }
          await recount();
        }
      }

      // 3) fresh lists for next time we are offline
      if (!offline) {
        await refreshCache().catch((e) => {
          if (e instanceof AuthError) needLogin = true;
          else if (e instanceof OfflineError) offline = true;
        });
        if (!offline) setState({ lastSyncAt: Date.now() });
      }
    } finally {
      setState({ syncing: false, needLogin, online: (!offline || busy) && navigator.onLine });
      await recount();
      emitData();
      running = null;
    }
  })();
  return running;
};

let started = false;

/** call once (in the mill layout) */
export const startAutoSync = () => {
  if (started || typeof window === "undefined") return;
  started = true;

  setState({ online: navigator.onLine });
  void askPersistentStorage();
  void recount();

  window.addEventListener("online", () => {
    setState({ online: true });
    void syncNow();
  });
  window.addEventListener("offline", () => setState({ online: false }));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void syncNow();
  });

  // weak network: keep trying every 30 s while something is waiting
  setInterval(() => {
    if (state.pendingRecords || state.pendingPhotos) void syncNow();
  }, 30_000);

  void syncNow();
};
