"use client";

/* "Sell your fruit" section — for farmers (kept in Why.tsx so old imports still work) */

import { CircleGauge, CreditCard, MessageCircle, Scale } from "lucide-react";
import Image from "next/image";
import { useLang } from "./LanguageProvider";
import { IMAGES, SITE } from "./siteConfig";

export default function Why() {
  const { t } = useLang();

  const steps = [
    {
      icon: Scale,
      title: t("Weighed on the bridge", "Pesé au pont-bascule"),
      text: t("Full truck, then empty truck. The net weight is what you sell.", "Camion plein, puis camion vide. Le poids net est ce que vous vendez."),
    },
    {
      icon: CircleGauge,
      title: t("Graded A, B or C", "Classé A, B ou C"),
      text: t("Ripe fruit earns grade A. Rejected kilos are shown with the reason.", "Les régimes mûrs sont classés A. Les kilos rejetés sont indiqués avec la raison."),
    },
    {
      icon: MessageCircle,
      title: t("Ticket by WhatsApp or SMS", "Ticket par WhatsApp ou SMS"),
      text: t("In French or English — your choice — the moment the ticket is saved.", "En français ou en anglais, au choix, dès que le ticket est enregistré."),
    },
    {
      icon: CreditCard,
      title: t("Paid your way", "Payé comme vous voulez"),
      text: t("Cash, mobile money or bank, with a reference on every payment.", "Espèces, mobile money ou banque, avec une référence pour chaque paiement."),
    },
  ];

  return (
    <section id="farmers" className="relative isolate scroll-mt-24 overflow-hidden bg-[#2b1a08] px-5 py-20 text-white sm:px-8 sm:py-24 lg:px-12">
      <Image src={IMAGES.plantationRoad} alt="" aria-hidden fill sizes="100vw" className="-z-20 object-cover" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-[#2b1a08]/85 to-[#2b1a08]/95" />

      <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <p className="mb-3 font-bold text-[#e9b86a]">{t("For farmers", "Pour les planteurs")}</p>
          <h2 className="text-balance text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-[44px]">
            {t(
              "Bring your bunches. Get a fair weight and a receipt on your phone.",
              "Apportez vos régimes. Un poids juste et un reçu sur votre téléphone.",
            )}
          </h2>

          <div className="mt-8 inline-flex flex-col rounded-2xl bg-[#d9963f] px-6 py-5 text-[#2b1a08]">
            <span className="font-semibold">{t("Today’s FFB price · grade A", "Prix des régimes du jour · qualité A")}</span>
            <span className="whitespace-nowrap text-4xl font-black leading-tight">
              {SITE.ffbPriceFcfa} <span className="text-xl">FCFA/kg</span>
            </span>
          </div>

          <p className="mt-6 text-[#e7d8c2]">
            {t("Questions? Call or WhatsApp", "Des questions ? Appelez ou écrivez sur WhatsApp")}{" "}
            <a href={`https://wa.me/${SITE.whatsapp}`} className="whitespace-nowrap font-bold text-[#f1cf95] underline underline-offset-4">
              {SITE.phoneDisplay}
            </a>
          </p>
        </div>

        <ol className="grid gap-4 sm:grid-cols-2">
          {steps.map((s) => (
            <li key={s.title} className="rounded-2xl border border-white/10 bg-white/[0.07] p-6 backdrop-blur-sm">
              <s.icon className="h-7 w-7 text-[#e9b86a]" />
              <h3 className="mt-3 text-lg font-bold">{s.title}</h3>
              <p className="mt-1.5 leading-7 text-[#e7d8c2]">{s.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
