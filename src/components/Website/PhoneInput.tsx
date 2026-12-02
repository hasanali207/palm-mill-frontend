"use client";

import { Check, ChevronDown, Search, X } from "lucide-react";
import {
  type CSSProperties,
  type KeyboardEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  COUNTRIES,
  PRIORITY_COUNTRIES,
  countryName,
  dialCodeOf,
} from "./countries";

/* ==========================================================================
   Phone input with a searchable country-code picker (all countries).

   The country list is rendered in a PORTAL (document.body) and positioned
   with `position: fixed` from the field's on-screen position, so parents
   with overflow-hidden / transform / animations can't clip or move it.
   Opens upward when there's no room below; bottom sheet on phones.

   onChange gives the full international number, e.g. "+237677123456"
   (a leading trunk "0" is dropped: Bangladesh 01861026837 → +8801861026837).
   ========================================================================== */

type Lang = "EN" | "FR";

/** Italy keeps its leading 0 after the country code */
const KEEPS_LEADING_ZERO = new Set(["IT", "SM", "VA"]);

const PANEL_HEIGHT = 340;
const MOBILE_BREAKPOINT = 640;

export const toE164 = (iso2: string, national: string) => {
  let digits = national.replace(/\D/g, "");
  if (!digits) return "";
  if (!KEEPS_LEADING_ZERO.has(iso2)) digits = digits.replace(/^0+/, "");
  return `+${dialCodeOf(iso2)}${digits}`;
};

function Flag({ iso2, size = "md" }: { iso2: string; size?: "md" | "lg" }) {
  const [failed, setFailed] = useState(false);
  const cls = size === "lg" ? "h-[18px] w-[26px]" : "h-4 w-6";

  if (failed) {
    return (
      <span
        className={`${cls} grid shrink-0 place-items-center rounded-[3px] bg-slate-200 text-[9px] font-bold text-slate-600`}
      >
        {iso2}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`https://flagcdn.com/w40/${iso2.toLowerCase()}.png`}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
      className={`${cls} shrink-0 rounded-[3px] object-cover shadow-[0_0_0_1px_rgb(0_0_0/0.08)]`}
    />
  );
}

