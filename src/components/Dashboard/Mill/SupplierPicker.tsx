"use client";

import { useMillCache } from "@/lib/mill/hooks";
import { useLang } from "@/lib/mill/i18n";
import type { Farmer } from "@/lib/mill/types";
import { useMemo, useState } from "react";

/** Type a name / phone → pick. Works offline (suppliers kept on the phone). */
export default function SupplierPicker({ value, onChange }: { value: string; onChange: (id: string, farmer?: Farmer) => void }) {
  const cache = useMillCache();
  const { t } = useLang();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);

  const selected = cache?.farmers.find((f) => f.id === value);

  const matches = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = cache?.farmers || [];
    return (s ? list.filter((f) => f.name.toLowerCase().includes(s) || f.phone.includes(s) || f.farmerNumber?.toLowerCase().includes(s)) : list).slice(0, 8);
  }, [cache, q]);

  if (selected) {
    return (
      <div className="flex min-h-11 items-center justify-between gap-2 rounded-lg border border-brand-200 bg-brand-50 px-3 py-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-slate-900">{selected.name}</div>
          <div className="truncate text-xs text-slate-500">
            {selected.phone}
            {selected._pending ? ` · ${t("on phone", "sur téléphone")}` : ""}
          </div>
        </div>
        <button type="button" className="shrink-0 text-xs font-semibold text-brand-700" onClick={() => onChange("")}>
          {t("Change", "Changer")}
        </button>
      </div>
    );
  }

  return (
    <div className="relative">
      <input
        className="ui-input"
        placeholder={t("Name or phone…", "Nom ou téléphone…")}
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
      />
      {open && matches.length > 0 && (
        <ul className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
          {matches.map((f) => (
            <li key={f.id}>
              <button
                type="button"
                className="w-full px-3 py-2 text-left text-sm hover:bg-slate-50"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onChange(f.id, f);
                  setQ("");
                  setOpen(false);
                }}
              >
                <span className="font-semibold">{f.name}</span> <span className="text-slate-500">{f.phone}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
