"use client";

import api from "@/lib/axios";
import { ArrowDown, ArrowUp, Eye, EyeOff, Loader2, Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { ImagePicker } from "./MediaLibrary";
import {
  errorMessage,
  type ItemField,
  type Locale,
  PAGE_LABEL,
  type SectionContent,
  type SectionDefinition,
  type SectionField,
  type SectionItem,
  type SectionSummary,
} from "./shared";

const FIELD_ORDER: SectionField[] = [
  "eyebrow",
  "title",
  "subtitle",
  "body",
  "imageUrl",
  "buttonText",
  "buttonUrl",
];

const LIMIT: Record<SectionField, number> = {
  eyebrow: 160,
  title: 200,
  subtitle: 500,
  body: 5000,
  imageUrl: 1000,
  buttonText: 160,
  buttonUrl: 1000,
};

type Definitions = { icons: string[]; sections: SectionDefinition[] };

export function SectionsEditor() {
  const [defs, setDefs] = useState<Definitions | null>(null);
  const [locale, setLocale] = useState<Locale>("EN");
  const [list, setList] = useState<SectionSummary[]>([]);
  const [activeKey, setActiveKey] = useState("home.hero");
  const [loading, setLoading] = useState(true);

  const [draft, setDraft] = useState<SectionContent>({});
  const [savedContent, setSavedContent] = useState<SectionContent>({});
  const [busy, setBusy] = useState<string | null>(null);

  /* ---------- load ---------- */
  useEffect(() => {
    api
      .get("/api/v1/website/sections/definitions")
      .then((res) => setDefs(res.data.data))
      .catch((e) => toast.error(errorMessage(e, "Could not load sections")));
  }, []);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/api/v1/website/sections", { params: { locale } });
      setList(res.data.data);
    } catch (e) {
      toast.error(errorMessage(e, "Could not load sections"));
    } finally {
      setLoading(false);
    }
  }, [locale]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const active = list.find((s) => s.key === activeKey);
  const def = defs?.sections.find((d) => d.key === activeKey);

  // fill the editor when the section or language changes
  useEffect(() => {
    if (!active) return;
    setDraft(active.content);
    setSavedContent(active.content);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.key, active?.locale, active?.updatedAt]);

  const dirty = JSON.stringify(draft) !== JSON.stringify(savedContent);

  const confirmLeave = () => !dirty || window.confirm("You have unsaved changes. Leave without saving?");

  const grouped = useMemo(() => {
    const pages: SectionDefinition["page"][] = ["home", "about", "contact", "global"];
    return pages
      .map((p) => ({ page: p, items: list.filter((s) => s.page === p) }))
      .filter((g) => g.items.length);
  }, [list]);

  /* ---------- actions ---------- */
  const save = async () => {
    if (!def) return;
    setBusy("save");
    try {
      const body: Record<string, unknown> = {};
      for (const f of Object.keys(def.fields) as SectionField[]) body[f] = draft[f] ?? "";
      if (def.items) body.items = draft.items ?? [];
      await api.put(`/api/v1/website/sections/${def.key}`, body, { params: { locale } });
      await loadList();
      toast.success(`Saved (${locale}) — live within a minute`);
    } catch (e) {
      toast.error(errorMessage(e, "Could not save"));
    } finally {
      setBusy(null);
    }
  };

  const reset = async () => {
    if (!def || !window.confirm(`Go back to the default ${locale} text for “${def.label}”?`)) return;
    setBusy("reset");
    try {
      await api.post(`/api/v1/website/sections/${def.key}/reset`, null, { params: { locale } });
      await loadList();
      toast.success("Default text restored");
    } catch (e) {
      toast.error(errorMessage(e, "Could not reset"));
    } finally {
      setBusy(null);
    }
  };

  const toggleVisible = async () => {
    if (!active) return;
    setBusy("visible");
    try {
      await api.patch(`/api/v1/website/sections/${active.key}/visibility`, {
        isVisible: !active.isVisible,
      });
      await loadList();
      toast.success(active.isVisible ? "Hidden on the website" : "Visible on the website");
    } catch (e) {
      toast.error(errorMessage(e, "Could not change visibility"));
    } finally {
      setBusy(null);
    }
  };

  /* ---------- items helpers ---------- */
  const items = draft.items ?? [];
  const setItems = (next: SectionItem[]) => setDraft((d) => ({ ...d, items: next }));
  const moveItem = (i: number, dir: -1 | 1) => {
    const next = [...items];
    [next[i], next[i + dir]] = [next[i + dir], next[i]];
    setItems(next);
  };

  /* ======================================================================== */

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
      {/* -------- section list -------- */}
      <aside className="ui-card overflow-hidden lg:sticky lg:top-4">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <p className="text-sm font-bold text-slate-900">Sections</p>
          <div className="ui-tabs p-0.5" role="tablist" aria-label="Language">
            {(["EN", "FR"] as Locale[]).map((l) => (
              <button
                key={l}
                type="button"
                data-active={locale === l}
                onClick={() => confirmLeave() && setLocale(l)}
                className="ui-tab px-2.5 py-1 text-xs"
              >
                {l}
              </button>
            ))}
          </div>
        </div>
        <nav className="max-h-[70vh] overflow-y-auto p-2">
          {loading && !list.length
            ? Array.from({ length: 8 }).map((_, i) => <div key={i} className="ui-skeleton m-2 h-9" />)
            : grouped.map((g) => (
                <div key={g.page} className="mb-2">
                  <p className="px-2.5 pt-2 pb-1 text-[10.5px] font-semibold tracking-[0.12em] text-slate-400 uppercase">
                    {PAGE_LABEL[g.page]}
                  </p>
                  {g.items.map((s) => (
                    <button
                      key={s.key}
                      type="button"
                      onClick={() => confirmLeave() && setActiveKey(s.key)}
                      className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition ${
                        s.key === activeKey
                          ? "bg-primary-soft font-semibold text-brand-700"
                          : "text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span className="min-w-0 flex-1 truncate">{s.label}</span>
                      {!s.isVisible ? (
                        <EyeOff className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-label="Hidden" />
                      ) : s.isCustomized ? (
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" title="Edited" />
                      ) : null}
                    </button>
                  ))}
                </div>
              ))}
        </nav>
        <div className="flex gap-3 border-t border-border px-4 py-2.5 text-[11px] text-slate-500">
          <span className="flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" /> Edited
          </span>
          <span className="flex items-center gap-1">
            <EyeOff className="h-3 w-3" /> Hidden
          </span>
        </div>
      </aside>

      {/* -------- editor -------- */}
      {!def || !active ? (
        <div className="ui-card h-96 p-6">
          <div className="ui-skeleton h-full w-full" />
        </div>
      ) : (
        <section className="ui-card overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-border px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-bold text-slate-900">{def.label}</h3>
                <span className="ui-badge ui-badge-neutral">{locale === "EN" ? "English" : "Français"}</span>
                {active.isCustomized ? (
                  <span className="ui-badge ui-badge-brand">Edited</span>
                ) : (
                  <span className="ui-badge ui-badge-neutral">Default text</span>
                )}
                {!active.isVisible && <span className="ui-badge ui-badge-warning">Hidden</span>}
              </div>
              <p className="mt-1 text-sm text-slate-500">{def.description}</p>
            </div>
            <button
              type="button"
              onClick={toggleVisible}
              disabled={!!busy}
              className={`ui-btn ui-btn-sm shrink-0 ${active.isVisible ? "ui-btn-secondary" : "ui-btn-primary"}`}
            >
              {busy === "visible" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : active.isVisible ? (
                <EyeOff className="h-3.5 w-3.5" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )}
              {active.isVisible ? "Hide section" : "Show section"}
            </button>
          </div>

          <div className="space-y-5 p-5">
            {/* fields */}
            {Object.keys(def.fields).length > 0 && (
              <div className="grid gap-4 sm:grid-cols-2">
                {FIELD_ORDER.filter((f) => f in def.fields).map((f) => {
                  const label = def.fields[f]!;
                  const value = draft[f] ?? "";
                  const wide = f === "title" || f === "subtitle" || f === "body" || f === "imageUrl";
                  return (
                    <div key={f} className={wide ? "sm:col-span-2" : ""}>
                      <div className="flex items-baseline justify-between">
                        <label className="ui-label">{label}</label>
                        {f !== "imageUrl" && f !== "buttonUrl" && (
                          <span className="text-[11px] text-slate-400 tabular-nums">
                            {value.length}/{LIMIT[f]}
                          </span>
                        )}
                      </div>
                      {f === "imageUrl" ? (
                        <ImagePicker
                          value={value}
                          onChange={(v) => setDraft((d) => ({ ...d, imageUrl: v }))}
                        />
                      ) : f === "body" || f === "subtitle" ? (
                        <textarea
                          value={value}
                          maxLength={LIMIT[f]}
                          onChange={(e) => setDraft((d) => ({ ...d, [f]: e.target.value }))}
                          className={`ui-input ${f === "body" ? "min-h-32" : "min-h-20"}`}
                        />
                      ) : (
                        <input
                          value={value}
                          maxLength={LIMIT[f]}
                          onChange={(e) => setDraft((d) => ({ ...d, [f]: e.target.value }))}
                          placeholder={f === "buttonUrl" ? "#quote, /contact or https://…" : ""}
                          className={`ui-input ${f === "title" ? "text-base font-semibold" : ""}`}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* items */}
            {def.items && (
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <p className="ui-label mb-0">
                    {def.items.label}s{" "}
                    <span className="font-normal text-slate-400">
                      ({items.length}/{def.items.max})
                    </span>
                  </p>
                  <button
                    type="button"
                    disabled={items.length >= def.items.max}
                    onClick={() => setItems([...items, {}])}
                    className="ui-btn ui-btn-soft ui-btn-sm"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add {def.items.label.toLowerCase()}
                  </button>
                </div>

                {items.length === 0 && (
                  <p className="rounded-xl border border-dashed border-border px-4 py-5 text-center text-sm text-slate-400">
                    No {def.items.label.toLowerCase()} — the website shows nothing here.
                  </p>
                )}

                <div className="space-y-2.5">
                  {items.map((item, i) => (
                    <div key={i} className="rounded-xl border border-border bg-slate-50/60 p-3.5">
                      <div className="mb-2.5 flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-500">
                          {def.items!.label} {i + 1}
                        </span>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            disabled={i === 0}
                            onClick={() => moveItem(i, -1)}
                            className="ui-btn ui-btn-ghost ui-btn-icon min-h-7 w-7"
                            aria-label="Move up"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={i === items.length - 1}
                            onClick={() => moveItem(i, 1)}
                            className="ui-btn ui-btn-ghost ui-btn-icon min-h-7 w-7"
                            aria-label="Move down"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setItems(items.filter((_, j) => j !== i))}
                            className="ui-btn ui-btn-ghost ui-btn-icon min-h-7 w-7 text-rose-600 hover:bg-rose-50"
                            aria-label="Remove"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        {(Object.keys(def.items!.fields) as ItemField[]).map((f) => {
                          const label = def.items!.fields[f]!;
                          const v = item[f] ?? "";
                          const update = (val: string) =>
                            setItems(items.map((it, j) => (j === i ? { ...it, [f]: val } : it)));
                          return (
                            <div key={f} className={f === "text" ? "sm:col-span-2" : ""}>
                              <label className="mb-1 block text-xs text-slate-500">{label}</label>
                              {f === "icon" ? (
                                <select
                                  value={v}
                                  onChange={(e) => update(e.target.value)}
                                  className="ui-input ui-input-sm"
                                >
                                  <option value="">No icon</option>
                                  {defs?.icons.map((ic) => (
                                    <option key={ic} value={ic}>
                                      {ic}
                                    </option>
                                  ))}
                                </select>
                              ) : f === "imageUrl" ? (
                                <ImagePicker value={v} onChange={update} compact />
                              ) : f === "text" ? (
                                <textarea
                                  value={v}
                                  maxLength={600}
                                  onChange={(e) => update(e.target.value)}
                                  className="ui-input ui-input-sm min-h-16"
                                />
                              ) : (
                                <input
                                  value={v}
                                  maxLength={f === "url" ? 1000 : 160}
                                  onChange={(e) => update(e.target.value)}
                                  placeholder={f === "url" ? "#blocks, /about or https://…" : ""}
                                  className="ui-input ui-input-sm"
                                />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* footer */}
          <div className="flex flex-col-reverse gap-3 border-t border-border bg-slate-50/60 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={reset}
              disabled={!active.isCustomized || !!busy}
              className="ui-btn ui-btn-ghost ui-btn-sm"
            >
              {busy === "reset" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RotateCcw className="h-3.5 w-3.5" />
              )}
              Reset to default
            </button>
            <div className="flex items-center gap-3">
              {dirty && <span className="text-xs font-medium text-amber-600">Unsaved changes</span>}
              {dirty && (
                <button
                  type="button"
                  onClick={() => setDraft(savedContent)}
                  className="ui-btn ui-btn-secondary ui-btn-sm"
                >
                  Discard
                </button>
              )}
              <button
                type="button"
                onClick={save}
                disabled={!dirty || !!busy}
                className="ui-btn ui-btn-primary ui-btn-sm"
              >
                {busy === "save" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                Save {locale}
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
