"use client";

import Link from "./navigation";
import { useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, CalendarDays, Clock3, Coffee, MapPin, Phone, Search, Utensils } from "lucide-react";
import { initials } from "@/lib/domain";
import { venueById, venueDetail, venueKinds, venues, venueUrl, type Venue, type VenueId, type VenueKind } from "@/lib/venues";
import { useI18n } from "./i18n";
import { DishCard, Photo } from "./menu";
import { useResource, useStore } from "./store";
import { Empty, Kicker, PageTitle, SectionTitle, Stars } from "./ui";

export function VenueCard({ venue, eager = false, hours }: { venue: Venue; eager?: boolean; hours?: { opens: string; closes: string } }) {
  const { locale, t } = useI18n();
  const KindIcon = venue.kind === "cafe" ? Coffee : Utensils;
  return <article className="venue-card" data-venue={venue.id}><Link className="venue-card-picture" href={venueDetail(venue.id)} aria-label={`${venue.name} — ${t("Tafsilotlarni ko‘rish")}`}><Photo src={venue.image} alt={venue.cuisine[locale]} eager={eager}/><span className={`venue-tag venue-tag--${venue.accent}`}><KindIcon size={13}/>{venueKinds[venue.kind][locale]}</span><span className="venue-arrow"><ArrowUpRight size={19}/></span></Link>
    <div className="venue-card-body"><div className="venue-card-cuisine">{venue.cuisine[locale]}</div><h3><Link href={venueDetail(venue.id)}>{venue.name}</Link></h3><p>{venue.description[locale]}</p><div className="venue-meta"><span><MapPin size={15}/>{venue.area[locale]}</span><span><Clock3 size={15}/>{hours?.opens ?? venue.opens} – {hours?.closes ?? venue.closes}</span></div><div className="venue-card-actions"><Link href={venueUrl("/menu", venue.id)} className="btn btn-outline btn-sm"><Utensils size={15}/>{t("Menyu")}</Link><Link href={venueUrl("/booking", venue.id)} className="btn btn-soft btn-sm"><CalendarDays size={15}/>{t("Bron qilish")}</Link></div></div>
  </article>;
}
export function VenueGrid({ items = venues, eager = false }: { items?: readonly Venue[]; eager?: boolean }) {
  const { data: hours } = useResource<{ id: VenueId; opens: string; closes: string }[]>("view=venues", 12000);
  return <div className="venue-grid">{items.map((venue, index) => <VenueCard venue={venue} key={venue.id} eager={eager && index < 3} hours={hours?.find((row) => row.id === venue.id)}/>)}</div>;
}
export function DirectoryPage() {
  const { t, locale } = useI18n();
  const [kind, setKind] = useState<VenueKind | "all">("all");
  const [search, setSearch] = useState("");
  const standard = (value: string) => value.toLowerCase().replace(/[’‘ʻʼ']/g, "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
  const query = standard(search);
  const matching = venues.filter((venue) => (kind === "all" || venue.kind === kind) && (!query || standard(`${venue.name} ${Object.values(venue.cuisine).join(" ")} ${Object.values(venue.description).join(" ")} ${Object.values(venue.area).join(" ")}`).includes(query)));
  return <div className="frame page-content directory-page"><PageTitle kicker={t("JOYLAR KATALOGI")} title={t("Restoran va kafelar")} description={t("Toshkentdagi joylarni bir joyda kashf eting.")} extra={<span className="venue-count"><MapPin size={16}/>{t("{0} ta joy", venues.length)}</span>}/><div className="menu-controls directory-controls"><div className="tabs menu-tabs" aria-label={t("Restoran va kafelar")}><button className={kind === "all" ? "active" : ""} aria-pressed={kind === "all"} onClick={() => setKind("all")}>{t("Barchasi")}</button><button className={kind === "restaurant" ? "active" : ""} aria-pressed={kind === "restaurant"} onClick={() => setKind("restaurant")}><Utensils size={15}/>{venueKinds.restaurant[locale]}</button><button className={kind === "cafe" ? "active" : ""} aria-pressed={kind === "cafe"} onClick={() => setKind("cafe")}><Coffee size={15}/>{venueKinds.cafe[locale]}</button></div><label className="search-box"><Search size={19}/><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("Restoran yoki kafe qidiring...")} aria-label={t("Restoran yoki kafe qidiring...")}/></label></div>{matching.length ? <VenueGrid items={matching} eager/> : <Empty icon={Utensils} title={t("Joy topilmadi")} text={t("Boshqa nom yoki oshxonani sinab ko‘ring.")} action={<button className="btn btn-outline btn-sm" onClick={() => { setKind("all"); setSearch(""); }}>{t("Filtrlarni tozalash")}</button>}/>}</div>;
}
export function VenuePage({ id }: { id: VenueId }) {
  const { t, locale, name, describe } = useI18n();
  const venue = venueById(id);
  const { data } = useStore();
  const featured = data.dishes.filter((dish) => dish.featured).slice(0, 4);
  return <div className="frame page-content venue-profile"><Link className="text-link back-link" href="/venues"><ArrowLeft size={17}/>{t("Barcha joylarga qaytish")}</Link><div className="venue-intro"><div className="venue-intro-copy"><Kicker>{venue.cuisine[locale]}</Kicker><h1>{venue.name}</h1><p>{venue.story[locale]}</p><div className="venue-meta"><span><MapPin size={16}/>{venue.area[locale]} · {t("Toshkent, O‘zbekiston")}</span><span><Clock3 size={16}/>{t("Har kuni")} {data.settings.opens} – {data.settings.closes}</span><a href={`tel:${venue.phone.replace(/[^+\d]/g, "")}`}><Phone size={16}/>{venue.phone}</a></div><div className="button-row"><Link href={venueUrl("/menu", id)} className="btn btn-outline"><Utensils size={17}/>{t("Menyuni ko‘rish")}</Link><Link href={venueUrl("/booking", id)} className="btn btn-primary"><CalendarDays size={17}/>{t("Joy bron qilish")}</Link></div></div><div className="venue-intro-image"><Photo src={venue.image} alt={venue.cuisine[locale]} eager/><span className={`venue-tag venue-tag--${venue.accent}`}>{venueKinds[venue.kind][locale]}</span></div></div>
    {featured.length > 0 && <section className="venue-profile-section"><SectionTitle kicker={t("OSHXONAMIZDAN")} title={t("Tavsiya etilgan taomlar")} action={<Link className="btn btn-outline section-button" href={venueUrl("/menu", id)}>{t("To‘liq menyu")} <ArrowRight size={17}/></Link>}/><div className="dish-grid">{featured.map((dish) => <DishCard key={dish.id} dish={dish} compact/>)}</div></section>}
    {data.halls.length > 0 && <section className="venue-profile-section"><SectionTitle kicker={t("BIR DASTURXON ATROFIDA")} title={t("Zallarimiz")} description={t("Har bir uchrashuv uchun o‘ziga xos muhit.")}/><div className="hall-gallery">{data.halls.map((hall, index) => <Link href={venueUrl(`/booking?hall=${encodeURIComponent(hall.id)}`, id)} className="hall-card" key={hall.id}><Photo src={hall.image} alt={name(hall)}/><div className="hall-shade"/><div className="hall-card-body"><span className="hall-index">{String(index + 1).padStart(2, "0")}</span><h3>{name(hall)}</h3><p>{describe(hall)}</p></div><span className="hall-arrow"><ArrowUpRight size={21}/></span></Link>)}</div></section>}
    {data.reviews.length > 0 && <section className="venue-profile-section"><SectionTitle kicker={t("MEHMONLARIMIZDAN")} title={t("Samimiy fikrlar")}/><div className="reviews-grid">{data.reviews.slice(0, 3).map((review) => <article className="review-card" key={review.id}><Stars rating={review.rating}/><blockquote>“{t(review.text)}”</blockquote><div className="review-user"><span>{initials(review.name)}</span><strong>{review.name}</strong></div></article>)}</div></section>}
  </div>;
}
