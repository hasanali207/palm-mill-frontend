"use client";

import { useEffect, useState } from "react";
import { MILL_TIMEZONE } from "./config";

/* ==========================================================================
   French / English.
   Texts are written in place as t("English", "Français") — nothing to look up,
   nothing to forget. The language is kept per user (server: preferredLocale)
   and on the phone, so it also works offline.
   ========================================================================== */

export type Lang = "EN" | "FR";

const KEY = "mill-lang";
let current: Lang = "FR";
const listeners = new Set<(l: Lang) => void>();

const read = (): Lang => {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "EN" || v === "FR") return v;
  } catch {
    /* private mode */
  }
  return "FR";
};

export const getLang = () => current;

export const setLang = (l: Lang) => {
  current = l;
  try {
    localStorage.setItem(KEY, l);
    document.documentElement.lang = l.toLowerCase();
  } catch {
    /* ignore */
  }
  listeners.forEach((fn) => fn(l));
};

/** use the server value only if the user never chose on this phone */
export const adoptServerLang = (l?: string | null) => {
  if (l !== "EN" && l !== "FR") return;
  try {
    if (!localStorage.getItem(KEY)) setLang(l);
  } catch {
    /* ignore */
  }
};

export const useLang = () => {
  // same first render on server and phone (FR), real value right after
  const [lang, setL] = useState<Lang>("FR");
  useEffect(() => {
    current = read();
    setL(current);
    listeners.add(setL);
    return () => {
      listeners.delete(setL);
    };
  }, []);
  const t = (en: string, fr: string) => (lang === "FR" ? fr : en);
  return { lang, t, setLang };
};

// --------------------------------------------------------------- formatting

const locale = (l: Lang) => (l === "FR" ? "fr-FR" : "en-GB");
const clean = (s: string) => s.replace(/ | /g, " ");

export const num = (v: unknown, lang: Lang, digits = 1) =>
  clean(Number(v || 0).toLocaleString(locale(lang), { maximumFractionDigits: digits }));

export const kgL = (v: unknown, lang: Lang) => `${num(v, lang)} kg`;

export const litresL = (v: unknown, lang: Lang) => `${num(v, lang)} L`;

/** 12 500 FCFA — currency comes from settings (XAF by default) */
export const fcfa = (v: unknown, lang: Lang, currency = "XAF") => {
  const n = Math.round(Number(v || 0));
  const s = clean(n.toLocaleString(locale(lang)));
  return currency === "XAF" ? `${s} FCFA` : `${s} ${currency}`;
};

export const pctL = (v: number | null | undefined, lang: Lang) =>
  v === null || v === undefined ? "—" : `${num(v, lang, 2)} %`;

export const dateL = (iso: string | null | undefined, lang: Lang) =>
  iso
    ? new Date(iso).toLocaleDateString(locale(lang), { timeZone: MILL_TIMEZONE, day: "2-digit", month: "short", year: "numeric" })
    : "";

export const timeL = (iso: string | null | undefined, lang: Lang) =>
  iso ? new Date(iso).toLocaleTimeString(locale(lang), { timeZone: MILL_TIMEZONE, hour: "2-digit", minute: "2-digit" }) : "";

export const dateTimeL = (iso: string | null | undefined, lang: Lang) =>
  iso ? `${dateL(iso, lang)} ${timeL(iso, lang)}` : "";

/** names that exist in both languages (stages, grades) */
export const nameL = (x: { nameEn: string; nameFr: string } | null | undefined, lang: Lang) =>
  x ? (lang === "FR" ? x.nameFr || x.nameEn : x.nameEn) : "";
