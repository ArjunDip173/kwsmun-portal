import { NextRequest, NextResponse } from "next/server";
import { verifySessionEdge, sessionSecret } from "./lib/session";
import { cookieFor } from "./lib/constants";

function scannerHome(scannerType?: string | null) {
  if (scannerType === "CATERING") return "/admin/scanner/meals";
  if (scannerType === "HOSTEL") return "/admin/scanner/hostel";
  return "/admin/scanner/gate";
}

/**
 * Only scripts carrying this request's nonce (and scripts they load) may run, so
 * injected markup cannot execute. Styles stay 'unsafe-inline' for React's style
 * attributes.
 */
function contentSecurityPolicy(nonce: string) {
  const dev = process.env.NODE_ENV === "development";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "media-src 'self' blob:",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

/** HSTS only makes sense for a real domain name reached over HTTPS. */
function wantsHsts(request: NextRequest) {
  if (request.headers.get("x-forwarded-proto") !== "https") return false;
  const host = (request.headers.get("host") || "").replace(/:\d+$/, "").toLowerCase();
  return host.includes(".") && !/^[\d.]+$/.test(host) && !/\.(local|localhost|test)$/.test(host);
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * CSRF guard for every state-changing request. Browsers always send Origin
 * (and Sec-Fetch-Site) on cross-site POSTs, so a request from another website
 * is refused even when the session cookie would have been attached.
 */
function crossSiteBlocked(request: NextRequest): boolean {
  if (SAFE_METHODS.has(request.method)) return false;
  const site = request.headers.get("sec-fetch-site");
  if (site === "cross-site") return true;
  const origin = request.headers.get("origin");
  if (!origin || origin === "null") return origin === "null";
  try {
    return new URL(origin).host !== request.headers.get("host");
  } catch {
    return true;
  }
}

/**
 * An address on the site as the visitor typed it. `request.url` names the
 * private port the app listens on ("localhost"), which no phone can open.
 */
function siteUrl(request: NextRequest, path: string) {
  const proto = request.headers.get("x-forwarded-proto") === "https" ? "https" : "http";
  try {
    return new URL(path, `${proto}://${request.headers.get("host")}`);
  } catch {
    return new URL(path, request.url);
  }
}

export async function middleware(request: NextRequest) {
  const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
  const csp = contentSecurityPolicy(nonce);
  const response = await guard(request, () => {
    // Next.js reads the nonce from the request's CSP header and stamps its own scripts.
    const headers = new Headers(request.headers);
    headers.set("content-security-policy", csp);
    return NextResponse.next({ request: { headers } });
  });
  response.headers.set("Content-Security-Policy", csp);
  if (wantsHsts(request)) {
    response.headers.set("Strict-Transport-Security", "max-age=31536000");
  }
  const { pathname } = request.nextUrl;
  // Personal data must not linger in browser or proxy caches.
  if (/^\/api\/(admin|portal|auth)\//.test(pathname)) {
    response.headers.set("Cache-Control", "no-store");
  }
  return response;
}

/** Decides who may see what. `proceed` continues to the page or API route. */
async function guard(request: NextRequest, proceed: () => NextResponse) {
  const { pathname, search } = request.nextUrl;

  // Secure mode: anyone who arrives over plain HTTP is moved to HTTPS.
  const httpsPort = process.env.FORCE_HTTPS_PORT;
  if (httpsPort && request.headers.get("x-forwarded-proto") !== "https") {
    // `next start -H 0.0.0.0` reports 0.0.0.0 as the hostname; the Host header is what the visitor typed.
    const host = (request.headers.get("host") || request.nextUrl.hostname).replace(/:\d+$/, "");
    return NextResponse.redirect(
      `https://${host}:${httpsPort}${pathname}${search}`,
      308,
    );
  }
  if (pathname.startsWith("/api/") && crossSiteBlocked(request)) {
    return NextResponse.json(
      { error: "Cross-site request blocked." },
      { status: 403 },
    );
  }
  const portal = pathname === "/portal" || pathname.startsWith("/portal/");
  const token = request.cookies.get(cookieFor(portal ? "delegate" : "admin"))?.value;
  const session = await verifySessionEdge(token, sessionSecret());

  /* Admin API ------------------------------------------------------ */
  if (pathname.startsWith("/api/admin")) {
    if (!session || session.type !== "admin") {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 },
      );
    }
    if (session.role === "SCANNER_ADMIN") {
      const scannerAllowed = [
        "/api/admin/scans",
        "/api/admin/lookup",
        "/api/admin/announcement",
      ];
      if (!scannerAllowed.some((prefix) => pathname.startsWith(prefix))) {
        return NextResponse.json(
          { error: "Scanner accounts cannot access this endpoint." },
          { status: 403 },
        );
      }
      const scannerEndpoint =
        session.scannerType === "CATERING"
          ? "/api/admin/scans/meal"
          : session.scannerType === "HOSTEL"
            ? "/api/admin/scans/hostel"
            : "/api/admin/scans/gate";
      if (
        pathname.startsWith("/api/admin/scans") &&
        pathname !== "/api/admin/scans/undo" &&
        !pathname.startsWith(scannerEndpoint)
      ) {
        return NextResponse.json(
          { error: "This scanner account is assigned to another station." },
          { status: 403 },
        );
      }
    }
    return proceed();
  }

  /* Admin pages ---------------------------------------------------- */
  if (pathname.startsWith("/admin")) {
    if (!session || session.type !== "admin") {
      const login = siteUrl(request, "/login");
      login.searchParams.set("next", pathname + search);
      const response = NextResponse.redirect(login);
      response.headers.set("Cache-Control", "no-store");
      return response;
    }
    if (session.role === "SCANNER_ADMIN") {
      const allowed =
        pathname === "/admin" ||
        pathname.startsWith("/admin/scanner") ||
        pathname.startsWith("/admin/guide");
      if (!allowed) {
        return NextResponse.redirect(
          siteUrl(request, scannerHome(session.scannerType)),
        );
      }
      if (pathname === "/admin") {
        return NextResponse.redirect(
          siteUrl(request, scannerHome(session.scannerType)),
        );
      }
      if (
        pathname.startsWith("/admin/scanner") &&
        pathname !== scannerHome(session.scannerType)
      ) {
        return NextResponse.redirect(
          siteUrl(request, scannerHome(session.scannerType)),
        );
      }
    }
    return proceed();
  }

  /* Login page: skip if already signed in as admin ------------------ */
  if (pathname === "/login") {
    // `expired` is set when the server rejected a validly signed but revoked cookie.
    const expired = request.nextUrl.searchParams.has("expired");
    if (session?.type === "admin" && !expired) {
      const target =
        session.role === "SCANNER_ADMIN"
          ? scannerHome(session.scannerType)
          : "/admin";
      return NextResponse.redirect(siteUrl(request, target));
    }
    return proceed();
  }

  /* Delegate portal ------------------------------------------------ */
  if (pathname.startsWith("/portal")) {
    if (pathname === "/portal/login") {
      const expired = request.nextUrl.searchParams.has("expired");
      if (session?.type === "delegate" && !expired) {
        return NextResponse.redirect(siteUrl(request, "/portal"));
      }
      return proceed();
    }
    if (!session || session.type !== "delegate") {
      const login = siteUrl(request, "/portal/login");
      login.searchParams.set("next", pathname);
      return NextResponse.redirect(login);
    }
    return proceed();
  }

  return proceed();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
