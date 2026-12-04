import { NextResponse, type NextRequest } from "next/server";
import { isLocale, localeParam, localeRequestHeader } from "@/lib/locale";
import { demoAccessEnabled, isOpaqueFrame, previewPreflight, previewResponse } from "@/lib/server/preview";

const flightHeaders = ["rsc", "next-router-state-tree", "next-router-prefetch", "next-router-segment-prefetch", "next-url", "next-hmr-refresh", "x-deployment-id", "x-nextjs-html-request-id", "x-nextjs-request-id"] as const;

export function proxy(request: NextRequest) {
  const opaque = isOpaqueFrame(request);
  if (opaque && request.method === "OPTIONS") return previewPreflight(request, ["GET", "HEAD"], flightHeaders);
  const locale = request.nextUrl.searchParams.get(localeParam);
  if (!opaque && !isLocale(locale) && !request.headers.has(localeRequestHeader)) return NextResponse.next();

  // Only the public route shell is readable from a sandboxed origin.
  const headers = new Headers(request.headers);
  if (opaque) {
    headers.delete("cookie");
    headers.delete("authorization");
  }
  if (isLocale(locale)) headers.set(localeRequestHeader, locale);
  else headers.delete(localeRequestHeader);
  const response = NextResponse.next({ request: { headers } });
  if (opaque && demoAccessEnabled() && (request.method === "GET" || request.method === "HEAD")) {
    previewResponse(response);
    response.headers.set("Access-Control-Expose-Headers", "Vary, X-Nextjs-Stale-Time, X-Nextjs-Postponed, X-Nextjs-Rewritten-Path, X-Nextjs-Rewritten-Query, X-Nextjs-Prerender, X-Nextjs-Cache, X-Nextjs-Navigation-Deployment-Id");
  }
  return response;
}

export const config = {
  matcher: ["/((?!api(?:/|$)|_next(?:/|$)|images(?:/|$)|fonts(?:/|$)|icon\\.svg$|favicon\\.ico$|robots\\.txt$|sitemap\\.xml$).*)"],
};
