"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "./navigation";
import { ArrowRight, CalendarDays, Clock3, Gift, Heart, Info, LogOut, MapPin, MessageSquare, ReceiptText, Settings2, ShoppingBag, Star, UsersRound } from "lucide-react";
import { bookingLabels, canCancel, clock, initials, money, orderLabels, orderTypes, shortDate, whole, type Account, type Booking, type CabinetData } from "@/lib/domain";
import { isDemoAccount } from "@/lib/demo";
import { SessionGate } from "./session-gate";
import { venueById, venueUrl } from "@/lib/venues";
import { useI18n } from "./i18n";
import { DishCard } from "./menu";
import { request, useResource, useStore } from "./store";
import { Badge, Empty, errorMessage, ErrorState, formObject, Loading, Modal, PageTitle, PhoneInput } from "./ui";

const tabs = [{ key: "reservations", name: "Mening bronlarim", icon: CalendarDays }, { key: "orders", name: "Buyurtmalarim", icon: ShoppingBag }, { key: "bonus", name: "Bonus ballar", icon: Gift }, { key: "favorites", name: "Sevimli taomlar", icon: Heart }, { key: "profile", name: "Profil sozlamalari", icon: Settings2 }] as const;
type Tab = (typeof tabs)[number]["key"];
export function CabinetPage() {
  return <SessionGate>{(profile) => <CabinetContent key={profile.id} profile={profile}/>}</SessionGate>;
}
function CabinetContent({ profile }: { profile: Account }) {
  const { t, name, message, money, shortDate } = useI18n();
  const { data, toast, refreshPublic, signOut, authPending, demoAvailable } = useStore();
  const protectedDemo = demoAvailable && isDemoAccount(profile.id);
  const personal = useResource<CabinetData>("view=cabinet", 20000);
  const [tab, setTab] = useState<Tab>("reservations");
  const [review, setReview] = useState<Booking | null>(null);
  const [cancel, setCancel] = useState<Booking | null>(null);
  const [rating, setRating] = useState(5);
  const [busy, setBusy] = useState(false);
  const [phone, setPhone] = useState<string | null>(null);
  const favoriteDishes = (personal.data?.favoriteDishes ?? []).filter((dish) => data.favoriteIds.includes(dish.id));
  const policy = (booking: Booking) => ({ ...data.settings, cancellationHours: personal.data?.cancellation[booking.venueId] ?? data.settings.cancellationHours });
  useEffect(() => { if (personal.status === 401) void refreshPublic(); }, [personal.status, refreshPublic]);
  async function perform(action: string, values: Record<string, unknown>, success: string) {
    setBusy(true);
    try { await request("", { ...values, action }); toast(success); void personal.refresh(); void refreshPublic(); return true; }
    catch (error) { toast(errorMessage(error), "error"); return false; }
    finally { setBusy(false); }
  }
  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = event.currentTarget.elements.namedItem("password") as HTMLInputElement | null;
    if (await perform("profile.save", formObject(event.currentTarget), t("Profil ma’lumotlari saqlandi")) && input) input.value = "";
  }
  const loaded = personal.data;
  const remote = tab === "reservations" || tab === "orders" || tab === "bonus" || tab === "favorites";
  return <div className="frame page-content cabinet-page"><PageTitle kicker={t("CAMOON MEHMONLARI")} title={t("Mening kabinetim")} description={t("Xush kelibsiz, {0}! Bronlaringiz va buyurtmalaringizni shu yerda boshqaring.", profile.name.split(" ")[0])} extra={<button className="btn btn-outline" disabled={busy || authPending} onClick={() => void signOut()}><LogOut size={17}/>{" " + t("Chiqish")}</button>}/>
    <div className="cabinet-layout"><aside className="panel cabinet-side"><div className="cabinet-person"><span>{initials(profile.name)}</span><div><strong>{profile.name}</strong><small>{profile.email}</small></div></div><div className="cabinet-nav" aria-label={t("Kabinet bo‘limlari")}>{tabs.map(({ key, name, icon: Icon }) => <button className={tab === key ? "active" : ""} aria-pressed={tab === key} key={key} onClick={() => setTab(key)}><Icon size={18}/>{t(name)}</button>)}</div></aside><section className="panel cabinet-main"><div className="panel-heading"><h2>{t(tabs.find((item) => item.key === tab)?.name ?? "")}</h2></div>
      {remote && personal.loading && <Loading/>}{remote && !loaded && personal.error && <ErrorState message={personal.error} retry={personal.refresh}/>}
      {tab === "reservations" && loaded && (!loaded.reservations.length ? <Empty icon={CalendarDays} title={t("Hozircha bronlar yo'q")} text={t("O‘zingizga qulay vaqt va stol tanlang.")} action={<Link className="btn btn-primary btn-sm" href="/booking">{t("Joy bron qilish") + " "}<ArrowRight size={16}/></Link>}/> : <div className="cabinet-list">{loaded.reservations.map((booking) => <article className="cabinet-record" key={booking.id}><div className="record-head"><div><strong>{name({ name: booking.hallName, i18n: booking.hallI18n })} · {t("Stol #{0}", booking.tableNumber ?? "—")}</strong><small>{booking.code}</small></div><Badge tone={booking.status}>{t(bookingLabels[booking.status])}</Badge></div><div className="record-meta"><span><CalendarDays size={16}/>{shortDate(booking.startsAt)}</span><span><Clock3 size={16}/>{clock(booking.startsAt)}</span><span><UsersRound size={16}/>{t("{0} mehmon", booking.party)}</span><span><MapPin size={16}/><Link href={`/venues/${booking.venueId}`}>{venueById(booking.venueId).name}</Link></span></div>{booking.reason && <p className="muted">{t("Sabab: {0}", message(booking.reason))}</p>}
        {(["pending", "confirmed"] as const).some((status) => status === booking.status) && <div className="record-actions"><button disabled={!canCancel(booking, policy(booking)) || busy} className="btn btn-outline btn-sm" onClick={() => setCancel(booking)}>{t("Bronni bekor qilish")}</button>{!canCancel(booking, policy(booking)) && <small>{t("Bronni tashrifdan kamida {0} soat oldin bekor qilish mumkin.", policy(booking).cancellationHours)}</small>}</div>}
        {booking.status === "completed" && <div className="record-actions">{loaded.reviewed.includes(booking.id) ? <Badge tone="completed">{t("Sharh yozilgan")}</Badge> : <button className="btn btn-outline btn-sm" onClick={() => { setRating(5); setReview(booking); }}><MessageSquare size={15}/>{" " + t("Sharh qoldirish")}</button>}</div>}</article>)}</div>)}
      {tab === "orders" && loaded && (!loaded.orders.length ? <Empty icon={ReceiptText} title={t("Hozircha buyurtmalar yo‘q")} text={t("Menyudan taom tanlaganingizda buyurtmangiz shu yerda ko‘rinadi.")} action={<Link className="btn btn-primary btn-sm" href="/menu">{t("Menyuni ochish") + " "}<ArrowRight size={16}/></Link>}/> : <div className="cabinet-list">{loaded.orders.map((order) => <article className="cabinet-record" key={order.id}><div className="record-head"><div><strong>{order.code}</strong><small>{shortDate(order.createdAt)} · {clock(order.createdAt)} · {t(orderTypes[order.type])} · {venueById(order.venueId).name}</small></div><Badge tone={order.status}>{t(orderLabels[order.status])}</Badge></div><ul className="cabinet-order-items">{order.items.map((item) => <li key={item.dishId}>{item.quantity} × {name(item)}</li>)}</ul><div className="record-actions record-actions--split"><strong>{money(order.total)}</strong><Link className="text-link" href={venueUrl(`/orders/${order.id}`, order.venueId)}>{t("Kuzatish") + " "}<ArrowRight size={16}/></Link></div></article>)}</div>)}
      {tab === "bonus" && loaded && <div className="stack"><div className="bonus-banner"><div><Gift size={22}/><span>{t("Joriy balans")}</span><strong>{t("{0} ball", whole(Math.max(0, profile.points)))}</strong><small>{t("1 ball = 1 so‘m · Bonus foizi joyga bog‘liq.")}</small></div></div><h3>{t("Bonuslar tarixi")}</h3>{!loaded.bonus.length ? <Empty icon={Gift} title={t("Hozircha bonus amallari yo‘q")}/> : <div className="bonus-history">{loaded.bonus.map((item) => <div key={item.id}><span><strong>{message(item.description)}</strong><small>{shortDate(item.createdAt)} · {clock(item.createdAt)}</small></span><strong className={item.amount > 0 ? "positive" : "negative"}>{item.amount > 0 ? "+" : "−"}{t("{0} ball", whole(Math.abs(item.amount)))}</strong></div>)}</div>}</div>}
      {tab === "favorites" && loaded && (favoriteDishes.length ? <div className="dish-grid cabinet-dishes">{favoriteDishes.map((dish) => <div key={dish.id} className="favorite-venue-dish"><Link className="record-venue" href={`/venues/${dish.venueId}`}><MapPin size={14}/>{venueById(dish.venueId).name}</Link><DishCard dish={dish}/></div>)}</div> : <Empty icon={Heart} title={t("Hozircha sevimli taomlar yo‘q")} text={t("Saqlash uchun taom yonidagi yurakchani bosing.")} action={<Link className="btn btn-outline btn-sm" href="/menu">{t("Menyuni ochish") + " "}<ArrowRight size={16}/></Link>}/>)}
      {tab === "profile" && protectedDemo && <div className="notice"><Info size={17}/><span>{t("Umumiy demo profilini o‘zgartirib bo‘lmaydi.")}</span></div>}
      {tab === "profile" && !protectedDemo && <form className="stack profile-form" onSubmit={(event) => void saveProfile(event)}><div className="form-grid form-grid--two"><label className="field"><span>{t("Ism va familiya")}</span><input name="name" autoComplete="name" defaultValue={profile.name} maxLength={100} required/></label><label className="field"><span>{t("Telefon raqami")}</span><PhoneInput name="phone" required value={phone ?? profile.phone} onValue={setPhone}/></label></div><label className="field"><span>{t("Elektron pochta")}</span><input type="email" disabled value={profile.email}/></label><label className="field"><span>{t("Yangi parol") + " "}<small>{t("(ixtiyoriy)")}</small></span><input name="password" autoComplete="new-password" type="password" minLength={8} maxLength={128} placeholder={t("Kamida 8 ta belgi")}/></label><button className="btn btn-primary" disabled={busy}>{busy ? t("Saqlanmoqda…") : t("O‘zgarishlarni saqlash")}</button></form>}
    </section></div>
    <Modal open={!!review} close={() => setReview(null)} title={t("Sharh qoldirish")} locked={busy}>{review && <form className="modal-body stack" onSubmit={async (event) => { event.preventDefault(); if (await perform("review.create", { ...formObject(event.currentTarget), id: review.id, rating }, t("Sharhingiz uchun rahmat!"))) setReview(null); }}><p className="muted">{venueById(review.venueId).name} · {name({ name: review.hallName, i18n: review.hallI18n })} · {shortDate(review.startsAt)}</p><div className="rating-input" aria-label={t("Tashrif bahosi")}>{[1, 2, 3, 4, 5].map((value) => <button type="button" className="icon-btn" key={value} aria-label={t("{0} yulduz", value)} aria-pressed={rating === value} onClick={() => setRating(value)}><Star size={27} fill={value <= rating ? "currentColor" : "none"}/></button>)}</div><label className="field"><span>{t("Fikringiz")}</span><textarea name="text" rows={4} maxLength={1000} placeholder={t("Tashrifingiz qanday o‘tdi?")} required/></label><button className="btn btn-primary" disabled={busy}>{t("Sharhni yuborish") + " "}<ArrowRight size={17}/></button></form>}</Modal>
    <Modal open={!!cancel} close={() => setCancel(null)} title={t("Bronni bekor qilish")} locked={busy}>{cancel && <div className="modal-body stack"><p>{t("{0} raqamli bronni bekor qilmoqchimisiz?", cancel.code)}</p><div className="button-row end"><button className="btn btn-outline" disabled={busy} onClick={() => setCancel(null)}>{t("Orqaga")}</button><button className="btn btn-danger" disabled={busy} onClick={async () => { if (await perform("booking.cancel", { id: cancel.id }, t("Bron bekor qilindi"))) setCancel(null); }}>{t("Bekor qilish")}</button></div></div>}</Modal>
  </div>;
}
