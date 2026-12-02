"use client";

import { useLang } from "./LanguageProvider";

/** EN | FR switch — styled for the dark green header */
export default function LangSwitch({ className = "" }: { className?: string }) {
  const { lang, setLang } = useLang();

  return (
    <div
      role="group"
      aria-label="Language / Langue"
      className={`inline-flex overflow-hidden rounded-lg border border-[#3b5a44] text-sm font-bold ${className}`}
    >
      {(["en", "fr"] as const).map((l) => {
        const active = lang === l;
        return (
          <button
            key={l}
            type="button"
            aria-pressed={active}
            onClick={() => setLang(l)}
            className={`h-10 min-w-11 px-3 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#e9b86a] ${
              active ? "bg-[#e8efe6] text-[#102618]" : "text-[#e8efe6] hover:bg-white/10"
            }`}
          >
            {l.toUpperCase()}
          </button>
        );
      })}
    </div>
  );
}