export default function PhoneInput({
  defaultCountry = "CM",
  lang = "EN",
  placeholder,
  invalid,
  onChange,
  autoFocus,
}: {
  defaultCountry?: string;
  lang?: Lang;
  /** defaults to a local example for Cameroon, a generic label elsewhere */
  placeholder?: string;
  invalid?: boolean;
  onChange: (e164: string, info: { country: string; national: string }) => void;
  autoFocus?: boolean;
}) {
  const [country, setCountry] = useState(defaultCountry);
  const [national, setNational] = useState("");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlight, setHighlight] = useState(0);
  const [panelStyle, setPanelStyle] = useState<CSSProperties>({});
  const [isMobile, setIsMobile] = useState(false);
  const [mounted, setMounted] = useState(false);

  const fieldRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => setMounted(true), []);

  const t =
    lang === "FR"
      ? { search: "Rechercher un pays ou un code", none: "Aucun pays trouvé", title: "Indicatif du pays" }
      : { search: "Search country or code", none: "No country found", title: "Country code" };

  /* ---------- list (priority countries first, then A–Z, filtered) ---------- */
  const options = useMemo(() => {
    const all = COUNTRIES.map(([iso2, dial]) => ({
      iso2,
      dial,
      name: countryName(iso2, lang),
    }));
    const q = query.trim().toLowerCase().replace(/^\+/, "");
    const filtered = q
      ? all.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.iso2.toLowerCase() === q ||
            c.dial.startsWith(q),
        )
      : all;
    const prio = q
      ? []
      : PRIORITY_COUNTRIES.map((p) => filtered.find((c) => c.iso2 === p)!).filter(Boolean);
    const rest = filtered
      .filter((c) => q || !PRIORITY_COUNTRIES.includes(c.iso2))
      .sort((a, b) => a.name.localeCompare(b.name, lang === "FR" ? "fr" : "en"));
    return { list: [...prio, ...rest], prioCount: prio.length };
  }, [query, lang]);

  /* ---------- position the floating panel next to the field ---------- */
  const place = useCallback(() => {
    const field = fieldRef.current;
    if (!field) return;

    const mobile = window.innerWidth < MOBILE_BREAKPOINT;
    setIsMobile(mobile);
    if (mobile) return; // bottom sheet, no measuring needed

    const r = field.getBoundingClientRect();
    const width = Math.max(r.width, 320);
    const spaceBelow = window.innerHeight - r.bottom;
    const openUp = spaceBelow < PANEL_HEIGHT + 12 && r.top > spaceBelow;
    // keep it inside the viewport horizontally
    const left = Math.min(Math.max(8, r.left), window.innerWidth - width - 8);

    setPanelStyle({
      position: "fixed",
      left,
      width,
      ...(openUp
        ? { bottom: window.innerHeight - r.top + 6 }
        : { top: r.bottom + 6 }),
    });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true); // any scrolling parent
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, place]);

  /* ---------- open / close ---------- */
  useEffect(() => {
    if (!open) return;
    setQuery("");
    setHighlight(0);
    const id = setTimeout(() => searchRef.current?.focus(), 0);

    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (fieldRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => {
      clearTimeout(id);
      document.removeEventListener("mousedown", onDown);
    };
  }, [open]);

  // keep the highlighted row in view while using the arrow keys
  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${highlight}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [highlight]);

  const emit = (iso2: string, value: string) =>
    onChange(toE164(iso2, value), { country: iso2, national: value });

  const pick = (iso2: string) => {
    setCountry(iso2);
    setOpen(false);
    emit(iso2, national);
    setTimeout(() => phoneRef.current?.focus(), 0);
  };

  const onSearchKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlight((h) => Math.min(h + 1, options.list.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlight((h) => Math.max(h - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const c = options.list[highlight];
      if (c) pick(c.iso2);
    } else if (e.key === "Escape") {
      e.stopPropagation(); // don't close a surrounding modal
      setOpen(false);
    }
  };

  /** someone pasted "+880 1861…" → switch the country automatically */
  const onPhoneChange = (raw: string) => {
    const trimmed = raw.trim();
    if (trimmed.startsWith("+") || trimmed.startsWith("00")) {
      const digits = trimmed.replace(/\D/g, "").replace(/^00/, "");
      const match = [...COUNTRIES]
        .sort((a, b) => b[1].length - a[1].length)
        .find(([, dial]) => digits.startsWith(dial));
      if (match) {
        // prefer the country already selected if it shares the code (e.g. +1)
        const iso2 = dialCodeOf(country) === match[1] ? country : match[0];
        const rest = digits.slice(match[1].length);
        setCountry(iso2);
        setNational(rest);
        emit(iso2, rest);
        return;
      }
    }
    const cleaned = raw.replace(/[^\d\s-]/g, "");
    setNational(cleaned);
    emit(country, cleaned);
  };

  const dial = dialCodeOf(country);
  const hint =
    placeholder ??
    (country === "CM" ? "6XX XX XX XX" : lang === "FR" ? "Numéro de téléphone" : "Phone number");

  /* ---------- floating panel ---------- */
  const panel = (
    <div
      ref={panelRef}
      style={isMobile ? undefined : panelStyle}
      className={
        isMobile
          ? "fixed inset-x-0 bottom-0 z-[80] flex max-h-[75vh] flex-col overflow-hidden rounded-t-2xl bg-white shadow-(--shadow-pop)"
          : "z-[80] flex flex-col overflow-hidden rounded-xl border border-border bg-white shadow-(--shadow-pop)"
      }
    >
      {isMobile && (
        <div className="flex items-center justify-between px-4 pt-3">
          <span className="mx-auto h-1 w-10 rounded-full bg-slate-200" />
        </div>
      )}
      {isMobile && (
        <div className="flex items-center justify-between px-4 pt-2 pb-1">
          <p className="text-base font-bold text-slate-900">{t.title}</p>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="relative border-b border-border p-2.5">
        <Search className="pointer-events-none absolute top-1/2 left-5.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          ref={searchRef}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setHighlight(0);
          }}
          onKeyDown={onSearchKey}
          placeholder={t.search}
          className="ui-input ui-input-sm pl-9"
          aria-label={t.search}
        />
      </div>

      <ul
        ref={listRef}
        role="listbox"
        className={`overflow-y-auto overscroll-contain py-1 ${isMobile ? "flex-1" : "max-h-[280px]"}`}
      >
        {options.list.length === 0 && (
          <li className="px-4 py-8 text-center text-sm text-slate-400">{t.none}</li>
        )}
        {options.list.map((c, i) => (
          <li key={c.iso2}>
            {i === options.prioCount && options.prioCount > 0 && (
              <div className="mx-3 my-1 h-px bg-border" />
            )}
            <button
              type="button"
              role="option"
              aria-selected={c.iso2 === country}
              data-index={i}
              onMouseEnter={() => setHighlight(i)}
              onClick={() => pick(c.iso2)}
              className={`flex w-full items-center gap-3 px-3.5 py-2.5 text-left text-sm transition-colors ${
                i === highlight ? "bg-primary-soft" : ""
              }`}
            >
              <Flag iso2={c.iso2} />
              <span
                className={`min-w-0 flex-1 truncate ${
                  c.iso2 === country ? "font-semibold text-slate-900" : "text-slate-700"
                }`}
              >
                {c.name}
              </span>
              <span className="text-slate-400 tabular-nums">+{c.dial}</span>
              <Check
                className={`h-4 w-4 text-primary ${c.iso2 === country ? "opacity-100" : "opacity-0"}`}
              />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <>
      <div
        ref={fieldRef}
        className={`group flex min-h-12 items-stretch rounded-xl border bg-white transition-[border-color,box-shadow] focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary/15 ${
          invalid
            ? "border-rose-400"
            : open
              ? "border-primary ring-[3px] ring-primary/15"
              : "border-input hover:border-slate-400/70"
        }`}
      >
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={`${t.title}: ${countryName(country, lang)} +${dial}`}
          className="flex shrink-0 items-center gap-2 rounded-l-xl pr-2.5 pl-3 text-sm text-slate-800 transition-colors hover:bg-slate-50"
        >
          <Flag iso2={country} size="lg" />
          <ChevronDown
            className={`h-3.5 w-3.5 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`}
          />
        </button>

        <span className="my-2.5 w-px bg-border" />

        <span className="flex items-center pl-3 text-sm font-semibold text-slate-700 tabular-nums select-none">
          +{dial}
        </span>

        <input
          ref={phoneRef}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          autoFocus={autoFocus}
          value={national}
          onChange={(e) => onPhoneChange(e.target.value)}
          placeholder={hint}
          aria-invalid={invalid}
          className="min-w-0 flex-1 rounded-r-xl bg-transparent px-2.5 text-sm text-slate-900 outline-none placeholder:text-slate-400"
        />
      </div>

      {open &&
        mounted &&
        createPortal(
          <>
            {isMobile && (
              <div
                className="fixed inset-0 z-[79] bg-slate-950/40"
                onClick={() => setOpen(false)}
              />
            )}
            {panel}
          </>,
          document.body,
        )}
    </>
  );
}
