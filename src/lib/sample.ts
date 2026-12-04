import { DEFAULT_VENUE } from "./venues";
import type { Category, DiningTable, Dish, Hall, PublicData, Review, Settings } from "./domain";

export const defaultSettings: Settings = { opens: "11:00", closes: "23:00", interval: 30, cancellationHours: 2, depositThreshold: 8, bonusPercent: 5, demo: false };
export const sampleCategories: Category[] = [
  { venueId: DEFAULT_VENUE, id: "main", name: "Asosiy taomlar", position: 1 },
  { venueId: DEFAULT_VENUE, id: "grill", name: "Gril", position: 2 },
  { venueId: DEFAULT_VENUE, id: "dough", name: "Xamirli taomlar", position: 3 },
  { venueId: DEFAULT_VENUE, id: "salad", name: "Salatlar", position: 4 },
];
export const sampleDishes: Dish[] = [
  { venueId: DEFAULT_VENUE, id: "palov", categoryId: "main", name: "Toshkentcha palov", description: "Devzira guruchi, sariq sabzi va yumshoq qo‘y go‘shti. An’anaviy qozonda pishiriladi.", price: 65000, weight: "350 g", minutes: 25, image: "/images/plov.webp", tags: ["Xit"], available: true, featured: true },
  { venueId: DEFAULT_VENUE, id: "shashlik", categoryId: "grill", name: "Qo‘y go‘shtli shashlik", description: "Ko‘mirda pishirilgan shirali qo‘y go‘shti, qizil piyoz va yangi ko‘katlar bilan.", price: 54000, weight: "250 g", minutes: 20, image: "/images/shashlik.webp", tags: [], available: true, featured: true },
  { venueId: DEFAULT_VENUE, id: "manti", categoryId: "dough", name: "Uy mantisi", description: "Qo‘lda tugilgan nozik xamir, go‘sht va piyozli masalliq. Qatiq bilan tortiladi.", price: 45000, weight: "5 dona", minutes: 30, image: "/images/manti.webp", tags: [], available: true, featured: true },
  { venueId: DEFAULT_VENUE, id: "lagmon", categoryId: "main", name: "Qovurma lag‘mon", description: "Qo‘lda cho‘zilgan ugra, qovurilgan mol go‘shti va mavsumiy sabzavotlar.", price: 58000, weight: "400 g", minutes: 25, image: "/images/lagmon.webp", tags: ["Oshpaz tavsiyasi"], available: true, featured: true },
  { venueId: DEFAULT_VENUE, id: "somsa", categoryId: "dough", name: "Tandir somsa", description: "Tandirda qizartirilgan qatlama xamir, qo‘y go‘shti va ziravorli piyoz.", price: 24000, weight: "2 dona", minutes: 15, image: "/images/somsa.webp", tags: [], available: true, featured: false },
  { venueId: DEFAULT_VENUE, id: "achchiq", categoryId: "salad", name: "Achchiq-chuchuk", description: "Serhosil pomidor, yupqa to‘g‘ralgan piyoz va rayhonli yengil salat.", price: 28000, weight: "200 g", minutes: 10, image: "/images/salad.webp", tags: ["Vegetarian"], available: true, featured: false },
];
export const sampleHalls: Hall[] = [
  { venueId: DEFAULT_VENUE, id: "main-hall", name: "Asosiy zal", description: "Oila davrasida suhbat va do‘stlar bilan kechki ovqat uchun keng, shinam zal.", image: "/images/main-hall.webp", position: 1 },
  { venueId: DEFAULT_VENUE, id: "vip", name: "VIP", description: "Alohida bayramlar va xotirjam uchrashuvlar uchun yopiq, xususiy xona.", image: "/images/vip.webp", position: 2 },
  { venueId: DEFAULT_VENUE, id: "terrace", name: "Terrasa", description: "Yashil o‘simliklar va mayin chiroqlar orasida ochiq havoda maroqli dam oling.", image: "/images/terrace.webp", position: 3 },
];
export const sampleTables: DiningTable[] = [
  ...([
    [1, 2, 22, 27, "round"], [2, 4, 48, 27, "square"], [3, 4, 75, 27, "round"],
    [4, 4, 22, 60, "square"], [5, 6, 48, 60, "round"], [6, 8, 75, 60, "square"],
  ] as const).map(([number, seats, x, y, shape]) => ({ venueId: DEFAULT_VENUE, id: `stol-${number}`, hallId: "main-hall", number, seats, x, y, shape, status: "free" as const })),
  ...([
    [7, 8, 28, 32, "square"], [8, 10, 66, 32, "square"], [9, 12, 48, 65, "square"],
  ] as const).map(([number, seats, x, y, shape]) => ({ venueId: DEFAULT_VENUE, id: `stol-${number}`, hallId: "vip", number, seats, x, y, shape, status: "free" as const })),
  ...([
    [10, 2, 25, 27, "round"], [11, 4, 53, 27, "round"], [12, 4, 76, 58, "round"], [13, 6, 35, 60, "square"],
  ] as const).map(([number, seats, x, y, shape]) => ({ venueId: DEFAULT_VENUE, id: `stol-${number}`, hallId: "terrace", number, seats, x, y, shape, status: "free" as const })),
];
export const sampleReviews: Review[] = [
  { venueId: DEFAULT_VENUE, id: "sample-review-1", reservationId: null, name: "Dilnoza Karimova", rating: 5, text: "Toshkentda yegan eng mazali palovimiz shu yerda ekan. Xizmat samimiy, zal esa juda shinam. Albatta yana kelamiz!", reply: "Iliq fikringiz uchun rahmat! Yana kutib qolamiz.", visitAt: "2025-03-15T13:00:00.000Z", createdAt: "2025-03-16T13:00:00.000Z" },
  { venueId: DEFAULT_VENUE, id: "sample-review-2", reservationId: null, name: "Aziz Rahmonov", rating: 5, text: "Tug‘ilgan kunni VIP zalda nishonladik. Taomlar vaqtida keldi, xodimlar har bir mayda detalga e’tibor berishdi.", reply: "", visitAt: "2025-03-10T13:00:00.000Z", createdAt: "2025-03-11T13:00:00.000Z" },
  { venueId: DEFAULT_VENUE, id: "sample-review-3", reservationId: null, name: "Madina Yusupova", rating: 5, text: "Terrasaning muhiti ajoyib. Manti va somsani tavsiya qilaman — uy ta’mini eslatdi!", reply: "", visitAt: "2025-03-08T13:00:00.000Z", createdAt: "2025-03-09T13:00:00.000Z" },
];
export const initialPublic: PublicData = { venueId: DEFAULT_VENUE, profile: null, categories: sampleCategories, dishes: sampleDishes, halls: sampleHalls, settings: defaultSettings, reviews: sampleReviews, favoriteIds: [] };
