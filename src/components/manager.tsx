"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link, { useLocalizedRouter } from "./navigation";
import { usePathname } from "next/navigation";
import { Activity, ArrowUpRight, Ban, BarChart3, CalendarDays, ChefHat, ChevronRight, Grid2X2, LayoutDashboard, LogOut, Map, Menu, MessageSquare, RefreshCw, Settings, ShieldCheck, ShoppingBag, UsersRound, X, type LucideIcon } from "lucide-react";
import { adminModules, initials, isAdminModule, modules, roleLabels, sharedModules, type Account, type ManagerData, type Module } from "@/lib/domain";
import { ActivityLogs, Analytics, Staff, SystemSettings } from "./manager-admin";
import { HallManagement, MenuManagement } from "./manager-catalog";
import { Guests, HallMap, Kanban, Overview, Reservations, Reviews, StopList } from "./manager-operations";
import { venueUrl, type VenueId } from "@/lib/venues";
import { isDemoAccount } from "@/lib/demo";
import { SessionGate } from "./session-gate";
import { LanguageSwitch, useI18n } from "./i18n";
import { VenueSwitcher } from "./venue-switcher";
import { Confirm, type Confirmation, type Run } from "./manager-widgets";
import { NotificationBell } from "./public-shell";
import { request, useResource, useStore } from "./store";
import { Brand, errorMessage, ErrorState, Loading, PageTitle } from "./ui";

const icons: Record<Module, LucideIcon> = { overview: LayoutDashboard, reservations: CalendarDays, "hall-map": Map, orders: ShoppingBag, "stop-list": Ban, guests: UsersRound, reviews: MessageSquare, "menu-management": ChefHat, "halls-tables": Grid2X2, staff: ShieldCheck, settings: Settings, analytics: BarChart3, "activity-logs": Activity };
const descriptions: Record<Module, string> = {
  overview: "Restoranning bugungi ish ko‘rsatkichlari va tashriflar jadvali.", reservations: "Bron so‘rovlarini kuzating va tashriflarni boshqaring.", "hall-map": "Zallardagi stollar va ularning joriy holati.", orders: "Oshxonadan xizmatgacha bo‘lgan har bir buyurtmani kuzating.", "stop-list": "Menyudagi taomlarning sotuv holatini bir joyda boshqaring.", guests: "Tashriflar tarixi va mehmonlar bilan ishlash.", reviews: "Mehmonlarning fikrlari bilan tanishing va javob bering.", "menu-management": "Menyu kategoriyalari, taomlar va narxlarni tahrirlang.", "halls-tables": "Zallar yarating va stollarning joylashuvini tahrirlang.", staff: "Camoon jamoasi va xodimlarning kirish huquqlari.", settings: "Restoran qoidalari va jonli demo boshqaruvi.", analytics: "Tushum, bronlar va menyu bo‘yicha asosiy ko‘rsatkichlar.", "activity-logs": "Boshqaruv panelida bajarilgan amallar tarixi.",
};
const resetMessage: Confirmation = { title: "Demo ma’lumotlarini qayta yaratish", description: "Barcha joylardagi bronlar, buyurtmalar va boshqa kiritilgan ma’lumotlar o‘chiriladi. Namunaviy menyular, zallar, xodimlar va demo yozuvlari qayta yaratiladi. Bu amalni bekor qilib bo‘lmaydi.", action: "admin.reset", values: {}, message: "Demo ma’lumotlari qayta yaratildi", button: "Qayta yaratish" };

type EntryProps = { module: Module; notice: string; requestedVenue: VenueId | null };
export function ManagerEntry(props: EntryProps) {
  return <SessionGate staff>{(user) => <AuthorizedManager key={user.id} user={user} {...props}/>}</SessionGate>;
}
function AuthorizedManager({ user, module, notice, requestedVenue }: EntryProps & { user: Account }) {
  const router = useLocalizedRouter();
  const { venueId, demoSession } = useStore();
  const assigned = user.role === "manager" ? user.venueId : null;
  const destination = user.role === "manager" && isAdminModule(module) ? venueUrl("/manager/overview?notice=admin", assigned ?? venueId)
    : assigned && assigned !== requestedVenue ? venueUrl(requestedVenue ? "/manager/overview?notice=venue" : `/manager/${module}`, assigned) : null;
  useEffect(() => { if (destination) router.replace(destination, { demo: demoSession }); }, [destination, demoSession, router]);
  if (destination) return <div className="frame page-content session-gate"><Loading/></div>;
  return <ManagerShell user={user}><ManagerWorkspace module={module} notice={notice}/></ManagerShell>;
}

