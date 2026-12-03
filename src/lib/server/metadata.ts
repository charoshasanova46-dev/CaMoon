import "server-only";
import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { getLocale, isLocale, localeCookie, localePath, localeRequestHeader, type Locale } from "@/lib/locale";
import { tr } from "@/lib/text";

async function readLocale(): Promise<{ locale: Locale; explicit: boolean }> {
  const fromUrl = (await headers()).get(localeRequestHeader);
  if (isLocale(fromUrl)) return { locale: fromUrl, explicit: true };
  return { locale: getLocale((await cookies()).get(localeCookie)?.value), explicit: false };
}
export async function currentLocale(): Promise<Locale> { return (await readLocale()).locale; }
export async function localizedPath(href: string): Promise<string> {
  const { locale, explicit } = await readLocale();
  return localePath(href, locale, explicit);
}
export async function localizedTitle(title: string, hidden = false): Promise<Metadata> {
  return { title: tr(await currentLocale(), title), ...(hidden && { robots: { index: false, follow: false } }) };
}
