/* ==========================================================================
   Palm mill website — every value the owner may change lives here.
   Change the text in [BRACKETS] before going live.
   Images are in /public/images (see IMAGES below).
   ========================================================================== */

export const SITE = {
  millName: process.env.NEXT_PUBLIC_MILL_NAME || "Gilbrice Palm Oil Mill",
  town: "[YOUR TOWN]",
  country: { en: "Cameroon", fr: "Cameroun" },
  address: "[YOUR ADDRESS]",

  /** shown to people: "+237 6XX XX XX XX" */
  phoneDisplay: "+237 6XX XX XX XX",
  /** used in tel: links — digits only, with country code */
  phoneTel: "+2376XXXXXXXX",
  /** used for wa.me links — digits only, no + */
  whatsapp: (process.env.NEXT_PUBLIC_MILL_WHATSAPP || "2376XXXXXXXX").replace(/\D/g, ""),
  email: "[YOUR EMAIL]",

  hours: { en: "Mon–Sat · 7:00–18:00", fr: "Lun–Sam · 7h00–18h00" },

  /** today's FFB price per kg, grade A — keep in step with Mill settings → FFB prices */
  ffbPriceFcfa: "[PRICE]",

  /** prices for the products section */
  prices: {
    cpoBulk: "[YOUR PRICE] FCFA / kg",
    cpoDrum: "[YOUR PRICE] FCFA / drum",
    bottled: "[YOUR PRICE] FCFA / carton",
  },
};

export const IMAGES = {
  hero: "/images/hero-tanks-sunrise.jpg",
  millBuilding: "/images/mill-building.jpg",
  truck: "/images/ffb-truck.jpg",
  fruitlets: "/images/palm-fruitlets.jpg",
  bunches: "/images/ffb-bunches.jpg",
  millSmoke: "/images/mill-smoke-canopy.jpg",
  tankRoofs: "/images/tank-roofs.jpg",
  millAerial: "/images/mill-aerial.jpg",
  drums: "/images/cpo-drums.jpg",
  bottles: "/images/bottled-oil.jpg",
  plantationRoad: "/images/plantation-aerial-road.jpg",
  palmLight: "/images/palm-trees-light.jpg",
  palmTrunks: "/images/palm-trunks.jpg",
  loginBg: "/images/extra-tanks-plantation.jpg",
};

/** colours taken from the dashboard sidebar so site and app look like one product */
export const C = {
  green: "#14301f",
  greenDark: "#102618",
  greenPanel: "#1c3d29",
  leaf: "#3b673d",
  gold: "#d9963f",
  goldLight: "#e9b86a",
  brown: "#2b1a08",
  red: "#c4553f",
  paper: "#fbfaf6",
};
