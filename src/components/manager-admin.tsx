"use client";

import { useState } from "react";
import { Activity, BarChart3, CalendarDays, ChefHat, Clock3, FlaskConical, Gift, ListChecks, Plus, Save, ShieldCheck, UserRound, Wallet } from "lucide-react";
import { bookingLabels, clock, initials, localDay, money, roleLabels, shortDate, type Audit, type BookingStatus, type ManagerData } from "@/lib/domain";
import { isDemoAccount } from "@/lib/demo";
import { useStore } from "./store";
import { useI18n } from "./i18n";
import { Badge, Empty, formObject, Modal, PhoneInput } from "./ui";
import { ManagerPanel, Metric, SaveButtons, SearchInput, Switch, type Run } from "./manager-widgets";

type Props = { data: ManagerData; run: Run; busy: boolean };
export function Staff({ data, run, busy }: Props) {
  const { t } = useI18n();
  const { demoAvailable } = useStore();
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState("");
  return <ManagerPanel title={t("Xodimlar hisoblari")} subtitle={t("Menejer hisoblarini yarating yoki ularga kirishni cheklang.")} action={<button className="btn btn-primary btn-sm" onClick={() => { setPhone(""); setOpen(true); }}><Plus size={17}/>{" " + t("Menejer qo‘shish")}</button>}>
    {!data.staff.length ? <Empty icon={UserRound} title={t("Xodimlar topilmadi")}/> : <div className="table-scroll"><table className="data-table"><thead><tr><th>{t("Xodim")}</th><th>{t("Telefon")}</th><th>{t("Rol")}</th><th>{t("Holati")}</th><th>{t("Ruxsat")}</th></tr></thead><tbody>{data.staff.map((item) => <tr key={item.id}><td><div className="table-person"><span>{initials(item.name)}</span><div><strong>{item.name}</strong><small>{item.email}</small></div></div></td><td>{item.phone}</td><td><Badge>{t(roleLabels[item.role])}</Badge></td><td><Badge tone={item.active ? "free" : "rejected"}>{item.active ? t("Faol") : t("Bloklangan")}</Badge></td><td>{item.role === "manager" && !(demoAvailable && isDemoAccount(item.id)) ? <Switch checked={item.active} label={t("{0}: hisobga kirish", item.name)} disabled={busy} change={(active) => void run("admin.staff.active", { id: item.id, active }, active ? t("Hisob faollashtirildi") : t("Hisob bloklandi"))}/> : <span className="table-lock"><ShieldCheck size={17}/>{" " + t("Himoyalangan")}</span>}</td></tr>)}</tbody></table></div>}
    <Modal open={open} close={() => setOpen(false)} title={t("Yangi menejer hisobi")} locked={busy}>{open && <form className="modal-body stack" onSubmit={async (event) => { event.preventDefault(); if (await run("admin.staff.create", formObject(event.currentTarget), t("Menejer hisobi yaratildi"))) setOpen(false); }}><label className="field"><span>{t("Ism va familiya")}</span><input name="name" autoComplete="off" maxLength={100} required/></label><label className="field"><span>{t("Elektron pochta")}</span><input name="email" type="email" autoComplete="off" maxLength={200} required/></label><label className="field"><span>{t("Telefon raqami")}</span><PhoneInput name="phone" value={phone} onValue={setPhone} required/></label><label className="field"><span>{t("Parol")}</span><input name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128} placeholder={t("Kamida 8 ta belgi")} required/></label><SaveButtons cancel={() => setOpen(false)} busy={busy} label={t("Hisob yaratish")}/></form>}</Modal>
  </ManagerPanel>;
}

