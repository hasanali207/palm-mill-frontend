import { jwtDecode } from "jwt-decode";
import { NextRequest, NextResponse } from "next/server";

import { canAccessPath, getHomePath, normalizeRole } from "@/lib/route";

const authRoutes = ["/login", "/register"];

/*
 * Role → URL rules live in lib/route.ts (ROLE_BASE_PATH + ROLE_PAGES).
 *   OWNER → /owner/*  ADMIN → /admin/*  PRODUCTION_SUPERVISOR → /production/*
 *   RECEPTION_CLERK → /clerk/*  MACHINE_OPERATOR → /operator/*
 *   QUALITY_OFFICER → /quality/*  CASHIER → /cashier/*
 *   ACCOUNTANT → /accountant/*  VIEWER → /viewer/*
 *
 * NOTE: this only decodes the JWT (no signature check) to route the
 * user. Real security is the backend auth(...roles) on every API.
 */
export const proxy = async (request: NextRequest) => {
  const { pathname } = request.nextUrl;

  const token = request.cookies.get("accessToken")?.value;

  if (!token) {
    if (authRoutes.includes(pathname)) {
      return NextResponse.next();
    }

    return NextResponse.redirect(
      new URL(
        `/login?redirectPath=${encodeURIComponent(pathname)}`,
        request.url,
      ),
    );
  }

  try {
    const decoded = jwtDecode<{ role?: string; exp?: number }>(token);

    // expired token -> back to login
    if (decoded.exp && decoded.exp * 1000 < Date.now()) {
      return NextResponse.redirect(
        new URL(
          `/login?redirectPath=${encodeURIComponent(pathname)}`,
          request.url,
        ),
      );
    }

    const role = normalizeRole(decoded.role);

    if (!role) {
      console.log("UNKNOWN ROLE:", decoded.role);
      return NextResponse.redirect(new URL("/login", request.url));
    }

    if (canAccessPath(role, pathname)) {
      return NextResponse.next();
    }

    // wrong area or a page this role can't see -> send to its own home
    return NextResponse.redirect(new URL(getHomePath(role), request.url));
  } catch (error) {
    console.error("JWT ERROR:", error);

    return NextResponse.redirect(
      new URL(
        `/login?redirectPath=${encodeURIComponent(pathname)}`,
        request.url,
      ),
    );
  }
};

export const config = {
  matcher: [
    "/owner/:path*",
    "/admin/:path*",
    "/production/:path*",
    "/clerk/:path*",
    "/operator/:path*",
    "/quality/:path*",
    "/cashier/:path*",
    "/accountant/:path*",
    "/viewer/:path*",
  ],
};
