import { commonCopy } from "./copy-common";
import { operationsCopy } from "./copy-operations";
import type { EntryTranslation, Locale } from "./locale";

const normalize = (text: string) => text.trim().replace(/\s+/g, " ").replace(/[’‘ʻʼ`]/g, "'");
const pairs = new Map<string, readonly [string, string]>();
for (const line of `${commonCopy}\n${operationsCopy}`.trim().split("\n")) {
  const [uz, ru, en] = line.trim().split("\t");
  if (uz && ru && en) pairs.set(normalize(uz), [ru, en]);
}
const format = (value: string, args: unknown[]) => value.replace(/\{(\d+)\}/g, (match, n: string) => Number(n) < args.length ? String(args[Number(n)] ?? "") : match);
export function tr(locale: Locale, value: string, ...args: unknown[]): string {
  const pair = locale === "uz" ? undefined : pairs.get(normalize(value));
  return format(pair ? pair[locale === "ru" ? 0 : 1] : value, args);
}
const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const templates = [...pairs.keys()].filter((key) => key.includes("{0}") && key.replace(/\{\d+\}/g, "").trim().length >= 8)
  .sort((a, b) => b.replace(/\{\d+\}/g, "").length - a.replace(/\{\d+\}/g, "").length)
  .map((key) => ({ key, parts: Array.from(key.matchAll(/\{(\d+)\}/g), (m) => Number(m[1])), pattern: new RegExp(`^${key.split(/(\{\d+\})/).map((part) => /^\{\d+\}$/.test(part) ? "(.+?)" : escapeRegExp(part)).join("")}$`, "u") }));
/** Translate persisted system messages, including parameterized alerts, without changing guest notes. */
export function stored(locale: Locale, value: string): string {
  if (!value) return value;
  if (value.startsWith("Safar Plaza’ga xush kelibsiz") || value.startsWith("Sizni Safar Plaza’da kutamiz")) value = value.replace("Safar Plaza", "Camoon");
  if (locale === "uz") return value;
  const normalized = normalize(value);
  if (pairs.has(normalized)) return tr(locale, value);
  for (const { key, parts, pattern } of templates) {
    const match = pattern.exec(normalized);
    if (!match) continue;
    const args: string[] = [];
    for (const [idx, index] of parts.entries()) args[index] = tr(locale, match[idx + 1]);
    return tr(locale, key, ...args);
  }
  return value;
}
export const entry = (locale: Locale, source: { name: string; description?: string; i18n?: EntryTranslation | null }, field: "name" | "description" = "name") => (locale !== "uz" && source.i18n?.[locale]?.[field]) || tr(locale, source[field] || "");
export const portion = (locale: Locale, weight: string) => {
  if (locale === "uz") return weight;
  if (locale === "ru") return weight.replace(/\s(g|ml|dona)$/i, (_, unit: string) => ` ${unit === "ml" ? "мл" : unit === "g" ? "г" : "шт."}`);
  return weight.replace(/\sdona$/i, " pcs");
};
