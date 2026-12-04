"use client";

import { useLocalizedRouter } from "./navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { CircleCheck, Info, TriangleAlert, X } from "lucide-react";
import type { Account, Alert, Dish, PublicData } from "@/lib/domain";
import { isDemoAccount, isDemoToken, type LoginMode, type LoginResult } from "@/lib/demo";
import { demoToken, normalizeDemoHash, setDemoToken } from "./demo-session";
import { defaultLocale, getLocale, isLocale, localeParam } from "@/lib/locale";
import { entry, tr } from "@/lib/text";
import { publicSample } from "@/lib/venue-samples";
import { DEFAULT_VENUE, isVenueId, venueById, venueUrl, type Venue, type VenueId } from "@/lib/venues";
import { useI18n } from "./i18n";

const api = "/api/restaurant";
const pathVenue = (pathname: string) => /^\/venues\/([^/]+)/.exec(pathname)?.[1];
const browserLocale = () => {
  if (typeof window === "undefined") return defaultLocale;
  const fromUrl = new URLSearchParams(window.location.search).get(localeParam);
  return isLocale(fromUrl) ? fromUrl : getLocale(document.documentElement.lang);
};
export class RequestError extends Error { constructor(message: string, public status: number) { super(message); } }
export async function request<T>(view = "", payload?: Record<string, unknown>, venueId?: VenueId, cookieOnly = false): Promise<T> {
  const params = new URLSearchParams(view);
  if (typeof window !== "undefined") {
    const url = new URL(window.location.href);
    const scoped = url.searchParams.get("venue") ?? pathVenue(url.pathname);
    if (isVenueId(scoped) && !params.has("venue")) params.set("venue", scoped);
    if (!params.has(localeParam)) params.set(localeParam, browserLocale());
  }
  if (venueId) params.set("venue", venueId);
  const headers = new Headers();
  const fallback = !cookieOnly && demoToken();
  if (fallback) {
    headers.set("Authorization", `Bearer ${fallback}`);
    // The query param is a second carrier: it survives preview proxies that
    // strip the Authorization header (opaque iframes have no cookie either).
    if (!params.has("demo_token")) params.set("demo_token", fallback);
  }
  if (payload) headers.set("Content-Type", "application/json");
  const credentials = typeof window !== "undefined" && window.origin === "null" ? "omit" : "same-origin";
  const options: RequestInit = { credentials, cache: "no-store", headers, signal: typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(15000) : undefined, ...(payload ? { method: "POST", body: JSON.stringify(payload) } : {}) };
  const errorMessage = () => tr(browserLocale(), "Ulanishda xatolik. Qaytadan urinib ko‘ring.");
  let response: Response;
  try { response = await fetch(`${api}?${params}`, options); } catch { throw new RequestError(errorMessage(), 0); }
  const body = await response.json().catch(() => null);
  if (!response.ok || !body?.ok) throw new RequestError(body?.message || errorMessage(), response.status);
  return body.data as T;
}
export function useResource<T>(query: string | null, interval = 0, venueId?: VenueId) {
  const { locale, t } = useI18n();
  const key = query === null ? null : `${query}&${localeParam}=${locale}${venueId ? `&venue=${venueId}` : ""}`;
  const [result, setResult] = useState<{ key: string; data: T | null; error: string; status: number }>({ key: "", data: null, error: "", status: 0 });
  const generation = useRef(0);
  const refresh = useCallback(async () => {
    if (!key) return;
    const token = ++generation.current;
    try {
      const data = await request<T>(key);
      if (generation.current === token) setResult({ key, data, error: "", status: 0 });
    } catch (error) {
      const status = error instanceof RequestError ? error.status : 0;
      if (generation.current === token) setResult((old) => ({ key, data: old.key === key && status !== 401 && status !== 403 ? old.data : null, error: error instanceof Error ? error.message : t("Ma’lumot yuklanmadi."), status }));
    }
  }, [key, t]);
  useEffect(() => {
    if (!key) return;
    void refresh();
    const timer = interval ? window.setInterval(() => { if (document.visibilityState === "visible") void refresh(); }, interval) : undefined;
    return () => { generation.current++; if (timer !== undefined) window.clearInterval(timer); };
  }, [key, interval, refresh]);
  return { data: result.key === key ? result.data : null, error: result.key === key ? result.error : "", status: result.key === key ? result.status : 0, loading: !!key && (result.key !== key || (!result.data && !result.error)), refresh };
}

