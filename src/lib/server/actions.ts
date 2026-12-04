import "server-only";
import { and, eq, gt, inArray, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { db } from "@/db";
import { demoAccount, isDemoAccount, type LoginMode } from "@/lib/demo";
import { accounts, alertReads, alerts, bonuses, diningTables, dishes, favorites, guestVenues, halls, orders, reservations, reviews, sessions } from "@/db/schema";
import { bookingLabels, bookingMoves, canCancel, orderLabels, orderStages, orderTypes, tableLabels, type Account, type BookingStatus, type Order, type OrderStatus, type OrderType, type Role, type TableStatus } from "@/lib/domain";
import type { VenueId } from "@/lib/venues";
import { accountFields, addReservation, auditAction, clearSession, code, createSession, demand, demoAccessEnabled, findDemoUser, getSettings, hashToken, id, isGuestBlocked, needVenueStaff, needUser, notify, nowISO, passwordHash, revokeOtherSessions, SESSION_COOKIE, tableHasConflict, validPhone, verifyPassword, type SessionAccess } from "./core";
import { alertScope, allowedStart, blockedByCurrentStatus } from "./reads";

export type Body = Record<string, unknown>;
export const dict = (value: unknown): Body => typeof value === "object" && value !== null && !Array.isArray(value) ? value as Body : {};
export function str(value: unknown, max = 180) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }
export function required(value: unknown, label: string, max?: number) { const text = str(value, max); demand(text, `${label} kiritilishi kerak.`); return text; }
export function int(value: unknown, min: number, max: number, label: string) {
  const number = typeof value === "number" || (typeof value === "string" && value.trim()) ? Number(value) : NaN;
  demand(Number.isInteger(number) && number >= min && number <= max, `${label} ${min}–${max} oralig‘ida bo‘lishi kerak.`);
  return number;
}
export function validEmail(value: unknown) { const email = str(value, 200).toLowerCase(); demand(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), "Elektron pochta manzili noto‘g‘ri."); return email; }
export function validPassword(value: unknown) { demand(typeof value === "string" && value.length >= 8 && value.length <= 128, "Parol 8–128 belgidan iborat bo‘lishi kerak."); return value; }

export async function login(body: Body, mode: LoginMode, access?: SessionAccess) {
  let user: Account;
  if (mode === "demo-login") {
    const role = str(body.role, 12);
    demand(demoAccessEnabled() && Object.hasOwn(demoAccount, role), "Bu demo hisobi mavjud emas.", 404);
    const found = await findDemoUser(role as Role);
    demand(found, "Bu demo hisobi mavjud emas.", 404);
    user = found;
  } else if (mode === "signup") {
    user = { id: id(), venueId: null, name: required(body.name, "Ism va familiya", 100), email: validEmail(body.email), phone: validPhone(str(body.phone)), role: "guest", active: true, blocked: false, notes: "", points: 0, createdAt: nowISO() };
    const password = await passwordHash(validPassword(body.password));
    await db.insert(accounts).values({ ...user, password });
  } else {
    const email = validEmail(body.email);
    const password = typeof body.password === "string" ? body.password.slice(0, 128) : "";
    const [found] = await db.select().from(accounts).where(eq(accounts.email, email));
    demand(found && await verifyPassword(password, found.password), "Pochta yoki parol noto‘g‘ri.", 401);
    demand(found.active, "Bu hisob bloklangan.", 403);
    const { password: _secret, ...safe } = found;
    user = safe;
  }
  return db.transaction(async (tx) => {
    await clearSession(tx, access);
    const credential = await createSession(tx, user.id, mode === "demo-login");
    if (user.role !== "guest") await auditAction(tx, user, mode === "demo-login" ? "Demo hisobi orqali kirildi" : "Hisobga kirildi");
    return { profile: { ...user, notes: "" }, ...credential };
  });
}
export async function logout(actor: Account | null, access?: SessionAccess) {
  await db.transaction(async (tx) => {
    await clearSession(tx, access);
    if (actor && actor.role !== "guest") await auditAction(tx, actor, "Hisobdan chiqildi");
  });
}

