"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Check, ChevronDown, Globe2 } from "lucide-react";
import { longDate as displayLongDate, money as displayMoney, shortDate as displayShortDate } from "@/lib/domain";
import { defaultLocale, isLocale, languageTag, localeCookie, localeNames, localeParam, localePath, locales, type EntryTranslation, type Locale } from "@/lib/locale";
import { entry, portion, stored, tr } from "@/lib/text";

type Entry = { name: string; description?: string; i18n?: EntryTranslation | null };
type I18n = { locale: Locale; setLocale: (locale: Locale) => void; localizePath: (href: string) => string; t: (text: string, ...args: unknown[]) => string; name: (record: Entry) => string; describe: (record: Entry) => string; message: (text: string) => string; portion: (text: string) => string; money: (value: number) => string; shortDate: (value: string | Date) => string; longDate: (value: string | Date) => string };
const context = createContext<I18n | null>(null);
const currentPath = () => `${location.pathname}${location.search}${location.hash}`;
function savedLocale() {
  try { const value = localStorage.getItem(localeCookie); if (isLocale(value)) return value; } catch { /* Storage may be blocked in an embedded preview. */ }
  return null;
}
function remember(locale: Locale) {
  try { localStorage.setItem(localeCookie, locale); } catch { /* The URL still carries the language. */ }
  try { document.cookie = `${localeCookie}=${locale}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`; } catch { /* Cookies may be unavailable. */ }
}
export function LanguageProvider({ initial, children }: { initial: Locale; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const queryLocale = params.get(localeParam);
  const explicit = isLocale(queryLocale);
  const [preferred, setPreferred] = useState(initial);
  const locale = explicit ? queryLocale : preferred;
  const recoveredPath = useRef<string | null>(null);
  const localizePath = useCallback((href: string) => localePath(href, locale, explicit), [locale, explicit]);

  const setLocale = useCallback((language: Locale) => {
    const here = currentPath();
    const target = localePath(here, language, true);
    if (target !== here) router.replace(target, { scroll: false });
    else remember(language);
  }, [router]);

  useEffect(() => {
    document.documentElement.lang = languageTag[locale];
  }, [locale]);

  useEffect(() => {
    const actual = new URLSearchParams(location.search).get(localeParam);
    if (actual !== queryLocale) return;
    if (isLocale(queryLocale)) {
      recoveredPath.current = null;
      setPreferred(queryLocale);
      remember(queryLocale);
      return;
    }
    // A bare link can still recover the last choice if at least one store is available.
    const saved = savedLocale() ?? preferred;
    if (saved !== preferred) setPreferred(saved);
    if (saved === defaultLocale && saved === initial && actual === null) return;
    const target = localePath(currentPath(), saved, true);
    if (recoveredPath.current === target) return;
    recoveredPath.current = target;
    router.replace(target, { scroll: false });
  }, [pathname, params, queryLocale, preferred, initial, router]);

  const value = useMemo<I18n>(() => ({ locale, setLocale, localizePath, t: (text, ...args) => tr(locale, text, ...args), name: (record) => entry(locale, record), describe: (record) => entry(locale, record, "description"), message: (text) => stored(locale, text), portion: (text) => portion(locale, text), money: (number) => displayMoney(number, locale), shortDate: (date) => displayShortDate(date, locale), longDate: (date) => displayLongDate(date, locale) }), [locale, setLocale, localizePath]);
  return <context.Provider value={value}>{children}</context.Provider>;
}
export function useI18n() { const value = useContext(context); if (!value) throw new Error("Camoon language provider missing"); return value; }
export function LanguageSwitch() {
  const { locale, setLocale, t } = useI18n();
  const [open, setOpen] = useState(false);
  const control = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => { if (!control.current?.contains(event.target as Node)) setOpen(false); };
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", key); };
  }, [open]);
  return <div className="language-control" ref={control}><button ref={trigger} type="button" className="language-trigger" onClick={() => setOpen(!open)} aria-label={`${t("Tilni tanlash")} · ${localeNames[locale]}`} aria-expanded={open}><Globe2 size={18} strokeWidth={1.75}/><span>{locale.toUpperCase()}</span><ChevronDown size={12} className="language-chevron"/></button>{open && <div className="language-panel" role="group" aria-label={t("Tilni tanlash")}>
    {locales.map((language) => <button key={language} type="button" lang={languageTag[language]} onClick={() => { setLocale(language); setOpen(false); trigger.current?.focus(); }} aria-pressed={locale === language}><span>{language.toUpperCase()}</span>{localeNames[language]}{locale === language && <Check size={15}/>}</button>)}
  </div>}</div>;
}
