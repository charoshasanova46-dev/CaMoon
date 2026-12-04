import type { EntryTranslation, Locale } from "./locale";
import type { VenueId } from "./venues";

export type Role = "guest" | "manager" | "admin";
export type Account = { venueId: VenueId | null; id: string; name: string; email: string; phone: string; role: Role; active: boolean; blocked: boolean; notes: string; points: number; createdAt: string };
export type Guest = Omit<Account, "role"> & { visits: number; average: number };
export type Category = { i18n?: EntryTranslation | null; venueId: VenueId; id: string; name: string; position: number };
export type Dish = { i18n?: EntryTranslation | null; venueId: VenueId; id: string; categoryId: string; name: string; description: string; price: number; weight: string; minutes: number; image: string; tags: string[]; available: boolean; featured: boolean };
export type Hall = { i18n?: EntryTranslation | null; venueId: VenueId; id: string; name: string; description: string; image: string; position: number };
export type TableStatus = "free" | "reserved" | "occupied" | "cleaning";
export type DiningTable = { venueId: VenueId; id: string; hallId: string; number: number; seats: number; x: number; y: number; shape: "round" | "square"; status: TableStatus };
export type BookingStatus = "pending" | "confirmed" | "seated" | "completed" | "cancelled" | "rejected" | "no_show";
export type Booking = { venueId: VenueId; id: string; code: string; userId: string | null; tableId: string | null; hallName: string; hallI18n?: EntryTranslation | null; tableNumber: number | null; name: string; phone: string; party: number; startsAt: string; notes: string; reason: string; status: BookingStatus; createdAt: string };
export type OrderStatus = "new" | "cooking" | "ready" | "served";
export type OrderType = "dine_in" | "takeaway" | "delivery";
export type OrderItem = { i18n?: EntryTranslation | null; dishId: string; name: string; price: number; quantity: number };
export type Order = { venueId: VenueId; id: string; code: string; userId: string | null; tableNumber: number | null; type: OrderType; status: OrderStatus; items: OrderItem[]; subtotal: number; discount: number; total: number; payment: string; address: string; createdAt: string };
export type BonusEntry = { id: string; amount: number; description: string; createdAt: string };
export type Review = { venueId: VenueId; id: string; reservationId: string | null; name: string; rating: number; text: string; reply: string; visitAt: string; createdAt: string };
export type AlertKind = "booking" | "order" | "waiter" | "bill" | "system";
export type Alert = { venueId: VenueId; id: string; kind: AlertKind; title: string; text: string; createdAt: string; read: boolean };
export type Audit = { venueId: VenueId; id: string; operator: string; action: string; createdAt: string };
export type Settings = { opens: string; closes: string; interval: number; cancellationHours: number; depositThreshold: number; bonusPercent: number; demo: boolean };
export type PublicSettings = Omit<Settings, "demo">;
export type PublicData = { venueId: VenueId; profile: Account | null; categories: Category[]; dishes: Dish[]; halls: Hall[]; settings: PublicSettings; reviews: Review[]; favoriteIds: string[] };
export type CabinetData = { reservations: Booking[]; orders: Order[]; bonus: BonusEntry[]; reviewed: string[]; favoriteDishes: Dish[]; cancellation: Partial<Record<VenueId, number>> };
export type ManagerData = { venueId: VenueId; profile: Account; categories: Category[]; dishes: Dish[]; halls: Hall[]; tables: DiningTable[]; reservations: Booking[]; orders: Order[]; guests: Guest[]; reviews: Review[]; staff: Account[]; audit: Audit[]; settings: Settings };

