"use client";

import { setUser } from "@/Redux/Features/Auth/authSlice";
import { useAppDispatch } from "@/Redux/hook";
import LangSwitch from "@/components/Homepages/LangSwitch";
import { useLang } from "@/components/Homepages/LanguageProvider";
import { IMAGES, SITE } from "@/components/Homepages/siteConfig";
import { getHomePath } from "@/lib/route";
import { loginUser } from "@/services/auth";
import {
  ArrowRight,
  Factory,
  Lock,
  Mail,
  MoveLeft,
  Scale,
  Wallet,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import { AiFillEye, AiFillEyeInvisible } from "react-icons/ai";

// ==========================================================
// HELPERS
// ==========================================================

// Only allow internal paths ("/something"), never "//evil.com" or "https://..."
const getSafeRedirect = (path: string | null) => {
  if (!path) return null;
  if (!path.startsWith("/") || path.startsWith("//")) return null;
  return path;
};

const inputClass =
  "w-full min-h-12 rounded-xl border border-[#BAD1BF] bg-[#f6fafa] py-3 pl-11 pr-4 text-base text-[#17302a] outline-none transition placeholder:text-[#7d918a] focus:border-[#b33b23] focus:bg-white focus:ring-4 focus:ring-[#b33b23]/12 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-800/70 dark:text-white dark:focus:bg-zinc-800 sm:text-sm";

// ==========================================================
// COMPONENT
// ==========================================================

const LoginForm = () => {
  const { t } = useLang();
  const dispatch = useAppDispatch();
  const router = useRouter();
  const searchParams = useSearchParams();

  const redirect = getSafeRedirect(searchParams.get("redirectPath"));

  const [formData, setFormData] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // ==========================================================
  // LOGIN
  // ==========================================================

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);

    try {
      const res = await loginUser({
        email: formData.email.trim().toLowerCase(),
        password: formData.password,
      });

      if (!res?.success) {
        toast.error(
          res?.message ||
            t("Login information is incorrect.", "Identifiants incorrects."),
        );
        return;
      }

      // BACKEND USER (id, name, email, role, preferredLocale)
      const user = res?.data?.user;

      if (!user) {
        console.error("User missing from login response:", res);
        throw new Error(
          t(
            "User information not found.",
            "Informations utilisateur introuvables.",
          ),
        );
      }

      dispatch(
        setUser({
          user: {
            id: user.id,
            username: user.email,
            name: user.name,
            email: user.email,
            role: user.role,
            preferredLocale: user.preferredLocale,
          },
          token: res.data.accessToken,
        }),
      );

      toast.success(t("Login successful", "Connexion réussie"));

      if (redirect) {
        router.replace(redirect);
        return;
      }

      router.replace(getHomePath(user.role));
    } catch (error: any) {
      console.error("LOGIN ERROR:", error);
      toast.error(
        error?.message ||
          t(
            "Login failed. Please try again.",
            "Échec de la connexion. Réessayez.",
          ),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const modules = [
    {
      icon: Scale,
      title: t("Reception", "Réception"),
      subtitle: t("Weighbridge tickets", "Tickets de pesée"),
    },
    {
      icon: Factory,
      title: t("Production", "Production"),
      subtitle: t("Batches & stages", "Lots et étapes"),
    },
    {
      icon: Wallet,
      title: t("Payments", "Paiements"),
      subtitle: t("Supplier payouts", "Paiement planteurs"),
    },
  ];

  // ==========================================================
  // UI
  // ==========================================================

  return (
    <div className="min-h-screen overflow-hidden bg-[#EAF1F1] px-4 py-6 dark:bg-zinc-950 sm:px-6 lg:px-10">
      <div className="mx-auto grid min-h-[calc(100vh-3rem)] w-full max-w-7xl items-center gap-8 lg:grid-cols-2 lg:gap-12">
        {/* LEFT — IMAGE & BRAND (desktop) */}
        <section className="relative hidden min-h-[660px] overflow-hidden rounded-[2rem] bg-[#D3E0D0] ring-1 ring-[#BAD1BF] lg:block">
          <Image
            src={IMAGES.loginBg}
            alt={t(
              "Palm oil storage tanks beside the plantation",
              "Cuves d’huile de palme près de la plantation",
            )}
            fill
            priority
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-cover"
          />
          {/* light sage fade so the text stays readable without going dark */}
          <div className="absolute inset-0 bg-gradient-to-b from-[#EAF1F1]/10 via-[#EAF1F1]/45 to-[#EAF1F1]/95" />

          <div className="relative z-10 flex h-full min-h-[660px] flex-col justify-between p-10 xl:p-14">
            <div className="inline-flex w-fit items-center gap-3 rounded-2xl bg-white/85 px-4 py-3 shadow-sm ring-1 ring-[#BAD1BF] backdrop-blur-md">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#b33b23] text-base font-black text-white">
                PM
              </span>
              <div>
                <p className="text-lg font-bold text-[#17302a]">
                  {SITE.millName}
                </p>
                <p className="text-xs text-[#3f5a50]">
                  {t(
                    "Mill management system",
                    "Système de gestion de l’huilerie",
                  )}
                </p>
              </div>
            </div>

            <div className="max-w-lg">
              <span className="mb-5 inline-flex items-center gap-2 rounded-full bg-white/85 px-4 py-2 text-sm font-semibold text-[#2f5a48] ring-1 ring-[#BAD1BF] backdrop-blur">
                <span className="h-2 w-2 rounded-full bg-[#4f8a4b]" />
                {t(
                  "Works offline on the mill floor",
                  "Fonctionne sans réseau à l’usine",
                )}
              </span>

              <h1 className="text-balance text-4xl font-extrabold leading-tight tracking-tight text-[#17302a] xl:text-5xl">
                {t(
                  "From fresh fruit to clean oil — every kilo on record.",
                  "Du régime frais à l’huile propre — chaque kilo enregistré.",
                )}
              </h1>

              <p className="mt-5 max-w-md text-base leading-7 text-[#3f5a50]">
                {t(
                  "Weigh fruit, run batches, track machines and pay farmers from one workspace.",
                  "Pesez les régimes, suivez les lots et les machines, payez les planteurs depuis un seul espace.",
                )}
              </p>

              <div className="mt-9 grid grid-cols-3 gap-3">
                {modules.map((m) => (
                  <div
                    key={m.title}
                    className="rounded-2xl bg-white/90 p-4 shadow-sm ring-1 ring-[#BAD1BF]"
                  >
                    <m.icon className="h-5 w-5 text-[#b33b23]" />
                    <p className="mt-2 text-sm font-bold text-[#17302a]">
                      {m.title}
                    </p>
                    <p className="mt-0.5 text-xs leading-5 text-[#3f5a50]">
                      {m.subtitle}
                    </p>
                  </div>
                ))}
              </div>

              <p className="mt-8 text-sm text-[#3f5a50]">
                © {new Date().getFullYear()} {SITE.millName}.{" "}
                {t("All rights reserved.", "Tous droits réservés.")}
              </p>
            </div>
          </div>
        </section>

        {/* MOBILE IMAGE */}
        <div className="relative h-44 overflow-hidden rounded-3xl bg-[#D3E0D0] ring-1 ring-[#BAD1BF] lg:hidden">
          <Image
            src={IMAGES.hero}
            alt={t(
              "Palm oil mill tanks at sunrise",
              "Cuves de l’huilerie au lever du soleil",
            )}
            fill
            priority
            sizes="100vw"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#EAF1F1]/95 via-[#EAF1F1]/50 to-transparent" />
          <div className="relative z-10 flex h-full items-end gap-3 p-5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#b33b23] text-sm font-black text-white">
              PM
            </span>
            <div>
              <p className="text-lg font-bold leading-tight text-[#17302a]">
                {SITE.millName}
              </p>
              <p className="text-sm text-[#3f5a50]">
                {t(
                  "Mill management system",
                  "Système de gestion de l’huilerie",
                )}
              </p>
            </div>
          </div>
        </div>

        {/* RIGHT — LOGIN FORM */}
        <section className="mx-auto w-full max-w-md lg:max-w-[440px]">
          <div className="mb-4 flex justify-end">
            <LangSwitch />
          </div>

          <div className="mb-8 text-center">
            <p className="text-sm font-bold text-[#b33b23]">
              {t("Staff access", "Accès du personnel")}
            </p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-[#17302a] dark:text-white sm:text-4xl">
              {t("Sign in to the mill", "Connexion à l’huilerie")}
            </h2>
            <p className="mt-3 text-sm leading-6 text-[#3f5a50] dark:text-zinc-400">
              {t(
                "Use the email and password the mill owner gave you.",
                "Utilisez l’e-mail et le mot de passe donnés par le propriétaire.",
              )}
            </p>
          </div>

          <div className="rounded-3xl border border-[#D3E0D0] bg-white p-6 shadow-xl shadow-[#2f5a48]/10 dark:border-zinc-800 dark:bg-zinc-900 dark:shadow-black/20 sm:p-8">
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* EMAIL */}
              <div>
                <label
                  htmlFor="email"
                  className="mb-2 block text-sm font-semibold text-[#17302a] dark:text-zinc-200"
                >
                  {t("Email address", "Adresse e-mail")}
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#62786e]" />
                  <input
                    id="email"
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    placeholder="you@example.com"
                    autoComplete="email"
                    disabled={isSubmitting}
                    required
                    className={inputClass}
                  />
                </div>
              </div>

              {/* PASSWORD */}
              <div>
                <label
                  htmlFor="password"
                  className="mb-2 block text-sm font-semibold text-[#17302a] dark:text-zinc-200"
                >
                  {t("Password", "Mot de passe")}
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#62786e]" />
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    name="password"
                    value={formData.password}
                    onChange={handleInputChange}
                    placeholder={t(
                      "Enter your password",
                      "Saisissez votre mot de passe",
                    )}
                    autoComplete="current-password"
                    disabled={isSubmitting}
                    required
                    className={`${inputClass} pr-12`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    disabled={isSubmitting}
                    className="absolute right-2 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-lg text-[#62786e] transition hover:text-[#b33b23] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b33b23] disabled:opacity-50 dark:text-zinc-400"
                    aria-label={
                      showPassword
                        ? t("Hide password", "Masquer le mot de passe")
                        : t("Show password", "Afficher le mot de passe")
                    }
                  >
                    {showPassword ? (
                      <AiFillEyeInvisible size={22} />
                    ) : (
                      <AiFillEye size={22} />
                    )}
                  </button>
                </div>
                {/* there is no self-service reset: the owner sets a new password in Users */}
                <p className="mt-2 text-xs leading-5 text-[#4a5e55]">
                  {t(
                    "Forgot your password? Ask the mill owner to set a new one in Users.",
                    "Mot de passe oublié ? Demandez au propriétaire d’en définir un nouveau dans Utilisateurs.",
                  )}
                </p>
              </div>

              {/* SUBMIT */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="group flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#b33b23] px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-[#b33b23]/20 transition hover:bg-[#93301d] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#b33b23]/30 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    {t("Signing in…", "Connexion…")}
                  </>
                ) : (
                  <>
                    {t("Sign in", "Se connecter")}
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </>
                )}
              </button>
            </form>

            <div className="my-6 flex items-center gap-3">
              <div className="h-px flex-1 bg-[#D3E0D0] dark:bg-zinc-800" />
              <span className="text-xs font-semibold text-[#62786e]">
                {t("Secure access", "Accès sécurisé")}
              </span>
              <div className="h-px flex-1 bg-[#D3E0D0] dark:bg-zinc-800" />
            </div>

            <p className="text-center text-xs leading-5 text-[#4a5e55] dark:text-zinc-400">
              {t(
                "Sign in on the mill phones once while online — after that the app also works offline.",
                "Connectez-vous une fois avec du réseau — l’application fonctionne ensuite hors ligne.",
              )}
            </p>
          </div>

          {/* BACK TO HOME */}
          <div className="mt-6 text-center">
            <Link
              href="/"
              className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-[#3f5a50] transition hover:text-[#b33b23] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b33b23] dark:text-zinc-400"
            >
              <MoveLeft size={18} />
              {t("Back to website", "Retour au site")}
            </Link>
          </div>

          <p className="mt-5 text-center text-xs text-[#62786e] lg:hidden">
            © {new Date().getFullYear()} {SITE.millName}
          </p>
        </section>
      </div>
    </div>
  );
};

export default LoginForm;
