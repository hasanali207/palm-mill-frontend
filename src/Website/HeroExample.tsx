import { assetUrl, getWebsiteContent, type Locale, section } from "@/lib/website";
import { ArrowRight } from "lucide-react";

/* ==========================================================================
   EXAMPLE — how to switch an existing landing-page section to CMS content.
   Same pattern for every section: read it, fall back to the current text.
   ========================================================================== */

export default async function Hero({ locale = "EN" }: { locale?: Locale }) {
  const site = await getWebsiteContent(locale);
  const hero = section(site, "home.hero");

  // section hidden in the dashboard → render nothing
  if (site && !hero) return null;

  const second = hero?.items?.[0];

  return (
    <section
      className="relative isolate overflow-hidden bg-[#1c1713] bg-cover bg-center text-white"
      style={hero?.imageUrl ? { backgroundImage: `url(${assetUrl(hero.imageUrl)})` } : undefined}
    >
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#1c1713]/90 to-[#1c1713]/30" />
      <div className="mx-auto max-w-6xl px-6 py-28">
        {hero?.eyebrow && (
          <span className="border-l-2 border-[#f26b1d] bg-white/10 px-3 py-1 text-xs font-semibold">
            {hero.eyebrow}
          </span>
        )}
        <h1 className="mt-5 max-w-xl text-5xl leading-tight font-extrabold">
          {hero?.title ?? "Quality Concrete Blocks for Your Next Project"}
        </h1>
        {hero?.subtitle && <p className="mt-5 max-w-lg text-white/80">{hero.subtitle}</p>}
        <div className="mt-8 flex gap-3">
          {hero?.buttonText && (
            <a
              href={hero.buttonUrl || "#quote"}
              className="inline-flex items-center gap-2 rounded bg-[#f26b1d] px-5 py-3 text-sm font-semibold"
            >
              {hero.buttonText} <ArrowRight className="h-4 w-4" />
            </a>
          )}
          {second?.title && (
            <a
              href={second.url || "#blocks"}
              className="rounded border border-white/40 px-5 py-3 text-sm font-semibold"
            >
              {second.title}
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