export const bookingLabels: Record<BookingStatus, string> = { pending: "Kutilmoqda", confirmed: "Tasdiqlandi", seated: "O'tirdi", completed: "Yakunlandi", cancelled: "Bekor qilindi", rejected: "Rad etildi", no_show: "Kelmadi" };
export const orderLabels: Record<OrderStatus, string> = { new: "Yangi", cooking: "Tayyorlanmoqda", ready: "Tayyor", served: "Berildi" };
export const orderTypes: Record<OrderType, string> = { dine_in: "Restoranda", takeaway: "Olib ketish", delivery: "Yetkazib berish" };
export const tableLabels: Record<TableStatus, string> = { free: "Bo‘sh", reserved: "Band qilingan", occupied: "Mehmon o‘tirgan", cleaning: "Tozalanmoqda" };
export const roleLabels: Record<Role, string> = { admin: "Admin", manager: "Menejer", guest: "Mehmon" };
export const bookingMoves: Record<BookingStatus, BookingStatus[]> = { pending: ["confirmed", "rejected", "cancelled"], confirmed: ["seated", "no_show", "cancelled"], seated: ["completed"], completed: [], cancelled: [], rejected: [], no_show: [] };
export const orderStages: OrderStatus[] = ["new", "cooking", "ready", "served"];
export const sharedModules = { overview: "Bosh sahifa", reservations: "Bronlar", "hall-map": "Zal xaritasi", orders: "Buyurtmalar", "stop-list": "Stop-list", guests: "Mehmonlar", reviews: "Sharhlar" } as const;
export const adminModules = { "menu-management": "Menyu boshqaruvi", "halls-tables": "Zal va stollar", staff: "Xodimlar", settings: "Sozlamalar", analytics: "Analitika", "activity-logs": "Harakatlar tarixi" } as const;
export const modules = { ...sharedModules, ...adminModules };
export type Module = keyof typeof modules;
export const isAdminModule = (key: string) => Object.hasOwn(adminModules, key);

const tashkentDate = (value: Date | string) => new Date(new Date(value).getTime() + 5 * 3600_000);
const months = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
const weekdays = ["Yakshanba", "Dushanba", "Seshanba", "Chorshanba", "Payshanba", "Juma", "Shanba"];
export const whole = (value: number) => Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
export const money = (value: number, locale: Locale = "uz") => `${whole(value)} ${{ uz: "so'm", ru: "сум", en: "UZS" }[locale]}`;
export const localDay = (value: Date | string = new Date()) => tashkentDate(value).toISOString().slice(0, 10);
export const clock = (value: Date | string) => tashkentDate(value).toISOString().slice(11, 16);
export const shortDate = (value: Date | string, locale: Locale = "uz") => { if (locale !== "uz" && Number.isFinite(new Date(value).getTime())) return new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Tashkent" }).format(new Date(value)); const date = tashkentDate(value); return Number.isFinite(date.getTime()) ? `${date.getUTCDate()} ${months[date.getUTCMonth()]} ${date.getUTCFullYear()}` : "—"; };
export const longDate = (value: Date | string, locale: Locale = "uz") => { if (locale !== "uz" && Number.isFinite(new Date(value).getTime())) return new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Tashkent" }).format(new Date(value)); const date = tashkentDate(value); return Number.isFinite(date.getTime()) ? `${weekdays[date.getUTCDay()]}, ${date.getUTCDate()} ${months[date.getUTCMonth()]}` : "—"; };
export const atLocal = (date: string, time: string) => new Date(`${date}T${time}:00+05:00`);
export const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((word) => word.charAt(0).toUpperCase()).join("");
export const clockMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
export const asClock = (value: number) => `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
export function timeSlots(settings: PublicSettings, date: string, now = new Date()) {
  const all: string[] = [];
  for (let slot = clockMinutes(settings.opens); slot < clockMinutes(settings.closes) && all.length < 100; slot += Math.max(settings.interval, 15)) {
    const time = asClock(slot);
    if (atLocal(date, time).getTime() > now.getTime()) all.push(time);
  }
  return all;
}
export const phoneFormat = (value: string) => {
  const digits = value.replace(/\D/g, "");
  const hasCountryCode = digits.startsWith("998") && (value.trimStart().startsWith("+") || digits.length > 9 || /^998[ \-(]/.test(value.trimStart()));
  const local = (hasCountryCode ? digits.slice(3) : digits).slice(0, 9);
  return ["+998", local.slice(0, 2), local.slice(2, 5), local.slice(5, 7), local.slice(7, 9)].filter(Boolean).join(" ");
};
export const canCancel = (booking: Booking, settings: PublicSettings) => ["pending", "confirmed"].includes(booking.status) && new Date(booking.startsAt).getTime() - Date.now() >= settings.cancellationHours * 3600_000;
export const FALLBACK_IMAGE = "/images/main-hall.webp";
