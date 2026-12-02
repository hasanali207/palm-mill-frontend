"use client";

import type { jsPDF } from "jspdf";

import { assetUrl, getWebsiteContent } from "@/lib/website";

/* ==========================================================================
   Shared look for every PDF (invoice, receipt, reports).

   Company name, logo, phone, email and address come from
   Dashboard → Website → Brand & contact, so changing them there changes
   every invoice. If the API is down the defaults below are used.
   ========================================================================== */

export type Rgb = [number, number, number];

export type CompanyProfile = {
  name: string;
  tagline: string;
  email: string;
  phone: string;
  whatsapp: string;
  address: string;
  website: string;
  accent: Rgb; // Website "Main colour" (orange by default)
  logo: { data: string; width: number; height: number } | null;
};

export const PDF = {
  forest: [31, 77, 61] as Rgb,
  ink: [23, 36, 30] as Rgb,
  text: [53, 71, 63] as Rgb,
  muted: [98, 120, 110] as Rgb,
  line: [216, 228, 224] as Rgb,
  sage: [211, 224, 208] as Rgb,
  mist: [242, 247, 246] as Rgb,
  white: [255, 255, 255] as Rgb,
  green: [63, 122, 60] as Rgb,
  red: [173, 70, 50] as Rgb,
  amber: [183, 121, 31] as Rgb,
  orange: [242, 107, 29] as Rgb,
};

/** PNG / JPG in the Next.js `public` folder, used when no logo is set in the CMS */
const FALLBACK_LOGO = "/logo.png";

const DEFAULTS: Omit<CompanyProfile, "logo" | "accent"> = {
  name: "Gilbrice Blocks",
  tagline: "Quality concrete blocks in Douala",
  email: "",
  phone: "",
  whatsapp: "",
  address: "Douala, Cameroon",
  website: "",
};

// ------------------------------------------------------------------
// Text helpers (jsPDF's built-in fonts only know Latin-1)
// ------------------------------------------------------------------

export const pdfText = (value: unknown) =>
  String(value ?? "")
    .replace(/[   ]/g, " ")
    .replace(/[−–]/g, "-")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/…/g, "...")
    // anything else outside Latin-1 (emoji, other scripts) would print as junk
    .replace(/[^\x00-\xff—€]/g, "");

export const pdfNumber = (value: number | string | undefined) =>
  pdfText(
    Number(value || 0).toLocaleString("fr-FR", { maximumFractionDigits: 0 }),
  );

export const pdfMoney = (value: number | string | undefined) =>
  `${pdfNumber(value)} FCFA`;

export const pdfDate = (value?: string | Date | null) =>
  value
    ? new Date(value).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "-";

export const label = (value?: string | null) =>
  value
    ? value
        .replaceAll("_", " ")
        .toLowerCase()
        .replace(/(^|\s)\S/g, (c) => c.toUpperCase())
    : "-";

const hexToRgb = (hex?: string | null): Rgb | null => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex?.trim() ?? "");
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "GB";

// ------------------------------------------------------------------
// Logo → PNG data URL (jsPDF cannot read WEBP/SVG, so draw it on a canvas)
// ------------------------------------------------------------------

async function loadLogo(url: string): Promise<CompanyProfile["logo"]> {
  try {
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) return null;
    const blob = await res.blob();
    if (blob.type.includes("svg")) return null;

    const objectUrl = URL.createObjectURL(blob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = objectUrl;
      });

      const scale = Math.min(
        1,
        480 / Math.max(img.naturalWidth, img.naturalHeight),
      );
      const width = Math.max(1, Math.round(img.naturalWidth * scale));
      const height = Math.max(1, Math.round(img.naturalHeight * scale));

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      canvas.getContext("2d")?.drawImage(img, 0, 0, width, height);

      return { data: canvas.toDataURL("image/png"), width, height };
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return null; // CORS / offline → monogram instead
  }
}

// ------------------------------------------------------------------
// Company profile (cached for 5 minutes)
// ------------------------------------------------------------------

let cache: { at: number; value: Promise<CompanyProfile> } | null = null;

