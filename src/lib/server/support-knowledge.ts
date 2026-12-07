import "server-only";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { categories, dishes, halls, reviews } from "@/db/schema";
import { contactAddress, contactPhone } from "@/lib/contact";
import { venueSamples, venueSettings } from "@/lib/venue-samples";
import { venueKinds, venues, venueIds, type VenueId } from "@/lib/venues";
import { ensureSeeded, getSettings } from "./core";

export type KnowledgeDish = {
  id: string;
  venueId: VenueId;
  venueName: string;
  category: string;
  name: string;
  description: string;
  price: number;
  weight: string;
  minutes: number;
  tags: string[];
  available: boolean;
  featured: boolean;
};

export type KnowledgeVenue = {
  id: VenueId;
  name: string;
  kind: string;
  cuisine: string;
  description: string;
  story: string;
  area: string;
  opens: string;
  closes: string;
  phone: string;
  paths: { detail: string; menu: string; booking: string };
  categories: string[];
  dishes: KnowledgeDish[];
  halls: Array<{ name: string; description: string }>;
  settings: { cancellationHours: number; bonusPercent: number; depositThreshold: number; interval: number };
  reviews: Array<{ name: string; rating: number; text: string }>;
};

export type SiteKnowledge = {
  generatedAt: number;
  contact: { address: string; phone: string };
  venues: KnowledgeVenue[];
  dishes: KnowledgeDish[];
  digest: string;
};

const CACHE_MS = 45_000;
let cache: SiteKnowledge | null = null;
let loading: Promise<SiteKnowledge> | null = null;

