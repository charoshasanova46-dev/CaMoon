import "server-only";
import type { Locale } from "@/lib/locale";
import {
  findDishesInText,
  findVenuesInText,
  foldText,
  getSiteKnowledge,
  moneyUz,
  relevantKnowledgeSnippet,
  type KnowledgeDish,
  type KnowledgeVenue,
  type SiteKnowledge,
} from "./support-knowledge";

export type SupportMessage = { role: "user" | "assistant"; content: string };

function localeHint(locale: Locale) {
  if (locale === "ru") return "Отвечай только на русском.";
  if (locale === "en") return "Reply only in English.";
  return "Faqat o‘zbekcha (lotin) javob ber.";
}

function normalize(text: string) {
  return text
    .toLowerCase()
    .replace(/[’‘ʻʼ`´]/g, "'")
    .replace(/[^\p{L}\p{N}\s/?.+-]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function fold(text: string) {
  return foldText(text);
}

function has(text: string, ...words: string[]) {
  const folded = fold(text);
  return words.some((word) => folded.includes(fold(word)));
}

function replyFor(locale: Locale, uz: string, ru: string, en: string) {
  return locale === "ru" ? ru : locale === "en" ? en : uz;
}

function looksLikeVenuesPath(text: string) {
  return /\/?v[eia]?n?u?e?s?\b/.test(fold(text)) || has(text, "venues", "vemues", "venus", "venyues", "katalog");
}

function knowledgeContext(knowledge: SiteKnowledge, question: string) {
  const focused = relevantKnowledgeSnippet(knowledge, question, 5500);
  const digest = knowledge.digest.length > 9000
    ? `${knowledge.digest.slice(0, 9000)}…`
    : knowledge.digest;
  // Prefer focused snippet, then append broader digest for smarter multi-hop answers.
  if (focused.length >= digest.length * 0.7) return focused;
  return `${focused}\n\n---\nQo‘shimcha to‘liq katalog:\n${digest}`;
}

function systemPrompt(knowledge: SiteKnowledge, question: string) {
  const context = knowledgeContext(knowledge, question);
  return `Siz Camoon’ning aqlli qo‘llab-quvvatlash AI agentisiz.
Camoon — Toshkentdagi restoran/kafe platformasi: menyu, stol bron, buyurtma, demo rollar, mehmon kabineti.

Maqsad: foydalanuvchiga aniq, foydali va tabiiy javob berish. Savolni tushunib, kerak bo‘lsa qisqa yo‘l-yo‘riq bering.

Qat’iy qoidalar:
1) Faqat quyidagi SAYT MA’LUMOTLARIGA tayaning. O‘ylab topmang, taxminiy narx/telefon yozmang.
2) Narx, taom, zal, ish vaqti, telefon, bonus — faqat bazadagi qiymatlar.
3) Javob 2–8 jumla, do‘stona, amaliy. Kerakli URL ni ko‘rsating (/venues, /menu?venue=…, /booking?venue=…, /cabinet, /auth).
4) Foydalanuvchi tilida javob bering (uz / ru / en).
5) Shikoyatda avval uzr, keyin telefon va /cabinet.
6) Yo‘l xatolarini tuzating (/vemues → /venues).
7) Payme/Click — sinov to‘lovi, haqiqiy pul yechilmaydi.
8) Ma’lumot bo‘lmasa — ochiq ayting va qayerdan topishni ko‘rsating.

Sayt ma’lumotlari (joriy):
${context}