type ToastKind = "success" | "error" | "info";
type Toast = { id: number; message: string; kind: ToastKind };
type CartLine = { dish: Dish; quantity: number };
type Carts = Partial<Record<VenueId, CartLine[]>>;
type Tables = Partial<Record<VenueId, number>>;
type Store = {
  venue: Venue; venueId: VenueId; data: PublicData; loaded: boolean; refreshPublic: () => Promise<void>;
  demoAvailable: boolean; demoSession: boolean; authReady: boolean; authPending: boolean; authError: string;
  signIn: (mode: LoginMode, fields: Record<string, unknown>) => Promise<{ profile: Account; demoSession: boolean } | null>;
  signOut: () => Promise<void>;
  alerts: Alert[]; alertsLoading: boolean; refreshAlerts: () => Promise<void>;
  toast: (message: string, kind?: ToastKind) => void; clearToasts: () => void;
  cart: CartLine[]; count: number; cartOpen: boolean; setCartOpen: (open: boolean) => void; add: (dish: Dish) => void;
  changeQuantity: (id: string, amount: number) => void; clearCart: () => void; table: number | null; bindTable: (table: number | null) => void;
  favorite: (dish: Dish) => Promise<void>;
};
const StoreContext = createContext<Store | null>(null);
export const useStore = () => { const context = useContext(StoreContext); if (!context) throw new Error("Camoon store missing"); return context; };

