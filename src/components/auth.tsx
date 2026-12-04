"use client";

import { useState, type FormEvent } from "react";
import Link, { useLocalizedRouter } from "./navigation";
import { ArrowRight, Eye, EyeOff, FlaskConical, Info, LayoutDashboard, LogOut, ShieldCheck, UserRound } from "lucide-react";
import { isDemoAccount, type LoginMode } from "@/lib/demo";
import { roleLabels, type Account } from "@/lib/domain";
import { DEFAULT_VENUE, venueUrl } from "@/lib/venues";
import { useI18n } from "./i18n";
import { useStore } from "./store";
import { errorMessage, formObject, Kicker, PhoneInput } from "./ui";

const roles = [
  { key: "guest", icon: UserRound, detail: "Bron va buyurtmalar" },
  { key: "manager", icon: LayoutDashboard, detail: "Restoran ish jarayoni" },
  { key: "admin", icon: ShieldCheck, detail: "Sozlamalar va tahlil" },
] as const;
const restricted = "Bu bo‘limga faqat xodimlar kirishi mumkin. Ruxsatli hisob bilan kiring.";
export function AuthPage({ reason }: { reason: string }) {
  const router = useLocalizedRouter();
  const { t } = useI18n();
  const { data, signIn, signOut, authPending, demoAvailable, demoSession, toast, clearToasts, venueId } = useStore();
  const [activeTab, setTab] = useState<"demo" | "login" | "signup">(demoAvailable ? "demo" : "login");
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [phone, setPhone] = useState("");
  const [show, setShow] = useState(false);
  const tab = activeTab === "demo" && !demoAvailable ? "login" : activeTab;
  const busy = authPending || !!progress;
  const notice = reason === "staff" ? t(demoAvailable ? "Boshqaruvni sinash uchun Menejer yoki Admin demosini tanlang." : restricted) : reason === "cabinet" ? t(demoAvailable ? "Kabinetni sinash uchun Mehmon demosini tanlang." : "Shaxsiy kabinetingizni ochish uchun hisobingizga kiring.") : "";
  function destination(profile: Account) {
    if (profile.role !== "guest") return venueUrl("/manager/overview", profile.venueId ?? venueId);
    return venueId === DEFAULT_VENUE ? "/cabinet" : venueUrl("/cabinet", venueId);
  }
  async function enter(mode: LoginMode, fields: Record<string, unknown>, activity: string) {
    if (busy) return;
    setProgress(activity);
    setError("");
    let navigated = false;
    try {
      const result = await signIn(mode, fields);
      if (!result) return;
      clearToasts();
      toast(mode === "signup" ? t("Hisobingiz yaratildi!") : t("Xush kelibsiz, {0}!", result.profile.name.split(" ")[0]));
      navigated = true;
      router.replace(destination(result.profile), { demo: result.demoSession });
    } catch (failure) { setError(errorMessage(failure)); }
    finally { if (!navigated) setProgress(null); }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (tab !== "demo") void enter(tab, formObject(event.currentTarget), tab);
  }
  const tabs = demoAvailable ? (["demo", "login", "signup"] as const) : (["login", "signup"] as const);
  return <div className="frame page-content auth-page"><div className="auth-layout">
    <div className="auth-image"><img src="/images/vip.webp" alt={t("Camoon’ning shinam mehmonlar xonasi")}/><div/><section><Kicker>{t("CAMOON RESTORANLARI")}</Kicker><h2>{t("Yana bir mazali uchrashuvga.")}</h2><p>{t("Bronlaringiz, buyurtmalaringiz va sevimli taomlaringiz bir joyda.")}</p></section></div>
    <div className="auth-panel panel"><Kicker>{t(tab === "demo" ? "CAMOON DEMO" : "SHAXSIY HISOB")}</Kicker><h1>{t(tab === "demo" ? "Camoon demosini sinab ko‘ring" : tab === "login" ? "Xush kelibsiz!" : "Hisob yarating")}</h1><p>{t(tab === "demo" ? "Rolni tanlang va bir bosishda kiring. Parol ham, ro‘yxatdan o‘tish ham kerak emas." : tab === "login" ? "Davom etish uchun hisobingizga kiring." : "Camoon mehmonlari safiga qo‘shiling.")}</p>
      {notice && <div className="notice"><Info size={17}/><span>{notice}</span></div>}
      {data.profile && <div className="auth-current"><div><UserRound size={19}/><span><strong>{data.profile.name}</strong><small>{isDemoAccount(data.profile.id) ? `${t("Demo")} · ` : ""}{t(roleLabels[data.profile.role])}</small></span></div><div><Link className="text-link" href={destination(data.profile)} demo={demoSession}>{t("Hisobni ochish")}<ArrowRight size={14}/></Link><button type="button" className="icon-btn" title={t("Chiqish")} aria-label={t("Hisobdan chiqish")} disabled={busy} onClick={() => void signOut()}><LogOut size={17}/></button></div></div>}
      <div className={`tabs auth-tabs${demoAvailable ? " auth-tabs--demo" : ""}`} aria-label={t("Kirish yoki ro‘yxatdan o‘tish")}>{tabs.map((name) => <button key={name} type="button" className={tab === name ? "active" : ""} aria-pressed={tab === name} disabled={busy} onClick={() => { setTab(name); setShow(false); setError(""); }}>{t(name === "demo" ? "Demo" : name === "login" ? "Kirish" : "Ro‘yxatdan o‘tish")}</button>)}</div>
      {error && <div role="alert" className="auth-error">{error}</div>}
      {tab === "demo" ? <div className="demo-choices" aria-label={t("Demo hisoblar")} aria-busy={busy}>{roles.map(({ key, icon: Icon, detail }) => <button key={key} type="button" className="demo-choice" aria-label={t("{0} demo hisobi", t(roleLabels[key]))} disabled={busy} onClick={() => void enter("demo-login", { role: key }, key)}><span className="demo-choice-icon"><Icon size={20}/></span><strong>{progress === key ? t("Kirilmoqda…") : t(roleLabels[key])}</strong><small>{t(detail)}</small><ArrowRight size={15} className="demo-choice-arrow"/></button>)}</div> : <form key={tab} className="stack auth-form" onSubmit={submit}>
        {tab === "signup" && <label className="field"><span>{t("Ism va familiya")}</span><input name="name" placeholder={t("Ismingiz va familiyangiz")} required autoComplete="name" maxLength={100}/></label>}
        <label className="field"><span>{t("Elektron pochta")}</span><input name="email" placeholder="ism@pochta.uz" type="email" required autoComplete="email" maxLength={200}/></label>
        {tab === "signup" && <label className="field"><span>{t("Telefon raqami")}</span><PhoneInput name="phone" required value={phone} onValue={setPhone}/></label>}
        <label className="field"><span>{t("Parol")}</span><div className="password-input"><input name="password" placeholder={tab === "signup" ? t("Kamida 8 ta belgi") : t("Parolingiz")} type={show ? "text" : "password"} required minLength={tab === "signup" ? 8 : undefined} maxLength={128} autoComplete={tab === "signup" ? "new-password" : "current-password"}/><button type="button" aria-label={show ? t("Parolni yashirish") : t("Parolni ko‘rsatish")} className="icon-btn" onClick={() => setShow(!show)}>{show ? <EyeOff size={18}/> : <Eye size={18}/>}</button></div></label>
        <button className="btn btn-primary btn-block" disabled={busy}>{progress === tab ? t("Kutilmoqda…") : t(tab === "login" ? "Kirish" : "Hisob yaratish")}<ArrowRight size={17}/></button>
      </form>}
      {tab === "demo" && <p className="demo-note"><FlaskConical size={15}/>{t("Bu umumiy demo. Shaxsiy ma’lumot kiritmang.")}</p>}
    </div></div></div>;
}
