import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { getDashboardPath } from "@/lib/auth";
import { protectedRouteAccess } from "@/middleware/route-access";

const roleAccess: Record<string, string[]> = {
  "/admin": [...protectedRouteAccess.admin],
  "/teacher": [...protectedRouteAccess.teacher],
  "/student": [...protectedRouteAccess.student],
};

function applySecurityHeaders(response: NextResponse, isLocalHttp = false) {
  const cspDirectives = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "connect-src 'self' https: wss:",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ];
  if (!isLocalHttp) {
    cspDirectives.push("upgrade-insecure-requests");
  }
  response.headers.set("Content-Security-Policy", cspDirectives.join("; "));
  response.headers.set(
    "Permissions-Policy",
    "camera=(self), microphone=(self), geolocation=(), browsing-topics=(), interest-cohort=()"
  );
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  if (!isLocalHttp) {
    response.headers.set(
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains; preload"
    );
  }
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-XSS-Protection", "1; mode=block");
  return response;
}

export async function proxy(request: NextRequest) {
  const isLocalHttp =
    request.nextUrl.protocol === "http:" &&
    (request.nextUrl.hostname === "localhost" || request.nextUrl.hostname === "127.0.0.1");
  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
  });

  const { pathname, search } = request.nextUrl;

  if (pathname.startsWith("/live-class") && !token) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return applySecurityHeaders(NextResponse.redirect(loginUrl), isLocalHttp);
  }

  const localeCookie = request.cookies.get("site_locale")?.value;
  const isLocalizedRewriteEligible =
    (request.method === "GET" || request.method === "HEAD") &&
    (localeCookie === "ur" || localeCookie === "ar") &&
    (pathname === "/" ||
      /^\/(about|courses|teachers|books|blog|admission|contact|privacy-policy|disclaimer|terms)(\/[^/]+)?$/.test(
        pathname
      ));

  if (isLocalizedRewriteEligible) {
    const rewriteUrl = new URL(
      `/locale/${localeCookie}${pathname === "/" ? "" : pathname}${search}`,
      request.url
    );
    return applySecurityHeaders(NextResponse.rewrite(rewriteUrl), isLocalHttp);
  }

  const isAuthPage =
    pathname === "/login" ||
    pathname === "/register" ||
    pathname === "/forgot-password" ||
    pathname.startsWith("/reset-password");

  if (isAuthPage && token?.role) {
    return applySecurityHeaders(
      NextResponse.redirect(new URL(getDashboardPath(String(token.role)), request.url)),
      isLocalHttp
    );
  }

  for (const [prefix, allowedRoles] of Object.entries(roleAccess)) {
    if (pathname !== prefix && !pathname.startsWith(`${prefix}/`)) {
      continue;
    }

    if (!token) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", `${pathname}${search}`);
      return applySecurityHeaders(NextResponse.redirect(loginUrl), isLocalHttp);
    }

    if (
      (token.role === "ADMIN" || token.role === "SUPER_ADMIN") &&
      typeof token.otpVerifiedAt !== "number"
    ) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", `${pathname}${search}`);
      return applySecurityHeaders(NextResponse.redirect(loginUrl), isLocalHttp);
    }

    if (!allowedRoles.includes(String(token.role))) {
      return applySecurityHeaders(
        NextResponse.redirect(new URL(getDashboardPath(String(token.role)), request.url)),
        isLocalHttp
      );
    }
  }

  return applySecurityHeaders(NextResponse.next(), isLocalHttp);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js)$).*)",
  ],
};