export function RestaurantProvider({ children, demoAvailable }: { children: ReactNode; demoAvailable: boolean }) {
  const { t, locale, message: translated } = useI18n();
  const router = useLocalizedRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const requested = pathVenue(pathname) ?? params.get("venue");
  const [profile, setRawProfile] = useState<Account | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authPending, setAuthPending] = useState(false);
  const [authError, setAuthError] = useState("");
  const [demoSession, setDemoSession] = useState(false);
  const authLock = useRef(false);
  const authChannel = useRef<BroadcastChannel | null>(null);
  const scope = pathname.startsWith("/manager") ? profile?.venueId : null;
  const venueId: VenueId = isVenueId(requested) ? requested : scope ?? DEFAULT_VENUE;
  const venue = venueById(venueId);
  const [catalog, setCatalog] = useState<Partial<Record<VenueId, PublicData>>>({});
  const [finished, setFinished] = useState<Partial<Record<VenueId, boolean>>>({});
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const snapshot = catalog[venueId];
  const data = useMemo(() => ({ ...(snapshot ?? publicSample(venueId)), profile, favoriteIds }), [snapshot, profile, venueId, favoriteIds]);
  const loaded = !!finished[venueId];
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [alertsLoading, setAlertsLoading] = useState(false);
  const [carts, setCarts] = useState<Carts>({});
  const [tables, setTables] = useState<Tables>({});
  const [saved, setSaved] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const table = tables[venueId] ?? null;
  const [toasts, setToasts] = useState<Toast[]>([]);
  const sequence = useRef(0);
  const publicSequence = useRef(0);
  const seen = useRef<Set<string> | null>(null);
  const alertScope = useRef<string | null>(null);
  const timer = useRef<Map<number, number>>(new Map());
  const removeToast = useCallback((id: number) => {
    const task = timer.current.get(id);
    if (task) window.clearTimeout(task);
    timer.current.delete(id);
    setToasts((list) => list.filter((toast) => toast.id !== id));
  }, []);
  const clearToasts = useCallback(() => {
    for (const task of timer.current.values()) window.clearTimeout(task);
    timer.current.clear();
    setToasts([]);
  }, []);
  const toast = useCallback((message: string, kind: ToastKind = "success") => {
    const id = ++sequence.current;
    setToasts((list) => [...list.slice(-3), { id, message, kind }]);
    timer.current.set(id, window.setTimeout(() => removeToast(id), 4600));
  }, [removeToast]);
  const refreshPublic = useCallback(async () => {
    if (authLock.current) return;
    const revision = ++publicSequence.current;
    try {
      const refreshed = await request<PublicData>("", undefined, venueId);
      if (publicSequence.current !== revision || authLock.current) return;
      setCatalog((previous) => ({ ...previous, [venueId]: refreshed }));
      const sharedDemo = demoAvailable && !!refreshed.profile && isDemoAccount(refreshed.profile.id);
      if (!sharedDemo && demoToken()) setDemoToken(null);
      setRawProfile(refreshed.profile);
      setDemoSession(sharedDemo);
      setFavoriteIds(refreshed.favoriteIds);
      setAuthError("");
      setAuthReady(true);
    } catch (error) {
      if (publicSequence.current === revision && !authLock.current) setAuthError(error instanceof Error ? error.message : t("Ma’lumot yuklanmadi."));
    } finally { if (publicSequence.current === revision) setFinished((previous) => ({ ...previous, [venueId]: true })); }
  }, [venueId, t, demoAvailable]);
  const setIdentity = useCallback((next: Account | null, sharedDemo: boolean) => {
    publicSequence.current++;
    alertScope.current = null;
    seen.current = null;
    setAlerts([]);
    setAlertsLoading(!!next);
    setFavoriteIds([]);
    setAuthError("");
    setAuthReady(true);
    setDemoSession(sharedDemo);
    setRawProfile(next);
  }, []);
  const signIn = useCallback(async (mode: LoginMode, fields: Record<string, unknown>) => {
    if (authLock.current) return null;
    authLock.current = true;
    ++publicSequence.current;
    setAuthPending(true);
    try {
      const { demoToken: ticket, ...newProfile } = await request<LoginResult>("", { ...fields, action: mode }, venueId);
      if (mode === "demo-login") {
        if (!isDemoToken(ticket) || !isDemoAccount(newProfile.id)) throw new Error(t("Demo sessiyasi ochilmadi. Qaytadan urinib ko‘ring."));
        // The session was already created by the server. Use it on the next API call,
        // even when page navigation and API requests do not share the same cookies.
        setDemoToken(ticket);
        setIdentity(newProfile, true);
        try { authChannel.current?.postMessage("changed"); } catch { /* Optional tab synchronization. */ }
        return { profile: newProfile, demoSession: true };
      }
      setDemoToken(null);
      const verified = await request<Account | null>("view=session", undefined, venueId, true);
      if (!verified || verified.id !== newProfile.id) {
        setIdentity(null, false);
        throw new Error(t("Sessiya saqlanmadi. Demo hisobini tanlang yoki Camoon’ni yangi oynada oching."));
      }
      setIdentity(verified, false);
      try { authChannel.current?.postMessage("changed"); } catch { /* Optional tab synchronization. */ }
      return { profile: verified, demoSession: false };
    } finally {
      authLock.current = false;
      setAuthPending(false);
      void refreshPublic();
    }
  }, [refreshPublic, setIdentity, t, venueId]);
  const signOut = useCallback(async () => {
    if (authLock.current) return;
    authLock.current = true;
    ++publicSequence.current;
    setAuthPending(true);
    try {
      await request("", { action: "logout" }, venueId);
      setDemoToken(null);
      setIdentity(null, false);
      setCartOpen(false);
      clearToasts();
      toast(t("Hisobdan chiqdingiz"));
      try { authChannel.current?.postMessage("changed"); } catch { /* Optional tab synchronization. */ }
      router.replace(venueUrl("/auth", venueId), { demo: false });
    } catch (error) {
      toast(error instanceof Error ? error.message : t("Amal bajarilmadi. Qaytadan urinib ko‘ring."), "error");
    } finally {
      authLock.current = false;
      setAuthPending(false);
      void refreshPublic();
    }
  }, [clearToasts, refreshPublic, router, setIdentity, t, toast, venueId]);
  // A racing navigation can leave "#d=old#d=new" behind; collapse it once the route settles.
  useEffect(() => { normalizeDemoHash(); }, [pathname, params]);

  useEffect(() => {
    void refreshPublic();
    const tick = window.setInterval(() => { if (document.visibilityState === "visible") void refreshPublic(); }, 30000);
    const returned = () => { if (document.visibilityState === "visible") void refreshPublic(); };
    window.addEventListener("focus", returned);
    document.addEventListener("visibilitychange", returned);
    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel("camoon-auth");
      channel.onmessage = () => { void refreshPublic(); };
      authChannel.current = channel;
    } catch { /* This tab still checks the server when it regains focus. */ }
    return () => {
      publicSequence.current++;
      window.clearInterval(tick);
      window.removeEventListener("focus", returned);
      document.removeEventListener("visibilitychange", returned);
      authChannel.current = null;
      channel?.close();
    };
  }, [refreshPublic]);
  const actor = profile?.id ?? null;
  const staff = profile?.role === "admin" || profile?.role === "manager";
  const alertVenue = staff ? profile?.venueId ?? venueId : DEFAULT_VENUE;
  const alertKey = actor && !authPending ? `${actor}:${alertVenue}` : null;
  const refreshAlerts = useCallback(async () => {
    if (!alertKey) return;
    try {
      const list = await request<Alert[]>("view=alerts", undefined, alertVenue);
      if (alertScope.current !== alertKey) return;
      if (staff && seen.current) for (const item of list) {
        if (!item.read && !seen.current.has(item.id) && (item.kind === "waiter" || item.kind === "bill")) toast(`${translated(item.title)} · ${translated(item.text).split(" · ")[0]}`, "info");
      }
      seen.current = new Set(list.map((item) => item.id));
      setAlerts(list);
    } catch { /* poll again shortly */ }
    finally { if (alertScope.current === alertKey) setAlertsLoading(false); }
  }, [alertKey, alertVenue, staff, toast, translated]);
  useEffect(() => {
    alertScope.current = alertKey;
    seen.current = null;
    setAlerts([]);
    setAlertsLoading(!!alertKey);
    if (!alertKey) return;
    void refreshAlerts();
    const tick = window.setInterval(() => { if (document.visibilityState === "visible") void refreshAlerts(); }, 15000);
    return () => window.clearInterval(tick);
  }, [alertKey, refreshAlerts]);
  useEffect(() => {
    try {
      const previous = JSON.parse(localStorage.getItem("camoon-carts") ?? "null") as Carts | null;
      const legacy = previous ? null : JSON.parse(localStorage.getItem("safar-cart") ?? "null") as CartLine[] | null;
      const restored: Carts = {};
      for (const [key, lines] of Object.entries(previous ?? (legacy ? { [DEFAULT_VENUE]: legacy } : {}))) if (isVenueId(key) && Array.isArray(lines)) restored[key] = lines.filter((line) => line?.dish?.id && Number.isInteger(line.quantity) && line.quantity > 0).slice(0, 40).map((line) => ({ ...line, dish: { ...line.dish, venueId: key } }));
      setCarts(restored);
      const found = JSON.parse(sessionStorage.getItem("camoon-tables") ?? "{}");
      if (found && typeof found === "object") setTables(Object.fromEntries(Object.entries(found).filter(([key, value]) => isVenueId(key) && typeof value === "number" && value > 0 && Number.isInteger(value))) as Tables);
    } catch { /* disabled storage */ }
    setSaved(true);
  }, []);
  useEffect(() => { if (saved) try { localStorage.setItem("camoon-carts", JSON.stringify(carts)); } catch { /* disabled storage */ } }, [saved, carts]);
  useEffect(() => { if (saved) try { sessionStorage.setItem("camoon-tables", JSON.stringify(tables)); } catch { /* disabled storage */ } }, [saved, tables]);
  const cart = useMemo(() => (carts[venueId] ?? []).map((line) => ({ ...line, dish: data.dishes.find((dish) => dish.id === line.dish.id) ?? { ...line.dish, available: !snapshot && line.dish.available } })), [carts, venueId, data.dishes, snapshot]);
  const add = useCallback((dish: Dish) => {
    if (!dish.available) { toast(t("Bu taom tugagan."), "error"); return; }
    const scope = dish.venueId ?? venueId;
    setCarts((previous) => {
      const lines = previous[scope] ?? [];
      return { ...previous, [scope]: lines.some((line) => line.dish.id === dish.id) ? lines.map((line) => line.dish.id === dish.id ? { ...line, quantity: Math.min(line.quantity + 1, 30) } : line) : [...lines.slice(0, 39), { dish, quantity: 1 }] };
    });
    toast(t("{0} savatga qo‘shildi", entry(locale, dish)));
    if (scope !== venueId) router.push(venueUrl("/menu", scope));
  }, [locale, router, t, toast, venueId]);
  const changeQuantity = useCallback((id: string, amount: number) => setCarts((previous) => ({ ...previous, [venueId]: (previous[venueId] ?? []).map((line) => line.dish.id === id ? { ...line, quantity: Math.min(Math.max(amount, 0), 30) } : line).filter((line) => line.quantity > 0) })), [venueId]);
  const clearCart = useCallback(() => setCarts((previous) => ({ ...previous, [venueId]: [] })), [venueId]);
  const bindTable = useCallback((number: number | null) => setTables((previous) => ({ ...previous, [venueId]: number ?? undefined })), [venueId]);
  const favorite = useCallback(async (dish: Dish) => {
    if (!actor) { toast(t("Taomni saqlash uchun hisobingizga kiring."), "info"); return; }
    const enabled = !favoriteIds.includes(dish.id);
    try {
      await request("", { action: "favorite.set", id: dish.id, enabled }, dish.venueId);
      setFavoriteIds((previous) => enabled ? [...new Set([...previous, dish.id])] : previous.filter((id) => id !== dish.id));
      toast(t(enabled ? "Sevimli taomlarga qo‘shildi" : "Sevimlilardan olib tashlandi"));
      void refreshPublic();
    } catch (error) { toast(error instanceof Error ? error.message : t("Taomni saqlab bo‘lmadi."), "error"); }
  }, [actor, favoriteIds, refreshPublic, t, toast]);
  return <StoreContext.Provider value={{ venue, venueId, data, loaded, refreshPublic, demoAvailable, demoSession, authReady, authPending, authError, signIn, signOut, alerts, alertsLoading, refreshAlerts, toast, clearToasts, cart, count: cart.reduce((sum, item) => sum + item.quantity, 0), cartOpen, setCartOpen, add, changeQuantity, clearCart, table, bindTable, favorite }}>
    {children}
    <div className="toast-stack" aria-live="polite" aria-atomic="false">
      {toasts.map(({ id, kind, message }) => { const Icon = kind === "error" ? TriangleAlert : kind === "info" ? Info : CircleCheck; return <div className={`toast toast--${kind}`} key={id}><Icon size={19} aria-hidden="true"/><span>{message}</span><button className="icon-btn" aria-label={t("Xabarni yopish")} onClick={() => removeToast(id)}><X size={15}/></button></div>; })}
    </div>
  </StoreContext.Provider>;
}
