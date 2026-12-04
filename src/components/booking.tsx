"use client";

import { useState, type FormEvent } from "react";
import Link from "./navigation";
import { ArrowLeft, ArrowRight, CalendarDays, Check, CircleCheck, Clock3, Copy, Info, MapPin, UsersRound } from "lucide-react";
import { atLocal, clock, localDay, shortDate, timeSlots, type Booking, type DiningTable } from "@/lib/domain";
import { useI18n } from "./i18n";
import { VenueSwitcher } from "./venue-switcher";
import { venueUrl } from "@/lib/venues";
import { FloorLegend, FloorMap } from "./floor-map";
import { Photo } from "./menu";
import { request, RequestError, useResource, useStore } from "./store";
import { Badge, Empty, errorMessage, ErrorState, Loading, PageTitle, PhoneInput } from "./ui";

const steps = ["Tashrif tafsilotlari", "Stol tanlash", "Tasdiqlash"];
export function BookingPage({ initialHall }: { initialHall: string }) {
  const { venueId } = useStore();
  return <BookingFlow key={`${venueId}:${initialHall}`} initialHall={initialHall}/>;
}
function BookingFlow({ initialHall }: { initialHall: string }) {
  const { data, toast, venue, venueId } = useStore();
  const { t, name: entryName, shortDate } = useI18n();
  const [step, setStep] = useState(1);
  const [date, setDate] = useState(localDay());
  const [time, setTime] = useState("");
  const [party, setParty] = useState(2);
  const [hallId, setHall] = useState(initialHall);
  const [tableId, setTable] = useState("");
  const [name, setName] = useState<string | null>(null);
  const [phone, setPhone] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [booked, setBooked] = useState<Booking | null>(null);
  const hall = data.halls.find((item) => item.id === hallId) ?? data.halls[0];
  const times = date ? timeSlots(data.settings, date) : [];
  const activeTime = times.includes(time) ? time : "";
  const availability = useResource<DiningTable[]>(step >= 2 && hall && activeTime ? `view=availability&${new URLSearchParams({ hall: hall.id, date, time: activeTime })}` : null, 10000, venueId);
  const table = availability.data?.find((item) => item.id === tableId);
  const phoneValue = phone ?? data.profile?.phone ?? "";
  const nameValue = name ?? data.profile?.name ?? "";
  const deposit = party >= data.settings.depositThreshold;
  const eligible = (item: DiningTable) => item.status === "free" && item.seats >= party;
  const tableOkay = !!table && eligible(table);
  function changeStep(next: number) { setStep(next); if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" }); }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!tableOkay) { toast(t("Sizga mos bo‘sh stolni tanlang."), "error"); changeStep(2); return; }
    setBusy(true);
    try {
      const saved = await request<Booking>("", { action: "booking.create", name: nameValue, phone: phoneValue, party, date, time: activeTime, tableId, notes }, venueId);
      setBooked(saved); toast(t("Bron so‘rovi muvaffaqiyatli yuborildi!")); window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) { toast(errorMessage(error), "error"); if (error instanceof RequestError && error.status === 409) { setTable(""); changeStep(2); void availability.refresh(); } }
    finally { setBusy(false); }
  }
  if (booked) return <div className="frame page-content"><div className="booking-success panel"><span className="success-icon"><CircleCheck size={43} strokeWidth={1.6}/></span><h1>{t("Bron so‘rovi yuborildi!")}</h1><p>{t("Rahmat, {0}! Menejerimiz so‘rovingizni ko‘rib chiqadi.", booked.name)}</p><Badge tone={booked.status}>{t("Kutilmoqda")}</Badge><div className="booking-code"><small>{t("Bron kodi")}</small><strong>{booked.code}</strong><button className="icon-btn" aria-label={t("Bron kodini nusxalash")} onClick={async () => { try { await navigator.clipboard.writeText(booked.code); toast(t("Bron kodi nusxalandi")); } catch { toast(t("Bron kodini belgilab nusxalashingiz mumkin."), "info"); } }}><Copy size={19}/></button></div><div className="success-details"><span><CalendarDays size={17}/>{shortDate(booked.startsAt)} · {clock(booked.startsAt)}</span><span><MapPin size={17}/>{venue.name} · {entryName({ name: booked.hallName, i18n: booked.hallI18n })}{" " + t("· Stol #")}{booked.tableNumber}</span><span><UsersRound size={17}/>{t("{0} mehmon", booked.party)}</span></div><div className="button-row"><Link className="btn btn-outline" href="/">{t("Bosh sahifaga")}</Link><Link className="btn btn-primary" href={data.profile ? "/cabinet" : venueUrl("/menu", venueId)}>{data.profile ? t("Mening bronlarim") : t("Menyuni ko‘rish")}<ArrowRight size={17}/></Link></div></div></div>;
  return <div className="frame page-content booking-page"><PageTitle kicker={t("BIZ SIZNI KUTAMIZ")} title={t("Joy bron qilish")} description={t("Sana, zal va o‘zingizga qulay stolni tanlang. Qolganini bizga qoldiring.")}/>
    <div className="venue-context"><span>{t("Joyni tanlang")}</span><VenueSwitcher/></div>
    <ol className="booking-steps" aria-label={t("Bron bosqichlari")}>{steps.map((label, index) => <li key={label} className={index + 1 === step ? "active" : index + 1 < step ? "done" : ""} aria-current={index + 1 === step ? "step" : undefined}><span>{index + 1 < step ? <Check size={17}/> : `0${index + 1}`}</span><strong>{t(label)}</strong></li>)}</ol>
    <div className="booking-layout"><div className="panel flow-panel">
      {step === 1 && <form className="stack" onSubmit={(event) => { event.preventDefault(); if (!hall || !activeTime) { toast(t("Sana, vaqt va zalni tanlang."), "error"); return; } setTable(""); changeStep(2); }}>
        <div className="panel-heading"><h2>{t("Tashrif tafsilotlari")}</h2><p>{t("Qachon va nechta mehmon bilan kelasiz?")}</p></div>
        <div className="form-grid"><label className="field"><span><CalendarDays size={15}/>{" " + t("Sana")}</span><input type="date" name="date" required min={localDay()} max={localDay(new Date(Date.now() + 365 * 86400_000))} value={date} onChange={(event) => { setDate(event.target.value); setTime(""); }}/></label><label className="field"><span><Clock3 size={15}/>{" " + t("Vaqt")}</span><select name="time" aria-label={t("Vaqt")} required value={activeTime} onChange={(event) => setTime(event.target.value)}><option value="">{times.length ? t("Vaqtni tanlang") : t("Bo‘sh vaqt yo‘q")}</option>{times.map((slot) => <option key={slot}>{slot}</option>)}</select></label><label className="field"><span><UsersRound size={15}/>{" " + t("Mehmonlar soni")}</span><select name="party" aria-label={t("Mehmonlar soni")} value={party} onChange={(event) => setParty(Number(event.target.value))}>{Array.from({ length: 24 }, (_, index) => <option value={index + 1} key={index}>{t("{0} mehmon", index + 1)}</option>)}</select></label></div>
        {deposit && <div className="notice"><Info size={19}/><span>{t("{0} va undan ko‘p mehmonli bron uchun depozit so‘raladi. Tafsilotlarni menejerimiz siz bilan kelishadi.", data.settings.depositThreshold)}</span></div>}
        <div><h3 className="input-section-title">{t("Zalni tanlang")}</h3>{data.halls.length ? <div className="booking-halls">{data.halls.map((item) => <button type="button" key={item.id} onClick={() => { setHall(item.id); setTable(""); }} aria-pressed={hall?.id === item.id} className={hall?.id === item.id ? "selected" : ""}><Photo src={item.image} alt=""/><span>{entryName(item)}{hall?.id === item.id && <CircleCheck size={17}/>}</span></button>)}</div> : <Empty title={t("Zallar topilmadi")} text={t("Hozircha bron uchun zal qo‘shilmagan.")}/>}</div>
        <div className="flow-footer"><button className="btn btn-primary" disabled={!hall || !times.length}>{t("Stol tanlash") + " "}<ArrowRight size={17}/></button></div>
      </form>}
      {step === 2 && <div className="stack"><div className="panel-heading"><h2>{t("{0} xaritasi", hall ? entryName(hall) : t("Zal"))}</h2><p>{t("{0} mehmon uchun yashil rangdagi mos stolni tanlang.", party)}</p></div>{!activeTime ? <ErrorState message={t("Tanlangan vaqt o‘tib ketdi. Yangi vaqtni tanlang.")} retry={() => changeStep(1)}/> : availability.loading ? <Loading label={t("Zal xaritasi yuklanmoqda…")}/> : availability.error ? <ErrorState message={availability.error} retry={availability.refresh}/> : availability.data?.length ? <><FloorMap name={hall ? entryName(hall) : t("Zal")} tables={availability.data} selected={tableId} eligible={eligible} onSelect={(item) => setTable(item.id)}/><FloorLegend booking/>{!availability.data.some(eligible) && <div className="notice"><Info size={18}/>{t("Bu vaqt va guruh uchun bo‘sh stol yo‘q. Boshqa zal yoki vaqtni tanlang.")}</div>}</> : <Empty icon={MapPin} title={t("Bu zalda stollar topilmadi")}/>}<div className="flow-footer flow-footer--split"><button className="btn btn-outline" onClick={() => changeStep(1)}><ArrowLeft size={17}/>{" " + t("Orqaga")}</button><button className="btn btn-primary" disabled={!tableOkay} onClick={() => changeStep(3)}>{t("Davom etish") + " "}<ArrowRight size={17}/></button></div></div>}
      {step === 3 && <form className="stack" onSubmit={(event) => void submit(event)}><div className="panel-heading"><h2>{t("Aloqa ma’lumotlari")}</h2><p>{t("Bronni tasdiqlash uchun siz bilan qanday bog‘lanishimiz mumkin?")}</p></div><div className="form-grid form-grid--two"><label className="field"><span>{t("Ism va familiya")}</span><input required maxLength={100} autoComplete="name" placeholder={t("Ismingiz va familiyangiz")} value={nameValue} onChange={(event) => setName(event.target.value)}/></label><label className="field"><span>{t("Telefon raqami")}</span><PhoneInput required value={phoneValue} onValue={setPhone}/></label></div><label className="field"><span>{t("Izoh") + " "}<small>{t("(ixtiyoriy)")}</small></span><textarea maxLength={500} rows={4} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder={t("Maxsus istaklaringiz bo‘lsa, yozib qoldiring...")}/></label>{!data.profile && <div className="notice"><Info size={18}/><span>{t("Hisobingizga kirgan holda bron qilsangiz, uni shaxsiy kabinetingizdan kuzatishingiz mumkin.")}</span></div>}<div className="flow-footer flow-footer--split"><button type="button" className="btn btn-outline" disabled={busy} onClick={() => changeStep(2)}><ArrowLeft size={17}/>{" " + t("Orqaga")}</button><button className="btn btn-primary" disabled={busy}>{busy ? t("Yuborilmoqda…") : t("Bronni tasdiqlash")} <Check size={17}/></button></div></form>}
    </div><aside className="panel booking-summary"><h2>{t("Bron tafsilotlari")}</h2><p>{venue.name}</p><dl><div><dt><CalendarDays size={17}/>{" " + t("Sana")}</dt><dd>{date ? shortDate(atLocal(date, "12:00")) : "—"}</dd></div><div><dt><Clock3 size={17}/>{" " + t("Vaqt")}</dt><dd>{activeTime || "—"}</dd></div><div><dt><UsersRound size={17}/>{" " + t("Mehmonlar")}</dt><dd>{t("{0} kishi", party)}</dd></div><div><dt><MapPin size={17}/>{" " + t("Zal")}</dt><dd>{hall ? entryName(hall) : "—"}</dd></div>{table && <div><dt>{t("Stol")}</dt><dd>#{table.number} · {t("{0} o‘rin", table.seats)}</dd></div>}</dl><div className="summary-foot"><Info size={16}/><span>{t("Joy bron qilish so‘rovi menejer tomonidan tasdiqlanadi.")}</span></div></aside></div>
  </div>;
}
