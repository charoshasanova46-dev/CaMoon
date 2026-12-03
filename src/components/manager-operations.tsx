"use client";

import { useState } from "react";
import Link from "./navigation";
import { ArrowRight, CalendarDays, ChefHat, Clock3, ExternalLink, Grid2X2, ListFilter, MapPin, MessageSquare, ReceiptText, ShoppingBag, UsersRound, Wallet } from "lucide-react";
import { bookingLabels, bookingMoves, clock, initials, localDay, longDate, money, orderLabels, orderStages, orderTypes, shortDate, tableLabels, type Booking, type BookingStatus, type DiningTable, type Guest, type ManagerData, type Order, type OrderStatus, type Review } from "@/lib/domain";
import { useI18n } from "./i18n";
import { venueUrl } from "@/lib/venues";
import { FloorLegend, FloorMap } from "./floor-map";
import { Photo } from "./menu";
import { Badge, Empty, formObject, Modal, Stars } from "./ui";
import { Confirm, ManagerPanel, Metric, SaveButtons, SearchInput, Switch, type Confirmation, type Run } from "./manager-widgets";

type Props = { data: ManagerData; run: Run; busy: boolean };
const statusActions: Partial<Record<BookingStatus, string>> = { confirmed: "Tasdiqlash", rejected: "Rad etish", seated: "O'tirdi", completed: "Yakunlash", cancelled: "Bekor qilish", no_show: "Kelmadi" };
const upcoming = (bookings: Booking[], tableId: string) => bookings.filter((booking) => booking.tableId === tableId && (booking.status === "seated" || (["confirmed", "pending"].includes(booking.status) && new Date(booking.startsAt).getTime() > Date.now() - 90 * 60_000))).sort((a, b) => Number(b.status === "seated") - Number(a.status === "seated") || a.startsAt.localeCompare(b.startsAt))[0];

export function Overview({ data }: { data: ManagerData }) {
  const { t, name, money, longDate } = useI18n();
  const today = localDay();
  const reservations = data.reservations.filter((booking) => localDay(booking.startsAt) === today).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const active = reservations.filter((item) => !["cancelled", "rejected", "no_show"].includes(item.status));
  const guests = active.reduce((sum, item) => sum + item.party, 0);
  const revenue = data.orders.filter((order) => localDay(order.createdAt) === today && order.status === "served").reduce((sum, order) => sum + order.total, 0);
  const occupied = data.tables.filter((table) => table.status === "occupied").length;
  const pending = reservations.filter((booking) => booking.status === "pending").length;
  return <div className="stack manager-stack"><div className="overview-welcome"><span><CalendarDays size={17}/>{longDate(new Date())}</span><h2>{t("Salom, {0}!", data.profile.name.split(" ")[0])}</h2><p>{t("Kunlik ish jarayoni bir joyda.")}</p><div className="overview-decoration" aria-hidden="true"><Grid2X2 size={104} strokeWidth={0.7}/></div></div>
    <div className="metrics-grid"><Metric icon={CalendarDays} label={t("Bugungi bronlar")} value={reservations.length} note={t("{0} ta tasdiqlanishi kerak", pending)} tone="rose"/><Metric icon={UsersRound} label={t("Kutilayotgan mehmonlar")} value={guests} note={t("Bugungi tashriflar bo‘yicha")} tone="amber"/><Metric icon={Wallet} label={t("Bugungi tushum")} value={money(revenue)} note={t("Berilgan buyurtmalar bo‘yicha")} tone="green"/><Metric icon={Grid2X2} label={t("Stollar bandligi")} value={`${data.tables.length ? Math.round(occupied / data.tables.length * 100) : 0}%`} note={t("{0} / {1} stol band", occupied, data.tables.length)} tone="blue"/></div>
    <ManagerPanel title={t("Bugungi bronlar jadvali")} subtitle={t("Ish vaqti: {0} – {1}", data.settings.opens, data.settings.closes)} action={<Link className="btn btn-outline btn-sm" href={venueUrl("/manager/reservations", data.venueId)}>{t("Barcha bronlar") + " "}<ArrowRight size={16}/></Link>}>
      {!reservations.length ? <Empty icon={CalendarDays} title={t("Hozircha bronlar yo'q")} text={t("Bugungi bronlar kelishi bilan jadvalda ko‘rinadi.")}/> : <div className="timeline">{reservations.map((booking) => <div className="timeline-item" key={booking.id}><time>{clock(booking.startsAt)}</time><span className="timeline-dot"/><div><strong>{booking.name}</strong><small>{name({ name: booking.hallName, i18n: booking.hallI18n })}{" " + t("· Stol #")}{booking.tableNumber ?? "—"} · {t("{0} mehmon", booking.party)}</small></div><Badge tone={booking.status}>{t(bookingLabels[booking.status])}</Badge></div>)}</div>}
    </ManagerPanel></div>;
}

