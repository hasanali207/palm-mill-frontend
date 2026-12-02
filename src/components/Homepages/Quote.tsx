"use client";

/* "Ask for a price" — buyers of CPO / kernels.
   The request is sent to the mill's WhatsApp (works with no backend).
   If you later add an API route, set NEXT_PUBLIC_QUOTE_ENDPOINT and it is POSTed there too. */

import { Clock3, Mail, MapPin, MessageCircle, Phone, Send } from "lucide-react";
import type { FormEvent } from "react";
import { useState } from "react";
import { useLang } from "./LanguageProvider";
import { SITE } from "./siteConfig";

const field =
  "h-12 w-full rounded-xl border border-[#cfcabc] bg-[#fbfaf6] px-4 text-base text-[#1a1f17] outline-none transition focus:border-[#3b673d] focus:ring-4 focus:ring-[#3b673d]/15";

export default function Quote() {
  const { t, lang } = useLang();
  const [sent, setSent] = useState(false);
  const [waUrl, setWaUrl] = useState("");

  const productOptions = [
    t("Crude palm oil · bulk", "Huile de palme brute · vrac"),
    t("Crude palm oil · drums", "Huile de palme brute · fûts"),
    t("Bottled oil", "Huile en bouteille"),
    t("Palm kernels", "Palmistes"),
    t("Shells / fibre", "Coques / fibres"),
  ];

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const v = (k: string) => String(fd.get(k) || "").trim();
    const data = {
      name: v("name"),
      company: v("company"),
      phone: v("phone"),
      product: v("product"),
      qty: v("qty"),
      town: v("town"),
      message: v("message"),
      lang,
    };

    const text = [
      t("Price request — website", "Demande de prix — site web"),
      `${t("Name", "Nom")}: ${data.name}`,
      data.company && `${t("Company", "Société")}: ${data.company}`,
      `${t("Phone", "Téléphone")}: ${data.phone}`,
      `${t("Product", "Produit")}: ${data.product}`,
      data.qty && `${t("Quantity", "Quantité")}: ${data.qty}`,
      data.town && `${t("Delivery town", "Ville de livraison")}: ${data.town}`,
      data.message && `${t("Message", "Message")}: ${data.message}`,
    ]
      .filter(Boolean)
      .join("\n");

    const url = `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}`;
    setWaUrl(url);
    setSent(true);

    const endpoint = process.env.NEXT_PUBLIC_QUOTE_ENDPOINT;
    if (endpoint) {
      fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }).catch(() => {});
    }

    window.open(url, "_blank", "noopener,noreferrer");
  }

  const contacts = [
    { icon: Phone, label: t("Phone", "Téléphone"), value: SITE.phoneDisplay, href: `tel:${SITE.phoneTel}` },
    { icon: MessageCircle, label: "WhatsApp", value: SITE.phoneDisplay, href: `https://wa.me/${SITE.whatsapp}` },
    { icon: Mail, label: "Email", value: SITE.email, href: `mailto:${SITE.email}` },
    { icon: Clock3, label: t("Weighbridge hours", "Horaires du pont-bascule"), value: SITE.hours[lang], href: null },
    { icon: MapPin, label: t("Address", "Adresse"), value: `${SITE.address}, ${SITE.country[lang]}`, href: null },
  ];

  return (
    <section id="contact" className="scroll-mt-24 bg-[#fbfaf6] px-5 pb-20 pt-14 sm:px-8 sm:pb-24 lg:px-12">
      <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
        {/* contact info */}
        <div>
          <p className="mb-3 font-bold text-[#3b673d]">{t("Buy from us", "Achetez chez nous")}</p>
          <h2 className="text-3xl font-extrabold tracking-tight text-[#1a1f17] sm:text-4xl lg:text-[44px]">
            {t("Ask for a price", "Demandez un prix")}
          </h2>
          <p className="mt-4 text-base leading-8 text-[#3d463d] sm:text-lg">
            {t(
              "Tell us the product and quantity. We answer by WhatsApp or phone within one working day.",
              "Indiquez le produit et la quantité. Nous répondons par WhatsApp ou téléphone sous un jour ouvré.",
            )}
          </p>

          <ul className="mt-8 grid gap-3">
            {contacts.map((c) => {
              const inner = (
                <span className="flex items-center gap-4 rounded-2xl border border-[#e6e2d6] bg-white p-4 transition hover:border-[#3b673d]/40">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#eef4ec] text-[#3b673d]">
                    <c.icon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm text-[#5f685f]">{c.label}</span>
                    <span className="block break-words font-bold text-[#1a1f17]">{c.value}</span>
                  </span>
                </span>
              );
              return (
                <li key={c.label}>
                  {c.href ? (
                    <a href={c.href} className="block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b673d]">
                      {inner}
                    </a>
                  ) : (
                    inner
                  )}
                </li>
              );
            })}
          </ul>
        </div>

        {/* form */}
        <form onSubmit={onSubmit} className="grid content-start gap-5 rounded-3xl border border-[#e6e2d6] bg-white p-6 shadow-xl shadow-black/5 sm:grid-cols-2 sm:p-9">
          <label className="grid gap-2 text-sm font-semibold text-[#1a1f17]">
            {t("Name", "Nom")} *
            <input name="name" required maxLength={120} autoComplete="name" className={field} />
          </label>
          <label className="grid gap-2 text-sm font-semibold text-[#1a1f17]">
            {t("Company", "Société")}
            <input name="company" maxLength={120} autoComplete="organization" className={field} />
          </label>
          <label className="grid gap-2 text-sm font-semibold text-[#1a1f17]">
            {t("Phone / WhatsApp", "Téléphone / WhatsApp")} *
            <input name="phone" type="tel" required maxLength={30} autoComplete="tel" placeholder="6XX XX XX XX" className={field} />
          </label>
          <label className="grid gap-2 text-sm font-semibold text-[#1a1f17]">
            {t("Product", "Produit")} *
            <select name="product" required className={field}>
              {productOptions.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-2 text-sm font-semibold text-[#1a1f17]">
            {t("Quantity", "Quantité")}
            <input name="qty" maxLength={60} placeholder={t("e.g. 20 drums", "ex. 20 fûts")} className={field} />
          </label>
          <label className="grid gap-2 text-sm font-semibold text-[#1a1f17]">
            {t("Delivery town", "Ville de livraison")}
            <input name="town" maxLength={80} className={field} />
          </label>
          <label className="grid gap-2 text-sm font-semibold text-[#1a1f17] sm:col-span-2">
            {t("Message", "Message")}
            <textarea name="message" rows={4} maxLength={2000} className={`${field} h-auto resize-y py-3 leading-7`} />
          </label>

          {sent && (
            <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-800 sm:col-span-2">
              {t("WhatsApp opened with your request — press Send there.", "WhatsApp s’est ouvert avec votre demande — appuyez sur Envoyer.")}{" "}
              <a href={waUrl} target="_blank" rel="noopener noreferrer" className="font-bold underline">
                {t("Open again", "Rouvrir")}
              </a>
            </p>
          )}

          <div className="sm:col-span-2">
            <button
              type="submit"
              className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#14301f] px-6 text-base font-bold text-white transition hover:bg-[#1f4a30] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#3b673d]/40 sm:w-auto"
            >
              <Send className="h-4 w-4" />
              {t("Send by WhatsApp", "Envoyer par WhatsApp")}
            </button>
            <p className="mt-3 text-sm text-[#6a7268]">* {t("Required", "Obligatoire")}</p>
          </div>
        </form>
      </div>
    </section>
  );
}
