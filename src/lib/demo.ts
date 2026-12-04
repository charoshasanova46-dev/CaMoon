import type { Account, Role } from "./domain";

export const demoAccount = { admin: "demo-admin", manager: "demo-manager", guest: "demo-guest" } as const satisfies Record<Role, string>;
export const demoQuery = "demo";
export const demoSessionSeconds = 24 * 60 * 60;
export type LoginMode = "login" | "signup" | "demo-login";
export type LoginResult = Account & { demoToken?: string };
export const isDemoAccount = (id: string) => Object.values(demoAccount).some((account) => account === id);
export const isDemoToken = (value: unknown): value is string => typeof value === "string" && /^demo\.[a-f0-9]{64}$/.test(value);
export const isSessionToken = (value: unknown): value is string => isDemoToken(value) || (typeof value === "string" && /^[a-f0-9]{64}$/.test(value));

/** The URL carries only the display mode, never a credential. */
export function withDemoPath(href: string, enabled: boolean): string {
  if (!href.startsWith("/") || href.startsWith("//") || href.startsWith("/\\")) return href;
  const hashAt = href.indexOf("#");
  const hash = hashAt < 0 ? "" : href.slice(hashAt);
  const target = hashAt < 0 ? href : href.slice(0, hashAt);
  const queryAt = target.indexOf("?");
  const pathname = queryAt < 0 ? target : target.slice(0, queryAt);
  const params = new URLSearchParams(queryAt < 0 ? "" : target.slice(queryAt + 1));
  if (enabled && params.getAll(demoQuery).length === 1 && params.get(demoQuery) === "1") return href;
  if (!enabled && !params.has(demoQuery)) return href;
  if (enabled) params.set(demoQuery, "1"); else params.delete(demoQuery);
  const query = params.toString();
  return `${pathname}${query ? `?${query}` : ""}${hash}`;
}