export async function publicAction(action: string, body: Body, actor: Account | null, venueId: VenueId) {
  switch (action) {
    case "alert.read": {
      const user = needUser(actor);
      const key = str(body.id, 80);
      const rows = await db.select({ alertId: alerts.id }).from(alerts).where(and(alertScope(user, user.venueId ?? venueId), key ? eq(alerts.id, key) : undefined));
      if (rows.length) await db.insert(alertReads).values(rows.map((row) => ({ ...row, userId: user.id }))).onConflictDoNothing();
      return true;
    }
    case "favorite.set": {
      const user = needUser(actor);
      const dishId = str(body.id, 80);
      if (body.enabled === true) {
        const [dish] = await db.select({ id: dishes.id }).from(dishes).where(eq(dishes.id, dishId));
        demand(dish, "Taom topilmadi.", 404);
        await db.insert(favorites).values({ userId: user.id, dishId }).onConflictDoNothing();
      } else await db.delete(favorites).where(and(eq(favorites.userId, user.id), eq(favorites.dishId, dishId)));
      return true;
    }
    case "profile.save": {
      const user = needUser(actor);
      demand(!demoAccessEnabled() || !isDemoAccount(user.id), "Umumiy demo profilini o‘zgartirib bo‘lmaydi.", 403);
      const name = required(body.name, "Ism va familiya", 100);
      const phone = validPhone(str(body.phone));
      const showPassword = typeof body.password === "string" && body.password.length > 0;
      const password = showPassword ? await passwordHash(validPassword(body.password)) : undefined;
      const jar = await cookies();
      const presented = jar.get(SESSION_COOKIE)?.value;
      const keepHash = presented && /^[a-f0-9]{64}$/.test(presented) ? hashToken(presented) : undefined;
      await db.transaction(async (tx) => {
        await tx.update(accounts).set({ name, phone, ...(password ? { password } : {}) }).where(eq(accounts.id, user.id));
        // Changing the password invalidates every other active session of this user.
        if (password) await revokeOtherSessions(tx, user.id, keepHash);
        if (user.role !== "guest") await auditAction(tx, user, "Profil yangilandi");
      });
      return true;
    }
    case "booking.create": {
      demand(!(await isGuestBlocked(actor, venueId)), "Bu hisobdan bron qilish cheklangan.", 403);
      const name = required(body.name, "Ism va familiya", 100);
      const phone = validPhone(str(body.phone));
      const party = int(body.party, 1, 24, "Mehmonlar soni");
      return db.transaction(async (tx) => {
        const settings = await getSettings(venueId, tx);
        const start = allowedStart(str(body.date), str(body.time), settings);
        const [table] = await tx.select().from(diningTables).where(and(eq(diningTables.id, str(body.tableId, 80)), eq(diningTables.venueId, venueId))).for("update");
        demand(table && table.seats >= party, "Tanlangan stol bu guruh uchun mos emas.");
        demand(!blockedByCurrentStatus(table, start) && !(await tableHasConflict(tx, table.id, start)), "Bu stol hozirgina band qilindi. Boshqa stolni tanlang.", 409);
        const [hall] = await tx.select().from(halls).where(eq(halls.id, table.hallId));
        return addReservation(tx, { table, hallName: hall.name, hallI18n: hall.i18n, name, phone, party, startsAt: start.toISOString(), notes: str(body.notes, 500), userId: actor?.id });
      });
    }
    case "booking.cancel": {
      const user = needUser(actor);
      return db.transaction(async (tx) => {
        const [booking] = await tx.select().from(reservations).where(and(eq(reservations.id, str(body.id, 80)), eq(reservations.userId, user.id))).for("update");
        demand(booking, "Bron topilmadi.", 404);
        const settings = await getSettings(booking.venueId, tx);
        demand(canCancel(booking, settings), `Bronni tashrifdan kamida ${settings.cancellationHours} soat oldin bekor qilish mumkin.`);
        await tx.update(reservations).set({ status: "cancelled", reason: "Mehmon bekor qildi" }).where(eq(reservations.id, booking.id));
        await notify(tx, "booking", "Mehmon bronni bekor qildi", `${booking.name} · ${booking.code}`, { venueId: booking.venueId });
        return true;
      });
    }
    case "review.create": {
      const user = needUser(actor);
      const rating = int(body.rating, 1, 5, "Baho");
      const text = required(body.text, "Sharh", 1000);
      return db.transaction(async (tx) => {
        const [booking] = await tx.select().from(reservations).where(and(eq(reservations.id, str(body.id, 80)), eq(reservations.userId, user.id), eq(reservations.status, "completed")));
        demand(booking, "Faqat yakunlangan tashrif uchun sharh qoldirish mumkin.", 404);
        const [newReview] = await tx.insert(reviews).values({ id: id(), venueId: booking.venueId, reservationId: booking.id, name: user.name, rating, text, visitAt: booking.startsAt, createdAt: nowISO() }).onConflictDoNothing().returning();
        demand(newReview, "Bu tashrif uchun sharh qoldirilgan.", 409);
        return true;
      });
    }
    case "qr.request": {
      const number = int(body.table, 1, 999, "Stol raqami");
      const kind = body.kind === "waiter" ? "waiter" : body.kind === "bill" ? "bill" : null;
      demand(kind, "Xizmat turini tanlang.");
      return db.transaction(async (tx) => {
        const [table] = await tx.select().from(diningTables).where(and(eq(diningTables.number, number), eq(diningTables.venueId, venueId))).for("update");
        demand(table, "Bu raqamli stol topilmadi.", 404);
        const [recent] = await tx.select({ id: alerts.id }).from(alerts).where(and(eq(alerts.venueId, venueId), eq(alerts.kind, kind), eq(alerts.tableNumber, number), gt(alerts.createdAt, new Date(Date.now() - 20_000).toISOString()))).limit(1);
        if (!recent) await notify(tx, kind, kind === "waiter" ? "Ofitsiant chaqiruvi" : "Hisob so‘raldi", `Stol #${number} · ${kind === "waiter" ? "Mehmon ofitsiantni chaqirdi." : "Mehmon hisobni so‘radi."}`, { tableNumber: number, venueId });
        return true;
      });
    }
    case "order.create": {
      demand(!(await isGuestBlocked(actor, venueId)), "Bu hisobdan buyurtma berish cheklangan.", 403);
      const type = str(body.type) as OrderType;
      demand(Object.hasOwn(orderTypes, type), "Buyurtma turini tanlang.");
      const payment = str(body.payment);
      demand(payment === "Payme" || payment === "Click", "To‘lov usulini tanlang.");
      const address = type === "delivery" ? required(body.address, "Yetkazib berish manzili", 240) : "";
      demand(Array.isArray(body.items) && body.items.length >= 1 && body.items.length <= 40, "Savatga taom qo‘shing.");
      const entries = new Map<string, number>();
      for (const value of body.items) {
        const item = dict(value);
        const key = required(item.dishId, "Taom", 80);
        entries.set(key, (entries.get(key) ?? 0) + int(item.quantity, 1, 30, "Soni"));
        demand(entries.get(key)! <= 30, "Bir taomdan 30 donagacha qo‘shish mumkin.");
      }
      return db.transaction(async (tx) => {
        let tableNumber: number | null = null;
        if (type === "dine_in" && body.table != null) {
          tableNumber = int(body.table, 1, 999, "Stol raqami");
          const [table] = await tx.select({ id: diningTables.id }).from(diningTables).where(and(eq(diningTables.number, tableNumber), eq(diningTables.venueId, venueId)));
          demand(table, "Stol topilmadi.", 404);
        }
        const selected = await tx.select().from(dishes).where(and(eq(dishes.venueId, venueId), inArray(dishes.id, [...entries.keys()]))).for("share");
        demand(selected.length === entries.size && selected.every((dish) => dish.available), "Ayrim taomlar tugagan. Savatni yangilang.", 409);
        const items = selected.map((dish) => ({ dishId: dish.id, name: dish.name, i18n: dish.i18n, price: dish.price, quantity: entries.get(dish.id)! }));
        const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
        demand(subtotal <= 1_000_000_000, "Buyurtma summasi ruxsat etilgan chegaradan oshdi.");
        let discount = 0;
        if (actor && body.usePoints === true) {
          const [fresh] = await tx.select({ points: accounts.points }).from(accounts).where(eq(accounts.id, actor.id)).for("update");
          discount = Math.min(subtotal, fresh?.points ?? 0);
        }
        const order: Order = { id: id(), venueId, code: code("BY"), userId: actor?.id ?? null, tableNumber, type, status: "new", items, subtotal, discount, total: subtotal - discount, payment, address, createdAt: nowISO() };
        await tx.insert(orders).values(order);
        if (actor && discount) {
          await tx.update(accounts).set({ points: sql`${accounts.points} - ${discount}` }).where(eq(accounts.id, actor.id));
          await tx.insert(bonuses).values({ id: id(), userId: actor.id, amount: -discount, description: `Buyurtmaga ishlatildi · ${order.code}`, createdAt: nowISO() });
        }
        await notify(tx, "order", "Yangi buyurtma", `${order.code} · ${tableNumber ? `Stol #${tableNumber}` : orderTypes[type]}`, { tableNumber, venueId });
        return { id: order.id, code: order.code };
      });
    }
    default: return undefined;
  }
}

export async function staffAction(action: string, body: Body, actor: Account | null, venueId: VenueId) {
  const user = needVenueStaff(actor, venueId);
  const key = str(body.id, 80);
  return db.transaction(async (tx) => {
    switch (action) {
      case "staff.booking-status": {
        const status = str(body.status) as BookingStatus;
        const [booking] = await tx.select().from(reservations).where(and(eq(reservations.id, key), eq(reservations.venueId, venueId))).for("update");
        demand(booking, "Bron topilmadi.", 404);
        demand(bookingMoves[booking.status].includes(status), "Bronni bu holatga o‘tkazib bo‘lmaydi.");
        const reason = status === "rejected" ? required(body.reason, "Rad etish sababi", 450) : str(body.reason, 450);
        if (booking.tableId && (status === "seated" || status === "completed")) {
          const [table] = await tx.select().from(diningTables).where(eq(diningTables.id, booking.tableId)).for("update");
          demand(table, "Bu bron stoli topilmadi.", 404);
          if (status === "seated") demand(table.status !== "occupied" && !(await tableHasConflict(tx, table.id, new Date(), booking.id)), "Stol hozir boshqa mehmon uchun band.", 409);
          await tx.update(diningTables).set({ status: status === "seated" ? "occupied" : "cleaning" }).where(eq(diningTables.id, table.id));
        }
        await tx.update(reservations).set({ status, reason }).where(and(eq(reservations.id, key), eq(reservations.venueId, venueId)));
        if (booking.userId) await notify(tx, "booking", `Bron: ${bookingLabels[status]}`, `${booking.code}${reason ? ` · ${reason}` : ""}`, { userId: booking.userId, venueId });
        await auditAction(tx, user, `Bron ${booking.code}: ${bookingLabels[status]}`, venueId);
        return true;
      }
      case "staff.order-status": {
        const status = str(body.status) as OrderStatus;
        const [order] = await tx.select().from(orders).where(and(eq(orders.id, key), eq(orders.venueId, venueId))).for("update");
        demand(order, "Buyurtma topilmadi.", 404);
        const next = orderStages.indexOf(order.status) + 1;
        demand(next < orderStages.length && orderStages[next] === status, "Buyurtmani faqat keyingi bosqichga o‘tkazing.");
        await tx.update(orders).set({ status }).where(and(eq(orders.id, key), eq(orders.venueId, venueId)));
        if (order.userId) {
          await notify(tx, "order", `Buyurtma: ${orderLabels[status]}`, order.code, { userId: order.userId, venueId });
          if (status === "served") {
            const settings = await getSettings(venueId, tx);
            const amount = Math.floor(order.total * settings.bonusPercent / 100);
            if (amount) {
              await tx.update(accounts).set({ points: sql`${accounts.points} + ${amount}` }).where(eq(accounts.id, order.userId));
              await tx.insert(bonuses).values({ id: id(), userId: order.userId, amount, description: `Buyurtma uchun bonus · ${order.code}`, createdAt: nowISO() });
            }
          }
        }
        await auditAction(tx, user, `Buyurtma ${order.code}: ${orderLabels[status]}`, venueId);
        return true;
      }
      case "staff.table-status": {
        const status = str(body.status) as TableStatus;
        demand(Object.hasOwn(tableLabels, status), "Stol holatini tanlang.");
        const [table] = await tx.update(diningTables).set({ status }).where(and(eq(diningTables.id, key), eq(diningTables.venueId, venueId))).returning();
        demand(table, "Stol topilmadi.", 404);
        await auditAction(tx, user, `Stol #${table.number}: ${tableLabels[status]}`, venueId);
        return true;
      }
      case "staff.walk-in": {
        const [table] = await tx.select().from(diningTables).where(and(eq(diningTables.id, key), eq(diningTables.venueId, venueId))).for("update");
        demand(table, "Stol topilmadi.", 404);
        const party = int(body.party, 1, table.seats, "Mehmonlar soni");
        const hall = (await tx.select().from(halls).where(eq(halls.id, table.hallId)))[0];
        demand(table.status === "free" && !(await tableHasConflict(tx, table.id, new Date())), "Bu stol hozir band.", 409);
        await addReservation(tx, { table, hallName: hall.name, hallI18n: hall.i18n, name: str(body.name, 100) || "Bronsiz mehmon", phone: body.phone ? validPhone(str(body.phone)) : "", party, startsAt: nowISO(), status: "seated" });
        await tx.update(diningTables).set({ status: "occupied" }).where(and(eq(diningTables.id, key), eq(diningTables.venueId, venueId)));
        await auditAction(tx, user, `Stol #${table.number}: bronsiz mehmon o‘tqazildi`, venueId);
        return true;
      }
      case "staff.availability": {
        const available = body.available === true;
        const [dish] = await tx.update(dishes).set({ available }).where(and(eq(dishes.id, key), eq(dishes.venueId, venueId))).returning();
        demand(dish, "Taom topilmadi.", 404);
        await auditAction(tx, user, `${dish.name}: ${available ? "sotuvda" : "stop-listga kiritildi"}`, venueId);
        return true;
      }
      case "staff.guest": {
        const [guest] = await tx.select({ id: accounts.id, name: accounts.name }).from(accounts).where(and(eq(accounts.id, key), eq(accounts.role, "guest")));
        const [[book], [order], [record]] = await Promise.all([
          tx.select({ id: reservations.id }).from(reservations).where(and(eq(reservations.userId, key), eq(reservations.venueId, venueId))).limit(1),
          tx.select({ id: orders.id }).from(orders).where(and(eq(orders.userId, key), eq(orders.venueId, venueId))).limit(1),
          tx.select({ id: guestVenues.userId }).from(guestVenues).where(and(eq(guestVenues.userId, key), eq(guestVenues.venueId, venueId))).limit(1),
        ]);
        demand(guest && (book || order || record), "Mehmon topilmadi.", 404);
        const fields = { notes: str(body.notes, 1000), blocked: body.blocked === true };
        await tx.insert(guestVenues).values({ userId: key, venueId, ...fields }).onConflictDoUpdate({ target: [guestVenues.venueId, guestVenues.userId], set: fields });
        await auditAction(tx, user, `Mehmon yozuvi yangilandi: ${guest.name}`, venueId);
        return true;
      }
      case "staff.reply": {
        const reply = required(body.reply, "Javob", 1000);
        const [review] = await tx.update(reviews).set({ reply }).where(and(eq(reviews.id, key), eq(reviews.venueId, venueId))).returning();
        demand(review, "Sharh topilmadi.", 404);
        if (review.reservationId) {
          const [booking] = await tx.select({ userId: reservations.userId }).from(reservations).where(eq(reservations.id, review.reservationId));
          if (booking?.userId) await notify(tx, "system", "Sharhingizga javob berildi", reply, { userId: booking.userId, venueId });
        }
        await auditAction(tx, user, `Sharhga javob berildi: ${review.name}`, venueId);
        return true;
      }
      default: demand(false, "Amal topilmadi.", 404);
    }
  });
}

export async function deactivateSessions(userId: string) { await db.delete(sessions).where(eq(sessions.userId, userId)); }