export function foldText(value: string) {
  return value
    .toLowerCase()
    .replace(/[’‘ʻʼ`´]/g, "'")
    .replace(/'/g, "")
    .replace(/[^\p{L}\p{N}\s/+.-]+/gu, " ")
    .replace(/(.)\1+/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

export function moneyUz(value: number) {
  return `${new Intl.NumberFormat("uz-UZ").format(value)} so‘m`;
}

function siteGuide() {
  return `Camoon sayt bo‘yicha qo‘llanma:
- Bosh sahifa: /
- Joylar katalogi: /venues
- Joy tafsiloti: /venues/{id}
- Menyu: /menu?venue={id}
- Stol bron: /booking?venue={id}
- Demo/shaxsiy kirish: /auth (Mehmon, Ofitsiant, Oshpaz, Kassir, Menejer, Admin)
- Mehmon kabineti: /cabinet (buyurtmalar, bronlar, bonuslar)
- QR stol: /table/{raqam}?venue={id}
- Xodim paneli: /manager
- Payme/Click — sinov to‘lovi, haqiqiy pul yechilmaydi
- Til: UZ / RU / EN
- Umumiy aloqa: ${contactAddress} · ${contactPhone}`;
}

function toKnowledgeVenue(
  id: VenueId,
  cats: Array<{ id: string; name: string }>,
  menu: Array<{ id: string; categoryId: string; name: string; description: string; price: number; weight: string; minutes: number; tags: string[] | null; available: boolean; featured: boolean }>,
  roomList: Array<{ name: string; description: string }>,
  reviewList: Array<{ name: string; rating: number; text: string }>,
  settings: { opens: string; closes: string; cancellationHours: number; bonusPercent: number; depositThreshold: number; interval: number },
): KnowledgeVenue {
  const meta = venues.find((venue) => venue.id === id)!;
  const categoryName = new Map(cats.map((item) => [item.id, item.name]));
  const dishRows: KnowledgeDish[] = menu.map((dish) => ({
    id: dish.id,
    venueId: id,
    venueName: meta.name,
    category: categoryName.get(dish.categoryId) || "",
    name: dish.name,
    description: dish.description || "",
    price: dish.price,
    weight: dish.weight,
    minutes: dish.minutes,
    tags: dish.tags ?? [],
    available: dish.available,
    featured: dish.featured,
  }));

  return {
    id,
    name: meta.name,
    kind: venueKinds[meta.kind].uz,
    cuisine: meta.cuisine.uz,
    description: meta.description.uz,
    story: meta.story.uz,
    area: meta.area.uz,
    opens: settings.opens || meta.opens,
    closes: settings.closes || meta.closes,
    phone: meta.phone,
    paths: {
      detail: `/venues/${id}`,
      menu: `/menu?venue=${id}`,
      booking: `/booking?venue=${id}`,
    },
    categories: cats.map((item) => item.name),
    dishes: dishRows,
    halls: roomList.map((hall) => ({ name: hall.name, description: hall.description || "" })),
    settings: {
      cancellationHours: settings.cancellationHours,
      bonusPercent: settings.bonusPercent,
      depositThreshold: settings.depositThreshold,
      interval: settings.interval,
    },
    reviews: reviewList.map((item) => ({ name: item.name, rating: item.rating, text: item.text })),
  };
}

function loadVenueKnowledgeFromSamples(id: VenueId): KnowledgeVenue {
  const sample = venueSamples(id);
  const settings = venueSettings(id);
  return toKnowledgeVenue(id, sample.categories, sample.dishes, sample.halls, [], settings);
}

async function loadVenueKnowledge(id: VenueId): Promise<KnowledgeVenue> {
  const [cats, menu, roomList, reviewList, settings] = await Promise.all([
    db.select().from(categories).where(eq(categories.venueId, id)).orderBy(asc(categories.position), asc(categories.name)),
    db.select().from(dishes).where(eq(dishes.venueId, id)).orderBy(asc(dishes.position), asc(dishes.name)),
    db.select().from(halls).where(eq(halls.venueId, id)).orderBy(asc(halls.position), asc(halls.name)),
    db.select().from(reviews).where(eq(reviews.venueId, id)).orderBy(desc(reviews.createdAt)).limit(4),
    getSettings(id),
  ]);
  return toKnowledgeVenue(id, cats, menu, roomList, reviewList, settings);
}

function buildDigest(knowledgeVenues: KnowledgeVenue[]): string {
  const blocks = knowledgeVenues.map((venue) => {
    const dishes = venue.dishes
      .map((dish) => `  • ${dish.name} — ${moneyUz(dish.price)}, ${dish.weight}, ~${dish.minutes} daq.${dish.available ? "" : " (tugagan)"}${dish.tags.length ? ` [${dish.tags.join(", ")}]` : ""}${dish.description ? `: ${dish.description}` : ""}`)
      .join("\n");
    const halls = venue.halls.map((hall) => `  • ${hall.name}${hall.description ? ` — ${hall.description}` : ""}`).join("\n");
    const reviewLines = venue.reviews.map((item) => `  • ${item.name} (${item.rating}/5): ${item.text}`).join("\n");
    return [
      `## ${venue.name} (${venue.id})`,
      `Tur: ${venue.kind} · Oshxona: ${venue.cuisine}`,
      `Tavsif: ${venue.description}`,
      `Hikoya: ${venue.story}`,
      `Hudud: ${venue.area}`,
      `Ish vaqti: ${venue.opens}–${venue.closes}`,
      `Telefon: ${venue.phone}`,
      `Sahifalar: ${venue.paths.detail} | menyu ${venue.paths.menu} | bron ${venue.paths.booking}`,
      `Sozlamalar: bron oralig‘i ${venue.settings.interval} daq, bekor qilish ${venue.settings.cancellationHours} soat oldin, bonus ${venue.settings.bonusPercent}%, depozit chegarasi ${venue.settings.depositThreshold} mehmon`,
      `Kategoriyalar: ${venue.categories.join(", ") || "—"}`,
      `Menyu:\n${dishes || "  (bo‘sh)"}`,
      `Zallar:\n${halls || "  (bo‘sh)"}`,
      reviewLines ? `Sharhlar:\n${reviewLines}` : "",
    ].filter(Boolean).join("\n");
  });

  return `${siteGuide()}\n\n# Joylar va menyular (saytdagi joriy ma’lumot)\n\n${blocks.join("\n\n")}`;
}

