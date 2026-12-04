import "server-only";
import { and, asc, desc, eq, gt, inArray, isNull, lt, or } from "drizzle-orm";
import { db } from "@/db";
import { accounts, activity, alertReads, alerts, bonuses, categories, diningTables, dishes, favorites, guestVenues, halls, orders, reservations, reviews } from "@/db/schema";
import { atLocal, localDay, timeSlots, type Account, type Alert, type CabinetData, type DiningTable, type ManagerData, type PublicData } from "@/lib/domain";
import { DEFAULT_VENUE, venueIds, type VenueId } from "@/lib/venues";
import { accountFields, activeBooking, demand, getSettings, needVenueStaff, needUser, VISIT_MS } from "./core";

const publicCatalog = (venueId: VenueId) => Promise.all([
  db.select().from(categories).where(eq(categories.venueId, venueId)).orderBy(asc(categories.position), asc(categories.name)),
  db.select().from(dishes).where(eq(dishes.venueId, venueId)).orderBy(asc(dishes.position), asc(dishes.name)),
  db.select().from(halls).where(eq(halls.venueId, venueId)).orderBy(asc(halls.position), asc(halls.name)),
]);
export async function publicData(actor: Account | null, venueId: VenueId): Promise<PublicData> {
  const [[allCategories, allDishes, allHalls], settings, allReviews, likes] = await Promise.all([
    publicCatalog(venueId), getSettings(venueId), db.select().from(reviews).where(eq(reviews.venueId, venueId)).orderBy(desc(reviews.createdAt)).limit(6),
    actor ? db.select({ id: favorites.dishId }).from(favorites).where(eq(favorites.userId, actor.id)) : Promise.resolve([]),
  ]);
  const { demo: _demo, ...published } = settings;
  return { venueId, profile: actor ? { ...actor, notes: "" } : null, categories: allCategories, dishes: allDishes, halls: allHalls, settings: published, reviews: allReviews, favoriteIds: likes.map((like) => like.id) };
}
export function alertScope(actor: Account, venueId: VenueId) {
  if (actor.role === "guest") return and(eq(alerts.audience, "guest"), eq(alerts.userId, actor.id));
  return and(eq(alerts.venueId, venueId), or(eq(alerts.audience, "staff"), eq(alerts.userId, actor.id)));
}
export async function userAlerts(actor: Account | null, venueId: VenueId): Promise<Alert[]> {
  if (!actor) return [];
  const scope = actor.venueId && actor.role === "manager" ? actor.venueId : venueId;
  const rows = await db.select({ id: alerts.id, venueId: alerts.venueId, kind: alerts.kind, title: alerts.title, text: alerts.text, createdAt: alerts.createdAt, readId: alertReads.alertId })
    .from(alerts).leftJoin(alertReads, and(eq(alertReads.alertId, alerts.id), eq(alertReads.userId, actor.id)))
    .where(alertScope(actor, scope)).orderBy(desc(alerts.createdAt)).limit(100);
  return rows.map(({ readId, ...alert }) => ({ ...alert, read: !!readId }));
}
export async function cabinetData(actor: Account | null): Promise<CabinetData> {
  const user = needUser(actor);
  const [mine, myOrders, bonus, reviewed, likes, windows] = await Promise.all([
    db.select().from(reservations).where(eq(reservations.userId, user.id)).orderBy(desc(reservations.startsAt)),
    db.select().from(orders).where(eq(orders.userId, user.id)).orderBy(desc(orders.createdAt)),
    db.select({ id: bonuses.id, amount: bonuses.amount, description: bonuses.description, createdAt: bonuses.createdAt }).from(bonuses).where(eq(bonuses.userId, user.id)).orderBy(desc(bonuses.createdAt)),
    db.select({ id: reviews.reservationId }).from(reviews).innerJoin(reservations, eq(reservations.id, reviews.reservationId)).where(eq(reservations.userId, user.id)),
    db.select({ dish: dishes }).from(favorites).innerJoin(dishes, eq(dishes.id, favorites.dishId)).where(eq(favorites.userId, user.id)).orderBy(asc(dishes.name)),
    Promise.all(venueIds.map(async (id) => [id, (await getSettings(id)).cancellationHours] as const)),
  ]);
  return { cancellation: Object.fromEntries(windows), reservations: mine, orders: myOrders, bonus, reviewed: reviewed.flatMap(({ id }) => id ? [id] : []), favoriteDishes: likes.map(({ dish }) => dish) };
}
export async function managerData(actor: Account | null, venueId: VenueId): Promise<ManagerData> {
  const user = needVenueStaff(actor, venueId);
  const admin = user.role === "admin";
  const [[allCategories, allDishes, allHalls], tables, allBookings, allOrders, allStaff, allReviews, audit, settings] = await Promise.all([
    publicCatalog(venueId), db.select().from(diningTables).where(eq(diningTables.venueId, venueId)).orderBy(asc(diningTables.number)), db.select().from(reservations).where(eq(reservations.venueId, venueId)).orderBy(desc(reservations.createdAt)).limit(500),
    db.select().from(orders).where(eq(orders.venueId, venueId)).orderBy(desc(orders.createdAt)).limit(300),
    admin ? db.select(accountFields).from(accounts).where(and(inArray(accounts.role, ["admin", "manager"]), or(eq(accounts.venueId, venueId), isNull(accounts.venueId)))).orderBy(asc(accounts.role), asc(accounts.name)) : Promise.resolve([]),
    db.select().from(reviews).where(eq(reviews.venueId, venueId)).orderBy(desc(reviews.createdAt)), admin ? db.select().from(activity).where(eq(activity.venueId, venueId)).orderBy(desc(activity.createdAt)).limit(200) : Promise.resolve([]), getSettings(venueId),
  ]);
  const counts = new Map<string, number>();
  const spend = new Map<string, { sum: number; count: number }>();
  const guestIds = new Set<string>();
  for (const booking of allBookings) if (booking.userId) {
    guestIds.add(booking.userId);
    if (booking.status === "completed") counts.set(booking.userId, (counts.get(booking.userId) || 0) + 1);
  }
  for (const order of allOrders) if (order.userId) {
    guestIds.add(order.userId);
    if (order.status !== "served") continue;
    const stat = spend.get(order.userId) ?? { sum: 0, count: 0 };
    spend.set(order.userId, { sum: stat.sum + order.total, count: stat.count + 1 });
  }
  const notes = await db.select().from(guestVenues).where(eq(guestVenues.venueId, venueId));
  for (const entry of notes) guestIds.add(entry.userId);
  const allGuests = guestIds.size ? await db.select(accountFields).from(accounts).where(and(eq(accounts.role, "guest"), inArray(accounts.id, [...guestIds]))).orderBy(asc(accounts.name)) : [];
  const noteByGuest = new Map(notes.map((entry) => [entry.userId, entry]));
  return { venueId, profile: user, categories: allCategories, dishes: allDishes, halls: allHalls, tables, reservations: allBookings, orders: allOrders, guests: allGuests.map(({ role: _role, ...guest }) => ({ ...guest, blocked: noteByGuest.get(guest.id)?.blocked ?? (venueId === DEFAULT_VENUE && guest.blocked), notes: noteByGuest.get(guest.id)?.notes ?? (venueId === DEFAULT_VENUE ? guest.notes : ""), visits: counts.get(guest.id) || 0, average: spend.get(guest.id) ? Math.round(spend.get(guest.id)!.sum / spend.get(guest.id)!.count) : 0 })), reviews: allReviews, staff: allStaff, audit, settings };
}
export async function orderData(orderId: string) {
  demand(/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(orderId), "Buyurtma topilmadi.", 404);
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId));
  demand(order, "Buyurtma topilmadi.", 404);
  return { ...order, address: "", userId: null };
}
export async function tableData(number: number, venueId: VenueId) {
  const [result] = await db.select({ id: diningTables.id, number: diningTables.number, venueId: diningTables.venueId, hallName: halls.name, hallI18n: halls.i18n, seats: diningTables.seats }).from(diningTables).innerJoin(halls, eq(halls.id, diningTables.hallId)).where(and(eq(diningTables.number, number), eq(diningTables.venueId, venueId)));
  demand(result, "Bu raqamli stol topilmadi.", 404);
  return result;
}
export function allowedStart(date: string, time: string, settings: Awaited<ReturnType<typeof getSettings>>) {
  demand(/^\d{4}-\d{2}-\d{2}$/.test(date) && /^\d{2}:\d{2}$/.test(time), "Sana va vaqtni tanlang.");
  const start = atLocal(date, time);
  demand(Number.isFinite(start.getTime()) && localDay(start) === date && start.getTime() < Date.now() + 366 * 86400_000 && timeSlots(settings, date).includes(time), "Tanlangan vaqt bron uchun yaroqsiz. Boshqa vaqtni tanlang.");
  return start;
}
export function blockedByCurrentStatus(table: DiningTable, start: Date) {
  const delta = start.getTime() - Date.now();
  return table.status === "cleaning" ? delta < 20 * 60_000 : table.status === "occupied" ? delta < 60 * 60_000 : table.status === "reserved" && delta < VISIT_MS;
}
export async function availability(hallId: string, date: string, time: string, venueId: VenueId) {
  const settings = await getSettings(venueId);
  const start = allowedStart(date, time, settings);
  const [tables, conflicts] = await Promise.all([
    db.select().from(diningTables).where(and(eq(diningTables.hallId, hallId), eq(diningTables.venueId, venueId))).orderBy(asc(diningTables.number)),
    db.select({ tableId: reservations.tableId }).from(reservations).where(and(eq(reservations.venueId, venueId), inArray(reservations.status, activeBooking), gt(reservations.startsAt, new Date(start.getTime() - VISIT_MS).toISOString()), lt(reservations.startsAt, new Date(start.getTime() + VISIT_MS).toISOString()))),
  ]);
  const busy = new Set(conflicts.map(({ tableId }) => tableId));
  return tables.map((table) => ({ ...table, status: blockedByCurrentStatus(table, start) ? table.status : busy.has(table.id) ? "reserved" : "free" } satisfies DiningTable));
}