function ManagerShell({ children, user }: { children: ReactNode; user: Account }) {
  const pathname = usePathname();
  const { t } = useI18n();
  const { signOut, authPending, refreshAlerts, refreshPublic, toast, venueId } = useStore();
  const [mobile, setMobile] = useState(false);
  const [reseting, setReset] = useState(false);
  const [busy, setBusy] = useState(false);
  const active = (pathname.split("/")[2] || "overview") as Module;
  function links(section: typeof sharedModules | typeof adminModules) { return Object.entries(section).map(([key, label]) => { const Icon = icons[key as Module]; return <Link href={venueUrl(`/manager/${key}`, venueId)} key={key} className={active === key ? "active" : ""} aria-current={active === key ? "page" : undefined} onClick={() => setMobile(false)}><Icon size={18} strokeWidth={1.75}/><span>{t(label)}</span>{active === key && <span className="sidebar-current"/>}</Link>; }); }
  const run: Run = async (action, fields, message) => {
    if (busy) return false;
    setBusy(true);
    try { await request("", { ...fields, action }, venueId); toast(message); void refreshPublic(); void refreshAlerts(); window.dispatchEvent(new Event("safar:manager-refresh")); return true; }
    catch (error) { toast(errorMessage(error), "error"); return false; }
    finally { setBusy(false); }
  };
  return <div className="manager-app"><a className="skip-link" href="#manager-main">{t("Asosiy tarkibga o‘tish")}</a>{mobile && <button className="sidebar-overlay" aria-label={t("Yon menyuni yopish")} onClick={() => setMobile(false)}/>}<aside className={`manager-sidebar${mobile ? " manager-sidebar--open" : ""}`}><div className="sidebar-brand"><Brand href={venueUrl("/manager/overview", venueId)} compact/><button className="icon-btn sidebar-close" aria-label={t("Yon menyuni yopish")} onClick={() => setMobile(false)}><X size={22}/></button></div><div className="erp-label"><i/>{" " + t("RESTORAN BOSHQARUVI")}</div><nav aria-label={t("Boshqaruv bo‘limlari")}><div className="sidebar-section"><h2>{t("ASOSIY")}</h2>{links(sharedModules)}</div>{user.role === "admin" && <div className="sidebar-section"><h2>{t("ADMIN")}</h2>{links(adminModules)}<button className="sidebar-reset" onClick={() => { setMobile(false); setReset(true); }}><RefreshCw size={17}/><span>{t("Demo ma’lumotlarini qayta yaratish")}</span></button></div>}</nav><div className="sidebar-foot"><Link href="/" onClick={() => setMobile(false)}><ArrowUpRight size={17}/>{" " + t("Restoran saytiga o‘tish")}</Link><div><span className="manager-avatar">{initials(user.name)}</span><span><strong>{user.name}</strong><small>{isDemoAccount(user.id) ? `${t("Demo")} · ` : ""}{t(roleLabels[user.role])}</small></span><button className="icon-btn" aria-label={t("Hisobdan chiqish")} title={t("Chiqish")} disabled={authPending} onClick={() => void signOut()}><LogOut size={18}/></button></div></div></aside>
    <div className="manager-content"><header className="manager-header"><div><button className="icon-btn manager-mobile-menu" aria-label={t("Yon menyuni ochish")} onClick={() => setMobile(true)}><Menu size={23}/></button><div className="breadcrumbs"><Link href={venueUrl("/manager/overview", venueId)}>{t("Boshqaruv paneli")}</Link><ChevronRight size={14}/><strong>{t(modules[active] || t("Bosh sahifa"))}</strong></div></div><div><VenueSwitcher staff assigned={user.role === "manager" ? user.venueId : null}/><LanguageSwitch/><span className="manager-role"><ShieldCheck size={16}/>{t(roleLabels[user.role])}</span><NotificationBell/><span className="manager-avatar manager-top-avatar" title={user.name}>{initials(user.name)}</span></div></header><main id="manager-main">{children}</main></div>
    <Confirm value={reseting ? { ...resetMessage, title: t(resetMessage.title), description: t(resetMessage.description), message: t(resetMessage.message), button: t(resetMessage.button ?? "") } : null} close={() => setReset(false)} run={run} busy={busy}/>
  </div>;
}

