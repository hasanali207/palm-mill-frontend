"use client";

import { getDashboardPath } from "@/lib/route";
import { logout, selectCurrentUser } from "@/Redux/Features/Auth/authSlice";
import { useAppDispatch, useAppSelector } from "@/Redux/hook";
import { persistor } from "@/Redux/store";
import { LayoutDashboard, Lock, LogOut, Menu, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import LangSwitch from "../Homepages/LangSwitch";
import { useLang } from "../Homepages/LanguageProvider";
import { SITE } from "../Homepages/siteConfig";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";

const NavBar = () => {
  const { t } = useLang();
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const dispatch = useAppDispatch();
  const currentUser = useAppSelector(selectCurrentUser);
  const user = useAppSelector((state) => state.auth.user);
  const router = useRouter();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const handleLogOut = () => {
    dispatch(logout());
    persistor.purge();
    router.push("/");
  };

  // "/#…" so the links also work from /login, /about …
  const links = [
    { href: "/#about", label: t("About", "À propos") },
    { href: "/#process", label: t("Process", "Production") },
    { href: "/#products", label: t("Products", "Produits") },
    { href: "/#farmers", label: t("Sell your fruit", "Vendre vos régimes") },
    { href: "/#contact", label: t("Contact", "Contact") },
  ];

  return (
    <header
      className={`sticky top-0 z-50 w-full border-b text-[#e8efe6] transition-colors duration-300 ${
        scrolled ? "border-[#24432f] bg-[#102618]/95 shadow-lg backdrop-blur-md" : "border-transparent bg-[#102618]"
      }`}
    >
      <div className="mx-auto flex h-[72px] max-w-7xl items-center gap-4 px-4 sm:px-6 lg:px-12">
        {/* logo — same badge as the dashboard sidebar */}
        <Link href="/" className="flex min-w-0 items-center gap-3 text-white" onClick={() => setIsOpen(false)}>
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[#d9963f] text-sm font-extrabold text-[#2b1a08]">PM</span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-[16px] font-extrabold">{SITE.millName}</span>
            <span className="hidden truncate text-xs text-[#a9bfae] sm:block">
              {t("Crude palm oil · Kernels · FFB buying", "Huile brute · Palmistes · Achat de régimes")}
            </span>
          </span>
        </Link>

        {/* desktop links */}
        <nav aria-label={t("Main", "Principal")} className="ml-auto hidden items-center gap-7 lg:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="text-[15px] font-semibold text-[#e8efe6] transition hover:text-[#e9b86a]">
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-3 lg:ml-6">
          <LangSwitch className="hidden sm:inline-flex" />

          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e9b86a]">
                <Avatar className="h-10 w-10 cursor-pointer">
                  <AvatarImage src={currentUser?.profilePicture} className="rounded-full" />
                  <AvatarFallback className="bg-[#d9963f] font-bold text-[#2b1a08]">
                    {String((user as any)?.name || (user as any)?.email || "U").charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-48 border-[#24432f] bg-[#102618] text-white">
                <DropdownMenuLabel className="text-[#a9bfae]">{user.role}</DropdownMenuLabel>
                <DropdownMenuSeparator className="bg-[#24432f]" />
                <DropdownMenuItem asChild className="cursor-pointer focus:bg-white/10 focus:text-white">
                  <Link href={getDashboardPath(user?.role)} className="flex items-center gap-2">
                    <LayoutDashboard size={18} />
                    {t("Dashboard", "Tableau de bord")}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleLogOut} className="flex cursor-pointer items-center gap-2 focus:bg-white/10 focus:text-white">
                  <LogOut size={18} /> {t("Log out", "Déconnexion")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Link
              href="/login"
              className="hidden min-h-10 items-center gap-2 rounded-lg bg-[#d9963f] px-4 text-[15px] font-bold text-[#2b1a08] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e9b86a] sm:inline-flex"
            >
              <Lock size={16} />
              {t("Staff login", "Connexion")}
            </Link>
          )}

          {/* mobile menu button */}
          <button
            type="button"
            className="grid h-11 w-11 place-items-center rounded-lg text-white hover:bg-white/10 lg:hidden"
            aria-label={isOpen ? t("Close menu", "Fermer le menu") : t("Open menu", "Ouvrir le menu")}
            aria-expanded={isOpen}
            aria-controls="mobile-menu"
            onClick={() => setIsOpen(!isOpen)}
          >
            {isOpen ? <X size={26} /> : <Menu size={26} />}
          </button>
        </div>
      </div>

      {/* mobile menu */}
      {isOpen && (
        <div id="mobile-menu" className="border-t border-[#24432f] bg-[#102618] lg:hidden">
          <nav aria-label={t("Mobile", "Mobile")} className="mx-auto grid max-w-7xl gap-1 px-4 py-4 sm:px-6">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setIsOpen(false)}
                className="rounded-lg px-3 py-3 text-base font-semibold text-[#e8efe6] hover:bg-white/5"
              >
                {l.label}
              </Link>
            ))}
            <div className="mt-3 flex items-center justify-between gap-3 border-t border-[#24432f] pt-4">
              <LangSwitch />
              {!user && (
                <Link
                  href="/login"
                  onClick={() => setIsOpen(false)}
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#d9963f] px-4 font-bold text-[#2b1a08]"
                >
                  <Lock size={16} />
                  {t("Staff login", "Connexion")}
                </Link>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
};

export default NavBar;