export function SystemSettings({ data, run, busy }: Props) {
  const { t } = useI18n();
  const settings = data.settings;
  const intervals = [...new Set([15, 30, 45, 60, 90, 120, settings.interval])].sort((a, b) => a - b);
  return <div className="settings-layout"><ManagerPanel title={t("Restoran qoidalari")} subtitle={t("Ish vaqti, bron va bonus hisob-kitoblari.")}>
    <form className="stack settings-form" onSubmit={(event) => { event.preventDefault(); void run("admin.settings", formObject(event.currentTarget), t("Sozlamalar saqlandi")); }}>
      <h3><Clock3 size={18}/>{" " + t("Ish vaqti")}</h3><div className="form-grid">{([{ key: "opens", label: t("Ochilish") }, { key: "closes", label: t("Yopilish") }] as const).map(({ key, label }) => <label className="field" key={key}><span>{t(label)}</span><input name={key} type="time" defaultValue={settings[key]} required/></label>)}<label className="field"><span>{t("Bron vaqti qadami")}</span><select name="interval" defaultValue={settings.interval}>{intervals.map((item) => <option value={item} key={item}>{t("{0} daqiqa", item)}</option>)}</select></label></div>
      <h3><CalendarDays size={18}/>{" " + t("Bron qoidalari")}</h3><div className="form-grid form-grid--two"><label className="field"><span>{t("Bekor qilish muddati, soat")}</span><input name="cancellationHours" type="number" min={0} max={168} defaultValue={settings.cancellationHours} required/><small>{t("Tashrifgacha kerak bo‘ladigan eng kam vaqt.")}</small></label><label className="field"><span>{t("Depozit chegarasi, mehmon")}</span><input name="depositThreshold" type="number" min={1} max={24} defaultValue={settings.depositThreshold} required/><small>{t("Shu miqdordan boshlab depozit eslatmasi chiqadi.")}</small></label></div>
      <h3><Gift size={18}/>{" " + t("Sodiqlik dasturi")}</h3><label className="field bonus-setting"><span>{t("Bonus foizi")}</span><input name="bonusPercent" type="number" min={0} max={100} defaultValue={settings.bonusPercent} required/><small>{t("«Berildi» holatida buyurtma summasidan hisoblanadi.")}</small></label>
      <div className="button-row end"><button className="btn btn-primary" disabled={busy}><Save size={17}/>{busy ? t("Saqlanmoqda…") : t("Sozlamalarni saqlash")}</button></div>
    </form>
  </ManagerPanel><ManagerPanel title={t("Demo rejimi")} subtitle={t("Tizimdagi jonli jarayonlarni sinab ko‘ring.")} className="demo-settings"><span className="demo-settings-icon"><FlaskConical size={27}/></span><div className="switch-row"><div><strong>{t("Demo rejimi")}</strong><small>{settings.demo ? t("Hozir faol") : t("Hozir o‘chiq")}</small></div><Switch label={t("Demo rejimi")} checked={settings.demo} disabled={busy} change={(demo) => void run("admin.demo", { demo }, demo ? t("Demo rejimi yoqildi") : t("Demo rejimi o‘chirildi"))}/></div><ul><li><CalendarDays size={18}/><span>{t("Har 60 soniyada yangi bron keladi.")}</span></li><li><ChefHat size={18}/><span>{t("Har 90 soniyada yangi buyurtma yaratiladi.")}</span></li></ul><p className="muted">{t("O‘chirilganda yangi demo yozuvlari yaratilishi to‘xtaydi.")}</p></ManagerPanel></div>;
}

