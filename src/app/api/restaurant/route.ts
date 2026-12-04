import { NextResponse, type NextRequest } from "next/server";
import { isDemoToken } from "@/lib/demo";
import { DEFAULT_VENUE, isVenueId, venueIds } from "@/lib/venues";
import { getLocale, isLocale, localeCookie, localeParam, type Locale } from "@/lib/locale";
import { stored } from "@/lib/text";
import { adminAction } from "@/lib/server/admin";
import { dict, int, login, logout, publicAction, staffAction, str } from "@/lib/server/actions";
import { AppError, demand, ensureSeeded, getSettings, readActor, EMBED_SESSION_COOKIE, LEGACY_SESSION_COOKIE, SESSION_COOKIE } from "@/lib/server/core";
import { demoAccessEnabled, isOpaqueFrame, previewPreflight, previewResponse } from "@/lib/server/preview";
import { availability, cabinetData, managerData, orderData, publicData, tableData, userAlerts } from "@/lib/server/reads";
import { rateLimit } from "@/lib/server/rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const success = (data: unknown) => NextResponse.json({ ok: true, data }, { headers: { "Cache-Control": "no-store" } });
const language = (request: NextRequest) => {
  const fromUrl = request.nextUrl.searchParams.get(localeParam);
  return isLocale(fromUrl) ? fromUrl : getLocale(request.cookies.get(localeCookie)?.value);
};
function presentedDemoToken(request: NextRequest) {
  const raw = request.headers.get("authorization");
  const token = raw?.match(/^Bearer (\S+)$/i)?.[1] ?? request.nextUrl.searchParams.get("demo_token");
  return isDemoToken(token) ? token : null;
}
function sameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  const viaHttps = request.nextUrl.protocol === "https:" || request.headers.get("x-forwarded-proto")?.split(",").some((value) => value.trim() === "https");
  const site = request.headers.get("sec-fetch-site");
  demand(!site || site === "same-origin" || site === "none", "So‘rov manzili ruxsat etilmagan.", 403);
  if (!origin) return !!viaHttps;
  let source: URL | undefined;
  try { source = new URL(origin); } catch { /* invalid origin */ }
  const known = [request.nextUrl.host, request.headers.get("host"), request.headers.get("x-forwarded-host")?.split(",")[0]?.trim()];
  demand(source && ["https:", "http:"].includes(source.protocol) && (known.includes(source.host) || site === "same-origin"), "So‘rov manzili ruxsat etilmagan.", 403);
  return !!viaHttps || source.protocol === "https:";
}
function writeSessionCookies(response: NextResponse, secure: boolean, token = "", maxAge = 0) {
  const base = { httpOnly: true, path: "/", maxAge };
  response.cookies.set(SESSION_COOKIE, token, { ...base, secure, sameSite: "lax" });
  if (secure) response.cookies.set(EMBED_SESSION_COOKIE, token, { ...base, secure: true, sameSite: "none", partitioned: true });
  response.cookies.set(LEGACY_SESSION_COOKIE, "", { ...base, secure, sameSite: "lax", maxAge: 0 });
}
function failure(error: unknown, locale: Locale) {
  const failed = (message: string, status: number) => NextResponse.json({ ok: false, message: stored(locale, message) }, { status });
  if (error instanceof AppError) return failed(error.message, error.status);
  const sql = error as { code?: string; constraint?: string; cause?: { code?: string; constraint?: string } };
  const detail = sql.cause ?? sql;
  if (detail.code === "23505") return failed(detail.constraint?.includes("email") ? "Bu elektron pochtadan foydalanilgan." : detail.constraint?.includes("number") ? "Bu stol raqami allaqachon mavjud." : "Bu yozuv allaqachon mavjud.", 409);
  if (detail.code === "23503") return failed("Bog‘liq yozuv topilmadi yoki hozir ishlatilmoqda.", 409);
  console.error("Camoon API:", error);
  return failed("So‘rov bajarilmadi. Iltimos, qaytadan urinib ko‘ring.", 500);
}
function responseFor(request: NextRequest, response: NextResponse) {
  return isOpaqueFrame(request) && demoAccessEnabled() ? previewResponse(response) : response;
}
export function OPTIONS(request: NextRequest) {
  return previewPreflight(request, ["GET", "POST"], ["authorization", "content-type"]);
}
export async function GET(request: NextRequest) {
  const opaque = isOpaqueFrame(request);
  const reply = (data: unknown) => responseFor(request, success(data));
  try {
    demand(!opaque || demoAccessEnabled(), "Bu demo hisobi mavjud emas.", 404);
    await ensureSeeded();
    const params = request.nextUrl.searchParams;
    const view = params.get("view") ?? "public";
    const requested = params.get("venue");
    demand(!requested || isVenueId(requested), "Joy topilmadi.", 404);
    const actor = await readActor({ ticket: presentedDemoToken(request), readCookies: !opaque });
    if (view === "session") return reply(actor ? { ...actor, notes: "" } : null);
    const venueId = isVenueId(requested) ? requested : ((view === "manager" || view === "alerts") ? actor?.venueId ?? DEFAULT_VENUE : DEFAULT_VENUE);
    if (view === "order") return reply(await orderData(str(params.get("id"), 80)));
    if (view === "table") return reply(await tableData(int(params.get("number"), 1, 999, "Stol raqami"), venueId));
    if (view === "availability") return reply(await availability(str(params.get("hall"), 80), str(params.get("date"), 10), str(params.get("time"), 5), venueId));
    if (view === "manager") return reply(await managerData(actor, venueId));
    if (view === "cabinet") return reply(await cabinetData(actor));
    if (view === "alerts") return reply(await userAlerts(actor, venueId));
    if (view === "venues") return reply(await Promise.all(venueIds.map(async (id) => {
      const { opens, closes } = await getSettings(id);
      return { id, opens, closes };
    })));
    demand(view === "public", "Sahifa topilmadi.", 404);
    return reply(await publicData(actor, venueId));
  } catch (error) { return responseFor(request, failure(error, language(request))); }
}
export async function POST(request: NextRequest) {
  const opaque = isOpaqueFrame(request);
  const reply = (data: unknown) => responseFor(request, success(data));
  try {
    demand(!opaque || demoAccessEnabled(), "Bu demo hisobi mavjud emas.", 404);
    const secure = !opaque && sameOrigin(request);
    demand(/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") ?? ""), "Ma’lumot shakli noto‘g‘ri.", 415);
    demand(Number(request.headers.get("content-length") ?? 0) <= 48000, "So‘rov juda katta.", 413);
    const raw = await request.text();
    demand(raw.length <= 48000, "So‘rov juda katta.", 413);
    let body = {};
    try { body = dict(JSON.parse(raw)); } catch { demand(false, "Ma’lumot shakli noto‘g‘ri."); }
    const data = dict(body);
    const action = str(data.action, 80);
    const explicit = request.nextUrl.searchParams.get("venue") ?? data.venueId;
    demand(explicit == null || isVenueId(explicit), "Joy topilmadi.", 404);
    await ensureSeeded();
    const access = { ticket: presentedDemoToken(request), readCookies: !opaque };
    if (action === "login" || action === "signup" || action === "demo-login") {
      demand(!opaque || action === "demo-login", "Bu oynada demo hisobini tanlang. Shaxsiy hisob uchun Camoon’ni alohida oching.", 403);
      // Brute-force and spam protection per IP.
      if (action === "login") rateLimit(request, "login", 20, 15 * 60_000);
      if (action === "signup") rateLimit(request, "signup", 10, 60 * 60_000);
      if (action === "demo-login") rateLimit(request, `demo:${str(data.role, 12)}`, 60, 15 * 60_000);
      const { profile, token, maxAge } = await login(data, action, access);
      const response = reply(action === "demo-login" ? { ...profile, demoToken: token } : profile);
      if (!opaque) writeSessionCookies(response, secure, token, maxAge);
      return response;
    }
    const actor = await readActor(access);
    const venueId = isVenueId(explicit) ? explicit : action.startsWith("staff.") ? actor?.venueId ?? DEFAULT_VENUE : DEFAULT_VENUE;
    if (action === "logout") {
      await logout(actor, access);
      const response = reply(true);
      if (!opaque) writeSessionCookies(response, secure);
      return response;
    }
    demand(!opaque || actor, "Avval hisobingizga kiring.", 401);
    if (action.startsWith("staff.")) return reply(await staffAction(action, data, actor, venueId));
    if (action.startsWith("admin.")) return reply(await adminAction(action, data, actor, venueId));
    if (action === "order.create") rateLimit(request, "order", 40, 10 * 60_000);
    if (action === "qr.request") rateLimit(request, "qr", 20, 10 * 60_000);
    if (action === "booking.create") rateLimit(request, "booking", 20, 10 * 60_000);
    if (action === "review.create") rateLimit(request, "review", 10, 60 * 60_000);
    const result = await publicAction(action, data, actor, venueId);
    demand(result !== undefined, "Amal topilmadi.", 404);
    return reply(result);
  } catch (error) { return responseFor(request, failure(error, language(request))); }
}
