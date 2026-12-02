import type { Metadata } from "next";

/* ==========================================================================
   Read the editable website content (dashboard → Website) on the public site.

   Server components / generateMetadata:
     const site = await getWebsiteContent(locale);          // "EN" | "FR"
     const hero = section(site, "home.hero");               // null if hidden
     <h1>{hero?.title}</h1>

   Cached by Next for 60 s (same as the API), so edits appear within a minute.
   ========================================================================== */

export type Locale = "EN" | "FR";

export type SectionItem = {
  icon?: string;
  title?: string;
  text?: string;
  value?: string;
  imageUrl?: string;
  url?: string;
};

export type SectionContent = {
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  body?: string;
  imageUrl?: string;
  buttonText?: string;
  buttonUrl?: string;
  items?: SectionItem[];
};

export type WebsiteContent = {
  locale: Locale;
  settings: {
    siteName: string;
    tagline: string | null;
    logoUrl: string | null;
    logoDarkUrl: string | null;
    faviconUrl: string | null;
    primaryColor: string | null;
    secondaryColor: string | null;
    email: string | null;
    phone: string | null;
    whatsapp: string | null;
    address: string | null;
    businessHours: string | null;
    mapEmbedUrl: string | null;
    socialLinks: Partial<
      Record<
        "facebook" | "instagram" | "linkedin" | "x" | "youtube" | "tiktok",
        string
      >
    >;
    seo: {
      title: string;
      description: string | null;
      keywords: string | null;
      ogImageUrl: string | null;
    };
    googleAnalyticsId: string | null;
  };
  sections: Record<
    string,
    (SectionContent & { isVisible: true }) | { isVisible: false }
  >;
};

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL ||
  process.env.NEXT_PUBLIC_BASE_API ||
  ""
).replace(/\/$/, "");
/** API origin without "/api/v1", so the version is never doubled */
const API_ORIGIN = API_BASE.replace(/\/api\/v\d+$/, "");
/** Must match the backend mount: { path: "/web-public", route: WebsitePublicRoutes } */
const PUBLIC_WEBSITE_URL = `${API_ORIGIN}/api/v1/web-public/website`;

/** "/uploads/…" pictures live on the API server */
export const assetUrl = (url?: string | null) => {
  if (!url) return undefined;
  if (!url.startsWith("/uploads/")) return url;
  return `${API_ORIGIN}${url}`;
};

export async function getWebsiteContent(
  locale: Locale = "EN",
): Promise<WebsiteContent | null> {
  try {
    const res = await fetch(`${PUBLIC_WEBSITE_URL}?locale=${locale}`, {
      next: { revalidate: 60, tags: ["website"] },
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json?.data ?? null;
  } catch {
    // API down → the page still renders with its own fallback text
    return null;
  }
}

/** A section's content, or null when it is hidden / not loaded */
export const section = (
  site: WebsiteContent | null,
  key: string,
): SectionContent | null => {
  const s = site?.sections[key];
  return s && s.isVisible ? s : null;
};

/** Body text with empty lines → paragraphs */
export const paragraphs = (body?: string) =>
  (body ?? "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

/** Use in app/(site)/layout.tsx:  export async function generateMetadata() { … } */
export async function websiteMetadata(
  locale: Locale = "EN",
): Promise<Metadata> {
  const site = await getWebsiteContent(locale);
  if (!site) return { title: "Gilbrice Blocks" };
  const { seo, siteName, faviconUrl } = site.settings;
  const og = assetUrl(seo.ogImageUrl);
  return {
    title: seo.title,
    description: seo.description ?? undefined,
    keywords: seo.keywords ?? undefined,
    icons: faviconUrl ? { icon: assetUrl(faviconUrl) } : undefined,
    openGraph: {
      title: seo.title,
      description: seo.description ?? undefined,
      siteName,
      images: og ? [{ url: og, width: 1200, height: 630 }] : undefined,
      locale: locale === "FR" ? "fr_CM" : "en_CM",
      type: "website",
    },
    twitter: {
      card: og ? "summary_large_image" : "summary",
      title: seo.title,
      images: og ? [og] : undefined,
    },
  };
}
