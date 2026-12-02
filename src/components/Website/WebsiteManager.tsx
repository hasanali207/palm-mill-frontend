"use client";

import {
  ExternalLink,
  Globe,
  ImageIcon,
  LayoutTemplate,
  Palette,
  Search,
} from "lucide-react";
import { useEffect, useState } from "react";

import { PageBanner } from "../Dashboard/shared/PageLayout";
import { MediaLibrary } from "./MediaLibrary";
import { SectionsEditor } from "./SectionsEditor";
import { SettingsForm } from "./SettingsForm";

/* ==========================================================================
   Website manager — edit the public website without touching code.
   Owner / Admin only (backend: /api/v1/website/*).
   ========================================================================== */

const TABS = [
  { key: "sections", label: "Page sections", icon: LayoutTemplate },
  { key: "brand", label: "Brand & contact", icon: Palette },
  { key: "seo", label: "SEO & sharing", icon: Search },
  { key: "media", label: "Media library", icon: ImageIcon },
] as const;

type TabKey = (typeof TABS)[number]["key"];

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "/";

export default function WebsiteManager() {
  const [tab, setTab] = useState<TabKey>("sections");

  // keep the open tab in the URL (#seo) so refresh / sharing keeps it
  useEffect(() => {
    const fromHash = window.location.hash.slice(1) as TabKey;
    if (TABS.some((t) => t.key === fromHash)) setTab(fromHash);
  }, []);
  const open = (key: TabKey) => {
    setTab(key);
    window.history.replaceState(null, "", `#${key}`);
  };

  return (
    <div className="ui-page">
      <PageBanner
        eyebrow="Website"
        title="Website content"
        description="Change the texts, pictures, contact details and Google settings of the public website. Changes go live within a minute."
        icon={Globe}
        actions={
          <a
            href={SITE_URL}
            target="_blank"
            rel="noreferrer"
            className="ui-btn ui-btn-banner"
          >
            <ExternalLink className="h-4 w-4" /> Open website
          </a>
        }
      />

      <div className="overflow-x-auto">
        <div className="ui-tabs min-w-max" role="tablist">
          {TABS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              data-active={tab === key}
              onClick={() => open(key)}
              className="ui-tab"
            >
              <Icon className="h-4 w-4" /> {label}
            </button>
          ))}
        </div>
      </div>

      {tab === "sections" && <SectionsEditor />}
      {tab === "brand" && <SettingsForm mode="brand" />}
      {tab === "seo" && <SettingsForm mode="seo" />}
      {tab === "media" && (
        <section className="ui-card p-5 sm:p-6">
          <MediaLibrary />
        </section>
      )}
    </div>
  );
}
