"use client";

import { getMenus, type UserRole } from "@/lib/menuconfig";
import { ROLE_LABEL } from "@/lib/route";
import ProtectedRouteModal from "@/utils/ProtectedRouteModal";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronDown,
  Lock,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

interface SidebarProps {
  open: boolean;
  setOpen: (value: boolean) => void;
  onClose?: () => void;
  userRole?: UserRole;
}


/** true when `pathname` is `href` or a child route of it */
const matchPath = (pathname: string, href?: string) => {
  if (!href || href === "#") return false;
  if (pathname === href) return true;
  return pathname.startsWith(href.endsWith("/") ? href : `${href}/`);
};

export default function Sidebar({
  open,
  setOpen,
  onClose,
  userRole,
}: SidebarProps) {
  const pathname = usePathname() ?? "";
  const router = useRouter();

  /* accordion: শুধু একটা key ওপেন থাকবে */
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);

  /* collapsed sidebar hover flyout */
  const [flyoutKey, setFlyoutKey] = useState<string | null>(null);
  const [flyoutPos, setFlyoutPos] = useState({ top: 0, left: 0 });
  const itemRefs = useRef<Record<string, HTMLElement | null>>({});
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [targetPath, setTargetPath] = useState("");

  const menu = useMemo(
    () => (userRole ? (getMenus(userRole)[userRole] ?? []) : []),
    [userRole],
  );

  /* longest matching href wins, so "/dashboard" isn't active on "/dashboard/orders" */
  const activeHref = useMemo(() => {
    const hrefs = menu.flatMap((item) => [
      item.href,
      ...(item.sub ?? []).map((sub) => sub.href),
    ]);
    return hrefs
      .filter((href): href is string => matchPath(pathname, href))
      .sort((a, b) => b.length - a.length)[0];
  }, [menu, pathname]);
  const isActiveHref = (href?: string) => !!href && href === activeHref;

  /* যে dropdown-এর ভেতরে active route আছে সেটা auto open থাকবে */
  useEffect(() => {
    const activeParent = menu.find((item) =>
      item.sub?.some((sub) => isActiveHref(sub.href)),
    );
    if (activeParent) setOpenDropdown(activeParent.name.toLowerCase());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeHref, menu]);

  useEffect(
    () => () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
    },
    [],
  );

  const toggleDropdown = (name: string) => {
    setOpenDropdown((prev) => (prev === name ? null : name));
  };

  const showFlyout = (key: string) => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    const el = itemRefs.current[key];
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setFlyoutPos({
      top: rect.top + window.scrollY,
      left: rect.right + window.scrollX + 10,
    });
    setFlyoutKey(key);
  };

  const scheduleHideFlyout = () => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setFlyoutKey(null), 150);
  };

  const cancelHideFlyout = () => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
  };

  const handleNavigation = () => {
    setFlyoutKey(null);
    onClose?.();
  };

  const handleProtectedRouteClick = (path: string) => {
    setTargetPath(path);
    setModalOpen(true);
    setFlyoutKey(null);
  };

  /*
   * NOTE: NEXT_PUBLIC_* variables are bundled into the browser, so this check
   * is only a UI convenience — the real protection must be on the backend
   * (role-based auth on the API routes these pages call).
   */
  const handleConfirm = (password: string) => {
    const transactionPassword = process.env.NEXT_PUBLIC_TRANSACTION_PW;

    if (!transactionPassword) {
      console.error("NEXT_PUBLIC_TRANSACTION_PW is not configured.");
      alert("Protected route configuration is missing.");
      return;
    }

    if (password !== transactionPassword) {
      alert("Incorrect password");
      return;
    }

    router.push(targetPath);
    setModalOpen(false);
    onClose?.();
  };

  const roleLabel = userRole ? ROLE_LABEL[userRole] : "";

  /* ------------------------------ class helpers ------------------------------ */
  const itemBase =
    "group relative flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-[14px] font-medium transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring/60";
  const itemIdle =
    "text-sidebar-foreground/85 hover:bg-white/50 hover:text-sidebar-accent-foreground";
  const itemActive =
    "bg-sidebar-accent text-sidebar-accent-foreground font-semibold shadow-[inset_0_0_0_1px_rgb(47_90_72/0.12)]";

  const iconBase =
    "grid h-8 w-8 shrink-0 place-items-center rounded-lg transition-colors";
  const iconIdle = "text-sidebar-foreground/75 group-hover:text-sidebar-accent-foreground";
  const iconActive = "bg-sidebar-primary text-sidebar-primary-foreground";

  return (
    <>
      <motion.aside
        animate={{ width: open ? 272 : 72 }}
        transition={{ type: "tween", duration: 0.22, ease: "easeOut" }}
        className="relative flex h-full flex-col overflow-hidden border-r border-sidebar-border bg-sidebar text-sidebar-foreground"
      >
        {/* subtle brand glow */}

        {/* ===================== HEADER ===================== */}
        <div
          className={`relative flex h-16 shrink-0 items-center border-b border-sidebar-border ${
            open ? "justify-between px-4" : "justify-center px-2"
          }`}
        >
          {open && (
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary text-sm font-bold text-white">
                PM
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-[15px] font-bold tracking-tight text-sidebar-accent-foreground">
                  {process.env.NEXT_PUBLIC_MILL_NAME || "Palm Oil Mill"}
                </span>
                <span className="block truncate text-[11px] font-medium text-sidebar-foreground/60">
                  Reception · Production · Payments
                </span>
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={() => (onClose ? onClose() : setOpen(!open))}
            aria-label={
              onClose
                ? "Close sidebar"
                : open
                  ? "Collapse sidebar"
                  : "Expand sidebar"
            }
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-sidebar-foreground/70 transition hover:bg-white/50 hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring/60 focus-visible:outline-none"
          >
            {onClose ? (
              <X size={18} />
            ) : open ? (
              <PanelLeftClose size={18} />
            ) : (
              <PanelLeftOpen size={18} />
            )}
          </button>
        </div>

        {/* ===================== NAVIGATION ===================== */}
        <nav className="sidebar-scroll relative flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {open && (
            <p className="px-2.5 pb-2 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-sidebar-foreground/45">
              Menu
            </p>
          )}

          {menu.map((item) => {
            const Icon = item.icon;
            const isDropdown = Array.isArray(item.sub) && item.sub.length > 0;
            const dropdownKey = item.name.toLowerCase();
            const isOpenDropdown = openDropdown === dropdownKey;
            const isFlyoutOpen = flyoutKey === dropdownKey;

            const isActive = isDropdown
              ? !!item.sub?.some((sub) => isActiveHref(sub.href))
              : isActiveHref(item.href);

            return (
              <div
                key={item.name}
                onMouseEnter={() =>
                  !open && isDropdown && showFlyout(dropdownKey)
                }
                onMouseLeave={() => !open && isDropdown && scheduleHideFlyout()}
              >
                {isDropdown ? (
                  <button
                    ref={(el) => {
                      itemRefs.current[dropdownKey] = el;
                    }}
                    type="button"
                    title={!open ? item.name : undefined}
                    aria-expanded={open ? isOpenDropdown : undefined}
                    onClick={() => open && toggleDropdown(dropdownKey)}
                    className={`${itemBase} ${isActive ? itemActive : itemIdle} ${
                      open ? "" : "justify-center px-0"
                    }`}
                  >
                    <span
                      className={`${iconBase} ${isActive ? iconActive : iconIdle}`}
                    >
                      <Icon size={18} />
                    </span>

                    {open && (
                      <>
                        <span className="truncate">{item.name}</span>
                        <ChevronDown
                          size={16}
                          className={`ml-auto shrink-0 text-sidebar-foreground/50 transition-transform duration-200 group-hover:text-sidebar-accent-foreground ${
                            isOpenDropdown ? "rotate-180" : ""
                          }`}
                        />
                      </>
                    )}
                  </button>
                ) : (
                  <Link
                    href={item.href || "#"}
                    onClick={handleNavigation}
                    title={!open ? item.name : undefined}
                    aria-current={isActive ? "page" : undefined}
                    className={`${itemBase} ${isActive ? itemActive : itemIdle} ${
                      open ? "" : "justify-center px-0"
                    }`}
                  >
                    {isActive && open && (
                      <span className="absolute top-2 bottom-2 -left-3 w-1 rounded-r-full bg-sidebar-primary" />
                    )}
                    <span
                      className={`${iconBase} ${isActive ? iconActive : iconIdle}`}
                    >
                      <Icon size={18} />
                    </span>
                    {open && <span className="truncate">{item.name}</span>}
                  </Link>
                )}

                {/* ============ EXPANDED SIDEBAR: inline dropdown ============ */}
                <AnimatePresence initial={false}>
                  {isDropdown && isOpenDropdown && open && item.sub && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.18 }}
                      className="overflow-hidden"
                    >
                      <div className="mt-1 mb-2 ml-[26px] space-y-0.5 border-l border-sidebar-border pl-3">
                        {item.sub.map((sub) => {
                          const SubIcon = sub.icon;
                          const subActive = isActiveHref(sub.href);
                          const subClass = `group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13.5px] transition-colors ${
                            subActive
                              ? "bg-white/60 font-semibold text-sidebar-accent-foreground"
                              : "text-sidebar-foreground/70 hover:bg-white/40 hover:text-sidebar-accent-foreground"
                          }`;
                          const subIcon = SubIcon && (
                            <SubIcon
                              size={15}
                              className={`shrink-0 transition-colors ${
                                subActive
                                  ? "text-sidebar-primary"
                                  : "text-sidebar-foreground/50 group-hover:text-sidebar-primary"
                              }`}
                            />
                          );

                          if (sub.protectedPath) {
                            return (
                              <button
                                key={sub.name}
                                type="button"
                                onClick={() =>
                                  handleProtectedRouteClick(sub.protectedPath!)
                                }
                                className={subClass}
                              >
                                {subIcon}
                                <span className="truncate">{sub.name}</span>
                                <Lock
                                  size={12}
                                  className="ml-auto shrink-0 text-sidebar-foreground/40"
                                />
                              </button>
                            );
                          }

                          return (
                            <Link
                              key={sub.name}
                              href={sub.href || "#"}
                              onClick={handleNavigation}
                              aria-current={subActive ? "page" : undefined}
                              className={subClass}
                            >
                              {subIcon}
                              <span className="truncate">{sub.name}</span>
                            </Link>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* ============ COLLAPSED SIDEBAR: hover flyout (portal) ============ */}
                {!open &&
                  isDropdown &&
                  isFlyoutOpen &&
                  item.sub &&
                  typeof window !== "undefined" &&
                  createPortal(
                    <div
                      style={{
                        position: "absolute",
                        top: flyoutPos.top,
                        left: flyoutPos.left,
                      }}
                      onMouseEnter={cancelHideFlyout}
                      onMouseLeave={scheduleHideFlyout}
                      className="z-50 min-w-[220px] overflow-hidden rounded-xl border border-border bg-popover p-1.5 shadow-(--shadow-pop)"
                    >
                      <div className="px-2.5 pt-1.5 pb-2 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                        {item.name}
                      </div>
                      {item.sub.map((sub) => {
                        const SubIcon = sub.icon;
                        const subActive = isActiveHref(sub.href);
                        const cls = `group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${
                          subActive
                            ? "bg-primary-soft font-semibold text-primary"
                            : "text-slate-700 hover:bg-slate-50 hover:text-primary"
                        }`;
                        const icon = SubIcon && (
                          <SubIcon
                            size={15}
                            className={`shrink-0 ${
                              subActive
                                ? "text-primary"
                                : "text-slate-400 group-hover:text-primary"
                            }`}
                          />
                        );

                        if (sub.protectedPath) {
                          return (
                            <button
                              key={sub.name}
                              type="button"
                              onClick={() =>
                                handleProtectedRouteClick(sub.protectedPath!)
                              }
                              className={cls}
                            >
                              {icon}
                              <span className="truncate">{sub.name}</span>
                              <Lock
                                size={12}
                                className="ml-auto shrink-0 text-slate-300"
                              />
                            </button>
                          );
                        }

                        return (
                          <Link
                            key={sub.name}
                            href={sub.href || "#"}
                            onClick={handleNavigation}
                            className={cls}
                          >
                            {icon}
                            <span className="truncate">{sub.name}</span>
                          </Link>
                        );
                      })}
                    </div>,
                    document.body,
                  )}
              </div>
            );
          })}
        </nav>

        {/* ===================== FOOTER (role chip) ===================== */}
        <div className="relative shrink-0 border-t border-sidebar-border p-3">
          {open ? (
            <div className="flex items-center gap-3 rounded-xl bg-white/50 px-3 py-2.5">
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-50" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] text-sidebar-foreground/50">
                  Signed in as
                </p>
                <p className="truncate text-[13px] font-semibold text-sidebar-accent-foreground">
                  {roleLabel}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex justify-center">
              <span
                title={roleLabel}
                className="h-2.5 w-2.5 rounded-full bg-emerald-400"
              />
            </div>
          )}
        </div>
      </motion.aside>

      <ProtectedRouteModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onConfirm={handleConfirm}
      />
    </>
  );
}
