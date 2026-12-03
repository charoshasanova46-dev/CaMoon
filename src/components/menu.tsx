"use client";

import { useEffect, useState } from "react";
import Link from "./navigation";
import { ArrowLeft, ArrowRight, BellRing, Check, ChefHat, Clock3, CookingPot, Heart, MapPin, Plus, ReceiptText, Scale, Search, ShoppingBag, Utensils } from "lucide-react";
import { clock, orderLabels, orderStages, orderTypes, type Dish, type Order } from "@/lib/domain";
import type { EntryTranslation } from "@/lib/locale";
import { venueById, venueUrl, type VenueId } from "@/lib/venues";
import { useI18n } from "./i18n";
import { VenueSwitcher } from "./venue-switcher";
import { request, useResource, useStore } from "./store";
import { Badge, Empty, errorMessage, ErrorState, Loading, PageTitle } from "./ui";

export function Photo({ src, alt, className, eager = false }: { src: string; alt: string; className?: string; eager?: boolean }) {
  return <img className={className} src={src} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" onError={(event) => { const image = event.currentTarget; if (!image.src.endsWith("/images/main-hall.webp")) image.src = "/images/main-hall.webp"; }}/>;
}
export function DishCard({ dish, compact = false }: { dish: Dish; compact?: boolean }) {
  const { t, name, describe, money, portion } = useI18n();
  const dishName = name(dish);
  const { data, add, favorite } = useStore();
  const liked = data.favoriteIds.includes(dish.id);
  return <article className={`dish-card${!dish.available ? " dish-card--unavailable" : ""}${compact ? " dish-card--compact" : ""}`}>
    <div className="dish-image"><Photo src={dish.image} alt={dishName} eager={compact}/><div className="dish-badges">{!dish.available ? <span className="dish-tag dish-tag--unavailable">{t("Tugagan")}</span> : dish.tags.slice(0, 2).map((tag) => <span className={`dish-tag${tag === "Vegetarian" ? " dish-tag--green" : ""}`} key={tag}>{t(tag)}</span>)}</div><button className={`favorite-btn${liked ? " is-liked" : ""}`} aria-pressed={liked} aria-label={`${dishName} — ${t(liked ? "Sevimlilardan olib tashlash" : "Sevimlilarga qo‘shish")}`} onClick={() => void favorite(dish)}><Heart size={18} strokeWidth={1.8} fill={liked ? "currentColor" : "none"}/></button></div>
    <div className="dish-content"><h3>{dishName}</h3>{!compact && <p>{describe(dish)}</p>}<div className="dish-meta"><span><Scale size={15}/>{portion(dish.weight)}</span>{!compact && <span><Clock3 size={15}/>{t("{0} daq.", dish.minutes)}</span>}</div><div className="dish-footer"><strong>{money(dish.price)}</strong><button className="add-btn" disabled={!dish.available} title={t("Savatga qo‘shish")} aria-label={t("{0}ni savatga qo‘shish", dishName)} onClick={() => add(dish)}><Plus size={20} strokeWidth={2}/></button></div></div>
  </article>;
}

