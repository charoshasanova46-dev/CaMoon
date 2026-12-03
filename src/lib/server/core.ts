import "server-only";
import { createHash, randomBytes, randomUUID, scrypt as nodeScrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { and, eq, gt, inArray, lt, ne, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { demoAccount, demoSessionSeconds, isDemoAccount, isDemoToken, isSessionToken } from "@/lib/demo";
import { demoAccessEnabled } from "./preview";
import { db } from "@/db";
import { accounts, activity, alerts, bonuses, categories, diningTables, dishes, favorites, guestVenues, halls, orders, reservations, restaurantSettings, reviews, sessions } from "@/db/schema";
import { atLocal, localDay, phoneFormat, type Account, type AlertKind, type Booking, type BookingStatus, type DiningTable, type Role, type Settings, type TableStatus } from "@/lib/domain";
import type { EntryTranslation } from "@/lib/locale";
import { DEFAULT_VENUE, venueIds, type VenueId } from "@/lib/venues";
import { venueSamples, venueSettings } from "@/lib/venue-samples";
import { defaultSettings, sampleCategories, sampleDishes, sampleHalls, sampleReviews, sampleTables } from "@/lib/sample";

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export const SESSION_COOKIE = "camoon_session";
export const EMBED_SESSION_COOKIE = "__Host-camoon_embed";
export const LEGACY_SESSION_COOKIE = "safar_session";
export { demoAccessEnabled } from "./preview";
const SETTINGS_ID = "safar-plaza"; // Keep the original location’s settings on upgrades.
export const venueSettingKey = (venueId: VenueId) => venueId === DEFAULT_VENUE ? SETTINGS_ID : venueId;
export const SESSION_SECONDS = 30 * 24 * 60 * 60;
export const VISIT_MS = 90 * 60_000;
export const nowISO = () => new Date().toISOString();
export const id = () => randomUUID();
export const code = (prefix: string) => `${prefix}-${randomBytes(4).toString("hex").toUpperCase()}`;
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
const scrypt = promisify(nodeScrypt);

export class AppError extends Error {
  constructor(message: string, public readonly status = 400) { super(message); }
}
export function demand(condition: unknown, message: string, status?: number): asserts condition {
  if (!condition) throw new AppError(message, status);
}
export function needUser(actor: Account | null): Account { demand(actor, "Avval hisobingizga kiring.", 401); return actor; }
export function needStaff(actor: Account | null): Account { const user = needUser(actor); demand(user.role !== "guest", "Bu bo‘lim faqat xodimlar uchun.", 403); return user; }
export function needAdmin(actor: Account | null): Account { const user = needStaff(actor); demand(user.role === "admin", "Bu bo‘limga faqat admin kira oladi.", 403); return user; }
export function needVenueStaff(actor: Account | null, venueId: VenueId): Account {
  const user = needStaff(actor);
  demand(user.role === "admin" || !user.venueId || user.venueId === venueId, "Bu joyni boshqarish uchun ruxsatingiz yo‘q.", 403);
  return user;
}
/** Guest accounts are shared across the whole platform, so a blacklist applied
 *  at ANY venue (or the account-level flag) blocks the guest everywhere — they
 *  cannot book or order at any Camoon venue. */
export async function isGuestBlocked(actor: Account | null, _venueId: VenueId) {
  if (!actor) return false;
  if (actor.blocked) return true;
  const [entry] = await db.select({ blocked: guestVenues.blocked }).from(guestVenues).where(and(eq(guestVenues.userId, actor.id), eq(guestVenues.blocked, true))).limit(1);
  return !!entry;
}
export const accountFields = { venueId: accounts.venueId, id: accounts.id, name: accounts.name, email: accounts.email, phone: accounts.phone, role: accounts.role, active: accounts.active, blocked: accounts.blocked, notes: accounts.notes, points: accounts.points, createdAt: accounts.createdAt };

export async function verifyPassword(password: string, stored: string) {
  const [salt, encoded] = stored.split(":");
  if (!salt || !encoded) return false;
  const target = Buffer.from(encoded, "hex");
  const guess = await scrypt(password, salt, 64) as Buffer;
  return guess.length === target.length && timingSafeEqual(guess, target);
}
export async function passwordHash(password: string) {
  const salt = randomBytes(16).toString("hex");
  const key = await scrypt(password, salt, 64) as Buffer;
  return `${salt}:${key.toString("hex")}`;
}
export type SessionAccess = { ticket?: string | null; readCookies?: boolean };
async function sessionTokens({ ticket, readCookies = true }: SessionAccess = {}) {
  const presented = isDemoToken(ticket) ? ticket : null;
  if (!readCookies) return presented ? [presented] : [];
  const jar = await cookies();
  return [...new Set([
    presented,
    jar.get(SESSION_COOKIE)?.value,
    jar.get(EMBED_SESSION_COOKIE)?.value,
    jar.get(LEGACY_SESSION_COOKIE)?.value,
  ].filter(isSessionToken))];
}
export async function readActor(access?: SessionAccess): Promise<Account | null> {
  const tokens = (await sessionTokens(access)).filter((token) => !isDemoToken(token) || demoAccessEnabled());
  if (!tokens.length) return null;
  const hashes = tokens.map(hashToken);
  const matches = await db.select({ hash: sessions.id, account: accountFields }).from(sessions).innerJoin(accounts, eq(sessions.userId, accounts.id))
    .where(and(inArray(sessions.id, hashes), gt(sessions.expiresAt, nowISO()), eq(accounts.active, true)));
  for (const [index, hash] of hashes.entries()) {
    const found = matches.find((row) => row.hash === hash)?.account;
    if (found && (!isDemoToken(tokens[index]) || isDemoAccount(found.id))) return found;
  }
  return null;
}
export async function createSession(tx: Tx, userId: string, demo: boolean) {
  const token = (demo ? "demo." : "") + randomBytes(32).toString("hex");
  const maxAge = demo ? demoSessionSeconds : SESSION_SECONDS;
  await tx.delete(sessions).where(lt(sessions.expiresAt, nowISO()));
  await tx.insert(sessions).values({ id: hashToken(token), userId, expiresAt: new Date(Date.now() + maxAge * 1000).toISOString() });
  return { token, maxAge };
}
/** Revoke every session of the user except the one presented in this request. */
export async function revokeOtherSessions(tx: Tx, userId: string, keepHash?: string) {
  const conditions = [eq(sessions.userId, userId), ...(keepHash ? [ne(sessions.id, keepHash)] : [])];
  await tx.delete(sessions).where(and(...conditions));
}
export async function clearSession(tx: Tx, access?: SessionAccess) {
  const hashes = (await sessionTokens(access)).map(hashToken);
  if (hashes.length) await tx.delete(sessions).where(inArray(sessions.id, hashes));
}
export async function notify(tx: Tx, kind: AlertKind, title: string, text: string, options?: { userId?: string | null; tableNumber?: number | null; venueId?: VenueId }) {
  await tx.insert(alerts).values({ id: id(), venueId: options?.venueId ?? DEFAULT_VENUE, audience: options?.userId ? "guest" : "staff", kind, title, text, userId: options?.userId ?? null, tableNumber: options?.tableNumber ?? null, createdAt: nowISO() });
}
export async function auditAction(tx: Tx, actor: Account, action: string, venueId = actor.venueId ?? DEFAULT_VENUE) {
  await tx.insert(activity).values({ id: id(), venueId, operator: actor.name, action, createdAt: nowISO() });
}
export async function getSettings(venueId: VenueId = DEFAULT_VENUE, connection: Tx | typeof db = db): Promise<Settings> {
  const [row] = await connection.select().from(restaurantSettings).where(eq(restaurantSettings.id, venueSettingKey(venueId)));
  if (!row) return venueSettings(venueId);
  return { opens: row.opens, closes: row.closes, interval: row.interval, cancellationHours: row.cancellationHours, depositThreshold: row.depositThreshold, bonusPercent: row.bonusPercent, demo: row.demo };
}
export const activeBooking: BookingStatus[] = ["pending", "confirmed", "seated"];
export async function tableHasConflict(tx: Tx, tableId: string, start: Date, exclude?: string) {
  const [other] = await tx.select({ id: reservations.id }).from(reservations).where(and(
    eq(reservations.tableId, tableId), inArray(reservations.status, activeBooking),
    gt(reservations.startsAt, new Date(start.getTime() - VISIT_MS).toISOString()),
    lt(reservations.startsAt, new Date(start.getTime() + VISIT_MS).toISOString()),
    exclude ? ne(reservations.id, exclude) : undefined,
  )).limit(1);
  return !!other;
}
export async function addReservation(tx: Tx, data: { table: DiningTable; hallName: string; hallI18n?: EntryTranslation | null; name: string; phone: string; party: number; startsAt: string; notes?: string; userId?: string | null; status?: BookingStatus }): Promise<Booking> {
  const row: Booking = { id: id(), venueId: data.table.venueId, code: code("CM"), tableId: data.table.id, tableNumber: data.table.number, hallName: data.hallName, name: data.name, phone: data.phone, party: data.party, startsAt: data.startsAt, notes: data.notes ?? "", userId: data.userId ?? null, status: data.status ?? "pending", reason: "", createdAt: nowISO() };
  await tx.insert(reservations).values(row);
  if (row.status === "pending") await notify(tx, "booking", "Yangi bron keldi!", `${row.name} · ${row.party} mehmon · ${row.code}`, { venueId: row.venueId });
  return row;
}

const demoPeople = [
  { id: "demo-admin", name: "Aziz Sodiqov", email: "admin@camoon.uz", phone: "+998 90 123 45 10", role: "admin" as const },
  { id: "demo-manager", name: "Madina Rasulova", email: "menejer@camoon.uz", phone: "+998 90 123 45 20", role: "manager" as const },
  { id: "demo-guest", name: "Dilnoza Karimova", email: "mehmon@camoon.uz", phone: "+998 90 123 45 30", role: "guest" as const },
  { id: "demo-guest-2", name: "Javohir Qodirov", email: "javohir@camoon.uz", phone: "+998 91 608 21 56", role: "guest" as const },
  { id: "demo-guest-3", name: "Nilufar Ergasheva", email: "nilufar@camoon.uz", phone: "+998 93 640 11 22", role: "guest" as const },
];
export async function findDemoUser(role: Role) {
  const fixture = demoPeople.find((person) => person.id === demoAccount[role])!;
  const [existing] = await db.select(accountFields).from(accounts).where(eq(accounts.id, fixture.id));
  if (existing?.active && existing.role === role && !existing.venueId && existing.name === fixture.name) return existing;
  if (existing) {
    const [restored] = await db.update(accounts).set({ name: fixture.name, phone: fixture.phone, active: true, role, venueId: null }).where(eq(accounts.id, fixture.id)).returning(accountFields);
    return restored;
  }
  const password = await passwordHash(randomBytes(32).toString("base64url"));
  await db.insert(accounts).values({ ...fixture, password, points: role === "guest" ? 12500 : 0, createdAt: nowISO() }).onConflictDoNothing({ target: accounts.id });
  const [created] = await db.select(accountFields).from(accounts).where(eq(accounts.id, fixture.id));
  return created;
}
const dayPlus = (days: number) => localDay(new Date(Date.now() + days * 86_400_000));

async function fillSample(tx: Tx, resetActor?: Account) {
  const stamp = nowISO();
  const demoPassword = (process.env.CAMOON_DEMO_PASSWORD || process.env.SAFAR_DEMO_PASSWORD) || randomBytes(24).toString("base64url");
  const password = await passwordHash(demoPassword);
  await tx.insert(accounts).values(demoPeople.filter((person) => person.id !== resetActor?.id).map((person) => ({ ...person, password, points: person.id === "demo-guest" ? 12500 : 0, createdAt: stamp })));
  await tx.insert(categories).values(sampleCategories);
  await tx.insert(dishes).values(sampleDishes.map((dish, position) => ({ ...dish, position })));
  await tx.insert(halls).values(sampleHalls);
  await tx.insert(diningTables).values(sampleTables.map((table): DiningTable => ({ ...table, status: table.number === 5 ? "occupied" : table.number === 4 ? "cleaning" : "free" })));
  await tx.insert(restaurantSettings).values({ id: SETTINGS_ID, ...defaultSettings, lastReservation: stamp, lastOrder: stamp }).onConflictDoUpdate({ target: restaurantSettings.id, set: { ...defaultSettings, lastReservation: stamp, lastOrder: stamp } });
  const fixtures: [number, number, string, number, BookingStatus, number][] = [
    [0, 4, "13:00", 4, "completed", 2], [0, 5, "15:30", 6, "seated", 3],
    [0, 2, "17:00", 4, "confirmed", 4], [0, 7, "18:30", 8, "pending", 2],
    [0, 11, "19:00", 3, "pending", 4], [0, 9, "20:30", 10, "confirmed", 3],
    [1, 6, "17:30", 6, "confirmed", 2], [-3, 2, "18:00", 3, "completed", 2], [-6, 6, "18:30", 7, "no_show", 3],
    [-9, 8, "17:00", 8, "cancelled", 4], [-13, 3, "19:30", 4, "completed", 4],
  ];
  await tx.insert(reservations).values(fixtures.map(([days, number, time, party, status, guest], i) => {
    const table = sampleTables.find((entry) => entry.number === number)!;
    const person = demoPeople[guest];
    return { id: `demo-booking-${i + 1}`, code: `SP-${3100 + i}`, userId: person.id, tableId: table.id, tableNumber: number, hallName: sampleHalls.find((hall) => hall.id === table.hallId)!.name, name: person.name, phone: person.phone, party, startsAt: atLocal(dayPlus(days), time).toISOString(), status, createdAt: days < 0 ? atLocal(dayPlus(days - 1), "13:00").toISOString() : new Date(Date.now() - (i + 1) * 1800_000).toISOString() };
  }));
  const statuses = ["new", "cooking", "ready", "served", "served", "served"] as const;
  await tx.insert(orders).values(Array.from({ length: 32 }, (_, i) => {
    const items = [sampleDishes[i % sampleDishes.length], sampleDishes[(i + 3) % sampleDishes.length]].map((dish, j) => ({ dishId: dish.id, name: dish.name, price: dish.price, quantity: 1 + (i + j) % 3 }));
    const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    return { id: id(), code: `BY-${4200 + i}`, userId: demoPeople[2 + i % 3].id, tableNumber: i % 3 === 0 ? 5 : null, type: (["dine_in", "takeaway", "delivery"] as const)[i % 3], status: statuses[i] ?? "served", items, subtotal, total: subtotal, payment: i % 2 === 0 ? "Payme" : "Click", createdAt: i < 6 ? new Date(Date.now() - (i + 1) * 800_000).toISOString() : atLocal(dayPlus(-Math.min(i - 5, 29)), `${15 + i % 5}:00`).toISOString() };
  }));
  await tx.insert(reviews).values(sampleReviews.map((review, i) => ({ ...review, createdAt: atLocal(dayPlus(-i - 1), "18:00").toISOString(), visitAt: atLocal(dayPlus(-i - 2), "19:00").toISOString() })));
  await tx.insert(favorites).values([{ userId: "demo-guest", dishId: "palov" }, { userId: "demo-guest", dishId: "manti" }]);
  await tx.insert(bonuses).values([{ id: id(), userId: "demo-guest", amount: 15000, description: "Avvalgi buyurtma uchun bonus", createdAt: atLocal(dayPlus(-5), "17:00").toISOString() }, { id: id(), userId: "demo-guest", amount: -2500, description: "Buyurtmaga ishlatildi", createdAt: atLocal(dayPlus(-3), "17:00").toISOString() }]);
  await notify(tx, "system", "Camoon’ga xush kelibsiz!", "Boshqaruv paneli ishlashga tayyor.");
  await notify(tx, "booking", "Broningiz tasdiqlandi", "Sizni Camoon’da kutamiz. Bron kodi: SP-3106.", { userId: "demo-guest" });
}
async function fillLocation(tx: Tx, venueId: Exclude<VenueId, "milliy">) {
  const catalog = venueSamples(venueId);
  const stamp = nowISO();
  await tx.insert(categories).values(catalog.categories);
  await tx.insert(dishes).values(catalog.dishes.map((dish, position) => ({ ...dish, position })));
  await tx.insert(halls).values(catalog.halls);
  await tx.insert(diningTables).values(catalog.tables.map((table) => ({ ...table, status: (table.number === 5 ? "occupied" : "free") as TableStatus })));
  await tx.insert(restaurantSettings).values({ id: venueSettingKey(venueId), ...venueSettings(venueId), lastOrder: stamp, lastReservation: stamp });
  const person = demoPeople[2];
  const day = dayPlus(1);
  const first = catalog.tables[1];
  const second = catalog.tables[2];
  const occupied = catalog.tables[4];
  const hall = catalog.halls[0];
  await tx.insert(reservations).values([
    { id: `demo-${venueId}-booking-1`, code: code("CM"), venueId, userId: person.id, name: person.name, phone: person.phone, tableId: first.id, tableNumber: first.number, hallName: hall.name, hallI18n: hall.i18n, party: 3, startsAt: atLocal(day, "13:00").toISOString(), status: "confirmed", createdAt: stamp },
    { id: `demo-${venueId}-booking-2`, code: code("CM"), venueId, name: demoPeople[3].name, phone: demoPeople[3].phone, tableId: second.id, tableNumber: second.number, hallName: hall.name, hallI18n: hall.i18n, party: 2, startsAt: atLocal(dayPlus(0), "18:30").toISOString(), status: "pending", createdAt: stamp },
    { id: `demo-${venueId}-booking-3`, code: code("CM"), venueId, name: demoPeople[4].name, phone: demoPeople[4].phone, tableId: occupied.id, tableNumber: occupied.number, hallName: hall.name, hallI18n: hall.i18n, party: 3, startsAt: atLocal(dayPlus(0), "13:00").toISOString(), status: "seated", createdAt: stamp },
  ]);
  await tx.insert(orders).values(catalog.dishes.map((dish, index) => ({ id: id(), code: code("BY"), venueId, userId: index === 2 ? person.id : null, type: "dine_in" as const, status: (["new", "cooking", "served"] as const)[index % 3], items: [{ dishId: dish.id, name: dish.name, i18n: dish.i18n, price: dish.price, quantity: 2 }], subtotal: dish.price * 2, total: dish.price * 2, payment: "Payme", createdAt: stamp })));
  await notify(tx, "system", "Camoon’ga xush kelibsiz!", "Boshqaruv paneli ishlashga tayyor.", { venueId });
}
let initialized: Promise<void> | undefined;
export async function ensureSeeded() {
  initialized ??= db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(52198013)`);
    const settings = new Set((await tx.select({ id: restaurantSettings.id }).from(restaurantSettings)).map((row) => row.id));
    if (!settings.has(SETTINGS_ID)) await fillSample(tx);
    if (settings.has(SETTINGS_ID) && !settings.has("saffron")) {
      for (const person of demoPeople) await tx.update(accounts).set({ email: person.email }).where(and(eq(accounts.id, person.id), eq(accounts.email, person.email.replace("@camoon.uz", "@safarplaza.uz"))));
      await tx.update(alerts).set({ title: "Camoon’ga xush kelibsiz!" }).where(eq(alerts.title, "Safar Plaza’ga xush kelibsiz!"));
      await tx.update(alerts).set({ text: "Sizni Camoon’da kutamiz. Bron kodi: SP-3106." }).where(eq(alerts.text, "Sizni Safar Plaza’da kutamiz. Bron kodi: SP-3106."));
    }
    for (const venueId of venueIds) if (venueId !== DEFAULT_VENUE && !settings.has(venueSettingKey(venueId))) await fillLocation(tx, venueId);
  }).catch((error) => { initialized = undefined; throw error; });
  return initialized;
}
export async function resetDemo(actor: Account) {
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(52198013)`);
    await tx.select({ id: restaurantSettings.id }).from(restaurantSettings).for("update");
    await tx.delete(activity);
    await tx.delete(alerts);
    await tx.delete(bonuses);
    await tx.delete(reviews);
    await tx.delete(orders);
    await tx.delete(reservations);
    await tx.delete(diningTables);
    await tx.delete(halls);
    await tx.delete(dishes);
    await tx.delete(categories);
    await tx.delete(guestVenues);
    await tx.delete(accounts).where(ne(accounts.id, actor.id));
    await tx.delete(restaurantSettings);
    await fillSample(tx, actor);
    for (const venueId of venueIds) if (venueId !== DEFAULT_VENUE) await fillLocation(tx, venueId);
    await auditAction(tx, actor, "Demo ma’lumotlari qayta yaratildi");
  });
}
export function validPhone(value: string) {
  demand(/^(?:\+?998)?\d{9}$/.test(value.replace(/\s|-|\(|\)/g, "")), "Telefon raqamini +998 90 123 45 67 shaklida kiriting.");
  return phoneFormat(value);
}
