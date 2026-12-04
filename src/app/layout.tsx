import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Manrope, Playfair_Display } from "next/font/google";
import { LanguageProvider } from "@/components/i18n";
import { RestaurantProvider } from "@/components/store";
import { demoAccessEnabled } from "@/lib/server/core";
import { languageTag } from "@/lib/locale";
import { currentLocale } from "@/lib/server/metadata";
import { tr } from "@/lib/text";
import "./globals.css";
import "./public.css";
import "./manager.css";
import "./camoon.css";

const manrope = Manrope({
  subsets: ["latin", "cyrillic"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-manrope",
  display: "swap",
});

const playfair = Playfair_Display({
  subsets: ["latin", "cyrillic"],
  weight: ["400", "500", "600", "700", "800"],
  style: ["normal", "italic"],
  variable: "--font-playfair",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const locale = await currentLocale();
  return { title: { default: `Camoon — ${tr(locale, "Restoran va kafelar")}`, template: "%s | Camoon" }, description: tr(locale, "Camoon’da Toshkent restoran va kafelarini toping, menyularni ko‘ring va stol bron qiling.") };
}
export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await currentLocale();
  return <html lang={languageTag[locale]} className={`${manrope.variable} ${playfair.variable}`} suppressHydrationWarning><body><LanguageProvider initial={locale}><RestaurantProvider demoAvailable={demoAccessEnabled()}>{children}</RestaurantProvider></LanguageProvider></body></html>;
}
