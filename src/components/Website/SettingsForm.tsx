"use client";

import api from "@/lib/axios";
import { Building2, Globe, Loader2, MapPin, Palette, Phone, Save, Search, Share2 } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { ImagePicker } from "./MediaLibrary";
import { errorMessage, mediaSrc, type Settings } from "./shared";

/* ==========================================================================
   Brand & contact  /  SEO — same data (WebsiteSetting), two tabs.
   Only the fields of the open tab are sent, so tabs never overwrite each other.
   ========================================================================== */

const BRAND_FIELDS = [
  "siteName",
  "tagline",
  "logoUrl",
  "logoDarkUrl",
  "faviconUrl",
  "primaryColor",
  "secondaryColor",
  "email",
  "phone",
  "whatsapp",
  "address",
  "businessHours",
  "mapEmbedUrl",
  "socialLinks",
] as const;

const SEO_FIELDS = [
  "metaTitle",
  "metaDescription",
  "metaKeywords",
  "ogImageUrl",
  "googleAnalyticsId",
] as const;

// lucide no longer ships brand logos → small coloured letter badges
const SOCIALS: { key: string; label: string; mark: string; color: string; ph: string }[] = [
  { key: "facebook", label: "Facebook", mark: "f", color: "#1877f2", ph: "https://facebook.com/…" },
  { key: "instagram", label: "Instagram", mark: "IG", color: "#d62976", ph: "https://instagram.com/…" },
  { key: "linkedin", label: "LinkedIn", mark: "in", color: "#0a66c2", ph: "https://linkedin.com/company/…" },
  { key: "x", label: "X (Twitter)", mark: "X", color: "#111111", ph: "https://x.com/…" },
  { key: "youtube", label: "YouTube", mark: "YT", color: "#ff0000", ph: "https://youtube.com/@…" },
  { key: "tiktok", label: "TikTok", mark: "TT", color: "#111111", ph: "https://tiktok.com/@…" },
];

