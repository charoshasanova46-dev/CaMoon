import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { diningTables, dishes, halls, orders, restaurantSettings } from "@/db/schema";
import { atLocal, localDay, timeSlots } from "@/lib/domain";
import { venueIds } from "@/lib/venues";
import { addReservation, code, id, notify, venueSettingKey, tableHasConflict } from "./core";

const names = ["Nodira Abdullayeva", "Sardor Tursunov", "Mohira Yunusova", "Jasur Qodirov", "Zarina Ismoilova", "Bekzod Raximov", "Sevara Aliyeva", "Oybek Ahmedov", "Malika Hamidova", "Umid Sattorov"];
const random = (max: number) => Math.floor(Math.random() * max);
const choose = <T,>(list: T[]) => list[random(list.length)];
let ticking = false;
export async function runSimulation() {
  if (ticking) return;
  ticking = true;
  try {
    const active = await db.select({ id: restaurantSettings.id }).from(restaurantSettings).where(eq(restaurantSettings.demo, true));
    const enabled = new Set(active.map((row) => row.id));
    for (const venueId of venueIds) {
      const settingKey = venueSettingKey(venueId);
      if (!enabled.has(settingKey)) continue;
      await db.transaction(async (tx) => {
      const [peek] = await tx.select().from(restaurantSettings).where(eq(restaurantSettings.id, settingKey));
      const now = new Date();
      const due = (last: string, seconds: number) => now.getTime() - new Date(last).getTime() >= seconds * 1000;
      if (!peek?.demo || (!due(peek.lastReservation, 60) && !due(peek.lastOrder, 90))) return;
      const [settings] = await tx.select().from(restaurantSettings).where(eq(restaurantSettings.id, settingKey)).for("update");
      if (!settings?.demo) return;
      if (due(settings.lastReservation, 60)) {
        const tables = await tx.select({ table: diningTables, name: halls.name, i18n: halls.i18n }).from(diningTables).innerJoin(halls, eq(halls.id, diningTables.hallId)).where(eq(diningTables.venueId, venueId));
        const days = Array.from({ length: 14 }, (_, offset) => localDay(new Date(now.getTime() + offset * 86400_000)));
        let placed = false;
        for (const date of days) {
          if (placed || !tables.length) break;
          const slots = timeSlots(settings, date, new Date(now.getTime() + 900_000));
          for (let tryIndex = 0; slots.length && tryIndex < 12; tryIndex++) {
            const choice = choose(tables);
            const [locked] = await tx.select().from(diningTables).where(eq(diningTables.id, choice.table.id)).for("update");
            if (!locked) continue;
            const start = atLocal(date, choose(slots));
            if (locked.status !== "free" && start.getTime() - now.getTime() < 90 * 60_000) continue;
            if (await tableHasConflict(tx, locked.id, start)) continue;
            const pair = 1000 + random(9000);
            await addReservation(tx, { table: locked, hallName: choice.name, hallI18n: choice.i18n, name: choose(names), phone: `+998 90 ${100 + random(900)} ${String(pair).slice(0, 2)} ${String(pair).slice(2)}`, party: 1 + random(Math.min(locked.seats, 8)), startsAt: start.toISOString() });
            placed = true;
            break;
          }
        }
        await tx.update(restaurantSettings).set({ lastReservation: now.toISOString() }).where(eq(restaurantSettings.id, settingKey));
      }
      if (due(settings.lastOrder, 90)) {
        const available = await tx.select().from(dishes).where(and(eq(dishes.available, true), eq(dishes.venueId, venueId)));
        if (available.length) {
          const selected = [choose(available), choose(available)].filter((dish, i, list) => i === 0 || list[0].id !== dish.id);
          const items = selected.map((dish) => ({ dishId: dish.id, name: dish.name, i18n: dish.i18n, price: dish.price, quantity: 1 + random(3) }));
          const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
          const ref = code("BY");
          await tx.insert(orders).values({ id: id(), venueId, code: ref, type: choose(["dine_in", "takeaway", "delivery"] as const as unknown as ("dine_in" | "takeaway" | "delivery")[]), status: "new", items, subtotal: total, total, payment: choose(["Payme", "Click"]), createdAt: now.toISOString() });
          await notify(tx, "order", "Yangi buyurtma", `${ref} · ${items.length} xil taom`, { venueId });
        }
        await tx.update(restaurantSettings).set({ lastOrder: now.toISOString() }).where(eq(restaurantSettings.id, settingKey));
      }
      });
    }
  } catch (error) {
    const sqlError = error as { code?: string; cause?: { code?: string } };
    if ((sqlError.cause?.code ?? sqlError.code) !== "42P01") console.error("Demo rejimi:", error);
  } finally { ticking = false; }
}
const runtime = globalThis as typeof globalThis & { __camoonSimulation?: ReturnType<typeof setInterval> };
export function startSimulation() {
  if (runtime.__camoonSimulation) return;
  runtime.__camoonSimulation = setInterval(() => { void runSimulation(); }, 2000);
  runtime.__camoonSimulation.unref?.();
}
