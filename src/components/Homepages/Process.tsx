"use client";

import Image from "next/image";
import { useState } from "react";
import { useLang } from "./LanguageProvider";
import { IMAGES } from "./siteConfig";

export default function Process() {
  const { t } = useLang();
  const [active, setActive] = useState(0);

  // same stage names as the seed in the dashboard (Mill settings → stages)
  const stages = [
    {
      name: t("Sterilisation", "Stérilisation"),
      img: IMAGES.millSmoke,
      reading: t("steam pressure, time", "pression vapeur, durée"),
      text: t(
        "Bunches are cooked with steam in the sterilisers. This stops the fruit going sour and loosens it from the bunch.",
        "Les régimes sont cuits à la vapeur dans les stérilisateurs. Cela stoppe l’acidification et détache les fruits.",
      ),
    },
    {
      name: t("Threshing", "Égrappage"),
      img: IMAGES.bunches,
      reading: t("kg in, empty bunches out", "kg entrés, rafles sorties"),
      text: t(
        "A rotating drum knocks the fruitlets off the stalks. Empty bunches go back to the plantation as mulch.",
        "Un tambour rotatif sépare les fruits des rafles. Les rafles retournent à la plantation comme paillis.",
      ),
    },
    {
      name: "Digestion",
      img: IMAGES.fruitlets,
      reading: t("temperature", "température"),
      text: t(
        "Hot fruitlets are stirred into a mash so the oil cells break open before pressing.",
        "Les fruits chauds sont malaxés en pâte pour libérer l’huile avant le pressage.",
      ),
    },
    {
      name: t("Pressing", "Pressage"),
      img: IMAGES.millBuilding,
      reading: t("press pressure, machine", "pression de presse, machine"),
      text: t(
        "Screw presses squeeze the mash. Oil goes to clarification; fibre and nuts go to the kernel line and the boiler.",
        "Les presses à vis extraient l’huile. L’huile part en clarification ; fibres et noix vont à la palmisterie et à la chaudière.",
      ),
    },
    {
      name: "Clarification 1",
      img: IMAGES.tankRoofs,
      reading: t("temperature, time", "température, durée"),
      text: t(
        "The raw oil settles in tanks and the clean oil on top is skimmed off from water and sludge.",
        "L’huile brute décante en cuve ; l’huile propre est séparée de l’eau et des boues.",
      ),
    },
    {
      name: "Clarification 2",
      img: IMAGES.millAerial,
      reading: t("temperature, moisture", "température, humidité"),
      text: t(
        "A second pass removes the last water and dirt, so the oil stores well.",
        "Un second passage retire l’eau et les impuretés restantes pour une bonne conservation.",
      ),
    },
    {
      name: t("Packing", "Conditionnement"),
      img: IMAGES.drums,
      reading: t("litres, drums, bottles", "litres, fûts, bouteilles"),
      text: t(
        "Clean CPO is weighed, then filled into tanks, drums or bottles, each tied to its batch number.",
        "L’huile propre est pesée puis mise en cuve, en fûts ou en bouteilles, chacun lié à son numéro de lot.",
      ),
    },
  ];

  const cur = stages[active];

  return (
    <section id="process" className="scroll-mt-24 bg-[#14301f] px-5 py-20 text-[#e8efe6] sm:px-8 sm:py-24 lg:px-12">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div className="max-w-2xl">
            <p className="mb-3 font-bold text-[#e9b86a]">{t("How the oil is made", "Comment l’huile est produite")}</p>
            <h2 className="text-balance text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl lg:text-[44px]">
              {t("Seven stages from bunch to drum", "Sept étapes, du régime au fût")}
            </h2>
          </div>
          <p className="max-w-md text-[#a9bfae]">
            {t(
              "Pick a stage. Our operators record temperature, pressure and time at each one, so a batch can always be checked.",
              "Choisissez une étape. Nos opérateurs relèvent température, pression et durée à chacune, pour qu’un lot puisse toujours être vérifié.",
            )}
          </p>
        </div>

        {/* tabs */}
        <div role="tablist" aria-label={t("Process stages", "Étapes de production")} className="mt-10 flex gap-2 overflow-x-auto pb-2">
          {stages.map((s, i) => {
            const on = i === active;
            return (
              <button
                key={i}
                type="button"
                role="tab"
                id={`stage-tab-${i}`}
                aria-selected={on}
                aria-controls="stage-panel"
                onClick={() => setActive(i)}
                className={`flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full border px-5 font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e9b86a] ${
                  on ? "border-[#d9963f] bg-[#d9963f] text-[#2b1a08]" : "border-[#3b5a44] text-[#e8efe6] hover:bg-white/5"
                }`}
              >
                <span className="mr-2 font-extrabold opacity-70">{i + 1}</span>
                {s.name}
              </button>
            );
          })}
        </div>

        {/* panel */}
        <div
          id="stage-panel"
          role="tabpanel"
          aria-labelledby={`stage-tab-${active}`}
          className="mt-4 grid overflow-hidden rounded-2xl bg-[#1c3d29] lg:grid-cols-[1.15fr_1fr]"
        >
          <div className="relative h-64 sm:h-80 lg:h-[380px]">
            <Image key={cur.img} src={cur.img} alt={cur.name} fill sizes="(min-width:1024px) 55vw, 100vw" className="object-cover" />
          </div>
          <div className="p-7 sm:p-10">
            <p className="text-6xl font-black leading-none text-[#d9963f]">{active + 1}</p>
            <h3 className="mt-4 text-2xl font-extrabold text-white sm:text-3xl">{cur.name}</h3>
            <p className="mt-4 text-base leading-8 text-[#d6e2d8] sm:text-lg">{cur.text}</p>
            <p className="mt-6 inline-flex rounded-lg bg-white/[0.07] px-4 py-2 text-sm text-[#cfdccf]">
              {t("Logged", "Relevé")}: {cur.reading}
            </p>
          </div>
        </div>

        <p className="mt-4 text-sm text-[#a9bfae]">
          {t(
            "A separate kernel line cracks the nuts into kernels and shells after pressing.",
            "Une ligne palmiste séparée concasse les noix en amandes et coques après le pressage.",
          )}
        </p>
      </div>
    </section>
  );
}
