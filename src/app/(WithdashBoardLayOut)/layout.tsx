"use client";

import SyncBar from "@/components/Dashboard/Mill/SyncBar";
import { LangSwitch } from "@/components/Dashboard/Mill/ui";
import Sidebar from "@/components/Dashboard/SideBar";
import { adoptServerLang } from "@/lib/mill/i18n";
import { startAutoSync } from "@/lib/mill/sync";
import { getMenus } from "@/lib/menuconfig";
import { ROLE_LABEL, getDashboardPath, normalizeRole } from "@/lib/route";
import { logout, selectCurrentUser } from "@/Redux/Features/Auth/authSlice";
import { LogOut, Menu } from "lucide-react";
import { useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  const dispatch = useDispatch();
  const router = useRouter();

  const currentUser = useSelector(selectCurrentUser);

  // role from the token, normalised to the Prisma enum (OWNER, ADMIN, …)
  const role = normalizeRole(currentUser?.role);
  const displayName = currentUser?.name || currentUser?.email || "User";

  // offline engine: keeps records + pictures on the phone and sends them when online
  useEffect(() => {
    startAutoSync();
  }, []);

  // mill screens in the user's language (FR / EN from the profile)
  useEffect(() => {
    adoptServerLang(currentUser?.preferredLocale);
  }, [currentUser?.preferredLocale]);

  // keep this role's pages on the phone so the dashboard opens without network
  useEffect(() => {
    if (!role || !("serviceWorker" in navigator) || process.env.NODE_ENV !== "production") return;
    const urls = (getMenus(role)[role] ?? [])
      .flatMap((m) => [m.href, ...(m.sub ?? []).map((x) => x.href)])
      .filter((h): h is string => !!h && h.startsWith("/") && h !== "/" && h !== "/logout");
    const base = getDashboardPath(role);
    const views = ["reception", "suppliers", "batches"].map((p) => `${base}/${p}/view`);
    navigator.serviceWorker
      .register("/mill-sw.js", { scope: "/" })
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => reg.active?.postMessage({ type: "PRECACHE", urls: [...urls, ...views] }))
      .catch(() => {});
  }, [role]);

  const handleLogout = () => {
    dispatch(logout());
    router.push("/login");
  };

  return (
    <div className="flex h-screen overflow-hidden bg-background print:block print:h-auto print:overflow-visible print:bg-white">
      {/* DESKTOP SIDEBAR */}
      <div className="hidden shrink-0 md:block print:!hidden">
        {role && <Sidebar open={open} setOpen={setOpen} userRole={role} />}
      </div>

      {/* MOBILE SIDEBAR */}
      {mobileOpen && (
        <>
          <div
            className="fixed inset-0 z-20 bg-slate-950/50 md:hidden"
            onClick={() => setMobileOpen(false)}
          />
          <div className="fixed top-0 left-0 z-30 h-full md:hidden">
            {role && (
              <Sidebar
                open={true}
                setOpen={() => {}}
                userRole={role}
                onClose={() => setMobileOpen(false)}
              />
            )}
          </div>
        </>
      )}

      {/* RIGHT SIDE */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden print:block print:overflow-visible">
        <header className="flex h-16 shrink-0 items-center gap-3 border-b border-border bg-card px-4 sm:px-6 print:hidden">
          <button
            type="button"
            className="ui-btn ui-btn-ghost ui-btn-icon md:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
          >
            <Menu size={20} />
          </button>

          <div className="hidden md:block">
            <p className="text-[11px] font-semibold tracking-[0.14em] text-gold-600 uppercase">
              {role ? ROLE_LABEL[role] : "Dashboard"}
            </p>
            <p className="text-sm font-semibold text-slate-800">
              {process.env.NEXT_PUBLIC_MILL_NAME || "Palm Oil Mill"}
            </p>
          </div>

          <div className="ml-auto flex items-center gap-3">
            <LangSwitch />
            <div className="hidden text-right sm:block">
              <p className="text-sm leading-tight font-semibold text-slate-800">
                {displayName}
              </p>
              <p className="text-xs text-slate-500">
                {role ? ROLE_LABEL[role] : (currentUser?.role ?? "")}
              </p>
            </div>

            <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-50 text-sm font-bold text-brand-700 ring-1 ring-brand-100">
              {displayName.charAt(0).toUpperCase()}
            </span>

            <button
              type="button"
              onClick={handleLogout}
              className="ui-btn ui-btn-sm ui-btn-danger-soft"
            >
              <LogOut size={14} />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        <div className="print:hidden">
          <SyncBar />
        </div>
        <main className="flex-1 overflow-y-auto print:overflow-visible">{children}</main>
      </div>
    </div>
  );
}
