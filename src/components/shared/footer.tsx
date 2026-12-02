"use client";

import { Clock3, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import Link from "next/link";
import { useLang } from "../Homepages/LanguageProvider";
import { SITE } from "../Homepages/siteConfig";

export default function Footer() {
  const { t, lang } = useLang();

  const siteLinks = [
    { href: "/#about", label: t("About", "À propos") },
    { href: "/#process", label: t("Process", "Production") },
    { href: "/#products", label: t("Products", "Produits") },
    { href: "/#farmers", label: t("Sell your fruit", "Vendre vos régimes") },
    { href: "/#contact", label: t("Ask for a price", "Demander un prix") },
  ];

  return (
    <footer className="bg-[#102618] text-[#a9bfae]">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 pb-10 pt-14 sm:grid-cols-2 sm:px-8 lg:grid-cols-[1.4fr_1fr_1.2fr] lg:px-12">
        {/* brand */}
        <div>
          <Link href="/" className="inline-flex items-center gap-3 text-white">
            <span className="grid h-11 w-11 place-items-center rounded-lg bg-[#d9963f] font-extrabold text-[#2b1a08]">PM</span>
            <span className="text-lg font-extrabold">{SITE.millName}</span>
          </Link>
          <p className="mt-4 max-w-sm leading-7">
            {t(
              `Buying fresh fruit bunches and producing crude palm oil and kernels in ${SITE.town}, Cameroon.`,
              `Achat de régimes et production d’huile de palme brute et de palmistes à ${SITE.town}, Cameroun.`,
            )}
          </p>
        </div>

        {/* links */}
        <nav aria-label={t("Footer", "Pied de page")}>
          <h3 className="mb-4 font-bold text-white">{t("The mill", "L’huilerie")}</h3>
          <ul className="grid gap-2.5">
            {siteLinks.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="font-medium text-[#e8efe6] transition hover:text-[#e9b86a]">
                  {l.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/login" className="font-medium text-[#e8efe6] transition hover:text-[#e9b86a]">
                {t("Staff login", "Connexion du personnel")}
              </Link>
            </li>
          </ul>
        </nav>

        {/* contact */}
        <div>
          <h3 className="mb-4 font-bold text-white">{t("Contact", "Contact")}</h3>
          <ul className="grid gap-3">
            <li className="flex items-center gap-3">
              <Phone className="h-4 w-4 shrink-0 text-[#e9b86a]" />
              <a href={`tel:${SITE.phoneTel}`} className="text-[#e8efe6] hover:text-[#e9b86a]">{SITE.phoneDisplay}</a>
            </li>
            <li className="flex items-center gap-3">
              <MessageCircle className="h-4 w-4 shrink-0 text-[#e9b86a]" />
              <a href={`https://wa.me/${SITE.whatsapp}`} className="text-[#e8efe6] hover:text-[#e9b86a]">WhatsApp</a>
            </li>
            <li className="flex items-center gap-3">
              <Mail className="h-4 w-4 shrink-0 text-[#e9b86a]" />
              <a href={`mailto:${SITE.email}`} className="break-all text-[#e8efe6] hover:text-[#e9b86a]">{SITE.email}</a>
            </li>
            <li className="flex items-center gap-3">
              <Clock3 className="h-4 w-4 shrink-0 text-[#e9b86a]" />
              <span>{SITE.hours[lang]}</span>
            </li>
            <li className="flex items-start gap-3">
              <MapPin className="mt-1 h-4 w-4 shrink-0 text-[#e9b86a]" />
              <span>{SITE.address}, {SITE.country[lang]}</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-[#24432f]">
        <p className="mx-auto max-w-7xl px-5 py-5 text-sm sm:px-8 lg:px-12">
          © {new Date().getFullYear()} {SITE.millName}. {t("All rights reserved.", "Tous droits réservés.")}
        </p>
      </div>
    </footer>
  );
}
