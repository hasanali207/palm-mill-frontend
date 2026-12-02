"use client";

import { selectCurrentUser } from "@/Redux/Features/Auth/authSlice";
import { useSelector } from "react-redux";
import { normalizeRole, type UserRole } from "./route";

/* ============================================================
   Action permissions — mirror the backend auth(...roles) rules
   so buttons a role can't use are hidden instead of failing
   with 403. The backend still enforces everything.
============================================================ */

export type Action =
  | "order:create"
  | "order:cancel"
  | "order:status"
  | "client:write"
  | "client:delete"
  | "production:write"
  | "inventory:write"
  | "delivery:manage"
  | "delivery:drive"
  | "payment:create"
  | "payment:refund"
  | "user:manage"
  | "quote:assign";

const RULES: Record<Action, UserRole[]> = {
  "order:create": ["OWNER", "ADMIN", "SALES_REPRESENTATIVE"],
  "order:cancel": ["OWNER", "ADMIN", "SALES_REPRESENTATIVE"],
  "order:status": ["OWNER", "ADMIN", "PRODUCTION_SUPERVISOR"],
  "client:write": ["OWNER", "ADMIN", "SALES_REPRESENTATIVE"],
  "client:delete": ["OWNER", "ADMIN"],
  "production:write": ["OWNER", "ADMIN", "PRODUCTION_SUPERVISOR"],
  "inventory:write": ["OWNER", "ADMIN", "PRODUCTION_SUPERVISOR"],
  "delivery:manage": ["OWNER", "ADMIN"],
  "delivery:drive": ["OWNER", "ADMIN", "DELIVERY_STAFF"],
  "payment:create": ["OWNER", "ADMIN", "CASHIER", "ACCOUNTANT"],
  "payment:refund": ["OWNER", "ADMIN", "ACCOUNTANT"],
  "user:manage": ["OWNER", "ADMIN"],
  "quote:assign": ["OWNER", "ADMIN"],
};

export const can = (role: unknown, action: Action): boolean => {
  const r = normalizeRole(role);
  return !!r && RULES[action].includes(r);
};

/** const canCreate = useCan("order:create"); */
export const useCan = (action: Action): boolean => {
  const user = useSelector(selectCurrentUser) as { role?: string } | null;
  return can(user?.role, action);
};
