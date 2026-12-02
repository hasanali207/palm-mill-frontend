"use client";

import Image from "next/image";
import Link from "next/link";
import { useLang } from "./LanguageProvider";
import { IMAGES, SITE } from "./siteConfig";

export default function Products() {
  const { t } = useLang();

  const products = [
    {
      img: IMAGES.tankRoofs,
      alt: t("Bulk storage tank roofs", "Toits des cuves de stockage"),
      title: t("Crude palm oil · bulk", "Huile de palme brute · vrac"),
      text: t(
        "Loaded from our tanks into your tanker. Sold by the kilo, weighed on the bridge.",
        "Chargée de nos cuves dans votre citerne. Vendue au kilo, pesée au pont-bascule.",
      ),
      price: SITE.prices.cpoBulk,
    },
    {
      img: IMAGES.drums,
      alt: t("Blue and green oil drums on pallets", "Fûts d’huile bleus et verts sur palettes"),
      title: t("Crude palm oil · drums", "Huile de palme brute · fûts"),
      text: t(
        "Sealed drums, each labelled with its batch number. Good for traders and small factories.",
        "Fûts scellés, chacun étiqueté avec son numéro de lot. Idéal pour commerçants et petites usines.",
      ),
      price: SITE.prices.cpoDrum,
    },
    {
      img: IMAGES.bottles,
      alt: t("Bottles of palm oil on a shelf", "Bouteilles d’huile de palme en rayon"),
      title: t("Bottled oil", "Huile en bouteille"),
      text: t("Filled at the mill for shops and markets.", "Conditionnée à l’huilerie pour boutiques et marchés."),
      price: SITE.prices.bottled,
    },
    {
      img: IMAGES.bunches,
      alt: t("A pile of fresh fruit bunches", "Un tas de régimes frais"),
      title: t("Kernels & by-products", "Palmistes et sous-produits"),
      text: t(
        "Palm kernels in sacks, plus shells and fibre for boilers and empty bunches for mulch.",
        "Palmistes en sacs, coques et fibres pour chaudières, rafles pour le paillage.",
      ),
      price: t("Price on request", "Prix sur demande"),
    },
  ];

  return (
    <section id="products" className="scroll-mt-24 bg-[#fbfaf6] px-5 py-20 sm:px-8 sm:py-24 lg:px-12">
      <div className="mx-auto max-w-7xl">
        <p className="mb-3 font-bold text-[#3b673d]">{t("What we sell", "Nos produits")}</p>
        <h2 className="max-w-3xl text-balance text-3xl font-extrabold leading-tight tracking-tight text-[#1a1f17] sm:text-4xl lg:text-[44px]">
          {t("Oil and kernels, by the drum or by the tank", "Huile et palmistes, au fût ou à la citerne")}
        </h2>

        <div className="mt-11 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {products.map((p) => (
            <article key={p.title} className="group flex flex-col overflow-hidden rounded-2xl border border-[#e6e2d6] bg-white transition hover:shadow-lg">
              <div className="relative h-48 overflow-hidden">
                <Image src={p.img} alt={p.alt} fill sizes="(min-width:1024px) 25vw, (min-width:640px) 50vw, 100vw" className="object-cover transition duration-500 group-hover:scale-105" />
              </div>
              <div className="flex flex-1 flex-col gap-2 p-5">
                <h3 className="text-xl font-extrabold text-[#1a1f17]">{p.title}</h3>
                <p className="text-[#4c564c]">{p.text}</p>
                <p className="mt-auto pt-3 font-bold text-[#c4553f]">{p.price}</p>
              </div>
            </article>
          ))}
        </div>

        <div className="mt-8">
          <Link
            href="#contact"
            className="inline-flex min-h-12 items-center rounded-xl bg-[#14301f] px-6 font-bold text-white transition hover:bg-[#1f4a30] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#3b673d]/40"
          >
            {t("Ask for a price", "Demander un prix")}
          </Link>
        </div>
      </div>
    </section>
  );
}
