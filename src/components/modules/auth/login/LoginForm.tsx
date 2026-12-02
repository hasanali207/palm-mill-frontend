"use client";

import { setUser } from "@/Redux/Features/Auth/authSlice";
import { useAppDispatch } from "@/Redux/hook";
import { getHomePath } from "@/lib/route";
import { loginUser } from "@/services/auth";
import { MoveLeft } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import { AiFillEye, AiFillEyeInvisible } from "react-icons/ai";

// ==========================================================
// CONSTANTS
// ==========================================================

const BRAND_NAME = "Gilbrice Blocks";

// Must match the UserRole enum in prisma/schema.prisma.
// Change the paths to match your actual frontend routes.

// Only allow internal paths ("/something"), never "//evil.com" or "https://..."
const getSafeRedirect = (path: string | null) => {
  if (!path) return null;
  if (!path.startsWith("/") || path.startsWith("//")) return null;
  return path;
};

const inputClass = `
  w-full
  px-4
  py-2.5
  border
  border-gray-300
  rounded-lg
  bg-white
  text-black
  outline-none
  focus:ring-2
  focus:ring-blue-500
  disabled:opacity-60
`;

const labelClass = `
  block
  text-sm
  font-medium
  text-gray-600
  dark:text-gray-300
  mb-1
`;

// ==========================================================
// COMPONENT
// ==========================================================

