import "server-only";
import { and, eq, gt, inArray, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import { isDemoAccount } from "@/lib/demo";
import { accounts, categories, diningTables, dishes, halls, reservations, restaurantSettings, sessions } from "@/db/schema";
import { clockMinutes, FALLBACK_IMAGE, type Account } from "@/lib/domain";
import type { EntryTranslation } from "@/lib/locale";
import type { VenueId } from "@/lib/venues";
import { activeBooking, auditAction, demand, demoAccessEnabled, id, needAdmin, nowISO, passwordHash, resetDemo, venueSettingKey, validPhone } from "./core";
import { dict, int, required, str, validEmail, validPassword, type Body } from "./actions";

function safeImage(value: unknown) {
  const image = str(value, 600);
  if (!image) return FALLBACK_IMAGE;
  if (/^\/images\/[\w.-]+$/i.test(image)) return image;
  let url: URL | undefined;
  try { url = new URL(image); } catch { /* invalid URL */ }
  demand(url && ["http:", "https:"].includes(url.protocol) && !url.username && !url.password, "Rasm manzili https:// bilan boshlanishi kerak.");
  return url.href;
}
function translatedFields(body: Body, descriptions = false): { i18n?: EntryTranslation } {
  if (!["nameEn", "nameRu", "descriptionEn", "descriptionRu"].some((field) => Object.hasOwn(body, field))) return {};
  const translated: EntryTranslation = {};
  for (const [locale, suffix] of [["en", "En"], ["ru", "Ru"]] as const) {
    const name = str(body[`name${suffix}`], 100);
    const description = descriptions ? str(body[`description${suffix}`], 700) : "";
    if (name || description) translated[locale] = { ...(name && { name }), ...(description && { description }) };
  }
  return { i18n: translated };
}
export async function adminAction(action: string, body: Body, actor: Account | null, venueId: VenueId) {
  const user = needAdmin(actor);
  const key = str(body.id, 80);
  if (action === "admin.reset") { await resetDemo(user); return true; }
  return db.transaction(async (tx) => {
    switch (action) {
      case "admin.settings": {
        const opens = str(body.opens, 5), closes = str(body.closes, 5);
        demand([opens, closes].every((time) => /^([01]\d|2[0-3]):[0-5]\d$/.test(time)) && clockMinutes(closes) > clockMinutes(opens), "Ochilish va yopilish vaqtlarini tekshiring.");
        const interval = int(body.interval, 15, 120, "Vaqt qadami");
        demand(clockMinutes(closes) - clockMinutes(opens) >= interval, "Ish vaqti bron qadamidan kam bo‘lmasligi kerak.");
        const [old] = await tx.select().from(restaurantSettings).where(eq(restaurantSettings.id, venueSettingKey(venueId))).for("update");
        const demo = typeof body.demo === "boolean" ? body.demo : old?.demo ?? false;
        await tx.update(restaurantSettings).set({ opens, closes, interval, cancellationHours: int(body.cancellationHours, 0, 168, "Bekor qilish muddati"), depositThreshold: int(body.depositThreshold, 1, 24, "Depozit chegarasi"), bonusPercent: int(body.bonusPercent, 0, 100, "Bonus foizi"), demo, ...(demo && !old?.demo ? { lastReservation: nowISO(), lastOrder: nowISO() } : {}) }).where(eq(restaurantSettings.id, venueSettingKey(venueId)));
        await auditAction(tx, user, `Sozlamalar saqlandi${old?.demo !== demo ? ` · Demo rejimi ${demo ? "yoqildi" : "o‘chirildi"}` : ""}`, venueId);
        return true;
      }
      case "admin.demo": {
        const demo = body.demo === true;
        const [old] = await tx.select().from(restaurantSettings).where(eq(restaurantSettings.id, venueSettingKey(venueId))).for("update");
        if (old?.demo !== demo) {
          const stamp = nowISO();
          await tx.update(restaurantSettings).set({ demo, ...(demo ? { lastReservation: stamp, lastOrder: stamp } : {}) }).where(eq(restaurantSettings.id, venueSettingKey(venueId)));
          await auditAction(tx, user, `Demo rejimi ${demo ? "yoqildi" : "o‘chirildi"}`, venueId);
        }
        return true;
      }
      case "admin.category.save": {
        const name = required(body.name, "Kategoriya nomi", 80);
        const position = int(body.position ?? 0, 0, 999, "Tartib");
        if (key) {
          const [result] = await tx.update(categories).set({ name, position, ...translatedFields(body) }).where(and(eq(categories.id, key), eq(categories.venueId, venueId))).returning();
          demand(result, "Kategoriya topilmadi.", 404);
        } else await tx.insert(categories).values({ id: id(), venueId, name, position, ...translatedFields(body) });
        await auditAction(tx, user, `Kategoriya ${key ? "yangilandi" : "qo‘shildi"}: ${name}`, venueId);
        return true;
      }
      case "admin.category.delete": {
        const [category] = await tx.select().from(categories).where(and(eq(categories.id, key), eq(categories.venueId, venueId))).for("update");
        demand(category, "Kategoriya topilmadi.", 404);
        await tx.delete(dishes).where(eq(dishes.categoryId, key));
        await tx.delete(categories).where(and(eq(categories.id, key), eq(categories.venueId, venueId)));
        await auditAction(tx, user, `Kategoriya o‘chirildi: ${category.name}`, venueId);
        return true;
      }
      case "admin.dish.save": {
        const categoryId = required(body.categoryId, "Kategoriya", 80);
        const [category] = await tx.select().from(categories).where(and(eq(categories.id, categoryId), eq(categories.venueId, venueId)));
        demand(category, "Kategoriya topilmadi.", 404);
        const origin = Array.isArray(body.tags) ? body.tags.map((tag) => str(tag, 35)) : str(body.tags, 230).split(",").map((tag) => tag.trim().slice(0, 35));
        const data = { categoryId, ...translatedFields(body, true), name: required(body.name, "Taom nomi", 100), description: str(body.description, 700), price: int(body.price, 0, 30_000_000, "Narx"), weight: required(body.weight, "Porsiya", 40), minutes: int(body.minutes, 1, 180, "Tayyorlanish vaqti"), image: safeImage(body.image), tags: origin.filter(Boolean).slice(0, 6), available: body.available === true, featured: body.featured === true };
        if (key) {
          const [result] = await tx.update(dishes).set(data).where(and(eq(dishes.id, key), eq(dishes.venueId, venueId))).returning();
          demand(result, "Taom topilmadi.", 404);
        } else await tx.insert(dishes).values({ id: id(), venueId, position: 100, ...data });
        await auditAction(tx, user, `Taom ${key ? "yangilandi" : "qo‘shildi"}: ${data.name}`, venueId);
        return true;
      }
      case "admin.dish.delete": {
        const [dish] = await tx.delete(dishes).where(and(eq(dishes.id, key), eq(dishes.venueId, venueId))).returning();
        demand(dish, "Taom topilmadi.", 404);
        await auditAction(tx, user, `Taom o‘chirildi: ${dish.name}`, venueId);
        return true;
      }
      case "admin.hall.save": {
        const data = { ...translatedFields(body, true), name: required(body.name, "Zal nomi", 80), description: str(body.description, 500), image: safeImage(body.image), position: int(body.position ?? 0, 0, 999, "Tartib") };
        if (key) {
          const [hall] = await tx.update(halls).set(data).where(and(eq(halls.id, key), eq(halls.venueId, venueId))).returning();
          demand(hall, "Zal topilmadi.", 404);
        } else await tx.insert(halls).values({ id: id(), venueId, ...data });
        await auditAction(tx, user, `Zal ${key ? "yangilandi" : "qo‘shildi"}: ${data.name}`, venueId);
        return true;
      }
      case "admin.hall.delete":
      case "admin.table.delete": {
        const isHall = action === "admin.hall.delete";
        const tables = await tx.select().from(diningTables).where(and(eq(diningTables.venueId, venueId), isHall ? eq(diningTables.hallId, key) : eq(diningTables.id, key))).for("update");
        if (!isHall) demand(tables.length, "Stol topilmadi.", 404);
        if (tables.length) {
          const [booking] = await tx.select({ id: reservations.id }).from(reservations).where(and(inArray(reservations.tableId, tables.map((table) => table.id)), inArray(reservations.status, activeBooking), or(eq(reservations.status, "seated"), gt(reservations.startsAt, nowISO())))).limit(1);
          demand(!booking, "Faol bron bor. Avval bronni yakunlang yoki bekor qiling.", 409);
          await tx.delete(diningTables).where(inArray(diningTables.id, tables.map((table) => table.id)));
        }
        if (isHall) {
          const [hall] = await tx.delete(halls).where(and(eq(halls.id, key), eq(halls.venueId, venueId))).returning();
          demand(hall, "Zal topilmadi.", 404);
          await auditAction(tx, user, `Zal o‘chirildi: ${hall.name}`, venueId);
        } else await auditAction(tx, user, `Stol #${tables[0].number} o‘chirildi`, venueId);
        return true;
      }
      case "admin.table.save": {
        const hallId = required(body.hallId, "Zal", 80);
        const [hall] = await tx.select().from(halls).where(and(eq(halls.id, hallId), eq(halls.venueId, venueId)));
        demand(hall, "Zal topilmadi.", 404);
        const data = { hallId, number: int(body.number, 1, 999, "Stol raqami"), seats: int(body.seats, 1, 24, "O‘rinlar"), shape: body.shape === "square" ? "square" as const : "round" as const };
        if (key) {
          const [table] = await tx.update(diningTables).set(data).where(and(eq(diningTables.id, key), eq(diningTables.venueId, venueId))).returning();
          demand(table, "Stol topilmadi.", 404);
        } else await tx.insert(diningTables).values({ id: id(), venueId, ...data, x: int(body.x ?? 50, 10, 90, "X koordinata"), y: int(body.y ?? 50, 12, 85, "Y koordinata"), status: "free" });
        await auditAction(tx, user, `Stol #${data.number} ${key ? "yangilandi" : "qo‘shildi"}`, venueId);
        return true;
      }
      case "admin.layout": {
        demand(Array.isArray(body.tables) && body.tables.length > 0 && body.tables.length <= 100, "Saqlash uchun stollar topilmadi.");
        const hallId = required(body.hallId, "Zal", 80);
        for (const value of body.tables) {
          const table = dict(value);
          const [result] = await tx.update(diningTables).set({ x: int(table.x, 10, 90, "X koordinata"), y: int(table.y, 12, 85, "Y koordinata") }).where(and(eq(diningTables.id, str(table.id, 80)), eq(diningTables.hallId, hallId), eq(diningTables.venueId, venueId))).returning({ id: diningTables.id });
          demand(result, "Stol topilmadi.", 404);
        }
        const [hall] = await tx.select().from(halls).where(and(eq(halls.id, hallId), eq(halls.venueId, venueId)));
        await auditAction(tx, user, `Zal xaritasi saqlandi: ${hall?.name ?? ""}`, venueId);
        return true;
      }
      case "admin.staff.create": {
        const name = required(body.name, "Ism va familiya", 100);
        await tx.insert(accounts).values({ id: id(), venueId, name, email: validEmail(body.email), phone: validPhone(str(body.phone)), password: await passwordHash(validPassword(body.password)), role: "manager", createdAt: nowISO() });
        await auditAction(tx, user, `Menejer hisobi yaratildi: ${name}`, venueId);
        return true;
      }
      case "admin.staff.active": {
        const active = body.active === true;
        demand(active || !demoAccessEnabled() || !isDemoAccount(key), "Umumiy demo hisobini bloklab bo‘lmaydi.", 403);
        const [staff] = await tx.update(accounts).set({ active }).where(and(eq(accounts.id, key), eq(accounts.role, "manager"), or(eq(accounts.venueId, venueId), isNull(accounts.venueId)))).returning();
        demand(staff, "Menejer topilmadi.", 404);
        if (!active) await tx.delete(sessions).where(eq(sessions.userId, key));
        await auditAction(tx, user, `Menejer ${active ? "faollashtirildi" : "bloklandi"}: ${staff.name}`, venueId);
        return true;
      }
      default: demand(false, "Amal topilmadi.", 404);
    }
  });
}