const chartColors = ["#c47654", "#5c846d", "#8d79aa", "#2d8c89", "#b95765", "#c29248", "#839294"];
function Bars({ items, color = "", unit }: { items: { name: string; count: number }[]; color?: string; unit: string }) {
  const { t } = useI18n();
  const max = Math.max(...items.map((item) => item.count), 1);
  return !items.length ? <Empty title={t("Ma’lumotlar yetarli emas")} icon={BarChart3}/> : <div className={`chart-bars ${color}`}>{items.map((item) => <div key={item.name}><span>{item.name}</span><div><i style={{ width: `${100 * item.count / max}%` }}/></div><b title={`${item.count} ${unit}`}>{item.count}</b></div>)}</div>;
}
export function Analytics({ data }: { data: ManagerData }) {
  const { t, name, money } = useI18n();
  const now = Date.now();
  const days = Array.from({ length: 30 }, (_, i) => localDay(new Date(now - (29 - i) * 86400_000)));
  const daily = new Map(days.map((day) => [day, 0]));
  const period = data.orders.filter((item) => daily.has(localDay(item.createdAt)));
  const served = period.filter((item) => item.status === "served");
  for (const order of served) { const key = localDay(order.createdAt); daily.set(key, (daily.get(key) ?? 0) + order.total); }
  const sales = served.reduce((sum, item) => sum + item.total, 0);
  const counts = new Map<string, number>();
  for (const order of period) for (const row of order.items) counts.set(name(row), (counts.get(name(row)) ?? 0) + row.quantity);
  const top = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([name, count]) => ({ name, count }));
  const placed = data.reservations.filter((item) => daily.has(localDay(item.createdAt)));
  const active = placed.filter((item) => !["cancelled", "rejected", "no_show"].includes(item.status));
  const byHour = new Map<string, number>();
  for (const item of active) { const name = `${clock(item.startsAt).slice(0, 2)}:00`; byHour.set(name, (byHour.get(name) ?? 0) + 1); }
  const hours = [...byHour].sort((a, b) => b[1] - a[1]).slice(0, 10).sort(([a], [b]) => a.localeCompare(b)).map(([name, count]) => ({ name, count }));
  const byState = Object.entries(bookingLabels).map(([key, name], i) => ({ name: t(name), count: placed.filter((item) => item.status === key as BookingStatus).length, color: chartColors[i] })).filter((item) => item.count > 0);
  let totalAngle = 0;
  const pie = byState.map(({ count, color }) => { const start = totalAngle; totalAngle += count / placed.length * 100; return `${color} ${start}% ${totalAngle}%`; }).join(", ");
  const values = [...daily.values()];
  const max = Math.max(...values, 1);
  const points = values.map((v, i) => [i * (580 / 29) + 10, 160 - v / max * 136]);
  const line = points.map(([x, y]) => `${x},${y}`).join(" ");
  return <div className="stack manager-stack"><div className="metrics-grid analytics-metrics"><Metric label={t("30 kunlik tushum")} value={money(sales)} note={t("Berilgan buyurtmalar")} icon={Wallet} tone="green"/><Metric label={t("Jami buyurtmalar")} value={period.length} note={t("{0} ta yakunlangan", served.length)} icon={ChefHat} tone="rose"/><Metric label={t("Jami bronlar")} value={placed.length} note={t("Oxirgi 30 kun")} icon={CalendarDays} tone="amber"/><Metric label={t("O‘rtacha chek")} value={money(served.length ? sales / served.length : 0)} note={t("Bir buyurtma bo‘yicha")} icon={BarChart3} tone="blue"/></div>
    <div className="charts-grid"><ManagerPanel title={t("Kunlik tushum")} subtitle={t("So‘nggi 30 kun · so‘m")}><div className="revenue-chart"><div className="chart-values">{[max, max / 2, 0].map((value, i) => <span key={i}>{value > 1 ? t("{0} ming", Math.round(value / 1000)) : "0"}</span>)}</div><div className="chart-plot"><svg viewBox="0 0 600 170" preserveAspectRatio="none" aria-label={t("30 kunlik tushum chizig‘i")} role="img"><defs><linearGradient id="revenue-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#bc6243" stopOpacity=".29"/><stop offset="100%" stopColor="#bc6243" stopOpacity=".015"/></linearGradient></defs>{[24, 92, 160].map((y) => <line key={y} x1="8" x2="596" y1={y} y2={y} stroke="#e8ded2" strokeDasharray="4 4"/>)}<polygon points={`10,160 ${line} 590,160`} fill="url(#revenue-fill)"/><polyline points={line} fill="none" stroke="#ad553c" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round"/>{points.map(([x,y], i) => values[i] > 0 && <circle key={i} cx={x} cy={y} r="3.2" fill="#ad553c"><title>{days[i]}: {money(values[i])}</title></circle>)}</svg><div>{[0, 7, 14, 21, 29].map((i) => <span key={i}>{days[i].slice(8)}.{days[i].slice(5, 7)}</span>)}</div></div></div></ManagerPanel>
    <ManagerPanel title={t("Bron holatlari")} subtitle={t("Holatlar bo‘yicha taqsimot")}>{!byState.length ? <Empty title={t("Hozircha bronlar yo'q")} icon={CalendarDays}/> : <div className="donut-chart"><div style={{ background: `conic-gradient(${pie})` }}><span><strong>{placed.length}</strong><small>{t("jami")}</small></span></div><ul>{byState.map((item) => <li key={item.name}><i style={{ background: item.color }}/>{item.name}<b>{item.count}</b></li>)}</ul></div>}</ManagerPanel>
    <ManagerPanel title={t("Eng ko‘p buyurtma qilingan taomlar")} subtitle={t("Eng mashhur 10 ta taom · dona")}><Bars items={top} unit="dona"/></ManagerPanel><ManagerPanel title={t("Gavjum soatlar")} subtitle={t("Faol bronlar vaqti bo‘yicha")}><Bars items={hours} color="chart-bars--sage" unit="bron"/></ManagerPanel></div>
  </div>;
}
export function ActivityLogs({ audit }: { audit: Audit[] }) {
  const { t, message, shortDate } = useI18n();
  const [search, setSearch] = useState("");
  const items = audit.filter((item) => `${item.operator} ${item.action}`.toLowerCase().includes(search.trim().toLowerCase()));
  return <ManagerPanel title={t("Harakatlar jurnali")} subtitle={t("Oxirgi xodim va admin amallari.")} action={<SearchInput value={search} change={setSearch} placeholder={t("Xodim yoki amalni qidirish")}/>}>
    {!items.length ? <Empty icon={Activity} title={t("Hozircha harakatlar yo‘q")} text={t("Xodim amallari shu yerda qayd etiladi.")}/> : <div className="table-scroll"><table className="data-table"><thead><tr><th>{t("Xodim")}</th><th>{t("Amal")}</th><th>{t("Sana va vaqt")}</th></tr></thead><tbody>{items.map((item) => <tr key={item.id}><td><div className="table-person"><span>{initials(item.operator)}</span><strong>{item.operator}</strong></div></td><td><span className="audit-action"><ListChecks size={16}/>{message(item.action)}</span></td><td>{shortDate(item.createdAt)} · {clock(item.createdAt)}</td></tr>)}</tbody></table></div>}
  </ManagerPanel>;
}
