"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link, { useLocalizedRouter } from "./navigation";
import { usePathname } from "next/navigation";
import { ArrowLeft, ArrowRight, Bell, CalendarDays, Check, CheckCheck, ChefHat, CreditCard, Gift, LayoutDashboard, LoaderCircle, LogOut, MapPin, Menu as MenuIcon, Minus, Phone, Plus, ReceiptText, ShoppingBag, Trash2, UserRound, Utensils, X } from "lucide-react";
import { contactAddress, contactMap, contactPhone, contactTel } from "@/lib/contact";
import { venueById, venueUrl } from "@/lib/venues";
import { LanguageSwitch, useI18n } from "./i18n";
import { clock, orderTypes, type OrderType } from "@/lib/domain";
import { request, useStore } from "./store";
import { Brand, Empty, errorMessage, Loading, Modal, Ornament } from "./ui";
import { openSupportChat, SupportChat } from "./support-chat";

const nav = [{ path: "/", label: "Bosh sahifa" }, { path: "/venues", label: "Restoranlar" }, { path: "/menu", label: "Menyu", scoped: true }, { path: "/booking", label: "Bron qilish", scoped: true }];
const alertIcons = { booking: CalendarDays, order: ChefHat, waiter: Bell, bill: ReceiptText, system: Bell };
export function NotificationBell() {
  const { t, shortDate, message } = useI18n();
  const { alerts, alertsLoading, refreshAlerts, data, venueId, toast } = useStore();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const unread = alerts.filter((item) => !item.read).length;
  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) { if (!wrap.current?.contains(event.target as Node)) setOpen(false); }
    function key(event: KeyboardEvent) { if (event.key === "Escape") setOpen(false); }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", key); };
  }, [open]);
  async function mark(id?: string) {
    try { await request("", { action: "alert.read", id }, venueId); await refreshAlerts(); } catch (error) { toast(errorMessage(error), "error"); }
  }
  return <div className="bell-wrap" ref={wrap}>
    <button className={`icon-btn header-icon${open ? " is-on" : ""}`} aria-label={unread ? `${t("Xabarlar")}, ${t("{0} ta o‘qilmagan", unread)}` : t("Xabarlar")} aria-expanded={open} onClick={() => { setOpen(!open); if (!open) void refreshAlerts(); }}><Bell size={21} strokeWidth={1.7}/>{unread > 0 && <span className="number-dot">{unread > 99 ? "99+" : unread}</span>}</button>
    {open && <div className="alert-popover" role="dialog" aria-label={t("Xabarlar")}><div className="alert-head"><div><strong>{t("Xabarlar")}</strong><small>{t("{0} ta o‘qilmagan", unread)}</small></div>{unread > 0 && <button onClick={() => void mark()} className="link-button"><CheckCheck size={16}/>{" " + t("Barchasini o‘qish")}</button>}</div>
      <div className="alert-scroll">{alertsLoading ? <Loading/> : !alerts.length ? <Empty icon={Bell} title={t("Hozircha xabarlar yo‘q")} text={data.profile ? t("Yangi xabarlar shu yerda ko‘rinadi.") : t("Shaxsiy xabarlar uchun hisobingizga kiring.")}/> : alerts.map((item) => { const Icon = alertIcons[item.kind]; return <button onClick={() => { if (!item.read) void mark(item.id); }} className={`alert-row${item.read ? "" : " alert-row--unread"}`} key={item.id} title={item.read ? t("O‘qilgan") : t("O‘qilgan deb belgilash")}>
        <span className="alert-icon"><Icon size={17}/></span><span><strong>{message(item.title)}</strong><span>{message(item.text)}</span><small>{venueById(item.venueId).name}</small><small>{shortDate(item.createdAt)} · {clock(item.createdAt)}</small></span>{item.read ? <Check size={14} className="alert-read"/> : <i/>}
      </button>; })}</div>
    </div>}
  </div>;
}

