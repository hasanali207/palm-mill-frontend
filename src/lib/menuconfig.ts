import {
  BarChart3,
  Boxes,
  Cog,
  Factory,
  Home,
  LogOut,
  MoveLeftIcon,
  Nut,
  Scale,
  ShieldCheck,
  User,
  UserCog,
  Users,
  Wallet,
  Wrench,
  type LucideIcon,
} from "lucide-react";

import {
  ROLE_PAGES,
  USER_ROLES,
  getDashboardPath,
  type PageKey,
  type UserRole,
} from "./route";

export type { UserRole } from "./route";

export interface MenuItem {
  name: string;
  icon: LucideIcon;
  href?: string;
  sub?: MenuItem[];
  protectedPath?: string;
}

/* ============================================================
   getMenus(role)

   NOTE: This is a plain function, NOT a hook. Call it from a
   component's render body and pass the role explicitly.

   Which pages a role sees is decided in lib/route.ts (ROLE_PAGES),
   so the menu, the proxy and the page folders never disagree.
============================================================ */

type Entry =
  | { kind: "link"; page: PageKey; name: string; icon: LucideIcon }
  | {
      kind: "group";
      name: string;
      icon: LucideIcon;
      items: { page: PageKey; name: string; icon: LucideIcon }[];
    };

/** Menu order + labels. Items a role can't open are dropped automatically. */
const MENU: Entry[] = [
  { kind: "link", page: "", name: "Dashboard", icon: Home },
  { kind: "link", page: "reception", name: "Reception / Weighbridge", icon: Scale },
  { kind: "link", page: "suppliers", name: "Suppliers", icon: Users },
  {
    kind: "group",
    name: "Production",
    icon: Factory,
    items: [
      { page: "storage", name: "Storage areas", icon: Boxes },
      { page: "batches", name: "Batches & stages", icon: Factory },
      { page: "kernel", name: "Palm kernel", icon: Nut },
      { page: "machines", name: "Machines", icon: Wrench },
    ],
  },
  { kind: "link", page: "payments", name: "Supplier payments", icon: Wallet },
  {
    kind: "group",
    name: "Reports",
    icon: BarChart3,
    items: [
      { page: "report", name: "Daily report", icon: BarChart3 },
      { page: "audit", name: "Audit logs", icon: ShieldCheck },
    ],
  },
  { kind: "link", page: "settings", name: "Mill settings", icon: Cog },
  { kind: "link", page: "users", name: "Users", icon: UserCog },
  { kind: "link", page: "profile", name: "My Profile", icon: User },
];

/** Roles with the mill overview page */
const HAS_DASHBOARD: UserRole[] = ["OWNER", "ADMIN", "PRODUCTION_SUPERVISOR", "VIEWER"];

const buildMenu = (role: UserRole): MenuItem[] => {
  const base = getDashboardPath(role);
  const allowed = new Set(ROLE_PAGES[role]);
  const href = (page: PageKey) => (page ? `${base}/${page}` : base);

  const items: MenuItem[] = [];

  for (const entry of MENU) {
    if (entry.kind === "link") {
      if (entry.page === "" && !HAS_DASHBOARD.includes(role)) continue;
      if (!allowed.has(entry.page)) continue;
      items.push({ name: entry.name, icon: entry.icon, href: href(entry.page) });
      continue;
    }

    const sub = entry.items
      .filter((item) => allowed.has(item.page))
      .map((item) => ({ name: item.name, icon: item.icon, href: href(item.page) }));

    if (sub.length === 0) continue;

    // a group with a single page becomes a plain link — no pointless dropdown
    if (sub.length === 1) items.push(sub[0]);
    else items.push({ name: entry.name, icon: entry.icon, sub });
  }

  items.push(
    { name: "Exit Dashboard", icon: MoveLeftIcon, href: "/" },
    { name: "Logout", icon: LogOut, href: "/logout" },
  );

  return items;
};

export const getMenus = (
  role: UserRole | null | undefined,
): Record<UserRole, MenuItem[]> => {
  void role; // kept for backwards-compatible signature
  return Object.fromEntries(
    USER_ROLES.map((r) => [r, buildMenu(r)]),
  ) as Record<UserRole, MenuItem[]>;
};