const LoginForm = () => {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const searchParams = useSearchParams();

  const redirect = getSafeRedirect(searchParams.get("redirectPath"));

  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // ==========================================================
  // INPUT CHANGE
  // ==========================================================

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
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
        toast.error(res?.message || "Login information is incorrect.");
        return;
      }

      // ======================================================
      // BACKEND USER  (id, name, email, role, preferredLocale)
      // ======================================================

      const user = res?.data?.user;

      if (!user) {
        console.error("User missing from login response:", res);
        throw new Error("User information not found.");
      }

      // ======================================================
      // REDUX USER
      // ======================================================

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

      toast.success("Login successful");

      // ======================================================
      // REDIRECT
      // ======================================================

      if (redirect) {
        router.replace(redirect);
        return;
      }

      router.replace(getHomePath(user.role));
    } catch (error: any) {
      console.error("LOGIN ERROR:", error);
      toast.error(error?.message || "Login failed. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // ==========================================================
  // UI
  // ==========================================================

  return (
    <div className="min-h-screen overflow-hidden bg-slate-50 px-4 py-6 dark:bg-zinc-950 sm:px-6 lg:px-10">
      <div className="mx-auto grid min-h-[calc(100vh-3rem)] w-full max-w-7xl items-center gap-8 lg:grid-cols-2 lg:gap-12">
        {/* LEFT — IMAGE & BRAND */}
        <section className="relative hidden min-h-[660px] overflow-hidden rounded-[2rem] bg-blue-950 lg:block">
          <Image
            src="/blocks.jpeg"
            alt="Gilbrice Blocks concrete block manufacturing"
            fill
            priority
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-cover"
          />

          <div className="absolute inset-0 bg-gradient-to-br from-blue-950/90 via-blue-950/60 to-slate-950/30" />

          <div className="relative z-10 flex h-full min-h-[660px] flex-col justify-between p-10 xl:p-14">
            <div>
              <div className="inline-flex items-center gap-3 rounded-2xl border border-white/20 bg-white/10 px-4 py-3 backdrop-blur-md">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-xl font-black text-blue-700">
                  G
                </div>

                <div>
                  <p className="text-lg font-bold tracking-wide text-white">
                    {BRAND_NAME}
                  </p>
                  <p className="text-xs text-blue-100">
                    Production Management System
                  </p>
                </div>
              </div>
            </div>

            <div className="max-w-lg">
              <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-medium text-blue-50 backdrop-blur">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                Smarter manufacturing starts here
              </span>

              <h1 className="text-4xl font-bold leading-tight tracking-tight text-white xl:text-5xl">
                Build Stronger.
                <br />
                Manage Smarter.
              </h1>

              <p className="mt-5 max-w-md text-base leading-7 text-blue-100/90">
                Manage your orders, production, inventory and deliveries from
                one organized workspace.
              </p>

              <div className="mt-9 grid grid-cols-3 gap-3">
                {[
                  { title: "Orders", subtitle: "Order tracking" },
                  { title: "Production", subtitle: "Batch control" },
                  { title: "Inventory", subtitle: "Stock overview" },
                ].map((item) => (
                  <div
                    key={item.title}
                    className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md"
                  >
                    <p className="text-sm font-semibold text-white">
                      {item.title}
                    </p>
                    <p className="mt-1 text-xs leading-5 text-blue-100/80">
                      {item.subtitle}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <p className="text-sm text-blue-100/70">
              © {new Date().getFullYear()} {BRAND_NAME}. All rights reserved.
            </p>
          </div>
        </section>

        {/* MOBILE IMAGE */}
        <div className="relative h-44 overflow-hidden rounded-3xl bg-blue-950 lg:hidden">
          <Image
            src="/images/login-hero.jpg"
            alt="Concrete block production"
            fill
            priority
            sizes="100vw"
            className="object-cover"
          />

          <div className="absolute inset-0 bg-gradient-to-r from-blue-950/90 to-blue-900/40" />

          <div className="relative z-10 flex h-full items-end p-5">
            <div>
              <p className="text-xl font-bold text-white">{BRAND_NAME}</p>
              <p className="mt-1 text-sm text-blue-100">
                Production Management System
              </p>
            </div>
          </div>
        </div>

        {/* RIGHT — LOGIN FORM */}
        <section className="mx-auto w-full max-w-md lg:max-w-[440px]">
          <div className="mb-8 text-center">
            <div className="mx-auto mb-4 flex items-center justify-center ">
              <Image
                src="/logo.png"
                alt="Concrete block production"
                width={80}
                height={80}
                className="h-20 w-20 rounded-md object-fill"
              />
            </div>

            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-blue-600 dark:text-blue-400">
              Welcome back
            </p>

            <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
              Sign in to your account
            </h2>

            <p className="mt-3 text-sm leading-6 text-slate-500 dark:text-zinc-400">
              Enter your credentials to access your dashboard.
            </p>
          </div>

          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xl shadow-slate-200/40 dark:border-zinc-800 dark:bg-zinc-900 dark:shadow-black/20 sm:p-8">
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* EMAIL */}
              <div>
                <label
                  htmlFor="email"
                  className="mb-2 block text-sm font-semibold text-slate-700 dark:text-zinc-200"
                >
                  Email address
                </label>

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
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-800/70 dark:text-white dark:focus:bg-zinc-800"
                />
              </div>

              {/* PASSWORD */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label
                    htmlFor="password"
                    className="block text-sm font-semibold text-slate-700 dark:text-zinc-200"
                  >
                    Password
                  </label>
                </div>

                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    name="password"
                    value={formData.password}
                    onChange={handleInputChange}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    disabled={isSubmitting}
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 pr-12 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-800/70 dark:text-white dark:focus:bg-zinc-800"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    disabled={isSubmitting}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-500 transition hover:text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:opacity-50 dark:text-zinc-400"
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                  >
                    {showPassword ? (
                      <AiFillEyeInvisible size={22} />
                    ) : (
                      <AiFillEye size={22} />
                    )}
                  </button>
                </div>
              </div>

              {/* FORGOT PASSWORD */}
              <div className="flex justify-end">
                <Link
                  href="/forgot-password"
                  className="text-sm font-semibold text-blue-600 transition hover:text-blue-700 hover:underline dark:text-blue-400"
                >
                  Forgot password?
                </Link>
              </div>

              {/* SUBMIT */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="group flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition hover:-translate-y-0.5 hover:bg-blue-700 hover:shadow-xl hover:shadow-blue-600/25 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/30 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    Signing in...
                  </>
                ) : (
                  <>
                    Login to Dashboard
                    <span className="text-lg transition-transform group-hover:translate-x-1">
                      →
                    </span>
                  </>
                )}
              </button>
            </form>

            <div className="my-6 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200 dark:bg-zinc-800" />
              <span className="text-xs text-slate-400">SECURE ACCESS</span>
              <div className="h-px flex-1 bg-slate-200 dark:bg-zinc-800" />
            </div>

            <p className="text-center text-xs leading-5 text-slate-500 dark:text-zinc-400">
              Your account is protected. Sign in only from a trusted device.
            </p>
          </div>

          {/* BACK TO HOME */}
          <div className="mt-6 text-center">
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 transition hover:text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-zinc-400 dark:hover:text-blue-400"
            >
              <MoveLeft size={18} />
              Back to Home
            </Link>
          </div>

          <p className="mt-5 text-center text-xs text-slate-400 lg:hidden">
            © {new Date().getFullYear()} {BRAND_NAME}
          </p>
        </section>
      </div>
    </div>
  );
};

export default LoginForm;
