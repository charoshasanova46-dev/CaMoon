export const locales = ["uz", "ru", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "uz";
export const localeParam = "lang";
export const localeCookie = "camoon_lang";
export const localeRequestHeader = "x-camoon-url-locale";
export const localeNames = { uz: "O‘zbekcha", ru: "Русский", en: "English" } as const;
export const languageTag = { uz: "uz-Latn", ru: "ru", en: "en" } as const;
export const isLocale = (value: unknown): value is Locale => typeof value === "string" && (locales as readonly string[]).includes(value);
export const getLocale = (value?: string | null): Locale => isLocale(value) ? value : defaultLocale;

/** Keep the language on internal links without changing their filters or fragment. */
export function localePath(href: string, locale: Locale, explicit = false): string {
  if (!href.startsWith("/") || href.startsWith("//") || href.startsWith("/\\")) return href;
  const fragmentAt = href.indexOf("#");
  const fragment = fragmentAt === -1 ? "" : href.slice(fragmentAt);
  const target = fragmentAt === -1 ? href : href.slice(0, fragmentAt);
  const queryAt = target.indexOf("?");
  const pathname = queryAt === -1 ? target : target.slice(0, queryAt);
  const params = new URLSearchParams(queryAt === -1 ? "" : target.slice(queryAt));
  if (!explicit && locale === defaultLocale && !params.has(localeParam)) return href;
  if (params.getAll(localeParam).length === 1 && params.get(localeParam) === locale) return href;
  params.set(localeParam, locale);
  return `${pathname}?${params}${fragment}`;
}
export type Copy = Record<Locale, string>;
export const copy = (uz: string, ru: string, en: string): Copy => ({ uz, ru, en });
export type EntryTranslation = Partial<Record<Exclude<Locale, "uz">, { name?: string; description?: string }>>;
