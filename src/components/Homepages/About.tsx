"use client";

import { Check } from "lucide-react";
import Image from "next/image";
import { useLang } from "./LanguageProvider";
import { IMAGES } from "./siteConfig";

export default function About() {
  const { t } = useLang();

  const points = [
    {
      title: t("Open weighing.", "Pesée transparente."),
      text: t("Gross, tare and rejected kilos are printed on every ticket.", "Brut, tare et kilos rejetés figurent sur chaque ticket."),
    },
    {
      title: t("Same-day pressing.", "Pressage le jour même."),
      text: t("Fruit goes from storage into a batch while it is fresh.", "Les régimes passent du stockage au lot pendant qu’ils sont frais."),
    },
    {
      title: t("Traceable oil.", "Huile traçable."),
      text: t("Each drum is tied to a batch, its stages and its readings.", "Chaque fût est lié à un lot, à ses étapes et à ses relevés."),
    },
  ];

  return (
    <section id="about" className="scroll-mt-24 bg-[#fbfaf6] px-5 py-20 sm:px-8 sm:py-24 lg:px-12">
      <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-2 lg:gap-16">
        {/* photos */}
        <div className="grid grid-cols-5 grid-rows-[180px_180px] gap-3 sm:grid-rows-[220px_220px]">
          <div className="relative col-span-3 row-span-2 overflow-hidden rounded-2xl">
            <Image src={IMAGES.millBuilding} alt={t("The mill building and chimney", "Le bâtiment de l’huilerie et sa cheminée")} fill sizes="(min-width:1024px) 30vw, 60vw" className="object-cover" />
          </div>
          <div className="relative col-span-2 overflow-hidden rounded-2xl">
            <Image src={IMAGES.truck} alt={t("Farmers unloading fresh fruit bunches from a truck", "Déchargement de régimes depuis un camion")} fill sizes="(min-width:1024px) 20vw, 40vw" className="object-cover" />
          </div>
          <div className="relative col-span-2 overflow-hidden rounded-2xl">
            <Image src={IMAGES.fruitlets} alt={t("Loose red palm fruitlets", "Fruits de palme détachés")} fill sizes="(min-width:1024px) 20vw, 40vw" className="object-cover" />
          </div>
        </div>

        {/* text */}
        <div>
          <p className="mb-3 font-bold text-[#3b673d]">{t("About the mill", "À propos de l’huilerie")}</p>
          <h2 className="text-balance text-3xl font-extrabold leading-tight tracking-tight text-[#1a1f17] sm:text-4xl lg:text-[44px]">
            {t("A local mill that keeps every kilo on the record", "Une huilerie locale où chaque kilo est enregistré")}
          </h2>
          <p className="mt-5 text-base leading-8 text-[#3d463d] sm:text-lg">
            {t(
              "From the weighbridge to the storage tank, every ticket, batch and payment is entered in our mill system the moment it happens — even when the network is down. Farmers see the same numbers we do, and buyers get oil from batches they can trace.",
              "Du pont-bascule à la cuve de stockage, chaque ticket, lot et paiement est saisi dans notre système au moment même — y compris sans réseau. Les planteurs voient les mêmes chiffres que nous, et les acheteurs reçoivent une huile issue de lots traçables.",
            )}
          </p>

          <ul className="mt-7 grid gap-4">
            {points.map((p) => (
              <li key={p.title} className="flex gap-3">
                <Check className="mt-1 h-5 w-5 shrink-0 text-[#3b673d]" strokeWidth={2.6} />
                <span className="text-[#1a1f17]">
                  <b>{p.title}</b> {p.text}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
