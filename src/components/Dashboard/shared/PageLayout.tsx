"use client";

import type { LucideIcon } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

/* ==========================================================================
   Shared page layout — use on every dashboard page:

   <div className="ui-page">
     <PageBanner eyebrow="..." title="..." description="..." actions={...} />
     <PageWorkspace aside={<StatTile ... />}>
       ...forms, filters, tables...
     </PageWorkspace>
   </div>
   ========================================================================== */

export function PageBanner({
  eyebrow,
  title,
  description,
  icon: Icon,
  actions,
  children,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  icon?: LucideIcon;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="ui-banner">
      <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          {Icon && (
            <span className="hidden h-14 w-14 shrink-0 place-items-center rounded-xl bg-white/[0.07] text-gold-300 ring-1 ring-white/10 sm:grid">
              <Icon className="h-7 w-7" aria-hidden="true" />
            </span>
          )}
          <div className="min-w-0">
            {eyebrow && <span className="ui-banner-eyebrow">{eyebrow}</span>}
            <h1 className="ui-banner-title">{title}</h1>
            {description && <p className="ui-banner-desc">{description}</p>}
          </div>
        </div>
        {actions && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {actions}
          </div>
        )}
      </div>
      {children && <div className="mt-5">{children}</div>}
    </section>
  );
}

export function PageWorkspace({
  aside,
  asideTitle = "Overview",
  children,
}: {
  aside?: ReactNode;
  asideTitle?: string;
  children: ReactNode;
}) {
  if (!aside) return <div className="ui-main">{children}</div>;

  return (
    <div className="ui-workspace">
      {/* on small screens the summary shows first, on xl it moves to the right rail */}
      <aside className="ui-aside order-first xl:order-last">
        <p className="ui-aside-title">{asideTitle}</p>
        {aside}
      </aside>
      <div className="ui-main">{children}</div>
    </div>
  );
}

export type StatTone =
  | "brand"
  | "emerald"
  | "rose"
  | "amber"
  | "sky"
  | "violet"
  | "slate";

const TONE: Record<StatTone, { color: string; chip: string; value: string }> = {
  brand: { color: "#3b673d", chip: "bg-brand-50 text-brand-700 ring-brand-100", value: "text-slate-900" },
  emerald: { color: "#4f8a4b", chip: "bg-emerald-50 text-emerald-700 ring-emerald-100", value: "text-emerald-700" },
  rose: { color: "#c4553f", chip: "bg-rose-50 text-rose-700 ring-rose-100", value: "text-rose-600" },
  amber: { color: "#d9963f", chip: "bg-amber-50 text-amber-700 ring-amber-100", value: "text-amber-600" },
  sky: { color: "#4a8399", chip: "bg-sky-50 text-sky-700 ring-sky-100", value: "text-sky-700" },
  violet: { color: "#7d6590", chip: "bg-violet-50 text-violet-700 ring-violet-100", value: "text-violet-700" },
  slate: { color: "#a89e91", chip: "bg-slate-100 text-slate-600 ring-slate-200", value: "text-slate-900" },
};

export function StatTile({
  label,
  value,
  hint,
  icon: Icon,
  tone = "brand",
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: LucideIcon;
  tone?: StatTone;
}) {
  const t = TONE[tone];
  const longText = typeof value === "string" && value.length > 12;
  return (
    <div
      className="ui-stat"
      style={{ "--stat-color": t.color } as CSSProperties}
    >
      {Icon && (
        <span
          className={`grid h-11 w-11 shrink-0 place-items-center rounded-lg ring-1 ${t.chip}`}
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-medium text-slate-500">
          {label}
        </p>
        <p
          className={`mt-0.5 leading-tight font-bold tracking-tight tabular-nums ${
            longText ? "text-lg break-words" : "truncate text-2xl"
          } ${t.value}`}
        >
          {value}
        </p>
        {hint && (
          <p className="mt-0.5 truncate text-xs text-slate-400">{hint}</p>
        )}
      </div>
    </div>
  );
}

/** Card section header used above forms and tables */
export function SectionHeader({
  title,
  description,
  icon: Icon,
  actions,
}: {
  title: ReactNode;
  description?: ReactNode;
  icon?: LucideIcon;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        {Icon && (
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
        )}
        <div>
          <h2 className="text-base font-semibold tracking-tight text-slate-900">
            {title}
          </h2>
          {description && (
            <p className="mt-0.5 text-sm text-slate-500">{description}</p>
          )}
        </div>
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