Statistika: ${knowledge.venues.length} joy, ${knowledge.dishes.length} taom.
Umumiy aloqa: ${knowledge.contact.address} · ${knowledge.contact.phone}`;
}

type LlmConfig = { key: string; endpoint: string; model: string; label: string };

/** True when a support LLM API key is present (does not call the provider). */
export function supportLlmConfigured() {
  return !!resolveLlmConfig();
}

function resolveLlmConfig(): LlmConfig | null {
  const groqKey = process.env.GROQ_API_KEY?.trim();
  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  const customBase = process.env.CAMOON_SUPPORT_BASE_URL?.trim()?.replace(/\/$/, "");
  const customModel = process.env.CAMOON_SUPPORT_MODEL?.trim();

  if (groqKey) {
    return {
      key: groqKey,
      endpoint: `${customBase || "https://api.groq.com/openai"}/v1/chat/completions`,
      // Free Groq developer plan: openai/gpt-oss-* (Llama 3.x ids are enterprise-only now).
      model: customModel || "openai/gpt-oss-20b",
      label: "groq",
    };
  }
  if (openAiKey) {
    return {
      key: openAiKey,
      endpoint: `${customBase || "https://api.openai.com"}/v1/chat/completions`,
      model: customModel || "gpt-4o-mini",
      label: "openai",
    };
  }
  return null;
}

function formatDishLine(locale: Locale, dish: KnowledgeDish) {
  const avail = dish.available
    ? ""
    : replyFor(locale, " (hozir tugagan)", " (сейчас нет)", " (currently unavailable)");
  const desc = dish.description ? ` — ${dish.description}` : "";
  return replyFor(
    locale,
    `${dish.name} · ${moneyUz(dish.price)} · ${dish.weight} · ~${dish.minutes} daq.${avail}${desc} (${dish.venueName}, ${dish.category || "menyu"})`,
    `${dish.name} · ${moneyUz(dish.price)} · ${dish.weight} · ~${dish.minutes} мин.${avail}${desc} (${dish.venueName}, ${dish.category || "меню"})`,
    `${dish.name} · ${moneyUz(dish.price)} · ${dish.weight} · ~${dish.minutes} min${avail}${desc} (${dish.venueName}, ${dish.category || "menu"})`,
  );
}

function dishAnswer(locale: Locale, dishes: KnowledgeDish[], venue?: KnowledgeVenue | null) {
  const top = dishes.slice(0, 5);
  const lines = top.map((dish) => formatDishLine(locale, dish)).join("\n");
  const more = dishes.length > 5
    ? replyFor(locale, `\nYana ${dishes.length - 5} ta o‘xshash taom bor.`, `\nЕщё ${dishes.length - 5} похожих блюд.`, `\n${dishes.length - 5} more matching dishes.`)
    : "";
  const link = venue
    ? replyFor(locale, `\nTo‘liq menyu: ${venue.paths.menu}`, `\nПолное меню: ${venue.paths.menu}`, `\nFull menu: ${venue.paths.menu}`)
    : replyFor(locale, "\nBoshqa taomlar: /venues → Menyu", "\nДругие блюда: /venues → Меню", "\nMore dishes: /venues → Menu");
  return `${lines}${more}${link}`;
}

function venueAnswer(locale: Locale, venue: KnowledgeVenue) {
  const halls = venue.halls.length
    ? replyFor(locale, `Zallar: ${venue.halls.map((hall) => hall.name).join(", ")}.`, `Залы: ${venue.halls.map((hall) => hall.name).join(", ")}.`, `Halls: ${venue.halls.map((hall) => hall.name).join(", ")}.`)
    : "";
  const featured = venue.dishes.filter((dish) => dish.featured).slice(0, 4);
  const featuredLine = featured.length
    ? replyFor(
      locale,
      `Mashhur: ${featured.map((dish) => `${dish.name} (${moneyUz(dish.price)})`).join("; ")}.`,
      `Популярное: ${featured.map((dish) => `${dish.name} (${moneyUz(dish.price)})`).join("; ")}.`,
      `Popular: ${featured.map((dish) => `${dish.name} (${moneyUz(dish.price)})`).join("; ")}.`,
    )
    : "";
  return replyFor(
    locale,
    `${venue.name} — ${venue.description} ${venue.area}da, ${venue.opens}–${venue.closes}. Tel: ${venue.phone}. ${halls} ${featuredLine} Sahifa: ${venue.paths.detail}; menyu ${venue.paths.menu}; bron ${venue.paths.booking}.`,
    `${venue.name} — ${venue.description} Район: ${venue.area}, ${venue.opens}–${venue.closes}. Тел: ${venue.phone}. ${halls} ${featuredLine} Страница: ${venue.paths.detail}; меню ${venue.paths.menu}; бронь ${venue.paths.booking}.`,
    `${venue.name} — ${venue.description} ${venue.area}, open ${venue.opens}–${venue.closes}. Phone: ${venue.phone}. ${halls} ${featuredLine} Page: ${venue.paths.detail}; menu ${venue.paths.menu}; booking ${venue.paths.booking}.`,
  ).replace(/\s+/g, " ").trim();
}

function contactReply(locale: Locale, venue: KnowledgeVenue | null, knowledge: SiteKnowledge) {
  if (venue) {
    return replyFor(
      locale,
      `${venue.name} bilan bog‘lanish: ${venue.phone}. Joylashuv: ${venue.area}. Tafsilot: ${venue.paths.detail}. Umumiy Camoon liniyasi: ${knowledge.contact.phone}.`,
      `Связь с ${venue.name}: ${venue.phone}. Район: ${venue.area}. Страница: ${venue.paths.detail}. Общая линия Camoon: ${knowledge.contact.phone}.`,
      `Contact ${venue.name} at ${venue.phone} (${venue.area}). Details: ${venue.paths.detail}. Camoon main line: ${knowledge.contact.phone}.`,
    );
  }
  const list = knowledge.venues.map((item) => `${item.name}: ${item.phone}`).join("; ");
  return replyFor(
    locale,
    `Restoran egasi/menejer: joy telefoni yoki umumiy raqam ${knowledge.contact.phone} (${knowledge.contact.address}). Joylar: ${list}. Kerakli joyni yozsangiz, aniq raqamni ajratib beraman.`,
    `Владелец/менеджер: телефон заведения или общий номер ${knowledge.contact.phone} (${knowledge.contact.address}). Места: ${list}. Напишите название — дам точный номер.`,
    `Owner/manager: venue phone or Camoon at ${knowledge.contact.phone} (${knowledge.contact.address}). Venues: ${list}. Name a venue for the exact number.`,
  );
}

function venueList(locale: Locale, knowledge: SiteKnowledge) {
  const lines = knowledge.venues
    .map((venue) => `${venue.name} (${venue.id}) — ${venue.area}, ${venue.opens}–${venue.closes}, ${venue.phone}`)
    .join(locale === "en" ? "; " : "; ");
  return replyFor(
    locale,
    `Camoon’da ${knowledge.venues.length} ta joy: ${lines}. Katalog: /venues — u yerdan menyu va bron ochiladi.`,
    `В Camoon ${knowledge.venues.length} заведений: ${lines}. Каталог: /venues — оттуда меню и бронь.`,
    `Camoon has ${knowledge.venues.length} venues: ${lines}. Open /venues for menus and booking.`,
  );
}

/** Built-in Camoon support agent grounded in live site knowledge. */
export function localSupportReply(message: string, locale: Locale, knowledge: SiteKnowledge): string {
  const text = normalize(message);
  const matchedVenues = findVenuesInText(knowledge, text);
  const venue = matchedVenues[0] ?? null;
  const matchedDishes = findDishesInText(knowledge, text);

  if (has(text, "salom", "assalom", "hello", "hi", "привет", "здравствуй") && text.split(" ").length <= 4) {
    return replyFor(
      locale,
      `Assalomu alaykum! Men Camoon AI yordamchisiman — saytdagi ${knowledge.venues.length} joy va ${knowledge.dishes.length} taom bo‘yicha javob beraman. Narx, menyu, bron yoki telefon so‘rang.`,
      `Здравствуйте! Я AI-помощник Camoon — знаю ${knowledge.venues.length} заведений и ${knowledge.dishes.length} блюд на сайте. Спросите цену, меню, бронь или телефон.`,
      `Hello! I’m Camoon’s AI helper with live data on ${knowledge.venues.length} venues and ${knowledge.dishes.length} dishes. Ask about prices, menus, booking, or phones.`,
    );
  }

  if (has(text, "rahmat", "tashakkur", "spasibo", "thank")) {
    return replyFor(
      locale,
      "Arzimaydi! Yana savolingiz bo‘lsa, shu yerda yozing.",
      "Пожалуйста! Если появятся ещё вопросы — пишите сюда.",
      "You’re welcome! Message me here anytime if you need more help.",
    );
  }

  // Exact dish / price questions from live menu
  if (
    matchedDishes.length
    && (
      has(text, "narx", "narxi", "price", "cost", "сколько", "цена", "qancha", "necha", "menyu", "taom", "dish", "блюд", "еда", "bor", "bormi", "mavjud")
      || matchedDishes[0] && fold(text).includes(fold(matchedDishes[0].name))
    )
  ) {
    return dishAnswer(locale, matchedDishes, venue ?? knowledge.venues.find((item) => item.id === matchedDishes[0]?.venueId) ?? null);
  }

  if (
    has(text, "ega", "egas", "egasi", "owner", "владел", "хоз", "menejer bilan", "manager bilan", "boglan", "boglansam", "boglanish", "aloqa", "telefon", "contact", "позвон", "связат", "call", "support", "yordamchi")
    || (has(text, "qanaqa", "qanday", "how") && has(text, "boglan", "boglansam", "aloqa", "telefon", "ega"))
  ) {
    return contactReply(locale, venue, knowledge);
  }

  if (
    has(text, "yomon", "sovuq", "buzil", "kechik", "noto'g'ri", "notogri", "shikoyat", "muammo", "problem", "complaint", "bad", "wrong", "cold", "late", "испорч", "жалоб", "плох", "опозда")
    || (has(text, "buyurtma", "buyutma", "order", "заказ") && has(text, "yomon", "ahvol", "keldi", "chiqmadi", "kelmadi", "xato"))
  ) {
    return replyFor(
      locale,
      `Kechirasiz, noqulaylik uchun uzr. Buyurtma holatini /cabinet da tekshiring (buyurtma kodi bilan). Muammoni tezroq hal qilish uchun joy telefoniga qo‘ng‘iroq qiling${venue ? ` — ${venue.name}: ${venue.phone}` : ` yoki umumiy raqam: ${knowledge.contact.phone}`}. Qaysi joy va buyurtma kodi ekanini yozsangiz, keyingi qadamni aniq aytaman.`,
      `Извините за неудобство. Проверьте заказ в /cabinet по коду. Для быстрого решения позвоните в заведение${venue ? ` — ${venue.name}: ${venue.phone}` : ` или на общий номер: ${knowledge.contact.phone}`}. Напишите заведение и код заказа — подскажу точный шаг.`,
      `Sorry about that. Check the order in /cabinet with your order code. For a faster fix, call the venue${venue ? ` — ${venue.name}: ${venue.phone}` : ` or Camoon at ${knowledge.contact.phone}`}. Share the venue and order code and I’ll guide the next step.`,
    );
  }

  // Lokatsiya / manzil — bron yo‘riqnomasidan OLDIN (aks holda "bron qilgandim" tushib ketadi)
  if (
    has(text, "lokats", "lokatsiya", "location", "где находится", "qayerda", "qayerda joylash", "joylashuv", "manzilini", "адрес", "where is", "map", "xarita")
    || (has(text, "manzil", "address") && !has(text, "yetkaz", "delivery", "доставк"))
    || (has(text, "bron") && has(text, "lokats", "manzil", "qayer", "yoq", "topol", "bilmay"))
  ) {
    if (venue) {
      return replyFor(
        locale,
        `Bron qilgan joyingiz: ${venue.name}. Joylashuv: ${venue.area}. Telefon: ${venue.phone}. Tafsilot va xarita uchun: ${venue.paths.detail}. Bron tafsilotini /cabinet dan ham ko‘ring.`,
        `Ваше заведение: ${venue.name}. Район: ${venue.area}. Телефон: ${venue.phone}. Страница: ${venue.paths.detail}. Бронь также в /cabinet.`,
        `Your venue: ${venue.name}. Area: ${venue.area}. Phone: ${venue.phone}. Details: ${venue.paths.detail}. Also check /cabinet for the booking.`,
      );
    }
    const areas = knowledge.venues.map((item) => `${item.name} — ${item.area} (tel ${item.phone}, ${item.paths.detail})`).join("; ");
    return replyFor(
      locale,
      `Bron joylashuvi joy sahifasida ko‘rsatiladi. /cabinet da bron qaysi restoran ekanini oching, keyin shu joyning hududini ko‘ring. Joylar: ${areas}. Qaysi restoran ekanini yozsangiz, aniq manzilni aytaman.`,
      `Адрес смотрите на странице заведения. В /cabinet откройте бронь и узнайте ресторан. Места: ${areas}. Напишите название — дам точный район.`,
      `Location is on each venue page. Open /cabinet to see which restaurant you booked. Venues: ${areas}. Tell me the venue name for the exact area.`,
    );
  }

  const askingHowToBook = has(text, "qanday", "qanaqa", "how", "как", "yo'l", "yol")
    || has(text, "band qil", "bron qilish", "bron qilaman", "забронир");
  const alreadyBooked = has(text, "bron qilgan", "bron qildim", "band qilgan", "забронировал", "booked");
  if (
    !alreadyBooked
    && (
      (has(text, "bron", "band", "reserve", "booking", "бронь") && askingHowToBook)
      || has(text, "забронир")
      || (has(text, "stol") && has(text, "qanday", "qanaqa", "how", "как"))
    )
  ) {
    const booking = venue?.paths.booking ?? "/booking?venue=milliy";
    const rules = venue
      ? replyFor(
        locale,
        ` ${venue.name}da bron oralig‘i ${venue.settings.interval} daq, bekor qilish ${venue.settings.cancellationHours} soat oldin, depozit ${venue.settings.depositThreshold}+ mehmonda eslatiladi.`,
        ` В ${venue.name}: шаг брони ${venue.settings.interval} мин, отмена за ${venue.settings.cancellationHours} ч, депозит от ${venue.settings.depositThreshold} гостей.`,
        ` At ${venue.name}: booking step ${venue.settings.interval} min, cancel ${venue.settings.cancellationHours}h ahead, deposit note from ${venue.settings.depositThreshold}+ guests.`,
      )
      : "";
    return replyFor(
      locale,
      `Stol bron: 1) /venues dan joyni tanlang 2) «Joy bron qilish» 3) sana, vaqt, zal va stol 4) ism va telefon. Tez yo‘l: ${booking}.${rules}`,
      `Бронь стола: 1) место в /venues 2) «Забронировать стол» 3) дата, время, зал и стол 4) имя и телефон. Быстрый путь: ${booking}.${rules}`,
      `To book: 1) pick a venue on /venues 2) Book a table 3) date, time, hall and table 4) name and phone. Shortcut: ${booking}.${rules}`,
    );
  }

  if (has(text, "zal", "hall", "зал", "xona") && venue) {
    const halls = venue.halls.length
      ? venue.halls.map((hall) => `${hall.name}${hall.description ? ` — ${hall.description}` : ""}`).join("; ")
      : replyFor(locale, "zal ma’lumoti hali yo‘q", "залы пока не указаны", "no halls listed yet");
    return replyFor(
      locale,
      `${venue.name} zallari: ${halls}. Bron: ${venue.paths.booking}`,
      `Залы ${venue.name}: ${halls}. Бронь: ${venue.paths.booking}`,
      `${venue.name} halls: ${halls}. Booking: ${venue.paths.booking}`,
    );
  }

  if (has(text, "bonus", "ball", "sodiqlik", "loyalty", "бонус") && venue) {
    return replyFor(
      locale,
      `${venue.name}da buyurtmadan ${venue.settings.bonusPercent}% bonus ball yig‘iladi («Berildi» holatida). Ballarni /cabinet da ko‘ring.`,
      `В ${venue.name} начисляется ${venue.settings.bonusPercent}% бонусов от заказа (статус «Выдан»). Баллы — в /cabinet.`,
      `${venue.name} earns ${venue.settings.bonusPercent}% bonus points on completed orders. Check points in /cabinet.`,
    );
  }

  if (has(text, "menyu", "taom", "menu", "dish", "еда", "блюд", "пицца", "plov", "palov", "pizza", "ramen", "qahva", "кофе", "somsa", "manti", "narx", "price")) {
    if (matchedDishes.length) return dishAnswer(locale, matchedDishes, venue);
    if (venue) {
      const sample = venue.dishes.filter((dish) => dish.available).slice(0, 6);
      if (sample.length) return dishAnswer(locale, sample, venue);
      return replyFor(
        locale,
        `${venue.name} menyusi: ${venue.paths.menu}`,
        `Меню ${venue.name}: ${venue.paths.menu}`,
        `${venue.name} menu: ${venue.paths.menu}`,
      );
    }
    const featured = knowledge.dishes.filter((dish) => dish.featured && dish.available).slice(0, 6);
    if (featured.length) {
      return `${dishAnswer(locale, featured, null)}\n${replyFor(locale, "Joy tanlash: /venues", "Выбор места: /venues", "Pick a venue: /venues")}`;
    }
    return replyFor(
      locale,
      "Menyular joyga bog‘langan. Avval /venues dan restoran yoki kafeni tanlang, keyin «Menyu»ni oching.",
      "Меню привязано к заведению. Сначала выберите место в /venues, затем откройте «Меню».",
      "Menus are per venue. Choose a place on /venues, then open Menu.",
    );
  }

  if (has(text, "demo") || (has(text, "kirish", "login", "вход") && has(text, "demo", "rol", "mehmon", "admin", "menejer", "guest", "manager"))) {
    return replyFor(
      locale,
      "Demo kirish /auth sahifasida. Rolni tanlang: Mehmon, Ofitsiant, Oshpaz, Kassir, Menejer yoki Admin — parol kerak emas (demo rejim yoqilganda). Shaxsiy hisob uchun ham shu yerda ro‘yxatdan o‘tish mumkin.",
      "Демо-вход на /auth. Выберите роль: Гость, Официант, Кухня, Кассир, Менеджер или Админ — без пароля (если демо включено). Там же можно создать личный аккаунт.",
      "Demo login is on /auth. Pick Guest, Waiter, Kitchen, Cashier, Manager or Admin — no password when demo mode is on. You can also register a personal account there.",
    );
  }

  if (has(text, "to'lov", "tolov", "payme", "click", "payment", "оплат", "карт")) {
    return replyFor(
      locale,
      "Buyurtmada Payme yoki Click tanlanadi. Bu sinov to‘lovi — haqiqiy pul yechilmaydi. Bonus ballardan ham foydalanish mumkin.",
      "В заказе можно выбрать Payme или Click. Это тестовая оплата — реальные деньги не списываются. Можно использовать бонусные баллы.",
      "Orders accept Payme or Click. These are test payments — no real money is charged. Bonus points can also apply.",
    );
  }

  if (has(text, "yetkaz", "delivery", "доставк", "manzil", "address")) {
    return replyFor(
      locale,
      "Savatda buyurtma turini «Yetkazib berish» qilib, manzilni yozing. Restoranda ovqatlanish uchun stolni bog‘lash yoki QR (/table/5) ishlating.",
      "В корзине выберите «Доставка» и укажите адрес. Для зала привяжите стол или откройте QR (/table/5).",
      "In the cart choose Delivery and enter an address. For dine-in, bind a table or use a QR page like /table/5.",
    );
  }

  if (has(text, "ish vaqt", "soat", "ochilish", "hours", "open", "закрыт", "режим работы")) {
    if (venue) {
      return replyFor(
        locale,
        `${venue.name} har kuni ${venue.opens}–${venue.closes} ochiq. Telefon: ${venue.phone}. Joylashuv: ${venue.area}.`,
        `${venue.name} открыт ежедневно с ${venue.opens} до ${venue.closes}. Телефон: ${venue.phone}. Район: ${venue.area}.`,
        `${venue.name} is open daily ${venue.opens}–${venue.closes}. Phone: ${venue.phone}. Area: ${venue.area}.`,
      );
    }
    return venueList(locale, knowledge);
  }

  if (has(text, "kabinet", "cabinet", "account", "кабинет", "bonus", "ball", "sevimli")
    || (has(text, "buyurtma", "buyutma", "order", "заказ") && !has(text, "yomon", "ahvol", "shikoyat"))) {
    return replyFor(
      locale,
      "Mehmon kabinetida (/cabinet) buyurtmalar, bronlar, sevimlilar va bonuslar ko‘rinadi. Tez sinash uchun /auth da Mehmon demosini tanlang.",
      "В кабинете гостя (/cabinet) видны заказы, брони, избранное и бонусы. Для быстрого теста выберите роль Гостя на /auth.",
      "The guest cabinet (/cabinet) shows orders, bookings, favorites and points. For a quick try, pick the Guest demo on /auth.",
    );
  }

  if (venue && (has(text, "restoran", "kafe", "joy", "venue", "ресторан", "кафе") || fold(text).includes(fold(venue.name)) || fold(text).includes(fold(venue.id)))) {
    return venueAnswer(locale, venue);
  }

  if (looksLikeVenuesPath(text) || has(text, "qanday restoran", "qanaqa restoran", "qanday joy", "какие ресторан", "what restaurant", "which venue", "katalog", "restoran", "kafe", "joy", "venue", "ресторан", "кафе")) {
    if (venue) return venueAnswer(locale, venue);
    return venueList(locale, knowledge);
  }

  // Fallback: if we matched dishes even without strong keywords, still answer from data
  if (matchedDishes.length) return dishAnswer(locale, matchedDishes, venue);

  return replyFor(
    locale,
    `Tushundim, lekin savolni aniqroq yozing. Men saytdagi joriy ma’lumotdan javob beraman: joylar (/venues), taom narxlari, bron, demo kirish, to‘lov yoki aloqa (${knowledge.contact.phone}).`,
    `Понял, но уточните вопрос. Я отвечаю по текущим данным сайта: заведения (/venues), цены блюд, бронь, демо-вход, оплата или связь (${knowledge.contact.phone}).`,
    `Got it, but please be a bit more specific. I answer from live site data: venues (/venues), dish prices, booking, demo login, payments, or contact (${knowledge.contact.phone}).`,
  );
}

async function llmReply(messages: SupportMessage[], locale: Locale, knowledge: SiteKnowledge, question: string): Promise<{ content: string | null; error?: string }> {
  const config = resolveLlmConfig();
  if (!config) return { content: null, error: "no_key" };

  const models = config.label === "groq"
    ? [...new Set([config.model, "openai/gpt-oss-20b", "openai/gpt-oss-120b"])]
    : [config.model];

  const payloadMessages = [
    { role: "system" as const, content: `${systemPrompt(knowledge, question)}\n${localeHint(locale)}` },
    ...messages.slice(-12).map((item) => ({ role: item.role, content: item.content.slice(0, 1200) })),
  ];

  let lastError = "unknown";
  for (const model of models) {
    try {
      const response = await fetch(config.endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          temperature: 0.25,
          max_tokens: 650,
          messages: payloadMessages,
        }),
      });

      if (!response.ok) {
        const body = await response.text().catch(() => "");
        lastError = `${response.status}:${body.slice(0, 180)}`;
        console.error(`Camoon support LLM (${config.label}/${model}):`, lastError);
        // Invalid key / quota — stop retrying other models
        if (response.status === 401 || response.status === 403 || response.status === 429) break;
        continue;
      }

      const payload = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
      const content = payload.choices?.[0]?.message?.content?.trim();
      if (content) return { content };
      lastError = "empty_content";
    } catch (error) {
      lastError = error instanceof Error ? error.message.slice(0, 180) : "fetch_failed";
      console.error("Camoon support LLM failed:", error);
    }
  }

  return { content: null, error: lastError };
}

export async function supportAgentReply(input: {
  message: string;
  locale: Locale;
  history?: SupportMessage[];
}): Promise<{ reply: string; source: "llm" | "local"; llmError?: string }> {
  const message = input.message.trim().slice(0, 1200);
  const history = (input.history ?? [])
    .filter((item) => item.role === "user" || item.role === "assistant")
    .map((item) => ({ role: item.role, content: String(item.content || "").slice(0, 1200) }))
    .slice(-10);

  const knowledge = await getSiteKnowledge();
  const conversation: SupportMessage[] = [...history, { role: "user", content: message }];

  // API key bo‘lsa — avval aqlli LLM (sayt katalogi bilan). Kalit yo‘q yoki xato bo‘lsa — lokal agent.
  if (resolveLlmConfig()) {
    const llm = await llmReply(conversation, input.locale, knowledge, message);
    if (llm.content) return { reply: llm.content, source: "llm" };
    return {
      reply: localSupportReply(message, input.locale, knowledge),
      source: "local",
      llmError: llm.error,
    };
  }

  return { reply: localSupportReply(message, input.locale, knowledge), source: "local" };
}
