import "server-only";
import { contactAddress, contactPhone } from "@/lib/contact";
import { venues } from "@/lib/venues";
import type { Locale } from "@/lib/locale";

export type SupportMessage = { role: "user" | "assistant"; content: string };

const venueLines = venues
  .map((venue) => `- ${venue.name} (${venue.id}): ${venue.description.uz} · ${venue.area.uz} · ${venue.opens}–${venue.closes} · ${venue.phone}`)
  .join("\n");

const systemPrompt = `Siz Camoon qo‘llab-quvvatlash AI agentisiz. Camoon — Toshkentdagi 6 ta restoran/kafe uchun menyu, bron va boshqaruv demo platformasi.

Joylari:
${venueLines}

Umumiy aloqa: ${contactAddress} · ${contactPhone}

Foydali yo‘llar:
- /venues — katalog
- /venues/{id} — joy tafsiloti
- /menu?venue={id} — menyu
- /booking?venue={id} — stol bron
- /auth — demo yoki shaxsiy kirish
- /cabinet — mehmon kabineti (buyurtmalar tarixi)
- /manager — xodimlar paneli

Qoidalar:
- Faqat Camoon haqida yordam bering.
- Javoblar qisqa, do‘stona va aniq bo‘lsin (2–6 jumla).
- Foydalanuvchi tiliga mos javob bering (uz / ru / en).
- Shikoyat yoki sifatsiz buyurtmada avval uzr so‘rang, keyin telefon va /cabinet ni ko‘rsating.
- Restoran egasi/menejer bilan bog‘lanishda telefon raqam va joy sahifasini bering.
- Yozuv xatolarini tushuning (/vemues → /venues).
- Payme/Click — sinov to‘lovi.`;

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

