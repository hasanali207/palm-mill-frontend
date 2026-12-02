"use client";

import { useLang } from "./LanguageProvider";

export default function Facts() {
  const { t } = useLang();

  const items = [
    { n: "7", text: t("process stages, logged batch by batch", "étapes de production, suivies lot par lot") },
    { n: "8", text: t("storage areas for fruit waiting to be pressed", "zones de stockage pour les régimes en attente") },
    { n: "3", text: t("ways to get paid: cash, mobile money, bank", "moyens de paiement : espèces, mobile money, banque") },
    { n: "2", text: t("languages on every receipt: French and English", "langues sur chaque reçu : français et anglais") },
  ];

  return (
    <section aria-label={t("How we work", "Notre façon de travailler")} className="bg-[#d9963f] text-[#2b1a08]">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-5 px-5 py-7 sm:grid-cols-2 sm:px-8 lg:grid-cols-4 lg:px-12">
        {items.map((item) => (
          <div key={item.n + item.text} className="flex items-center gap-4">
            <span className="text-4xl font-black leading-none">{item.n}</span>
            <span className="font-semibold leading-snug">{item.text}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