function Header() {
  const { t } = useI18n();
  const pathname = usePathname();
  const { data, count, setCartOpen, venueId, demoAvailable, demoSession, authPending, signOut } = useStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isStaff = data.profile && data.profile.role !== "guest";
  const account = { href: isStaff ? venueUrl("/manager/overview", data.profile?.venueId ?? venueId) : data.profile ? "/cabinet" : venueUrl("/auth", venueId), label: isStaff ? t("Boshqaruv paneli") : data.profile ? t("Mening kabinetim") : t(demoAvailable ? "Demo kirish" : "Kirish") };
  const active = (href: string) => href === pathname || (href === "/venues" && pathname.startsWith("/venues/")) || (href === "/menu" && pathname.startsWith("/table/"));
  const AccountIcon = isStaff ? LayoutDashboard : UserRound;
  return <header className="public-header"><div className="frame header-inner">
    <Brand/>
    <nav className="public-nav" aria-label={t("Asosiy navigatsiya")}>{nav.map((item) => <Link className={active(item.path) ? "nav-current" : ""} aria-current={active(item.path) ? "page" : undefined} key={item.path} href={item.scoped ? venueUrl(item.path, venueId) : item.path}>{t(item.label)}</Link>)}</nav>
    <div className="header-actions"><LanguageSwitch/><NotificationBell/><button className="icon-btn header-icon" title={t("Savat")} aria-label={count ? t("Savat, {0} ta taom", count) : t("Savat")} onClick={() => setCartOpen(true)}><ShoppingBag size={21} strokeWidth={1.75}/>{count > 0 && <span className="number-dot">{count > 99 ? "99+" : count}</span>}</button><span className="header-separator"/><Link className="btn btn-primary sign-btn" href={account.href} demo={!!data.profile && demoSession} aria-label={account.label} title={account.label}><AccountIcon size={17} strokeWidth={1.9}/><span>{account.label}</span></Link>{data.profile && <button type="button" className="icon-btn header-logout" title={t("Hisobdan chiqish")} aria-label={t("Hisobdan chiqish")} disabled={authPending} onClick={() => void signOut()}><LogOut size={17}/></button>}<button onClick={() => setMobileOpen(!mobileOpen)} className="icon-btn mobile-nav-btn" aria-label={mobileOpen ? t("Navigatsiyani yopish") : t("Navigatsiyani ochish")} aria-expanded={mobileOpen}>{mobileOpen ? <X size={24}/> : <MenuIcon size={24}/>}</button></div>
    {mobileOpen && <nav className="mobile-nav" aria-label={t("Mobil navigatsiya")}>{nav.map((item) => <Link className={active(item.path) ? "nav-current" : ""} key={item.path} href={item.scoped ? venueUrl(item.path, venueId) : item.path} onClick={() => setMobileOpen(false)}>{t(item.label)}</Link>)}<Link href={account.href} demo={!!data.profile && demoSession} onClick={() => setMobileOpen(false)}><AccountIcon size={16}/>{account.label}</Link>{data.profile && <button type="button" className="mobile-logout" disabled={authPending} onClick={() => { setMobileOpen(false); void signOut(); }}><LogOut size={16}/>{t("Hisobdan chiqish")}</button>}</nav>}
  </div></header>;
}