/** Loose match: ignore apostrophes and repeated letters so "boglansam" / "bog'lan" still hit. */
function fold(text: string) {
  return normalize(text).replace(/'/g, "").replace(/(.)\1+/g, "$1");
}

function has(text: string, ...words: string[]) {
  const folded = fold(text);
  return words.some((word) => folded.includes(fold(word)));
}

function replyFor(locale: Locale, uz: string, ru: string, en: string) {
  return locale === "ru" ? ru : locale === "en" ? en : uz;
}

function findVenue(text: string) {
  const folded = fold(text);
  return venues.find((item) => folded.includes(fold(item.id)) || folded.includes(fold(item.name))) ?? null;
}

function looksLikeVenuesPath(text: string) {
  return /\/?v[eia]?n?u?e?s?\b/.test(fold(text)) || has(text, "venues", "vemues", "venus", "venyues", "katalog");
}

function contactReply(locale: Locale, venue: ReturnType<typeof findVenue>) {
  if (venue) {
    return replyFor(
      locale,
      `${venue.name} bilan bog‘lanish: ${venue.phone}. Joylashuv: ${venue.area.uz}. Tafsilot va ish vaqti: /venues/${venue.id}. Umumiy Camoon liniyasi: ${contactPhone}.`,
      `Связь с ${venue.name}: ${venue.phone}. Район: ${venue.area.ru}. Страница: /venues/${venue.id}. Общая линия Camoon: ${contactPhone}.`,
      `Contact ${venue.name} at ${venue.phone} (${venue.area.en}). Details: /venues/${venue.id}. Camoon main line: ${contactPhone}.`,
    );
  }
  return replyFor(
    locale,
    `Restoran egasi yoki menejer bilan bog‘lanish uchun joy telefonini oching yoki umumiy raqamga qo‘ng‘iroq qiling: ${contactPhone} (${contactAddress}). Har bir joy sahifasida alohida telefon bor — /venues. Kerakli joyni yozsangiz, aniq raqamni aytaman.`,
    `Чтобы связаться с владельцем или менеджером, откройте телефон заведения или позвоните на общий номер: ${contactPhone} (${contactAddress}). У каждого места свой номер на странице /venues. Напишите название — дам точный номер.`,
    `To reach the owner or manager, use the venue phone or call Camoon at ${contactPhone} (${contactAddress}). Each place lists its number on /venues. Tell me the venue name for the exact number.`,
  );
}

/** Built-in Camoon support agent used when no LLM key is configured. */
export function localSupportReply(message: string, locale: Locale): string {
  const text = normalize(message);
  const venue = findVenue(text);

  if (has(text, "salom", "assalom", "hello", "hi", "привет", "здравствуй") && text.split(" ").length <= 4) {
    return replyFor(
      locale,
      "Assalomu alaykum! Men Camoon qo‘llab-quvvatlash AI agentiman. Restoranlar, menyu, bron, buyurtma yoki egasi bilan bog‘lanish haqida so‘rang.",
      "Здравствуйте! Я AI-агент поддержки Camoon. Спросите про рестораны, меню, бронь, заказ или связь с заведением.",
      "Hello! I’m Camoon’s AI support agent. Ask about venues, menus, booking, orders, or how to contact a restaurant.",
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

  // Owner / manager / phone contact — before venue listing
  if (
    has(text, "ega", "egas", "egasi", "owner", "владел", "хоз", "menejer bilan", "manager bilan", "boglan", "boglansam", "boglanish", "aloqa", "telefon", "contact", "позвон", "связат", "call", "support", "yordamchi")
    || (has(text, "qanaqa", "qanday", "how") && has(text, "boglan", "boglansam", "aloqa", "telefon", "ega"))
  ) {
    return contactReply(locale, venue);
  }

  // Complaints / bad order quality — before generic "buyurtma"
  if (
    has(text, "yomon", "sovuq", "buzil", "kechik", "noto'g'ri", "notogri", "shikoyat", "muammo", "problem", "complaint", "bad", "wrong", "cold", "late", "испорч", "жалоб", "плох", "опозда")
    || (has(text, "buyurtma", "buyutma", "order", "заказ") && has(text, "yomon", "ahvol", "keldi", "chiqmadi", "kelmadi", "xato"))
  ) {
    return replyFor(
      locale,
      `Kechirasiz, noqulaylik uchun uzr. Buyurtma holatini /cabinet da tekshiring (buyurtma kodi bilan). Muammoni tezroq hal qilish uchun joy telefoniga qo‘ng‘iroq qiling${venue ? ` — ${venue.name}: ${venue.phone}` : ` yoki umumiy raqam: ${contactPhone}`}. Qaysi joy va buyurtma kodi ekanini yozsangiz, keyingi qadamni aniq aytaman.`,
      `Извините за неудобство. Проверьте заказ в /cabinet по коду. Для быстрого решения позвоните в заведение${venue ? ` — ${venue.name}: ${venue.phone}` : ` или на общий номер: ${contactPhone}`}. Напишите заведение и код заказа — подскажу точный шаг.`,
      `Sorry about that. Check the order in /cabinet with your order code. For a faster fix, call the venue${venue ? ` — ${venue.name}: ${venue.phone}` : ` or Camoon at ${contactPhone}`}. Share the venue and order code and I’ll guide the next step.`,
    );
  }

  if (has(text, "bron", "band", "reserve", "booking", "бронь", "забронир") || (has(text, "stol") && has(text, "qanday", "qanaqa", "how", "как"))) {
    return replyFor(
      locale,
      "Stol bron qilish: 1) /venues dan joyni tanlang 2) «Joy bron qilish» 3) sana, vaqt, zal va stolni tanlang 4) ism va telefonni kiriting. Tez yo‘l: /booking?venue=milliy",
      "Бронь стола: 1) выберите место в /venues 2) «Забронировать стол» 3) дату, время, зал и стол 4) имя и телефон. Быстрый путь: /booking?venue=milliy",
      "To book a table: 1) pick a venue on /venues 2) Book a table 3) choose date, time, hall and table 4) enter name and phone. Shortcut: /booking?venue=milliy",
    );
  }

  if (has(text, "menyu", "taom", "menu", "dish", "еда", "блюд", "пицца", "plov", "palov", "pizza", "ramen", "qahva", "кофе", "somsa", "manti")) {
    if (venue) {
      return replyFor(
        locale,
        `${venue.name} menyusi: /menu?venue=${venue.id}. Mashhur taomlar joy sahifasida ham chiqadi.`,
        `Меню ${venue.name}: /menu?venue=${venue.id}. Популярные блюда также на странице заведения.`,
        `See the ${venue.name} menu at /menu?venue=${venue.id}. Popular dishes also appear on the venue page.`,
      );
    }
    return replyFor(
      locale,
      "Menyular joyga bog‘langan. Avval /venues dan restoran yoki kafeni tanlang, keyin «Menyu»ni oching. Masalan: /menu?venue=forno",
      "Меню привязано к заведению. Сначала выберите место в /venues, затем откройте «Меню». Например: /menu?venue=forno",
      "Menus are per venue. Choose a place on /venues, then open Menu. Example: /menu?venue=forno",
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
        `${venue.name} har kuni ${venue.opens}–${venue.closes} ochiq. Telefon: ${venue.phone}. Joylashuv: ${venue.area.uz}.`,
        `${venue.name} открыт ежедневно с ${venue.opens} до ${venue.closes}. Телефон: ${venue.phone}. Район: ${venue.area.ru}.`,
        `${venue.name} is open daily ${venue.opens}–${venue.closes}. Phone: ${venue.phone}. Area: ${venue.area.en}.`,
      );
    }
    return replyFor(
      locale,
      "Har bir joyning o‘z ish vaqti bor. Aniq soat uchun joy nomini yozing yoki /venues ni oching.",
      "У каждого заведения своё расписание. Напишите название места или откройте /venues.",
      "Each venue has its own hours. Name a venue or open /venues for details.",
    );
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

  if (looksLikeVenuesPath(text) || has(text, "qanday restoran", "qanaqa restoran", "qanday joy", "какие ресторан", "what restaurant", "which venue", "katalog")) {
    if (venue) {
      return replyFor(
        locale,
        `${venue.name} — ${venue.description.uz} ${venue.area.uz}da, ${venue.opens}–${venue.closes}. Telefon: ${venue.phone}. Sahifa: /venues/${venue.id}`,
        `${venue.name} — ${venue.description.ru} Район: ${venue.area.ru}, ${venue.opens}–${venue.closes}. Телефон: ${venue.phone}. Страница: /venues/${venue.id}`,
        `${venue.name} — ${venue.description.en} ${venue.area.en}, ${venue.opens}–${venue.closes}. Phone: ${venue.phone}. Page: /venues/${venue.id}`,
      );
    }
    return replyFor(
      locale,
      "Camoon’da 6 ta joy: Camoon Milliy, Saffron Grill, Luna Café, Forno Italiano, Yuzu Kitchen va Zaytun Garden. Katalog: /venues — u yerdan menyu va bronni ochasiz.",
      "В Camoon 6 заведений: Camoon Milliy, Saffron Grill, Luna Café, Forno Italiano, Yuzu Kitchen и Zaytun Garden. Каталог: /venues — оттуда меню и бронь.",
      "Camoon has 6 venues: Camoon Milliy, Saffron Grill, Luna Café, Forno Italiano, Yuzu Kitchen and Zaytun Garden. Open /venues for menus and booking.",
    );
  }

  if (has(text, "restoran", "kafe", "joy", "venue", "ресторан", "кафе", "camoon milliy", "saffron", "luna", "forno", "yuzu", "zaytun")) {
    if (venue) {
      return replyFor(
        locale,
        `${venue.name} — ${venue.description.uz} ${venue.area.uz}da joylashgan, ${venue.opens}–${venue.closes}. Telefon: ${venue.phone}. Tafsilot: /venues/${venue.id}`,
        `${venue.name} — ${venue.description.ru} Район: ${venue.area.ru}, часы ${venue.opens}–${venue.closes}. Телефон: ${venue.phone}. Подробнее: /venues/${venue.id}`,
        `${venue.name} — ${venue.description.en} Located in ${venue.area.en}, open ${venue.opens}–${venue.closes}. Phone: ${venue.phone}. Details: /venues/${venue.id}`,
      );
    }
    return replyFor(
      locale,
      "Camoon’da 6 ta joy: Camoon Milliy, Saffron Grill, Luna Café, Forno Italiano, Yuzu Kitchen va Zaytun Garden. Katalog: /venues",
      "В Camoon 6 заведений: Camoon Milliy, Saffron Grill, Luna Café, Forno Italiano, Yuzu Kitchen и Zaytun Garden. Каталог: /venues",
      "Camoon has 6 venues: Camoon Milliy, Saffron Grill, Luna Café, Forno Italiano, Yuzu Kitchen and Zaytun Garden. Directory: /venues",
    );
  }

  return replyFor(
    locale,
    `Tushundim, lekin savolni aniqroq yozing. Men yordam bera olaman: joylar (/venues), bron, menyu, demo kirish, to‘lov, buyurtma muammosi yoki egasi bilan aloqa (${contactPhone}).`,
    `Понял, но уточните вопрос. Могу помочь с заведениями (/venues), бронью, меню, демо-входом, оплатой, проблемой заказа или связью с заведением (${contactPhone}).`,
    `Got it, but please be a bit more specific. I can help with venues (/venues), booking, menus, demo login, payments, order issues, or contacting a restaurant (${contactPhone}).`,
  );
}

async function llmReply(messages: SupportMessage[], locale: Locale): Promise<string | null> {
  const groqKey = process.env.GROQ_API_KEY?.trim();
  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  const endpoint = groqKey
    ? "https://api.groq.com/openai/v1/chat/completions"
    : openAiKey
      ? "https://api.openai.com/v1/chat/completions"
      : null;
  const key = groqKey || openAiKey;
  if (!endpoint || !key) return null;

  const model = process.env.CAMOON_SUPPORT_MODEL?.trim()
    || (groqKey ? "llama-3.3-70b-versatile" : "gpt-4o-mini");

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.35,
      max_tokens: 420,
      messages: [
        { role: "system", content: `${systemPrompt}\n${localeHint(locale)}` },
        ...messages.slice(-12).map((item) => ({ role: item.role, content: item.content.slice(0, 1200) })),
      ],
    }),
  });

  if (!response.ok) {
    console.error("Camoon support LLM:", response.status, await response.text().catch(() => ""));
    return null;
  }

  const payload = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
  const content = payload.choices?.[0]?.message?.content?.trim();
  return content || null;
}

export async function supportAgentReply(input: {
  message: string;
  locale: Locale;
  history?: SupportMessage[];
}): Promise<{ reply: string; source: "llm" | "local" }> {
  const message = input.message.trim().slice(0, 1200);
  const history = (input.history ?? [])
    .filter((item) => item.role === "user" || item.role === "assistant")
    .map((item) => ({ role: item.role, content: String(item.content || "").slice(0, 1200) }))
    .slice(-10);

  const conversation: SupportMessage[] = [...history, { role: "user", content: message }];
  try {
    const llm = await llmReply(conversation, input.locale);
    if (llm) return { reply: llm, source: "llm" };
  } catch (error) {
    console.error("Camoon support LLM failed:", error);
  }

  return { reply: localSupportReply(message, input.locale), source: "local" };
}
