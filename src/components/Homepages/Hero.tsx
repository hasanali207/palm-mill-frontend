"use client";

import { ArrowRight, BadgeCheck, Clock3, MapPin, MessageCircle, Wallet } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useLang } from "./LanguageProvider";
import { IMAGES, SITE } from "./siteConfig";

export default function Hero() {
  const { t, lang } = useLang();

  const facts = [
    { icon: Clock3, label: t("Weighbridge open", "Pont-bascule ouvert"), value: SITE.hours[lang] },
    { icon: BadgeCheck, label: t("Grades", "Qualités"), value: "A · B · C" },
    { icon: MessageCircle, label: t("Your ticket", "Votre ticket"), value: "WhatsApp · SMS" },
    { icon: Wallet, label: t("Payment", "Paiement"), value: t("Cash · Mobile money · Bank", "Espèces · Mobile money · Banque") },
  ];

  return (
    <section id="top" className="relative isolate overflow-hidden bg-[#14301f] text-white">
      <Image
        src={IMAGES.hero}
        alt={t("Oil storage tanks at sunrise beside the palm plantation", "Cuves de stockage d’huile au lever du soleil, près de la palmeraie")}
        fill
        priority
        sizes="100vw"
        className="-z-20 object-cover"
      />
      <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-r from-[#102618]/95 via-[#102618]/80 to-[#102618]/25" />

      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-12 px-5 py-20 sm:px-8 lg:min-h-[640px] lg:px-12 lg:py-28">
        {/* text */}
        <div className="min-w-0 max-w-2xl flex-[1_1_520px]">
          <p className="mb-6 inline-flex items-center gap-2 rounded-full bg-[#e9b86a]/15 px-4 py-1.5 text-sm font-semibold text-[#f1cf95]">
            <MapPin className="h-4 w-4" />
            {SITE.town}, {SITE.country[lang]}
          </p>

          <h1 className="text-balance text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-[64px]">
            {t("Fresh fruit in. Clean crude palm oil out.", "Des régimes frais à l’entrée. Une huile de palme propre à la sortie.")}
          </h1>

          <p className="mt-6 max-w-xl text-base leading-8 text-[#d6e2d8] sm:text-lg">
            {t(
              "We buy fresh fruit bunches from local farmers, weigh them openly, and press them the same day into crude palm oil and kernels for buyers across the region.",
              "Nous achetons les régimes des planteurs de la région, nous les pesons devant eux et nous les pressons le jour même pour produire de l’huile de palme brute et des palmistes.",
            )}
          </p>

          <div className="mt-9 flex flex-col gap-4 sm:flex-row">
            <Link
              href="#farmers"
              className="inline-flex h-13 min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#d9963f] px-6 text-base font-bold text-[#2b1a08] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#e9b86a]/50"
            >
              {t("Sell your fruit", "Vendre vos régimes")}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="#contact"
              className="inline-flex min-h-[52px] items-center justify-center rounded-xl border-2 border-white/70 px-6 text-base font-bold text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/40"
            >
              {t("Buy palm oil", "Acheter de l’huile")}
            </Link>
          </div>
        </div>

        {/* today card */}
        <aside
          aria-label={t("Today at the mill", "Aujourd’hui à l’huilerie")}
          className="ml-auto w-full min-w-0 max-w-sm flex-[0_1_380px] rounded-2xl bg-[#fbfaf6] p-5 text-[#1a1f17] shadow-2xl shadow-black/40"
        >
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-lg font-extrabold">{t("Today at the mill", "Aujourd’hui à l’huilerie")}</h2>
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2f6b3a]">
              <span className="h-2 w-2 rounded-full bg-[#3f9b52]" />
              {t("Buying", "Achat ouvert")}
            </span>
          </div>

          <div className="mt-4 rounded-xl bg-[#d9963f] p-4 text-[#2b1a08]">
            <p className="text-sm font-semibold">{t("FFB price · grade A", "Prix des régimes · qualité A")}</p>
            <p className="whitespace-nowrap text-3xl font-black leading-tight">
              {SITE.ffbPriceFcfa} <span className="text-lg">FCFA/kg</span>
            </p>
          </div>

          <ul className="mt-3 grid gap-2">
            {facts.map((f) => (
              <li key={f.label} className="flex items-center gap-3 rounded-xl bg-[#eef4ec] px-3 py-2.5">
                <f.icon className="h-5 w-5 shrink-0 text-[#3b673d]" />
                <span className="min-w-0">
                  <span className="block text-xs text-[#4c5a4e]">{f.label}</span>
                  <span className="block truncate text-sm font-bold">{f.value}</span>
                </span>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </section>
  );
}
