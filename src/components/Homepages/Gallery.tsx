"use client";

import Image from "next/image";
import { useLang } from "./LanguageProvider";
import { IMAGES } from "./siteConfig";

export default function Gallery() {
  const { t } = useLang();

  const photos = [
    { src: IMAGES.millAerial, alt: t("Aerial view of the mill and its tanks", "Vue aérienne de l’huilerie et de ses cuves"), wide: true },
    { src: IMAGES.palmLight, alt: t("Palm trees in afternoon light", "Palmiers dans la lumière de l’après-midi") },
    { src: IMAGES.palmTrunks, alt: t("Palm trunks in the plantation", "Troncs de palmiers dans la plantation") },
    { src: IMAGES.millSmoke, alt: t("The mill seen above the palm canopy", "L’huilerie au-dessus de la palmeraie") },
    { src: IMAGES.plantationRoad, alt: t("A road through young and mature palms", "Une piste entre jeunes et vieux palmiers"), wide: true },
    { src: IMAGES.fruitlets, alt: t("Palm fruitlets", "Fruits de palme") },
  ];

  return (
    <section aria-labelledby="gallery-title" className="bg-[#fbfaf6] px-5 pb-6 pt-20 sm:px-8 sm:pt-24 lg:px-12">
      <div className="mx-auto max-w-7xl">
        <h2 id="gallery-title" className="text-3xl font-extrabold tracking-tight text-[#1a1f17] sm:text-4xl">
          {t("From the plantation to the tank", "De la plantation à la cuve")}
        </h2>

        <div className="mt-8 grid grid-flow-row-dense auto-rows-[200px] grid-cols-2 gap-3 sm:auto-rows-[240px] lg:grid-cols-4">
          {photos.map((p) => (
            <div key={p.src + p.alt} className={`relative overflow-hidden rounded-2xl ${p.wide ? "col-span-2" : ""}`}>
              <Image src={p.src} alt={p.alt} fill sizes={p.wide ? "(min-width:1024px) 50vw, 100vw" : "(min-width:1024px) 25vw, 50vw"} className="object-cover" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