function buildKnowledgeFromSamples(): SiteKnowledge {
  const knowledgeVenues = venueIds.map((id) => loadVenueKnowledgeFromSamples(id));
  return {
    generatedAt: Date.now(),
    contact: { address: contactAddress, phone: contactPhone },
    venues: knowledgeVenues,
    dishes: knowledgeVenues.flatMap((venue) => venue.dishes),
    digest: buildDigest(knowledgeVenues),
  };
}

async function buildKnowledge(): Promise<SiteKnowledge> {
  try {
    await ensureSeeded();
    const knowledgeVenues = [];
    for (const id of venueIds) knowledgeVenues.push(await loadVenueKnowledge(id));
    return {
      generatedAt: Date.now(),
      contact: { address: contactAddress, phone: contactPhone },
      venues: knowledgeVenues,
      dishes: knowledgeVenues.flatMap((venue) => venue.dishes),
      digest: buildDigest(knowledgeVenues),
    };
  } catch (error) {
    console.error("Camoon support knowledge DB unavailable, using seeded catalog:", error);
    return buildKnowledgeFromSamples();
  }
}

export async function getSiteKnowledge(force = false): Promise<SiteKnowledge> {
  if (!force && cache && Date.now() - cache.generatedAt < CACHE_MS) return cache;
  if (!force && loading) return loading;
  loading = buildKnowledge()
    .then((knowledge) => {
      cache = knowledge;
      return knowledge;
    })
    .finally(() => { loading = null; });
  return loading;
}

export function findVenuesInText(knowledge: SiteKnowledge, text: string) {
  const folded = foldText(text);
  return knowledge.venues.filter((venue) => folded.includes(foldText(venue.id)) || folded.includes(foldText(venue.name)));
}

export function findDishesInText(knowledge: SiteKnowledge, text: string) {
  const folded = foldText(text);
  const scored = knowledge.dishes
    .map((dish) => {
      const name = foldText(dish.name);
      const tokens = name.split(" ").filter((part) => part.length > 2);
      let score = 0;
      if (folded.includes(name)) score += 10;
      for (const token of tokens) if (folded.includes(token)) score += 2;
      if (folded.includes(foldText(dish.venueName))) score += 1;
      return { dish, score };
    })
    .filter((item) => item.score >= 2)
    .sort((a, b) => b.score - a.score);
  return scored.map((item) => item.dish);
}

export function relevantKnowledgeSnippet(knowledge: SiteKnowledge, question: string, limit = 3500) {
  const folded = foldText(question);
  const matchedVenues = findVenuesInText(knowledge, question);
  const matchedDishes = findDishesInText(knowledge, question);
  const venueIdsNeeded = new Set<VenueId>([
    ...matchedVenues.map((venue) => venue.id),
    ...matchedDishes.map((dish) => dish.venueId),
  ]);

  const parts: string[] = [siteGuide(), `Umumiy aloqa: ${knowledge.contact.address} · ${knowledge.contact.phone}`];

  const targetVenues = venueIdsNeeded.size
    ? knowledge.venues.filter((venue) => venueIdsNeeded.has(venue.id))
    : knowledge.venues;

  for (const venue of targetVenues) {
    const dishLines = (matchedDishes.length
      ? venue.dishes.filter((dish) => matchedDishes.some((item) => item.id === dish.id))
      : venue.dishes.filter((dish) => dish.featured || folded.includes(foldText(dish.name)))
    );
    const lines = dishLines.length ? dishLines : venue.dishes.slice(0, 6);
    parts.push([
      `${venue.name} (${venue.id}): ${venue.description}`,
      `Hudud ${venue.area}, ${venue.opens}–${venue.closes}, tel ${venue.phone}`,
      `Menyu ${venue.paths.menu}; bron ${venue.paths.booking}`,
      `Taomlar: ${lines.map((dish) => `${dish.name} ${moneyUz(dish.price)}`).join("; ")}`,
      `Zallar: ${venue.halls.map((hall) => hall.name).join(", ")}`,
    ].join("\n"));
  }

  let snippet = parts.join("\n\n");
  if (snippet.length > limit) snippet = `${snippet.slice(0, limit)}…`;
  return snippet;
}
