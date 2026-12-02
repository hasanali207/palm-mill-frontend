"use client";

import { getDashboardPath, normalizeRole } from "@/lib/route";
import { useLang } from "@/lib/mill/i18n";
import { queueRecord } from "@/lib/mill/sync";
import { selectCurrentUser } from "@/Redux/Features/Auth/authSlice";
import { useAppSelector } from "@/Redux/hook";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

/* ==========================================================================
   Mill pages use the same design system as the rest of the dashboard
   (ui-card, ui-input, ui-btn, ui-form-grid = 4 inputs per row …).
   Layout of every page:  create form on top  →  list below.
   ========================================================================== */

/** "/owner", "/clerk" … — links inside mill pages stay in the user's own area */
export const useBase = () => {
  const user = useAppSelector(selectCurrentUser);
  return getDashboardPath(user?.role);
};

export const useRole = () => normalizeRole(useAppSelector(selectCurrentUser)?.role);

/** a top card with a title — usually the create form */
export const Section = ({
  title,
  subtitle,
  action,
  children,
  className = "",
  bodyClass = "p-5",
}: {
  title?: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClass?: string;
}) => (
  <section className={`ui-card ${className}`}>
    {(title || action) && (
      <div className="ui-card-header">
        <div className="min-w-0">
          {title && <h2 className="ui-card-title">{title}</h2>}
          {subtitle && <p className="ui-card-subtitle">{subtitle}</p>}
        </div>
        {action && <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div>}
      </div>
    )}
    <div className={bodyClass}>{children}</div>
  </section>
);

/** 4 inputs per row on wide screens, 2 on tablets, 1 on phones */
export const FormGrid = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <div className={`ui-form-grid ${className}`}>{children}</div>
);

export const Field = ({
  label,
  required,
  hint,
  span,
  children,
}: {
  label: ReactNode;
  required?: boolean;
  hint?: ReactNode;
  /** how many of the 4 columns it takes */
  span?: 2 | 3 | 4;
  children: ReactNode;
}) => (
  <div className={span === 4 ? "sm:col-span-2 xl:col-span-4" : span === 3 ? "sm:col-span-2 xl:col-span-3" : span === 2 ? "sm:col-span-2" : ""}>
    <label className={`ui-label ${required ? "ui-label-required" : ""}`}>{label}</label>
    {children}
    {hint && <p className="ui-hint">{hint}</p>}
  </div>
);

