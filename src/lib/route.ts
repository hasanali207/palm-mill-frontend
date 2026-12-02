/* ============================================================
   ROLE → ROUTE CONFIG  (single source of truth)

   Used by:
   - lib/menuconfig.ts   → which menu items each role sees
   - proxy.ts            → which URLs each role may open
   - login / layout      → getHomePath(role) after sign-in

   Keep this file free of React / icon imports: proxy.ts runs on
   the edge and imports it.

   Matches the Prisma enum of the Palm Oil Mill server:
     enum UserRole {
       OWNER, ADMIN, PRODUCTION_SUPERVISOR, RECEPTION_CLERK,
       MACHINE_OPERATOR, QUALITY_OFFICER, CASHIER, ACCOUNTANT, VIEWER
     }
============================================================ */

export type UserRole =
  | "OWNER"
  | "ADMIN"
  | "PRODUCTION_SUPERVISOR"
  | "RECEPTION_CLERK"
  | "MACHINE_OPERATOR"
  | "QUALITY_OFFICER"
  | "CASHIER"
  | "ACCOUNTANT"
  | "VIEWER";

export const USER_ROLES: UserRole[] = [
  "OWNER",
  "ADMIN",
  "PRODUCTION_SUPERVISOR",
  "RECEPTION_CLERK",
  "MACHINE_OPERATOR",
  "QUALITY_OFFICER",
  "CASHIER",
  "ACCOUNTANT",
  "VIEWER",
];

/** URL prefix of each role's dashboard */
export const ROLE_BASE_PATH: Record<UserRole, string> = {
  OWNER: "/owner",
  ADMIN: "/admin",
  PRODUCTION_SUPERVISOR: "/production",
  RECEPTION_CLERK: "/clerk",
  MACHINE_OPERATOR: "/operator",
  QUALITY_OFFICER: "/quality",
  CASHIER: "/cashier",
  ACCOUNTANT: "/accountant",
  VIEWER: "/viewer",
};

export const ROLE_LABEL: Record<UserRole, string> = {
  OWNER: "Owner",
  ADMIN: "Administrator",
  PRODUCTION_SUPERVISOR: "Production Manager",
  RECEPTION_CLERK: "Reception / Weighbridge",
  MACHINE_OPERATOR: "Machine Operator",
  QUALITY_OFFICER: "Quality Officer",
  CASHIER: "Cashier",
  ACCOUNTANT: "Accountant",
  VIEWER: "Viewer",
};

/**
 * Pages inside a role folder. "" is the role's home page
 * (the mill dashboard for some roles, a redirect for the rest).
 */
export type PageKey =
  | ""
  | "reception"
  | "suppliers"
  | "storage"
  | "batches"
  | "kernel"
  | "machines"
  | "payments"
  | "report"
  | "settings"
  | "users"
  | "audit"
  | "profile";

/*
 * Who sees what. Mirrors the backend auth() rules so a role never
 * lands on a page whose API calls would all return 403.
 *
 *  Page        OWNER ADMIN PROD CLERK OPER QUAL CASH ACCT VIEW
 *  Dashboard     ✓     ✓    ✓                             ✓
 *  Reception     ✓     ✓    ✓    ✓          ✓
 *  Suppliers     ✓     ✓    ✓    ✓          ✓    ✓    ✓
 *  Storage       ✓     ✓    ✓    ✓     ✓    ✓              ✓
 *  Batches       ✓     ✓    ✓          ✓    ✓         ✓    ✓
 *  Kernel        ✓     ✓    ✓          ✓
 *  Machines      ✓     ✓    ✓          ✓                   ✓
 *  Payments      ✓     ✓                         ✓    ✓
 *  Daily report  ✓     ✓    ✓               ✓    ✓    ✓    ✓
 *  Settings      ✓     ✓
 *  Users         ✓     ✓
 *  Audit logs    ✓     ✓
 *  Profile       all
 */
const ALL: PageKey[] = [
  "",
  "reception",
  "suppliers",
  "storage",
  "batches",
  "kernel",
  "machines",
  "payments",
  "report",
  "settings",
  "users",
  "audit",
  "profile",
];

export const ROLE_PAGES: Record<UserRole, PageKey[]> = {
  OWNER: ALL,
  ADMIN: ALL,
  PRODUCTION_SUPERVISOR: ["", "reception", "suppliers", "storage", "batches", "kernel", "machines", "report", "profile"],
  RECEPTION_CLERK: ["reception", "suppliers", "storage", "profile"],
  MACHINE_OPERATOR: ["batches", "kernel", "machines", "storage", "profile"],
  QUALITY_OFFICER: ["reception", "suppliers", "storage", "batches", "report", "profile"],
  CASHIER: ["payments", "suppliers", "report", "profile"],
  ACCOUNTANT: ["payments", "suppliers", "batches", "report", "profile"],
  VIEWER: ["", "report", "storage", "batches", "machines", "profile"],
};

/** First real page of each role — where "/<base>" redirects for non-dashboard roles */
export const ROLE_HOME_PAGE: Record<UserRole, PageKey> = {
  OWNER: "",
  ADMIN: "",
  PRODUCTION_SUPERVISOR: "",
  RECEPTION_CLERK: "reception",
  MACHINE_OPERATOR: "batches",
  QUALITY_OFFICER: "reception",
  CASHIER: "payments",
  ACCOUNTANT: "payments",
  VIEWER: "",
};

export const normalizeRole = (role: unknown): UserRole | null => {
  const value = String(role ?? "").toUpperCase();
  return (USER_ROLES as string[]).includes(value) ? (value as UserRole) : null;
};

/** Base path of the role's dashboard, e.g. "/owner". Falls back to "/". */
export const getDashboardPath = (role: unknown): string => {
  const r = normalizeRole(role);
  return r ? ROLE_BASE_PATH[r] : "/";
};

/** Landing URL after login, e.g. "/owner" or "/cashier/payments". */
export const getHomePath = (role: unknown): string => {
  const r = normalizeRole(role);
  if (!r) return "/";
  const page = ROLE_HOME_PAGE[r];
  return page ? `${ROLE_BASE_PATH[r]}/${page}` : ROLE_BASE_PATH[r];
};

/** Can this role open this pathname? Used by proxy.ts */
export const canAccessPath = (role: unknown, pathname: string): boolean => {
  const r = normalizeRole(role);
  if (!r) return false;

  const base = ROLE_BASE_PATH[r];
  if (pathname !== base && !pathname.startsWith(`${base}/`)) return false;

  const rest = pathname.slice(base.length).replace(/^\/+|\/+$/g, "");
  if (rest === "") return true; // home: a page or a redirect to the first page

  // "reception/view" belongs to "reception"
  const match = ALL.filter((page) => page !== "")
    .sort((a, b) => b.length - a.length)
    .find((page) => rest === page || rest.startsWith(`${page}/`));

  return !!match && ROLE_PAGES[r].includes(match);
};

/** All role prefixes — for proxy matcher checks */
export const ALL_BASE_PATHS = Object.values(ROLE_BASE_PATH);