function CartDrawer() {
  const { t, money, name } = useI18n();
  const router = useLocalizedRouter();
  const pathname = usePathname();
  const onTablePage = pathname.startsWith("/table/");
  const { cart, cartOpen, setCartOpen, changeQuantity, clearCart, table, bindTable, data, venue, venueId, toast, refreshPublic } = useStore();
  const [kind, setKind] = useState<OrderType>("dine_in");
  const [address, setAddress] = useState("");
  const [stage, setStage] = useState<"cart" | "payment" | "processing">("cart");
  const [method, setMethod] = useState<"Payme" | "Click">("Payme");
  const [usePoints, setUsePoints] = useState(false);
  const subtotal = cart.reduce((sum, line) => sum + line.dish.price * line.quantity, 0);
  const discount = usePoints ? Math.min(subtotal, data.profile?.points ?? 0) : 0;
  const total = subtotal - discount;
  const type = table ? "dine_in" : kind;
  const unavailable = cart.some((item) => !item.dish.available);
  const close = () => { if (stage !== "processing") { setCartOpen(false); setStage("cart"); } };
  async function pay() {
    if (stage !== "payment") return;
    setStage("processing");
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 650));
      const order = await request<{ id: string; code: string }>("", { action: "order.create", items: cart.map((line) => ({ dishId: line.dish.id, quantity: line.quantity })), type, table, payment: method, address, usePoints }, venueId);
      clearCart(); setStage("cart"); setCartOpen(false); setUsePoints(false); setAddress(""); void refreshPublic();
      toast(t("Buyurtmangiz qabul qilindi!"));
      router.push(`/orders/${order.id}`);
    } catch (error) { toast(errorMessage(error), "error"); setStage("cart"); void refreshPublic(); }
  }
  return <Modal open={cartOpen} close={close} title={stage === "cart" ? t("Savatingiz") : t("Buyurtma to‘lovi")} variant="drawer" locked={stage === "processing"}>
    {stage === "processing" ? <div className="cart-processing"><LoaderCircle size={37} className="spin"/><h3>{t("To‘lov tekshirilmoqda…")}</h3><p>{t("Bir oz kuting, buyurtma rasmiylashtirilmoqda.")}</p></div> : stage === "payment" ? <div className="drawer-body stack">
      <button className="text-link" onClick={() => setStage("cart")}><ArrowLeft size={16}/>{" " + t("Savatga qaytish")}</button>
      <div className="notice"><CreditCard size={19}/><span>{t("Bu sinov to‘lovi. Haqiqiy mablag‘ yechilmaydi.")}</span></div>
      <div className="pay-options">{(["Payme", "Click"] as const).map((name) => <button className={`pay-option${method === name ? " selected" : ""}`} type="button" key={name} aria-pressed={method === name} onClick={() => setMethod(name)}><span className={name === "Payme" ? "payme" : "click"}>{name}</span>{method === name && <Check size={17}/>}</button>)}</div>
      <div className="amount-row amount-total"><span>{t("To‘lov summasi")}</span><strong>{money(total)}</strong></div>
      <button className="btn btn-primary btn-block" onClick={() => void pay()}>{t("To‘lash") + " "}<ArrowRight size={17}/></button>
    </div> : cart.length === 0 ? <div className="drawer-body"><Empty icon={ShoppingBag} title={t("Savatingiz bo‘sh")} text={t("Menyudan sevimli taomlaringizni tanlang.")} action={<Link className="btn btn-primary btn-sm" onClick={close} href={venueUrl("/menu", venueId)}>{t("Menyuni ko‘rish") + " "}<ArrowRight size={16}/></Link>}/></div> : <>
      <div className="drawer-body cart-body"><div className="cart-venue-heading"><MapPin size={15}/>{venue.name}</div>
        {cart.map(({ dish, quantity }) => <div key={dish.id} className="cart-line"><img src={dish.image} alt=""/><div className="cart-line-details"><strong>{name(dish)}</strong><span>{dish.available ? money(dish.price * quantity) : t("Tugagan")}</span><div className="quantity"><button aria-label={t("Soni kamaytirish")} onClick={() => changeQuantity(dish.id, quantity - 1)}><Minus size={14}/></button><span>{quantity}</span><button aria-label={t("Soni ko‘paytirish")} disabled={!dish.available || quantity >= 30} onClick={() => changeQuantity(dish.id, quantity + 1)}><Plus size={14}/></button></div></div><button className="icon-btn" title={t("Olib tashlash")} aria-label={t("{0}ni savatdan olib tashlash", name(dish))} onClick={() => changeQuantity(dish.id, 0)}><Trash2 size={17}/></button></div>)}
        <div className="cart-options"><h3>{t("Buyurtma turi")}</h3>{table ? <div className="notice table-cart-notice"><Utensils size={18}/><span>{t("Restoranda · Stol #")}{table}</span>{!onTablePage && <button className="link-button" onClick={() => bindTable(null)}>{t("O‘zgartirish")}</button>}</div> : <div className="type-choices">{Object.entries(orderTypes).map(([key, label]) => <button className={kind === key ? "selected" : ""} type="button" aria-pressed={kind === key} onClick={() => setKind(key as OrderType)} key={key}>{t(label)}</button>)}</div>}
          {type === "delivery" && <label className="field"><span>{t("Yetkazib berish manzili")}</span><input value={address} onChange={(event) => setAddress(event.target.value)} placeholder={t("Ko‘cha, uy va xonadon")} maxLength={240}/></label>}
          {!!data.profile?.points && <label className="check-field"><input type="checkbox" checked={usePoints} onChange={(event) => setUsePoints(event.target.checked)}/><Gift size={17}/><span>{t("Bonusdan foydalanish ({0})", money(data.profile.points))}</span></label>}
        </div>
      </div>
      <div className="drawer-footer"><div className="amount-row"><span>{t("Taomlar summasi")}</span><strong>{money(subtotal)}</strong></div><div className="amount-row"><span>{t("Chegirma")}</span><strong>{discount ? `− ${money(discount)}` : money(0)}</strong></div><div className="amount-row amount-total"><span>{t("Jami")}</span><strong>{money(total)}</strong></div>{unavailable && <p className="field-error">{t("Tugagan taomlarni savatdan olib tashlang.")}</p>}<button className="btn btn-primary btn-block" disabled={unavailable} onClick={() => { if (type === "delivery" && !address.trim()) { toast(t("Yetkazib berish manzilini kiriting."), "error"); return; } setStage("payment"); }}>{t("Buyurtma berish")}<ArrowRight size={17}/></button></div>
    </>}
  </Modal>;
}