export function ManagerWorkspace({ module, notice }: { module: Module; notice: string }) {
  const { venueId } = useStore();
  return <Workspace key={venueId} module={module} notice={notice}/>;
}
function Workspace({ module, notice }: { module: Module; notice: string }) {
  const { t } = useI18n();
  const { toast, refreshPublic, refreshAlerts, venueId, venue } = useStore();
  const result = useResource<ManagerData>("view=manager", 10000, venueId);
  const [busy, setBusy] = useState(false);
  const known = useRef<Set<string> | null>(null);
  const warned = useRef(false);
  const restricted = notice === "admin" || notice === "venue";
  const warning = t(notice === "venue" ? t("Bu joyni boshqarish uchun ruxsatingiz yo‘q.") : t("Bu bo‘limga faqat admin kira oladi."));
  const { refresh } = result;
  useEffect(() => {
    const update = () => { known.current = null; void refresh(); };
    window.addEventListener("safar:manager-refresh", update);
    return () => window.removeEventListener("safar:manager-refresh", update);
  }, [refresh]);
  useEffect(() => {
    if (result.status === 401 || result.status === 403) void refreshPublic();
  }, [result.status, refreshPublic]);
  useEffect(() => { if (restricted && !warned.current) { warned.current = true; toast(warning, "info"); } }, [restricted, toast]);
  useEffect(() => {
    if (module !== "reservations" || !result.data) { known.current = null; return; }
    const bookings = result.data.reservations;
    if (known.current && bookings.some((booking) => booking.status === "pending" && !known.current!.has(booking.id))) toast(t("Yangi bron keldi!"), "info");
    known.current = new Set(bookings.map((booking) => booking.id));
  }, [module, result.data, toast]);
  const run: Run = async (action, fields, message) => {
    if (busy) return false;
    setBusy(true);
    try { await request("", { ...fields, action }, venueId); toast(message); await refresh(); void refreshPublic(); void refreshAlerts(); return true; }
    catch (error) { toast(errorMessage(error), "error"); return false; }
    finally { setBusy(false); }
  };
  const data = result.data;
  let view: ReactNode;
  if (!data) view = result.loading ? <Loading/> : <ErrorState message={result.error || t("Ma’lumotlar yuklanmadi.")} retry={refresh}/>;
  else if (isAdminModule(module) && data.profile.role !== "admin") view = <ErrorState message={warning}/>;
  else {
    const props = { data, run, busy };
    switch (module) {
      case "overview": view = <Overview data={data}/>; break;
      case "reservations": view = <Reservations {...props}/>; break;
      case "hall-map": view = <HallMap {...props}/>; break;
      case "orders": view = <Kanban {...props}/>; break;
      case "stop-list": view = <StopList {...props}/>; break;
      case "guests": view = <Guests {...props}/>; break;
      case "reviews": view = <Reviews {...props}/>; break;
      case "menu-management": view = <MenuManagement {...props}/>; break;
      case "halls-tables": view = <HallManagement {...props}/>; break;
      case "staff": view = <Staff {...props}/>; break;
      case "settings": view = <SystemSettings {...props}/>; break;
      case "analytics": view = <Analytics data={data}/>; break;
      case "activity-logs": view = <ActivityLogs audit={data.audit}/>; break;
    }
  }
  return <div className="manager-workspace"><PageTitle kicker={isAdminModule(module) ? t("MA’MURIYAT") : t("CAMOON BOSHQARUVI")} title={t(modules[module])} description={`${venue.name} · ${t(descriptions[module])}`} extra={data?.settings.demo && <span className="live-pill"><i/>{" " + t("Demo rejimi faol")}</span>}/>{restricted && <div className="notice manager-notice"><ShieldCheck size={18}/>{warning}</div>}{view}</div>;
}
