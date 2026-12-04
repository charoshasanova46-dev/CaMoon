import { demoSessionSeconds, isDemoToken } from "@/lib/demo";

const storageKey = "camoon-demo-session";
const hashKey = "d";
const probeKey = "__camoon_storage_probe";
type Ticket = { token: string; expires: number };

// Module memory keeps the ticket alive across client-side navigations.
let memory: Ticket | null | undefined;
let storageWorks: boolean | undefined;
const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

export function subscribeDemoToken(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function serverDemoToken(): string | null {
  return null;
}

function parse(raw: string | null): Ticket | null {
  if (!raw) return null;
  try {
    const saved = JSON.parse(raw) as Ticket | null;
    if (saved && isDemoToken(saved.token) && Number.isFinite(saved.expires) && saved.expires > Date.now()) return saved;
  } catch { /* ignore malformed entries */ }
  return null;
}

/** Sandboxed preview iframes throw on any Web Storage access. */
export function storageAvailable(): boolean {
  if (typeof window === "undefined") return true;
  if (storageWorks === undefined) {
    try {
      window.sessionStorage.setItem(probeKey, "1");
      window.sessionStorage.removeItem(probeKey);
      storageWorks = true;
    } catch { storageWorks = false; }
  }
  return storageWorks;
}

/** The fragment after the last "#" wins, so a duplicated hash can never resurrect a stale ticket. */
function lastFragment(url: string): string {
  const at = url.lastIndexOf("#");
  return at < 0 ? "" : url.slice(at + 1);
}

function ticketFromHash(): string | null {
  if (typeof window === "undefined") return null;
  const value = new URLSearchParams(lastFragment(window.location.href)).get(hashKey);
  return isDemoToken(value) ? value : null;
}

/** Collapse accidental "#d=old#d=new" fragments left behind by a racing navigation. */
export function normalizeDemoHash() {
  if (typeof window === "undefined") return;
  const raw = window.location.hash;
  if (!raw || raw.indexOf("#", 1) === -1) return;
  const last = lastFragment(raw);
  try {
    window.history.replaceState(null, "", window.location.pathname + window.location.search + (last ? `#${last}` : ""));
  } catch { /* leave the URL untouched */ }
}

/**
 * The demo ticket lives in module memory, sessionStorage and — when storage is blocked —
 * the URL fragment. A fragment is never sent to the server and survives a full reload,
 * which keeps the demo session alive inside sandboxed preview iframes.
 */
export function demoToken(): string | null {
  if (typeof window === "undefined") return null;
  if (memory === undefined) {
    memory = null;
    normalizeDemoHash();
    let raw: string | null = null;
    try { raw = window.sessionStorage.getItem(storageKey); } catch { /* storage blocked */ }
    memory = parse(raw);
    if (!memory) {
      const fromHash = ticketFromHash();
      if (fromHash) memory = { token: fromHash, expires: Date.now() + demoSessionSeconds * 1000 };
    }
  }
  if (memory && memory.expires <= Date.now()) { setDemoToken(null); return null; }
  return memory?.token ?? null;
}

export function setDemoToken(token: string | null) {
  if (typeof window === "undefined") return;
  const previous = memory?.token ?? null;
  memory = isDemoToken(token) ? { token, expires: Date.now() + demoSessionSeconds * 1000 } : null;
  const raw = memory ? JSON.stringify(memory) : null;
  try {
    if (raw) window.sessionStorage.setItem(storageKey, raw);
    else window.sessionStorage.removeItem(storageKey);
  } catch { /* storage blocked: the URL fragment still carries the ticket */ }
  if (!memory && ticketFromHash()) {
    try {
      const cleaned = withDemoHash(window.location.pathname + window.location.search + window.location.hash, null);
      window.history.replaceState(null, "", cleaned);
    } catch { /* ignore history errors */ }
  }
  if (previous !== (memory?.token ?? null)) notify();
}

/** Add, replace or drop the ticket inside a URL fragment without touching other hash keys. */
export function withDemoHash(href: string, ticket: string | null): string {
  if (!href.startsWith("/") || href.startsWith("//")) return href;
  const hashAt = href.indexOf("#");
  const base = hashAt < 0 ? href : href.slice(0, hashAt);
  const rawFragment = hashAt < 0 ? "" : lastFragment(href);
  // Preserve plain section anchors like "/#biz-haqimizda" when sessionStorage works.
  if (rawFragment && !rawFragment.includes("=") && !rawFragment.startsWith(`${hashKey}=`)) {
    if (!ticket || storageAvailable()) return `${base}#${rawFragment}`;
  }
  const params = new URLSearchParams(rawFragment);
  if (ticket) params.set(hashKey, ticket);
  else params.delete(hashKey);
  const hash = params.toString();
  return hash ? `${base}#${hash}` : base;
}

/**
 * The fragment token is the most reliable demo-session carrier: it survives
 * reloads and iframe navigations even when cookies and Web Storage are blocked
 * or cleared by the preview. We keep it in the URL for the whole demo session.
 */
export function hashTicket(): string | null {
  return demoToken();
}