export function Footer() {
  const { t } = useI18n();
  const { venueId } = useStore();
  return <footer className="public-footer" id="aloqa"><div className="frame">
    <div className="footer-main"><div><Brand/><p>{t("Camoon’da Toshkent restoran va kafelarini toping, menyularni ko‘ring va stol bron qiling.")}</p></div><div><h3>{t("Sahifalar")}</h3><Link href="/venues">{t("Restoran va kafelar")}</Link><Link href={venueUrl("/menu", venueId)}>{t("Menyu")}</Link><Link href={venueUrl("/booking", venueId)}>{t("Joy bron qilish")}</Link><Link href="/#biz-haqimizda">{t("Biz haqimizda")}</Link><button type="button" className="footer-support" onClick={() => openSupportChat()}>{t("Qo‘llab-quvvatlash")}</button></div><div><h3>{t("Aloqa")}</h3><a href={contactMap} target="_blank" rel="noreferrer"><MapPin size={17}/> {t(contactAddress)}</a><a href={contactTel}><Phone size={16}/> {contactPhone}</a><button type="button" className="footer-support" onClick={() => openSupportChat()}>{t("AI yordamchi bilan gaplashish")}</button></div><div className="footer-ornament"><Ornament size={91}/></div></div>
    <div className="footer-bottom"><span>© {new Date().getFullYear()} {t("Camoon. Barcha huquqlar himoyalangan.")}</span><Link href={venueUrl("/auth", venueId)}>{t("Hisobimga kirish")} <ArrowRight size={15}/></Link></div>
  </div></footer>;
}
export function PublicShell({ children }: { children: ReactNode }) { const { t } = useI18n();
  const { venueId } = useStore();
  return <><a className="skip-link" href="#main-content">{t("Asosiy tarkibga o‘tish")}</a><Header/><main id="main-content" className="public-main">{children}</main><Footer/><CartDrawer key={venueId}/><SupportChat/></>;
}