export const Input = ({ className = "", ...p }: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={`ui-input ${className}`} />;

export const Select = ({ className = "", ...p }: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={`ui-input ${className}`} />;

export const TextArea = ({ className = "", ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) => (
  <textarea rows={2} {...p} className={`ui-input !min-h-11 ${className}`} />
);

type Variant = "primary" | "secondary" | "ghost" | "danger" | "danger-soft" | "soft" | "accent";

export const btn = (variant: Variant = "primary", size?: "sm" | "lg") => `ui-btn ui-btn-${variant} ${size ? `ui-btn-${size}` : ""}`;

export const Btn = ({
  variant = "primary",
  size,
  className = "",
  ...p
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "lg" }) => (
  <button type="button" {...p} className={`${btn(variant, size)} ${className}`} />
);

export type Tone = "success" | "warning" | "danger" | "info" | "neutral" | "brand";

export const Badge = ({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) => (
  <span className={`ui-badge ui-badge-${tone}`}>{children}</span>
);

export const Notice = ({ tone = "warning", children }: { tone?: "warning" | "danger" | "success" | "info"; children: ReactNode }) => {
  const c = {
    warning: "border-amber-200 bg-amber-50 text-amber-900",
    danger: "border-rose-200 bg-rose-50 text-rose-800",
    success: "border-emerald-200 bg-emerald-50 text-emerald-800",
    info: "border-sky-200 bg-sky-50 text-sky-800",
  }[tone];
  return <div className={`rounded-lg border px-4 py-3 text-sm ${c}`}>{children}</div>;
};

export const Empty = ({ children }: { children: ReactNode }) => <div className="ui-empty px-5 py-12 text-center text-sm text-slate-500">{children}</div>;

export const Spinner = () => (
  <div className="flex min-h-40 items-center justify-center">
    <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-brand-600" />
  </div>
);

/** live result line under a form (net, accepted, FCFA …) */
export const Summary = ({ items }: { items: { label: ReactNode; value: ReactNode; tone?: "default" | "good" | "bad" }[] }) => (
  <div className="mt-4 grid gap-3 rounded-lg bg-slate-50 p-3 text-sm sm:grid-cols-2 xl:grid-cols-4">
    {items.map((it, i) => (
      <div key={i}>
        <div className="text-xs text-slate-500">{it.label}</div>
        <div className={`text-lg font-bold ${it.tone === "good" ? "text-emerald-700" : it.tone === "bad" ? "text-rose-600" : "text-slate-900"}`}>{it.value}</div>
      </div>
    ))}
  </div>
);

export const FormActions = ({ children, left }: { children: ReactNode; left?: ReactNode }) => (
  <div className="ui-form-actions">
    <div className="text-sm text-slate-500">{left}</div>
    <div className="flex flex-col-reverse gap-2 sm:flex-row">{children}</div>
  </div>
);

/** table with header row; pass <tr> rows */
export const Table = ({ head, children, minWidth = 760 }: { head: ReactNode[]; children: ReactNode; minWidth?: number }) => (
  <div className="overflow-x-auto">
    <table className="w-full text-left text-sm" style={{ minWidth }}>
      <thead className="bg-slate-50 text-xs uppercase text-slate-500">
        <tr>
          {head.map((h, i) => (
            <th key={i} className="px-4 py-3 font-semibold whitespace-nowrap">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">{children}</tbody>
    </table>
  </div>
);

export const Td = ({ children, className = "" }: { children?: ReactNode; className?: string }) => <td className={`px-4 py-3 align-top ${className}`}>{children}</td>;

export const Pager = ({
  page,
  limit,
  total,
  onPage,
}: {
  page: number;
  limit: number;
  total: number;
  onPage: (p: number) => void;
}) => {
  const { t } = useLang();
  const pages = Math.max(1, Math.ceil(total / limit));
  return (
    <div className="flex flex-col gap-3 border-t border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-slate-500">
        {total === 0 ? 0 : (page - 1) * limit + 1}–{Math.min(page * limit, total)} / {total}
      </p>
      <div className="flex items-center gap-2">
        <Btn variant="secondary" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          {t("Previous", "Précédent")}
        </Btn>
        <span className="px-2 text-sm text-slate-600">
          {page} / {pages}
        </span>
        <Btn variant="secondary" size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          {t("Next", "Suivant")}
        </Btn>
      </div>
    </div>
  );
};

/** simple modal (same look as the users page) */
export const Modal = ({ title, onClose, children, wide }: { title: ReactNode; onClose: () => void; children: ReactNode; wide?: boolean }) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-[2px]"
    onMouseDown={(e) => e.target === e.currentTarget && onClose()}
  >
    <div role="dialog" aria-modal="true" className={`my-auto w-full ${wide ? "max-w-4xl" : "max-w-2xl"} rounded-2xl bg-white shadow-2xl`}>
      <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
        <h2 className="text-lg font-bold text-slate-900">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg px-3 py-1 text-xl text-slate-500 hover:bg-slate-100">
          ×
        </button>
      </div>
      <div className="max-h-[75vh] overflow-y-auto p-6">{children}</div>
    </div>
  </div>
);

/** FR | EN — saved on the phone and on the user's profile */
export const LangSwitch = () => {
  const { lang, setLang } = useLang();
  return (
    <div className="flex overflow-hidden rounded-full bg-white text-xs font-bold ring-1 ring-slate-300">
      {(["FR", "EN"] as const).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => {
            setLang(l);
            void queueRecord({ method: "PATCH", path: "/user/profile/me", body: { preferredLocale: l }, label: `Language ${l}` });
          }}
          className={`px-2.5 py-1.5 ${lang === l ? "bg-primary text-white" : "text-slate-600"}`}
        >
          {l}
        </button>
      ))}
    </div>
  );
};

export const Page = ({ children }: { children: ReactNode }) => <div className="ui-page space-y-6">{children}</div>;
