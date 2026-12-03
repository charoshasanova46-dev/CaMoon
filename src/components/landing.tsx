"use client";

import Link from "./navigation";
import { ArrowRight, CalendarDays, MapPin, Utensils } from "lucide-react";
import { venueUrl, venues, DEFAULT_VENUE } from "@/lib/venues";
import { useI18n } from "./i18n";
import { Photo } from "./menu";
import { Kicker, Ornament, SectionTitle } from "./ui";
import { VenueGrid } from "./venue-pages";

export function Landing() {
  const { t } = useI18n();
  return <>
    <div className="frame hero-frame"><section className="hero camoon-hero" aria-labelledby="hero-heading">
      <img className="hero-photo" src="/images/hero.webp" alt={t("Naqshli laganda tortilgan Toshkent palovi")} fetchPriority="high"/>
      <div className="hero-overlay"/>
      <div className="hero-content"><Kicker>{t("BIR SHAHAR, OLTI TA’M")}</Kicker><h1 id="hero-heading">{t("Toshkentda qayerda")}<br/><em>{t("ovqatlanamiz?")}</em></h1><p>{t("Milliy palovdan italyan pitsasigacha — Camoon’da kayfiyatingizga mos restoran yoki kafeni toping.")}</p>
      <div className="hero-actions"><Link className="btn btn-primary" href="/venues"><Utensils size={18} strokeWidth={1.8}/>{t("Joylarni ko‘rish")} <ArrowRight size={17}/></Link><Link className="btn btn-light-outline" href={venueUrl("/booking", DEFAULT_VENUE)}><CalendarDays size={19} strokeWidth={1.85}/>{t("Joy bron qilish")}</Link></div>
      <div className="hero-details"><span><MapPin size={16}/>{t("Toshkent, O‘zbekiston")}</span><span className="hero-details-dot"/><span>{t("{0} ta restoran va kafe", venues.length)}</span></div></div>
      <div className="hero-caption"><span/> {t("CAMOON TOSHKENT")}</div>
    </section></div>
    <section className="frame venue-section" id="restoranlar"><SectionTitle kicker={t("TOSHKENT TA’MLARI")} title={t("Restoran va kafelar")} description={t("Toshkentdagi joylarni bir joyda kashf eting.")} action={<Link className="btn btn-outline section-button" href="/venues">{t("Barcha joylar")} <ArrowRight size={18}/></Link>}/><VenueGrid eager/></section>
    <section className="frame about-section camoon-about" id="biz-haqimizda"><div className="about-image"><Photo src="/images/main-hall.webp" alt={t("Camoon’ning shinam mehmonlar xonasi")}/><span><Ornament size={24}/></span></div><div className="about-content"><Kicker>{t("Biz haqimizda")}</Kicker><h2>{t("Oshxona bo‘yicha tanlang")}</h2><p>{t("Camoon’da Toshkent restoran va kafelarini toping, menyularni ko‘ring va stol bron qiling.")}</p><Link className="text-link" href="/venues">{t("Joylarni ko‘rish")} <ArrowRight size={18}/></Link></div></section>
  </>;
}
