import api from "@/lib/axios";

/* ---------------- types (match backend website module) ---------------- */

export type Locale = "EN" | "FR";
export type SectionField =
  | "eyebrow"
  | "title"
  | "subtitle"
  | "body"
  | "imageUrl"
  | "buttonText"
  | "buttonUrl";
export type ItemField =
  | "icon"
  | "title"
  | "text"
  | "value"
  | "imageUrl"
  | "url";
export type SectionItem = Partial<Record<ItemField, string>>;
export type SectionContent = Partial<Record<SectionField, string>> & {
  items?: SectionItem[];
};

export type SectionDefinition = {
  key: string;
  page: "global" | "home" | "about" | "contact";
  label: string;
  description: string;
  fields: Partial<Record<SectionField, string>>;
  items?: {
    label: string;
    fields: Partial<Record<ItemField, string>>;
    min?: number;
    max: number;
  };
};

export type SectionSummary = {
  key: string;
  page: SectionDefinition["page"];
  label: string;
  description: string;
  locale: Locale;
  isCustomized: boolean;
  isVisible: boolean;
  updatedAt: string | null;
  content: SectionContent;
};

export type Media = {
  id: string;
  url: string;
  fileName: string;
  mimeType: string;
  size: number;
  width: number | null;
  height: number | null;
  alt: string | null;
  createdAt: string;
};

export type Settings = {
  siteName?: string | null;
  tagline?: string | null;
  logoUrl?: string | null;
  logoDarkUrl?: string | null;
  faviconUrl?: string | null;
  primaryColor?: string | null;
  secondaryColor?: string | null;
  email?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  address?: string | null;
  businessHours?: string | null;
  mapEmbedUrl?: string | null;
  socialLinks?: Record<string, string> | null;
  metaTitle?: string | null;
  metaDescription?: string | null;
  metaKeywords?: string | null;
  ogImageUrl?: string | null;
  googleAnalyticsId?: string | null;
  updatedAt?: string;
};

/* ---------------- helpers ---------------- */

export const errorMessage = (error: any, fallback: string) =>
  error?.response?.data?.message || fallback;

/** local uploads are stored as "/uploads/…" → prefix the API host to show them */
export const mediaSrc = (url?: string | null) => {
  if (!url) return "";
  if (!url.startsWith("/uploads/")) return url;
  const base = String(api.defaults?.baseURL ?? "")
    .replace(/\/$/, "")
    .replace(/\/api\/v\d+$/, "");
  return `${base}${url}`;
};

export const fileSize = (bytes: number) =>
  bytes > 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${Math.round(bytes / 1024)} KB`;

export const PAGE_LABEL: Record<SectionDefinition["page"], string> = {
  home: "Home page",
  about: "About page",
  contact: "Contact page",
  global: "Every page",
};