const searchText = (str: string) => str.toLowerCase().replace(/[‘’ʻ'ʼ`]/g, "").trim();
export function MenuGrid() {
  const { name, describe, t } = useI18n();
  const { data } = useStore();
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const categoryId = data.categories.some((item) => item.id === category) ? category : "";
  const term = searchText(search);
  const dishes = data.dishes.filter((dish) => (!categoryId || dish.categoryId === categoryId) && (!term || searchText(`${name(dish)} ${describe(dish)} ${dish.name} ${dish.tags.map((tag) => t(tag)).join(" ")}`).includes(term)));
  return <>
    <div className="menu-controls"><div className="tabs menu-tabs" aria-label={t("Taom kategoriyalari")}><button type="button" className={!categoryId ? "active" : ""} aria-pressed={!categoryId} onClick={() => setCategory("")}>{t("Barchasi")}</button>{data.categories.map((item) => <button key={item.id} type="button" className={categoryId === item.id ? "active" : ""} aria-pressed={categoryId === item.id} onClick={() => setCategory(item.id)}>{name(item)}</button>)}</div><label className="search-box"><Search size={19}/><input type="search" placeholder={t("Taom qidirish...")} aria-label={t("Taom qidirish")} value={search} onChange={(event) => setSearch(event.target.value)}/></label></div>
    {dishes.length ? <div className="dish-grid menu-grid">{dishes.map((dish) => <DishCard key={dish.id} dish={dish}/>)}</div> : <Empty icon={ChefHat} title={t("Taomlar topilmadi")} text={t("Boshqa nom yoki kategoriyani sinab ko‘ring.")} action={search || category ? <button onClick={() => { setSearch(""); setCategory(""); }} className="btn btn-outline btn-sm">{t("Filtrlarni tozalash")}</button> : undefined}/>}
  </>;
}
export function MenuPage() {
  const { t, locale } = useI18n();
  const { count, setCartOpen, venue, venueId } = useStore();
  return <div className="frame page-content"><PageTitle kicker={t("CAMOON MENYUSI")} title={t("{0} menyusi", venue.name)} description={venue.description[locale]} extra={<button className="btn btn-outline" onClick={() => setCartOpen(true)}><ShoppingBag size={18}/> {t("Savat")} {count > 0 && <span className="button-count">{count}</span>}</button>}/><div className="venue-context"><span>{t("Joyni tanlang")}</span><VenueSwitcher/></div><MenuGrid key={venueId}/></div>;
}

export function TablePage({ number }: { number: string }) {
  const { t, name } = useI18n();
  const { bindTable, setCartOpen, toast, count, venue, venueId } = useStore();
  const qr = useResource<{ number: number; hallName: string; hallI18n?: EntryTranslation | null; seats: number }>(`view=table&number=${encodeURIComponent(number)}`, 0, venueId);
  const [busy, setBusy] = useState<"waiter" | "bill" | null>(null);
  const n = qr.data?.number;
  useEffect(() => { if (n) bindTable(n); }, [n, bindTable]);
  async function call(kind: "waiter" | "bill") {
    if (!n) return;
    setBusy(kind);
    try { await request("", { action: "qr.request", kind, table: n }, venueId); toast(kind === "waiter" ? t("Ofitsiant chaqirildi") : t("Hisob so‘rovi yuborildi")); }
    catch (error) { toast(errorMessage(error), "error"); }
    finally { setBusy(null); }
  }
  return <div className="frame page-content">{qr.loading ? <Loading label={t("Stol ma’lumotlari yuklanmoqda…")}/> : qr.error || !qr.data ? <ErrorState message={qr.error || t("Stol topilmadi.")} retry={qr.refresh}/> : <>
    <PageTitle kicker={t("STOL XIZMATI · CAMOON")} title={t("Stol #{0}", qr.data.number)} description={t("{0} · {1} o‘rin. Taomlarni shu stolga buyurtma qiling yoki xizmat so‘rang.", `${venue.name} · ${name({ name: qr.data.hallName, i18n: qr.data.hallI18n })}`, qr.data.seats)} extra={<button className="btn btn-primary" onClick={() => setCartOpen(true)}><ShoppingBag size={18}/>{" " + t("Savatni ko‘rish") + " "}{count > 0 && <span className="button-count">{count}</span>}</button>}/>
    <div className="qr-service"><span><MapPin size={19}/> {t("Stol #{0} uchun xizmatlar", qr.data.number)}</span><div><button className="btn btn-outline" disabled={!!busy} onClick={() => void call("waiter")}><BellRing size={19}/> {busy === "waiter" ? t("Chaqirilmoqda…") : t("Ofitsiantni chaqirish")}</button><button className="btn btn-outline" disabled={!!busy} onClick={() => void call("bill")}><ReceiptText size={19}/> {busy === "bill" ? t("Yuborilmoqda…") : t("Hisobni so'rash")}</button></div></div>
    <MenuGrid key={venueId}/>
  </>}</div>;
}

export function OrderPage({ id }: { id: string }) {
  const { t, name, money, shortDate } = useI18n();
  const result = useResource<Order>(`view=order&id=${encodeURIComponent(id)}`, 4000);
  const order = result.data;
  const link = order ? venueUrl("/menu", order.venueId) : "/menu";
  const stage = order ? orderStages.indexOf(order.status) : 0;
  return <div className="frame page-content order-page"><Link href={link} className="text-link back-link"><ArrowLeft size={17}/>{" " + t("Menyuga qaytish")}</Link><PageTitle kicker={t("CAMOON BUYURTMALARI")} title={t("Buyurtma holati")} description={t("Taomingiz qaysi bosqichda ekanini shu yerda kuzatib boring.")}/>
    {result.loading ? <Loading/> : !order ? <ErrorState message={result.error || t("Buyurtma topilmadi.")} retry={result.refresh}/> : <div className="order-detail panel"><div className="order-detail-head"><div className="order-detail-icon"><ReceiptText size={26}/></div><div><h2>{order.code}</h2><p>{shortDate(order.createdAt)} · {clock(order.createdAt)} · {t(orderTypes[order.type])} · {venueById(order.venueId).name}{order.tableNumber ? t("· Stol #{0}", order.tableNumber) : ""}</p></div><Badge tone={order.status}>{t(orderLabels[order.status])}</Badge></div>
    <div className="order-progress" aria-label={t("Buyurtma bosqichlari")}>{orderStages.map((s, index) => { const Icon = [ReceiptText, CookingPot, BellRing, Utensils][index]; return <div key={s} className={`order-progress-step${index <= stage ? " reached" : ""}`}><span>{index < stage ? <Check size={19}/> : <Icon size={19}/>}</span><strong>{t(orderLabels[s])}</strong></div>; })}</div>
    <h3>{t("Buyurtma tarkibi")}</h3><div className="order-items">{order.items.map((item) => <div key={item.dishId}><span><b>{item.quantity} ×</b> {name(item)}</span><strong>{money(item.price * item.quantity)}</strong></div>)}</div>{order.discount > 0 && <div className="amount-row"><span>{t("Bonus chegirmasi")}</span><strong>− {money(order.discount)}</strong></div>}<div className="amount-row amount-total"><span>{t("To‘langan summa")}</span><strong>{money(order.total)}</strong></div><p className="muted order-payment-note">{order.payment}{" " + t("· Sinov to‘lovi")}</p></div>}
    {order && <Link className="btn btn-outline order-more" href={link}>{t("Menyuni ko‘rish") + " "}<ArrowRight size={17}/></Link>}
  </div>;
}