export function getCompanyProfile(): Promise<CompanyProfile> {
  if (cache && Date.now() - cache.at < 5 * 60_000) return cache.value;

  const value = (async (): Promise<CompanyProfile> => {
    const site = await getWebsiteContent("EN").catch(() => null);
    const s = site?.settings;
    // 1) logo uploaded in Dashboard → Website → Brand & contact
    // 2) otherwise  public/logo.png  in the Next.js project
    // 3) otherwise the coloured initials box
    const cmsLogo = assetUrl(s?.logoUrl || s?.logoDarkUrl);

    return {
      name: s?.siteName || DEFAULTS.name,
      tagline: s?.tagline || DEFAULTS.tagline,
      email: s?.email || DEFAULTS.email,
      phone: s?.phone || DEFAULTS.phone,
      whatsapp: s?.whatsapp || DEFAULTS.whatsapp,
      address: s?.address || DEFAULTS.address,
      website: (process.env.NEXT_PUBLIC_SITE_URL || "")
        .replace(/^https?:\/\//, "")
        .replace(/\/$/, ""),
      accent: hexToRgb(s?.primaryColor) ?? PDF.orange,
      logo:
        (cmsLogo ? await loadLogo(cmsLogo) : null) ??
        (await loadLogo(FALLBACK_LOGO)),
    };
  })();

  cache = { at: Date.now(), value };
  value.catch(() => (cache = null));
  return value;
}

// ------------------------------------------------------------------
// Drawing helpers
// ------------------------------------------------------------------

export const setFill = (doc: jsPDF, c: Rgb) =>
  doc.setFillColor(c[0], c[1], c[2]);
export const setDraw = (doc: jsPDF, c: Rgb) =>
  doc.setDrawColor(c[0], c[1], c[2]);
export const setInk = (doc: jsPDF, c: Rgb) =>
  doc.setTextColor(c[0], c[1], c[2]);

export const tint = (c: Rgb, amount: number): Rgb =>
  c.map((v) => Math.round(v + (255 - v) * amount)) as Rgb;

/**
 * Letterhead: logo + company on the left, document title block on the right.
 * Returns the y position just under the header rule.
 */
export function drawLetterhead(
  doc: jsPDF,
  company: CompanyProfile,
  opts: {
    title: string;
    lines?: [string, string][];
    margin?: number;
    compact?: boolean;
  },
) {
  const margin = opts.margin ?? 40;
  const pageW = doc.internal.pageSize.getWidth();
  const top = opts.compact ? 30 : 36;
  const logoH = opts.compact ? 36 : 44;

  // brand colour strip across the very top
  setFill(doc, company.accent);
  doc.rect(0, 0, pageW, 5, "F");
  setFill(doc, PDF.forest);
  doc.rect(pageW * 0.62, 0, pageW * 0.38, 5, "F");

  // logo or monogram
  let textX = margin;
  if (company.logo) {
    const ratio = company.logo.width / company.logo.height;
    const w = Math.min(logoH * ratio, 130);
    const h = w / ratio;
    doc.addImage(company.logo.data, "PNG", margin, top + (logoH - h) / 2, w, h);
    textX = margin + w + 12;
  } else {
    setFill(doc, company.accent);
    doc.roundedRect(margin, top, logoH, logoH, 8, 8, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(opts.compact ? 14 : 17);
    setInk(doc, PDF.white);
    doc.text(initials(company.name), margin + logoH / 2, top + logoH / 2 + 6, {
      align: "center",
    });
    textX = margin + logoH + 12;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(opts.compact ? 13 : 16);
  setInk(doc, PDF.forest);
  doc.text(pdfText(company.name), textX, top + 15);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  setInk(doc, PDF.muted);
  // keep clear of the title block on the right; wrap between items, not inside them
  const titleSize = opts.compact ? 16 : 22;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(titleSize);
  let blockW = doc.getTextWidth(pdfText(opts.title.toUpperCase()));
  doc.setFontSize(8.5);
  for (const [k, v] of opts.lines ?? []) {
    blockW = Math.max(blockW, doc.getTextWidth(pdfText(`${k}  ${v}`)) + 4);
  }
  doc.setFont("helvetica", "normal");
  const maxW = Math.max(120, pageW - margin - blockW - 20 - textX);
  const contactLines: string[] = [];
  for (const part of [
    company.address,
    company.phone,
    company.email,
    company.website,
  ].filter(Boolean)) {
    const t = pdfText(part);
    const last = contactLines[contactLines.length - 1];
    if (last && doc.getTextWidth(`${last}  |  ${t}`) <= maxW)
      contactLines[contactLines.length - 1] = `${last}  |  ${t}`;
    else contactLines.push(...(doc.splitTextToSize(t, maxW) as string[]));
  }
  let leftBottom: number;
  if (company.tagline && !opts.compact) {
    doc.text(pdfText(company.tagline), textX, top + 28);
    const lines = contactLines.slice(0, 3);
    doc.text(lines, textX, top + 40);
    leftBottom = top + 40 + (lines.length - 1) * 10;
  } else {
    const lines = contactLines.slice(0, 3);
    doc.text(lines, textX, top + 28);
    leftBottom = top + 28 + (lines.length - 1) * 10;
  }

  // title block (right)
  const right = pageW - margin;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(opts.compact ? 16 : 22);
  setInk(doc, PDF.forest);
  doc.text(pdfText(opts.title.toUpperCase()), right, top + 18, {
    align: "right",
  });

  let y = top + 32;
  doc.setFontSize(8.5);
  for (const [k, v] of opts.lines ?? []) {
    doc.setFont("helvetica", "normal");
    setInk(doc, PDF.muted);
    const vText = pdfText(v);
    doc.setFont("helvetica", "bold");
    const vW = doc.getTextWidth(vText);
    setInk(doc, PDF.ink);
    doc.text(vText, right, y, { align: "right" });
    doc.setFont("helvetica", "normal");
    setInk(doc, PDF.muted);
    doc.text(pdfText(`${k}  `), right - vW, y, { align: "right" });
    y += 12;
  }

  const ruleY = Math.max(top + logoH + 16, y + 4, leftBottom + 12);
  setDraw(doc, PDF.line);
  doc.setLineWidth(0.8);
  doc.line(margin, ruleY, pageW - margin, ruleY);
  setDraw(doc, company.accent);
  doc.setLineWidth(2);
  doc.line(margin, ruleY, margin + 60, ruleY);
  doc.setLineWidth(0.5);

  return ruleY + 18;
}

/** Footer on every page: thank-you line, contact, page x / y. Call last. */
export function drawFooters(
  doc: jsPDF,
  company: CompanyProfile,
  note?: string,
  margin = 40,
) {
  const pages = doc.getNumberOfPages();
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const generated = `Generated ${pdfDate(new Date())}`;

  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    setDraw(doc, PDF.line);
    doc.setLineWidth(0.6);
    doc.line(margin, pageH - 34, pageW - margin, pageH - 34);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    setInk(doc, PDF.muted);
    doc.text(
      pdfText(
        note ||
          `${company.name}${company.phone ? `  |  ${company.phone}` : ""}`,
      ),
      margin,
      pageH - 22,
    );
    doc.text(
      `${generated}  |  Page ${i} of ${pages}`,
      pageW - margin,
      pageH - 22,
      { align: "right" },
    );
  }
}

/** Rounded "status pill". Returns its width. */
export function drawPill(
  doc: jsPDF,
  text: string,
  x: number,
  y: number,
  color: Rgb,
  align: "left" | "right" = "left",
) {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  const t = pdfText(text.toUpperCase());
  const w = doc.getTextWidth(t) + 14;
  const left = align === "right" ? x - w : x;
  setFill(doc, tint(color, 0.85));
  doc.roundedRect(left, y - 9, w, 13, 6.5, 6.5, "F");
  setInk(doc, color);
  doc.text(t, left + 7, y);
  return w;
}

/** Big rotated stamp (PAID / CANCELLED) */
export function drawStamp(
  doc: jsPDF,
  text: string,
  x: number,
  y: number,
  color: Rgb,
) {
  const anyDoc = doc as jsPDF & {
    GState?: new (o: { opacity: number }) => unknown;
    setGState?: (g: unknown) => void;
  };
  doc.saveGraphicsState();
  if (anyDoc.GState && anyDoc.setGState)
    anyDoc.setGState(new anyDoc.GState({ opacity: 0.18 }));
  setInk(doc, color);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(46);
  const w = doc.getTextWidth(text);
  // rotated 18°, centred on (x, y)
  const a = (18 * Math.PI) / 180;
  doc.text(text, x - (w / 2) * Math.cos(a), y + (w / 2) * Math.sin(a), {
    angle: 18,
  });
  doc.restoreGraphicsState();
}

export const lastTableY = (doc: jsPDF) =>
  (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
    ?.finalY ?? 0;

/** Make sure `needed` points fit before the footer, else add a page. */
export function ensureSpace(doc: jsPDF, y: number, needed: number, top = 50) {
  const pageH = doc.internal.pageSize.getHeight();
  if (y + needed > pageH - 50) {
    doc.addPage();
    return top;
  }
  return y;
}

export const safeFileName = (s: string) =>
  s.replace(/[^\w.-]+/g, "-").replace(/-+/g, "-");
