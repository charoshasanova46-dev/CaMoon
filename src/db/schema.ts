import { boolean, index, integer, jsonb, pgTable, primaryKey, text, uniqueIndex } from "drizzle-orm/pg-core";
import type { AlertKind, BookingStatus, OrderItem, OrderStatus, OrderType, Role, TableStatus } from "@/lib/domain";

import type { EntryTranslation } from "@/lib/locale";
import { DEFAULT_VENUE, type VenueId } from "@/lib/venues";

const venue = () => text("venue_id").$type<VenueId>().notNull().default(DEFAULT_VENUE);
const localText = () => jsonb("i18n").$type<EntryTranslation>();

export const accounts = pgTable("safar_accounts", {
  id: text().primaryKey(), venueId: text("venue_id").$type<VenueId>(), name: text().notNull(), email: text().notNull().unique(), phone: text().notNull(), password: text().notNull(),
  role: text().$type<Role>().notNull().default("guest"), active: boolean().notNull().default(true), blocked: boolean().notNull().default(false),
  notes: text().notNull().default(""), points: integer().notNull().default(0), createdAt: text("created_at").notNull(),
});
export const sessions = pgTable("safar_sessions", {
  id: text().primaryKey(), userId: text("user_id").notNull().references(() => accounts.id, { onDelete: "cascade" }), expiresAt: text("expires_at").notNull(),
}, (t) => [index("safar_session_user_idx").on(t.userId)]);
export const categories = pgTable("safar_categories", { id: text().primaryKey(), venueId: venue(), i18n: localText(), name: text().notNull(), position: integer().notNull() });
export const dishes = pgTable("safar_dishes", {
  id: text().primaryKey(), venueId: venue(), i18n: localText(), categoryId: text("category_id").notNull().references(() => categories.id), name: text().notNull(), description: text().notNull(),
  price: integer().notNull(), weight: text().notNull(), minutes: integer().notNull(), image: text().notNull(),
  tags: jsonb().$type<string[]>().notNull(), available: boolean().notNull().default(true), featured: boolean().notNull().default(false), position: integer().notNull().default(0),
}, (t) => [index("safar_dishes_category_idx").on(t.categoryId)]);
export const halls = pgTable("safar_halls", { id: text().primaryKey(), venueId: venue(), i18n: localText(), name: text().notNull(), description: text().notNull(), image: text().notNull(), position: integer().notNull() });
export const diningTables = pgTable("safar_tables", {
  id: text().primaryKey(), venueId: venue(), hallId: text("hall_id").notNull().references(() => halls.id), number: integer().notNull(), seats: integer().notNull(),
  x: integer().notNull(), y: integer().notNull(), shape: text().$type<"round" | "square">().notNull(), status: text().$type<TableStatus>().notNull().default("free"),
}, (t) => [index("safar_tables_hall_idx").on(t.hallId), uniqueIndex("camoon_venue_table_number_idx").on(t.venueId, t.number)]);
export const reservations = pgTable("safar_reservations", {
  id: text().primaryKey(), venueId: venue(), code: text().notNull().unique(), userId: text("user_id").references(() => accounts.id, { onDelete: "set null" }), tableId: text("table_id").references(() => diningTables.id, { onDelete: "set null" }),
  hallName: text("hall_name").notNull(), hallI18n: jsonb("hall_i18n").$type<EntryTranslation>(), tableNumber: integer("table_number"), name: text().notNull(), phone: text().notNull(), party: integer().notNull(), startsAt: text("starts_at").notNull(),
  notes: text().notNull().default(""), reason: text().notNull().default(""), status: text().$type<BookingStatus>().notNull().default("pending"), createdAt: text("created_at").notNull(),
}, (t) => [index("safar_book_table_time_idx").on(t.tableId, t.startsAt), index("safar_book_user_idx").on(t.userId)]);
export const orders = pgTable("safar_orders", {
  id: text().primaryKey(), venueId: venue(), code: text().notNull().unique(), userId: text("user_id").references(() => accounts.id, { onDelete: "set null" }), tableNumber: integer("table_number"),
  type: text().$type<OrderType>().notNull(), status: text().$type<OrderStatus>().notNull().default("new"), items: jsonb().$type<OrderItem[]>().notNull(),
  subtotal: integer().notNull(), discount: integer().notNull().default(0), total: integer().notNull(), payment: text().notNull(), address: text().notNull().default(""), createdAt: text("created_at").notNull(),
}, (t) => [index("safar_order_user_idx").on(t.userId)]);
export const favorites = pgTable("safar_favorites", {
  userId: text("user_id").notNull().references(() => accounts.id, { onDelete: "cascade" }), dishId: text("dish_id").notNull().references(() => dishes.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.userId, t.dishId] })]);
export const bonuses = pgTable("safar_bonuses", {
  id: text().primaryKey(), userId: text("user_id").notNull().references(() => accounts.id, { onDelete: "cascade" }),
  amount: integer().notNull(), description: text().notNull(), createdAt: text("created_at").notNull(),
}, (t) => [index("safar_bonus_user_idx").on(t.userId)]);
export const reviews = pgTable("safar_reviews", {
  id: text().primaryKey(), venueId: venue(), reservationId: text("reservation_id").unique().references(() => reservations.id, { onDelete: "set null" }), name: text().notNull(), rating: integer().notNull(),
  text: text().notNull(), reply: text().notNull().default(""), visitAt: text("visit_at").notNull(), createdAt: text("created_at").notNull(),
});
export const alerts = pgTable("safar_alerts", {
  id: text().primaryKey(), venueId: venue(), userId: text("user_id").references(() => accounts.id, { onDelete: "cascade" }), audience: text().$type<"staff" | "guest">().notNull(),
  kind: text().$type<AlertKind>().notNull(), title: text().notNull(), text: text().notNull(), tableNumber: integer("table_number"), createdAt: text("created_at").notNull(),
}, (t) => [index("safar_alert_audience_idx").on(t.audience, t.createdAt)]);
export const alertReads = pgTable("safar_alert_reads", {
  alertId: text("alert_id").notNull().references(() => alerts.id, { onDelete: "cascade" }), userId: text("user_id").notNull().references(() => accounts.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.alertId, t.userId] })]);
export const activity = pgTable("safar_activity", { id: text().primaryKey(), venueId: venue(), operator: text().notNull(), action: text().notNull(), createdAt: text("created_at").notNull() });
export const guestVenues = pgTable("camoon_guest_venues", {
  venueId: venue(), userId: text("user_id").notNull().references(() => accounts.id, { onDelete: "cascade" }),
  notes: text().notNull().default(""), blocked: boolean().notNull().default(false),
}, (t) => [primaryKey({ columns: [t.venueId, t.userId] })]);
export const restaurantSettings = pgTable("safar_settings", {
  id: text().primaryKey(), opens: text().notNull(), closes: text().notNull(), interval: integer().notNull(), cancellationHours: integer("cancellation_hours").notNull(),
  depositThreshold: integer("deposit_threshold").notNull(), bonusPercent: integer("bonus_percent").notNull(), demo: boolean().notNull().default(false),
  lastReservation: text("last_reservation").notNull(), lastOrder: text("last_order").notNull(),
});