export function Reservations({ data, run, busy }: Props) {
  const { t, name, shortDate, message } = useI18n();
  const [filter, setFilter] = useState<"all" | BookingStatus>("all");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [reject, setReject] = useState<Booking | null>(null);
  const [confirm, setConfirm] = useState<Confirmation | null>(null);
  const term = query.trim().toLowerCase();
  const digits = term.replace(/\D/g, "");
  const bookings = data.reservations.filter((item) => (filter === "all" || item.status === filter) && (!term || `${item.name} ${item.phone} ${item.code}`.toLowerCase().includes(term) || (!!digits && /^[+0-9 ()-]+$/.test(term) && item.phone.replace(/\D/g, "").includes(digits))));
  const booking = data.reservations.find((item) => item.id === selected);
  async function move(item: Booking, status: BookingStatus) {
    if (status === "rejected") { setSelected(null); setReject(item); return; }
    if (status === "cancelled") { setSelected(null); setConfirm({ title: t("Bronni bekor qilish"), description: t("{0} uchun {1} bronini bekor qilmoqchimisiz?", item.name, item.code), action: "staff.booking-status", values: { id: item.id, status }, message: t("Bron bekor qilindi"), button: t("Bekor qilish") }); return; }
    await run("staff.booking-status", { id: item.id, status }, t("Bron: {0}", t(bookingLabels[status])));
  }
  const actions = (item: Booking) => <div className="row-actions">{bookingMoves[item.status].map((status) => <button key={status} className={`btn btn-xs ${status === "confirmed" || status === "seated" || status === "completed" ? "btn-soft" : "btn-plain"}`} disabled={busy} onClick={() => void move(item, status)}>{t(statusActions[status] ?? "")}</button>)}</div>;
  return <ManagerPanel title={t("Bronlar ro‘yxati")} subtitle={t("Yangi yozuvlar har 10 soniyada tekshiriladi.")} action={<SearchInput value={query} change={setQuery} placeholder={t("Ism, telefon yoki bron kodi")}/>}>
    <div className="tabs manager-tabs" aria-label={t("Bron holati")}><button className={filter === "all" ? "active" : ""} onClick={() => setFilter("all")}>{t("Barchasi") + " "}<small>{data.reservations.length}</small></button>{Object.entries(bookingLabels).map(([key, label]) => <button className={filter === key ? "active" : ""} key={key} onClick={() => setFilter(key as BookingStatus)}>{t(label)}</button>)}</div>
    {!bookings.length ? <Empty title={t("Hozircha bronlar yo'q")} text={t("Bu filtr bo‘yicha hech narsa topilmadi.")} icon={CalendarDays}/> : <div className="table-scroll"><table className="data-table"><thead><tr><th>{t("Mehmon")}</th><th>{t("Bron kodi")}</th><th>{t("Sana va vaqt")}</th><th>{t("Zal va stol")}</th><th>{t("Holati")}</th><th>{t("Amallar")}</th></tr></thead><tbody>{bookings.map((item) => <tr key={item.id}><td><div className="table-person"><span>{initials(item.name)}</span><div><strong>{item.name}</strong><small>{item.phone || t("Telefon kiritilmagan")}</small></div></div></td><td><button className="text-link table-code" onClick={() => setSelected(item.id)}>{item.code}</button></td><td><strong>{clock(item.startsAt)}</strong><small>{shortDate(item.startsAt)}</small></td><td><strong>{name({ name: item.hallName, i18n: item.hallI18n })} · #{item.tableNumber ?? "—"}</strong><small>{t("{0} mehmon", item.party)}</small></td><td><Badge tone={item.status}>{t(bookingLabels[item.status])}</Badge></td><td>{bookingMoves[item.status].length ? actions(item) : <button className="btn btn-plain btn-xs" onClick={() => setSelected(item.id)}>{t("Tafsilotlar")}</button>}</td></tr>)}</tbody></table></div>}
    <Modal open={!!booking} close={() => setSelected(null)} title={t("Bron {0}", booking?.code ?? "")} locked={busy}>{booking && <div className="modal-body stack"><div className="record-head"><div><strong>{booking.name}</strong><small>{booking.phone}</small></div><Badge tone={booking.status}>{t(bookingLabels[booking.status])}</Badge></div><div className="record-meta"><span><CalendarDays size={16}/>{shortDate(booking.startsAt)} · {clock(booking.startsAt)}</span><span><MapPin size={16}/>{name({ name: booking.hallName, i18n: booking.hallI18n })}{" " + t("· Stol #")}{booking.tableNumber ?? "—"}</span><span><UsersRound size={16}/>{t("{0} mehmon", booking.party)}</span></div>{booking.notes && <p>{t("Izoh: {0}", booking.notes)}</p>}{booking.reason && <p>{t("Sabab: {0}", message(booking.reason))}</p>}{actions(booking)}</div>}</Modal>
    <Modal open={!!reject} close={() => setReject(null)} title={t("Bronni rad etish")} locked={busy}>{reject && <form className="modal-body stack" onSubmit={async (event) => { event.preventDefault(); if (await run("staff.booking-status", { ...formObject(event.currentTarget), id: reject.id, status: "rejected" }, t("Bron rad etildi"))) setReject(null); }}><p>{reject.name} · {reject.code}</p><label className="field"><span>{t("Rad etish sababi")}</span><textarea name="reason" rows={4} required maxLength={450} placeholder={t("Mehmonga ko‘rinadigan sababni kiriting…")}/></label><SaveButtons cancel={() => setReject(null)} busy={busy} label={t("Rad etish")}/></form>}</Modal>
    <Confirm value={confirm} close={() => setConfirm(null)} busy={busy} run={run}/>
  </ManagerPanel>;
}

export function HallMap({ data, run, busy }: Props) {
  const { t, name, describe, shortDate } = useI18n();
  const [hallId, setHall] = useState("");
  const [selected, setSelected] = useState("");
  const hall = data.halls.find((item) => item.id === hallId) ?? data.halls[0];
  const tables = data.tables.filter((item) => item.hallId === hall?.id);
  const visible = tables.map((item): DiningTable => {
    const booking = upcoming(data.reservations, item.id);
    return booking && item.status === "free" && booking.status !== "seated" && new Date(booking.startsAt).getTime() - Date.now() < 90 * 60_000 ? { ...item, status: "reserved" } : item;
  });
  const table = tables.find((item) => item.id === selected);
  const displayed = visible.find((item) => item.id === selected);
  const booking = table ? upcoming(data.reservations, table.id) : undefined;
  return <div className="stack manager-stack"><div className="tabs manager-tabs" aria-label={t("Zallar")}>{data.halls.map((item) => <button className={hall?.id === item.id ? "active" : ""} key={item.id} onClick={() => { setHall(item.id); setSelected(""); }}><MapPin size={15}/>{name(item)}</button>)}</div>
    <ManagerPanel title={hall ? name(hall) : t("Zal xaritasi")} subtitle={(hall ? describe(hall) : "") || t("Stolni tanlab uning holatini va bronni ko‘ring.")} action={hall && <Badge>{t("{0} ta stol", tables.length)}</Badge>}>
      {visible.length && hall ? <><FloorMap tables={visible} name={name(hall)} selected={selected} onSelect={(item) => setSelected(item.id)}/><FloorLegend/></> : <Empty title={t("Hozircha stollar yo‘q")} icon={Grid2X2}/>}
    </ManagerPanel>
    <Modal open={!!table} close={() => setSelected("")} title={t("Stol #{0}", table?.number ?? "")} locked={busy}>{table && <div className="modal-body stack"><div className="record-head"><div><strong>{hall ? name(hall) : ""}</strong><small>{t("{0} o‘rin", table.seats)}</small></div><Badge tone={displayed?.status}>{t(tableLabels[displayed?.status ?? table.status])}</Badge></div>
      {booking ? <div className="notice"><CalendarDays size={18}/><span>{booking.status === "seated" ? t("Stoldagi mehmon") : t("Eng yaqin bron")}: <strong>{booking.name}</strong> · {shortDate(booking.startsAt)} {clock(booking.startsAt)} · {booking.code}</span></div> : <p className="muted">{t("Faol bron yo‘q.")}</p>}
      <label className="field"><span>{t("Stol holatini qo‘lda o‘zgartirish")}</span><select value={table.status} disabled={busy} onChange={(event) => void run("staff.table-status", { id: table.id, status: event.target.value }, t("Stol holati yangilandi"))}>{Object.entries(tableLabels).map(([key, label]) => <option key={key} value={key}>{t(label)}</option>)}</select></label>
      {displayed?.status === "free" && <form className="stack walk-in-form" onSubmit={async (event) => { event.preventDefault(); if (await run("staff.walk-in", { ...formObject(event.currentTarget), id: table.id }, t("Bronsiz mehmon o‘tqazildi"))) setSelected(""); }}><strong>{t("Bronsiz mehmon o‘tqazish")}</strong><div className="form-grid form-grid--two"><label className="field"><span>{t("Mehmon ismi")}</span><input name="name" maxLength={100} placeholder={t("Ixtiyoriy")}/></label><label className="field"><span>{t("Mehmonlar soni")}</span><select name="party">{Array.from({ length: table.seats }, (_, i) => <option key={i}>{i + 1}</option>)}</select></label></div><button className="btn btn-primary btn-sm" disabled={busy}>{t("Mehmonni o‘tqazish")}</button></form>}
      <Link className="text-link" href={venueUrl(`/table/${table.number}`, data.venueId)} target="_blank">{t("QR sahifasini ochish") + " "}<ExternalLink size={15}/></Link></div>}</Modal>
  </div>;
}

export function Kanban({ data, run, busy }: Props) {
  const { t, name, money } = useI18n();
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<OrderStatus | null>(null);
  const [expand, setExpand] = useState<OrderStatus[]>([]);
  const activeDrag = data.orders.find((item) => item.id === drag);
  const next = (order: Order) => orderStages[orderStages.indexOf(order.status) + 1];
  function advance(order: Order, status?: OrderStatus) { if (status && !busy) void run("staff.order-status", { id: order.id, status }, t("Buyurtma: {0}", t(orderLabels[status]))); }
  return <div className="stack manager-stack"><div className="board-note"><ListFilter size={17}/>{" " + t("Buyurtmani keyingi ustunga suring yoki kartadagi tugmani bosing.")}</div><div className="kanban">{orderStages.map((status) => {
    const orders = data.orders.filter((order) => order.status === status);
    const expanded = expand.includes(status);
    return <section className={`kanban-column${over === status ? " kanban-column--over" : ""}`} key={status} onDragOver={(event) => { if (activeDrag && next(activeDrag) === status && !busy) { event.preventDefault(); event.dataTransfer.dropEffect = "move"; setOver(status); } }} onDragLeave={(event) => { if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) setOver(null); }} onDrop={(event) => { event.preventDefault(); const id = event.dataTransfer.getData("text/plain"); const order = data.orders.find((item) => item.id === id); if (order && next(order) === status) advance(order, status); setDrag(null); setOver(null); }}>
      <div className="kanban-title"><Badge tone={status}>{t(orderLabels[status])}</Badge><span>{orders.length}</span></div>
      {!orders.length ? <Empty title={t("Buyurtmalar yo‘q")} icon={ShoppingBag}/> : (expanded ? orders : orders.slice(0, 7)).map((order) => <article className={`kanban-card${drag === order.id ? " dragging" : ""}`} key={order.id} draggable={!!next(order) && !busy} onDragStart={(event) => { event.dataTransfer.setData("text/plain", order.id); event.dataTransfer.effectAllowed = "move"; setDrag(order.id); }} onDragEnd={() => { setDrag(null); setOver(null); }}>
        <div><Link className="text-link" href={`/orders/${order.id}`} target="_blank">{order.code}</Link><span><Clock3 size={13}/>{clock(order.createdAt)}</span></div><small>{t(orderTypes[order.type])}{order.tableNumber ? t("· Stol #{0}", order.tableNumber) : ""}</small><ul>{order.items.map((item) => <li key={item.dishId}>{item.quantity} × {name(item)}</li>)}</ul><div className="kanban-total"><strong>{money(order.total)}</strong></div>{next(order) && <button className="btn btn-soft btn-xs btn-block" disabled={busy} onClick={() => advance(order, next(order))}>{t(orderLabels[next(order)])} <ArrowRight size={14}/></button>}
      </article>)}
      {orders.length > 7 && <button className="btn btn-plain btn-sm btn-block" onClick={() => setExpand(expanded ? expand.filter((key) => key !== status) : [...expand, status])}>{expanded ? t("Qisqartirish") : t("Yana {0} ta", orders.length - 7)}</button>}
    </section>;
  })}</div></div>;
}

export function StopList({ data, run, busy }: Props) {
  const { t, name, money } = useI18n();
  const [selected, setSelected] = useState("");
  const [search, setSearch] = useState("");
  const dishes = data.dishes.filter((item) => (!selected || item.categoryId === selected) && `${name(item)} ${item.name}`.toLowerCase().includes(search.trim().toLowerCase()));
  return <ManagerPanel title={t("Taomlar mavjudligi")} subtitle={t("O‘zgarishlar ochiq menyu va QR sahifalarida ham ko‘rinadi.")} action={<SearchInput value={search} change={setSearch} placeholder={t("Taom qidirish")}/>}>
    <div className="tabs manager-tabs" aria-label={t("Kategoriyalar")}><button className={!selected ? "active" : ""} onClick={() => setSelected("")}>{t("Barchasi")}</button>{data.categories.map((item) => <button className={selected === item.id ? "active" : ""} onClick={() => setSelected(item.id)} key={item.id}>{name(item)}</button>)}</div>
    {!dishes.length ? <Empty title={t("Taomlar topilmadi")} icon={ChefHat}/> : <div className="table-scroll"><table className="data-table"><thead><tr><th>{t("Taom")}</th><th>{t("Kategoriya")}</th><th>{t("Narx")}</th><th>{t("Holat")}</th><th>{t("Sotuvga ruxsat")}</th></tr></thead><tbody>{dishes.map((item) => <tr key={item.id}><td><div className="dish-cell"><Photo src={item.image} alt=""/><strong>{name(item)}</strong></div></td><td>{name(data.categories.find((entry) => entry.id === item.categoryId) ?? { name: "—" })}</td><td>{money(item.price)}</td><td><Badge tone={item.available ? "free" : "cancelled"}>{item.available ? t("Sotuvda") : t("Tugagan")}</Badge></td><td><Switch checked={item.available} disabled={busy} label={t("{0}: sotuv holati", item.name)} change={(available) => void run("staff.availability", { id: item.id, available }, available ? t("Taom sotuvga qaytarildi") : t("Taom stop-listga qo‘shildi"))}/></td></tr>)}</tbody></table></div>}
  </ManagerPanel>;
}

export function Guests({ data, run, busy }: Props) {
  const { t, money } = useI18n();
  const [search, setSearch] = useState("");
  const [guest, setGuest] = useState<Guest | null>(null);
  const [blocked, setBlocked] = useState(false);
  const term = search.toLowerCase().trim();
  const digits = term.replace(/\D/g, "");
  const guests = data.guests.filter((item) => !term || item.name.toLowerCase().includes(term) || (!!digits && item.phone.replace(/\D/g, "").includes(digits)));
  return <ManagerPanel title={t("Mehmonlar ro‘yxati")} subtitle={t("Tashriflar, o‘rtacha chek va xodimlar uchun eslatmalar.")} action={<SearchInput value={search} change={setSearch} placeholder={t("Ism yoki telefon bo‘yicha qidirish")}/>}>
    {!guests.length ? <Empty title={t("Mehmonlar topilmadi")} icon={UsersRound}/> : <div className="table-scroll"><table className="data-table"><thead><tr><th>{t("Mehmon")}</th><th>{t("Tashriflar")}</th><th>{t("O‘rtacha chek")}</th><th>{t("Holati")}</th><th>{t("Amallar")}</th></tr></thead><tbody>{guests.map((item) => <tr key={item.id}><td><div className="table-person"><span>{initials(item.name)}</span><div><strong>{item.name}</strong><small>{item.phone} · {item.email}</small></div></div></td><td>{t("{0} marta", item.visits)}</td><td>{money(item.average)}</td><td><Badge tone={item.blocked ? "cancelled" : "free"}>{item.blocked ? t("Qora ro‘yxatda") : t("Faol")}</Badge></td><td><button className="btn btn-outline btn-xs" onClick={() => { setGuest(item); setBlocked(item.blocked); }}>{t("Tahrirlash")}</button></td></tr>)}</tbody></table></div>}
    <Modal open={!!guest} close={() => setGuest(null)} title={guest?.name ?? t("Mehmon")} locked={busy}>{guest && <form className="modal-body stack" onSubmit={async (event) => { event.preventDefault(); if (await run("staff.guest", { ...formObject(event.currentTarget), id: guest.id, blocked }, t("Mehmon ma’lumotlari saqlandi"))) setGuest(null); }}><p className="muted">{guest.phone} · {guest.email}</p><label className="field"><span>{t("Menejer eslatmasi")}</span><textarea name="notes" rows={4} defaultValue={guest.notes} maxLength={1000} placeholder={t("Xodimlar uchun eslatma…")}/></label><div className="switch-row"><div><strong>{t("Qora ro‘yxat")}</strong><small>{t("Mehmon bu joyda yangi bron yoki buyurtma bera olmaydi.")}</small></div><Switch label={t("Qora ro‘yxat")} checked={blocked} change={setBlocked}/></div><SaveButtons cancel={() => setGuest(null)} busy={busy}/></form>}</Modal>
  </ManagerPanel>;
}

export function Reviews({ data, run, busy }: Props) {
  const { t, shortDate } = useI18n();
  const [reply, setReply] = useState<Review | null>(null);
  return <ManagerPanel title={t("Mehmonlar fikrlari")} subtitle={t("So‘nggi tashriflardan olingan sharhlar va javoblar.")}>
    {!data.reviews.length ? <Empty title={t("Hozircha sharhlar yo‘q")} icon={MessageSquare}/> : <div className="review-list">{data.reviews.map((item) => <article className="manager-review" key={item.id}><div className="record-head"><div className="table-person"><span>{initials(item.name)}</span><div><strong>{item.name}</strong><small>{t("Tashrif: {0}", shortDate(item.visitAt))}</small></div></div><Stars rating={item.rating}/></div><p>{t(item.text)}</p>{item.reply && <div className="review-reply"><strong>{t("Camoon javobi")}</strong><p>{t(item.reply)}</p></div>}<button className="btn btn-outline btn-xs" onClick={() => setReply(item)}><MessageSquare size={15}/>{item.reply ? t("Javobni tahrirlash") : t("Javob yozish")}</button></article>)}</div>}
    <Modal open={!!reply} close={() => setReply(null)} title={t("Sharhga javob")} locked={busy}>{reply && <form className="modal-body stack" onSubmit={async (event) => { event.preventDefault(); if (await run("staff.reply", { ...formObject(event.currentTarget), id: reply.id }, t("Javob saqlandi"))) setReply(null); }}><p>{reply.name}: “{reply.text}”</p><label className="field"><span>{t("Javobingiz")}</span><textarea name="reply" rows={4} required defaultValue={reply.reply} maxLength={1000}/></label><SaveButtons cancel={() => setReply(null)} busy={busy} label={t("Javobni yuborish")}/></form>}</Modal>
  </ManagerPanel>;
}
