"use client";

import { useCallback, useEffect, useState } from "react";
import { apiGet, OfflineError } from "./api";
import { getCache, getSyncState, subscribeData, subscribeSync, type SyncState } from "./sync";
import type { Bootstrap } from "./types";

export const useSyncState = (): SyncState => {
  const [s, setS] = useState<SyncState>(getSyncState());
  useEffect(() => subscribeSync(setS), []);
  return s;
};

/** offline lists (farmers, storage areas, machines …) — updates itself after each sync */
export const useMillCache = () => {
  const [cache, setCache] = useState<Bootstrap | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => getCache().then((c) => alive && setCache(c));
    load();
    const off = subscribeData(load);
    return () => {
      alive = false;
      off();
    };
  }, []);
  return cache;
};

/** online-only data (reports, details). Shows the last copy if the network drops. */
export const useServerData = <T,>(path: string | null) => {
  const [data, setData] = useState<T | null>(null);
  const [meta, setMeta] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [loading, setLoading] = useState(!!path);

  const load = useCallback(async () => {
    if (!path) return;
    setLoading(true);
    const cacheKey = `mill-cache:${path}`;
    try {
      const res = await apiGet<T>(path);
      setData(res.data);
      setMeta(res.meta || null);
      setError(null);
      setOffline(false);
      try {
        sessionStorage.setItem(cacheKey, JSON.stringify({ data: res.data, meta: res.meta }));
      } catch {
        /* too big, fine */
      }
    } catch (e) {
      if (e instanceof OfflineError) {
        setOffline(true);
        try {
          const saved = sessionStorage.getItem(cacheKey);
          if (saved) {
            const j = JSON.parse(saved);
            setData(j.data);
            setMeta(j.meta);
          }
        } catch {
          /* nothing saved */
        }
      } else {
        setError((e as Error).message);
      }
    } finally {
      setLoading(false);
    }
  }, [path]);

  useEffect(() => {
    void load();
  }, [load]);

  // reload after the phone finished sending its records
  useEffect(() => subscribeData(() => void load()), [load]);

  return { data, meta, error, offline, loading, reload: load };
};

/** "YYYY-MM-DD" for today in mill time (Cameroon) */
export const todayMill = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Douala" }).format(new Date());

export const fmtTime = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleTimeString("en-GB", { timeZone: "Africa/Douala", hour: "2-digit", minute: "2-digit" })
    : "";

export const fmtDate = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString("en-GB", { timeZone: "Africa/Douala", day: "2-digit", month: "short", year: "numeric" })
    : "";