function Card({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: typeof Globe;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="ui-card p-5 sm:p-6">
      <div className="mb-5 flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
          <Icon className="h-5 w-5" />
        </span>
        <div>
          <h3 className="text-base font-bold text-slate-900">{title}</h3>
          {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function F({
  label,
  hint,
  counter,
  wide,
  children,
}: {
  label: string;
  hint?: string;
  counter?: { value: number; max: number };
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={wide ? "sm:col-span-2" : ""}>
      <div className="flex items-baseline justify-between">
        <label className="ui-label">{label}</label>
        {counter && (
          <span
            className={`text-[11px] tabular-nums ${
              counter.value > counter.max ? "font-semibold text-rose-600" : "text-slate-400"
            }`}
          >
            {counter.value}/{counter.max}
          </span>
        )}
      </div>
      {children}
      {hint && <p className="ui-hint">{hint}</p>}
    </div>
  );
}

export function SettingsForm({ mode, onSaved }: { mode: "brand" | "seo"; onSaved?: (s: Settings) => void }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<Settings>({});
  const [form, setForm] = useState<Settings>({});

  useEffect(() => {
    api
      .get("/api/v1/website/settings")
      .then((res) => {
        setSaved(res.data.data);
        setForm(res.data.data);
      })
      .catch((e) => toast.error(errorMessage(e, "Could not load settings")))
      .finally(() => setLoading(false));
  }, []);

  const fields = mode === "brand" ? BRAND_FIELDS : SEO_FIELDS;

  const dirty = useMemo(
    () => fields.some((f) => JSON.stringify(form[f] ?? null) !== JSON.stringify(saved[f] ?? null)),
    [form, saved, fields],
  );

  const set = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const setSocial = (key: string, value: string) =>
    setForm((f) => ({ ...f, socialLinks: { ...(f.socialLinks ?? {}), [key]: value } }));

  const save = async () => {
    setSaving(true);
    try {
      const body: Record<string, unknown> = {};
      for (const f of fields) body[f] = form[f] ?? null;
      if (body.socialLinks && typeof body.socialLinks === "object") {
        body.socialLinks = Object.fromEntries(
          Object.entries(body.socialLinks as Record<string, string>).filter(([, v]) => v?.trim()),
        );
      }
      const res = await api.patch("/api/v1/website/settings", body);
      setSaved(res.data.data);
      setForm(res.data.data);
      onSaved?.(res.data.data);
      toast.success("Saved — the website updates within a minute");
    } catch (error) {
      toast.error(errorMessage(error, "Could not save"));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="ui-card h-48 p-6">
            <div className="ui-skeleton h-full w-full" />
          </div>
        ))}
      </div>
    );
  }

  const saveBar = (
    <div className="sticky bottom-4 z-10 flex items-center justify-between gap-3 rounded-xl border border-border bg-white/95 px-4 py-3 shadow-(--shadow-pop) backdrop-blur">
      <span className="flex items-center gap-2 text-sm">
        <span className={`h-2 w-2 rounded-full ${dirty ? "bg-amber-500" : "bg-emerald-500"}`} />
        {dirty ? "You have unsaved changes" : "All changes saved"}
      </span>
      <div className="flex gap-2">
        {dirty && (
          <button type="button" onClick={() => setForm(saved)} className="ui-btn ui-btn-ghost ui-btn-sm">
            Discard
          </button>
        )}
        <button
          type="button"
          disabled={!dirty || saving}
          onClick={save}
          className="ui-btn ui-btn-primary ui-btn-sm"
        >
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          Save changes
        </button>
      </div>
    </div>
  );

  /* ------------------------------ SEO ------------------------------ */
  if (mode === "seo") {
    const title = form.metaTitle || form.siteName || "Gilbrice Blocks";
    const desc =
      form.metaDescription ||
      "Add a short description so Google shows something useful under your site name.";
    return (
      <div className="space-y-5">
        <Card icon={Search} title="Google search" description="How the home page appears in Google results.">
          {/* live preview */}
          <div className="mb-5 rounded-xl border border-border bg-white p-4">
            <p className="text-xs text-slate-500">Preview</p>
            <div className="mt-2 flex items-center gap-2">
              <span className="grid h-7 w-7 place-items-center overflow-hidden rounded-full bg-slate-100">
                {form.faviconUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={mediaSrc(form.faviconUrl)} alt="" className="h-4 w-4" />
                ) : (
                  <Globe className="h-3.5 w-3.5 text-slate-400" />
                )}
              </span>
              <div className="leading-tight">
                <p className="text-sm text-[#202124]">{form.siteName || "Gilbrice Blocks"}</p>
                <p className="text-xs text-[#4d5156]">gilbricelogistics.com</p>
              </div>
            </div>
            <p className="mt-2 line-clamp-1 text-xl text-[#1a0dab]">{title}</p>
            <p className="mt-1 line-clamp-2 text-sm text-[#4d5156]">{desc}</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <F
              label="Page title"
              counter={{ value: (form.metaTitle ?? "").length, max: 70 }}
              hint="Best under 60 characters."
              wide
            >
              <input
                value={form.metaTitle ?? ""}
                onChange={(e) => set("metaTitle", e.target.value)}
                placeholder="Concrete blocks in Douala | Gilbrice Blocks"
                className="ui-input"
              />
            </F>
            <F
              label="Description"
              counter={{ value: (form.metaDescription ?? "").length, max: 170 }}
              hint="1–2 sentences, 120–160 characters."
              wide
            >
              <textarea
                value={form.metaDescription ?? ""}
                onChange={(e) => set("metaDescription", e.target.value)}
                className="ui-input min-h-20"
                placeholder="Hollow and solid concrete blocks made in Douala…"
              />
            </F>
            <F
              label="Keywords"
              hint="Comma separated. Google mostly ignores these, other engines may use them."
              wide
            >
              <input
                value={form.metaKeywords ?? ""}
                onChange={(e) => set("metaKeywords", e.target.value)}
                placeholder="parpaings Douala, concrete blocks Cameroon, hourdis"
                className="ui-input"
              />
            </F>
          </div>
        </Card>

        <Card
          icon={Share2}
          title="Sharing & analytics"
          description="Picture shown on WhatsApp/Facebook when the link is shared."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <F label="Share picture" hint="1200×630 px works best.">
              <ImagePicker value={form.ogImageUrl} onChange={(v) => set("ogImageUrl", v)} />
            </F>
            <F label="Google Analytics ID" hint="Looks like G-XXXXXXXXXX. Leave empty to turn off.">
              <input
                value={form.googleAnalyticsId ?? ""}
                onChange={(e) => set("googleAnalyticsId", e.target.value)}
                placeholder="G-XXXXXXXXXX"
                className="ui-input font-mono"
              />
            </F>
          </div>
        </Card>
        {saveBar}
      </div>
    );
  }

  /* ----------------------------- BRAND ----------------------------- */
  return (
    <div className="space-y-5">
      <Card icon={Building2} title="Brand" description="Name, logos and colours used across the website.">
        <div className="grid gap-4 sm:grid-cols-2">
          <F label="Site name">
            <input
              value={form.siteName ?? ""}
              onChange={(e) => set("siteName", e.target.value)}
              placeholder="Gilbrice Blocks"
              className="ui-input"
            />
          </F>
          <F label="Tagline">
            <input
              value={form.tagline ?? ""}
              onChange={(e) => set("tagline", e.target.value)}
              placeholder="Quality concrete blocks in Douala"
              className="ui-input"
            />
          </F>
          <F label="Logo (light background)" hint="Header. PNG with transparent background.">
            <ImagePicker value={form.logoUrl} onChange={(v) => set("logoUrl", v)} />
          </F>
          <F label="Logo (dark background)" hint="Footer and dark sections.">
            <ImagePicker value={form.logoDarkUrl} onChange={(v) => set("logoDarkUrl", v)} />
          </F>
          <F label="Favicon" hint="Square, 64×64 or bigger (PNG/ICO).">
            <ImagePicker value={form.faviconUrl} onChange={(v) => set("faviconUrl", v)} compact />
          </F>
          <div className="grid grid-cols-2 gap-4">
            {(["primaryColor", "secondaryColor"] as const).map((k) => (
              <F key={k} label={k === "primaryColor" ? "Main colour" : "Second colour"}>
                <div className="flex items-center gap-2 rounded-lg border border-input bg-white p-1.5 pr-2">
                  <input
                    type="color"
                    value={form[k] || (k === "primaryColor" ? "#f26b1d" : "#1c1713")}
                    onChange={(e) => set(k, e.target.value)}
                    className="h-8 w-10 cursor-pointer rounded-md border-0 bg-transparent p-0"
                    aria-label={k}
                  />
                  <input
                    value={form[k] ?? ""}
                    onChange={(e) => set(k, e.target.value)}
                    placeholder={k === "primaryColor" ? "#f26b1d" : "#1c1713"}
                    className="w-full min-w-0 bg-transparent font-mono text-sm outline-none"
                  />
                </div>
              </F>
            ))}
          </div>
        </div>
      </Card>

      <Card
        icon={Phone}
        title="Contact details"
        description="Shown in the top bar, the quote section, the footer and the contact page."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <F label="Email">
            <input
              type="email"
              value={form.email ?? ""}
              onChange={(e) => set("email", e.target.value)}
              placeholder="blocks@gilbricelogisticgrp.com"
              className="ui-input"
            />
          </F>
          <F label="Phone">
            <input
              value={form.phone ?? ""}
              onChange={(e) => set("phone", e.target.value)}
              placeholder="+237 6XX XX XX XX"
              className="ui-input"
            />
          </F>
          <F label="WhatsApp">
            <input
              value={form.whatsapp ?? ""}
              onChange={(e) => set("whatsapp", e.target.value)}
              placeholder="+237 6XX XX XX XX"
              className="ui-input"
            />
          </F>
          <F label="Business hours">
            <input
              value={form.businessHours ?? ""}
              onChange={(e) => set("businessHours", e.target.value)}
              placeholder="Mon–Sat 7:00–18:00"
              className="ui-input"
            />
          </F>
          <F label="Address" wide>
            <input
              value={form.address ?? ""}
              onChange={(e) => set("address", e.target.value)}
              placeholder="Douala, Cameroon"
              className="ui-input"
            />
          </F>
        </div>
      </Card>

      <Card
        icon={MapPin}
        title="Map"
        description="Google Maps → Share → Embed a map → Copy HTML, then paste it here."
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <textarea
            value={form.mapEmbedUrl ?? ""}
            onChange={(e) => set("mapEmbedUrl", e.target.value)}
            placeholder={'<iframe src="https://www.google.com/maps/embed?pb=…"></iframe>'}
            className="ui-input min-h-40 font-mono text-xs"
          />
          <div className="grid min-h-40 place-items-center overflow-hidden rounded-xl border border-border bg-slate-50">
            {(() => {
              const src = form.mapEmbedUrl?.match(/src=["']([^"']+)["']/i)?.[1] ?? form.mapEmbedUrl ?? "";
              return /^https:\/\/(www\.)?google\.[a-z.]+\/maps\/embed\?/i.test(src) ? (
                <iframe src={src} title="Map preview" className="h-full min-h-40 w-full" loading="lazy" />
              ) : (
                <p className="px-6 text-center text-xs text-slate-400">The map preview appears here.</p>
              );
            })()}
          </div>
        </div>
      </Card>

      <Card icon={Palette} title="Social media" description="Leave empty to hide an icon.">
        <div className="grid gap-3 sm:grid-cols-2">
          {SOCIALS.map(({ key, label, mark, color, ph }) => (
            <div key={key} className="relative">
              <span
                className="pointer-events-none absolute top-1/2 left-2.5 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-md text-[10px] font-bold text-white"
                style={{ backgroundColor: color }}
                aria-hidden="true"
              >
                {mark}
              </span>
              <input
                value={form.socialLinks?.[key] ?? ""}
                onChange={(e) => setSocial(key, e.target.value)}
                placeholder={ph}
                aria-label={label}
                className="ui-input pl-11"
              />
            </div>
          ))}
        </div>
      </Card>

      {saveBar}
    </div>
  );
}
