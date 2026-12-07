import "server-only";
import { venues } from "@/lib/venues";
import type { Locale } from "@/lib/locale";

export type SupportMessage = { role: "user" | "assistant"; content: string };

const venueLines = venues
  .map((venue) => `- ${venue.name} (${venue.id}): ${venue.description.uz} · ${venue.area.uz} · ${venue.opens}–${venue.closes} · ${venue.phone}`)
  .join("\n");

const systemPrompt = `Siz Camoon qo‘llab-quvvatlash AI agentisiz. Camoon — Toshkentdagi 6 ta restoran/kafe uchun menyu, bron va boshqaruv demo platformasi.

Joylari:
${venueLines}

Foydali yo‘llar:
- /venues — katalog
- /venues/{id} — joy tafsiloti (masalan /venues/luna)
- /menu?venue={id} — menyu
- /booking?venue={id} — stol bron
- /auth — demo yoki shaxsiy kirish
- /cabinet — mehmon kabineti
- /table/{n}?venue={id} — QR stol xizmati
- /manager — xodimlar paneli

Qoidalar:
- Faqat Camoon haqida yordam bering. Tibbiy, moliyaviy yoki siyosiy maslahat bermang.
- Javoblar qisqa, do‘stona va aniq bo‘lsin (2–6 jumla).
- Foydalanuvchi tiliga mos javob bering (uz / ru / en).
- Demo hisoblar: Mehmon, Ofitsiant, Oshpaz, Kassir, Menejer, Admin — /auth da bir bosishda (CAMOON_DEMO_MODE=true bo‘lsa).
- Payme/Click — sinov to‘lovi, haqiqiy pul yechilmaydi.
- Noma’lum bo‘lsa, /venues yoki Demo kirishni taklif qiling.`;

function localeHint(locale: Locale) {
  if (locale === "ru") return "Отвечай только на русском.";
  if (locale === "en") return "Reply only in English.";
  return "Faqat o‘zbekcha (lotin) javob ber.";
}

function normalize(text: string) {
  return text.toLowerCase().replace(/[’‘ʻʼ`]/g, "'").replace(/\s+/g, " ").trim();
}

function has(text: string, ...words: string[]) {
  return words.some((word) => text.includes(word));
}

function replyFor(locale: Locale, uz: string, ru: string, en: string) {
  return locale === "ru" ? ru : locale === "en" ? en : uz;
}

/** Built-in Camoon support agent used when no LLM key is configured. */
export function localSupportReply(message: string, locale: Locale): string {
  const text = normalize(message);
  const venue = venues.find((item) => text.includes(item.id) || text.includes(normalize(item.name)));

  if (has(text, "salom", "assalom", "hello", "hi", "привет", "здравствуй")) {
    return replyFor(
      locale,
      "Assalomu alaykum! Men Camoon qo‘llab-quvvatlash AI agentiman. Restoranlar, menyu, bron yoki demo kirish haqida so‘rang.",
      "Здравствуйте! Я AI-агент поддержки Camoon. Спросите про рестораны, меню, бронь или демо-вход.",
      "Hello! I’m Camoon’s AI support agent. Ask about venues, menus, booking, or demo login.",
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

  if (has(text, "bron", "stol", "reserve", "booking", "бронь", "забронир", "table")) {
    return replyFor(
      locale,
      "Stol bron qilish: kerakli joyni tanlang → «Joy bron qilish» → sana, vaqt, zal va stolni tanlang → aloqa ma’lumotlarini kiriting. Masalan: /booking?venue=milliy",
      "Чтобы забронировать стол: выберите заведение → «Забронировать стол» → дату, время, зал и стол → контакты. Например: /booking?venue=milliy",
      "To book a table: pick a venue → Book a table → choose date, time, hall and table → enter contact details. Example: /booking?venue=milliy",
    );
  }

  if (has(text, "menyu", "taom", "ovqat", "menu", "dish", "еда", "блюд", "пицца", "палов", "plov", "pizza", "ramen", "qahva", "кофе")) {
    if (venue) {
      return replyFor(
        locale,
        `${venue.name} menyusini /menu?venue=${venue.id} da ko‘ring. Mashhur taomlar joy sahifasida ham chiqadi.`,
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

  if (has(text, "demo", "kirish", "login", "admin", "menejer", "mehmon", "ofitsiant", "oshpaz", "kassir", "вход", "менеджер", "гость", "guest", "manager", "waiter", "kitchen", "cashier")) {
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

  if (has(text, "ish vaqt", "soat", "ochil", "hours", "open", "закрыт", "режим", "vaqt")) {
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
      "Har bir joyning o‘z ish vaqti bor — odatda ertalabdan kechgacha. Aniq soat uchun joy nomini yozing yoki /venues ni oching.",
      "У каждого заведения своё расписание — обычно с утра до вечера. Напишите название места или откройте /venues.",
      "Each venue has its own hours — usually morning to evening. Name a venue or open /venues for details.",
    );
  }

  if (has(text, "kabinet", "buyurtma", "order", "cabinet", "account", "кабинет", "заказ", "bonus", "ball")) {
    return replyFor(
      locale,
      "Mehmon kabinetida (/cabinet) buyurtmalar, bronlar, sevimlilar va bonuslar ko‘rinadi. Tez sinash uchun /auth da Mehmon demosini tanlang.",
      "В кабинете гостя (/cabinet) видны заказы, брони, избранное и бонусы. Для быстрого теста выберите роль Гостя на /auth.",
      "The guest cabinet (/cabinet) shows orders, bookings, favorites and points. For a quick try, pick the Guest demo on /auth.",
    );
  }

  if (has(text, "restoran", "kafe", "joy", "venue", "ресторан", "кафе", "where", "qayer", "каталог", "camoon milliy", "saffron", "luna", "forno", "yuzu", "zaytun")) {
    if (venue) {
      return replyFor(
        locale,
        `${venue.name} — ${venue.description.uz} ${venue.area.uz}da joylashgan, ${venue.opens}–${venue.closes}. Tafsilot: /venues/${venue.id}`,
        `${venue.name} — ${venue.description.ru} Район: ${venue.area.ru}, часы ${venue.opens}–${venue.closes}. Подробнее: /venues/${venue.id}`,
        `${venue.name} — ${venue.description.en} Located in ${venue.area.en}, open ${venue.opens}–${venue.closes}. Details: /venues/${venue.id}`,
      );
    }
    return replyFor(
      locale,
      "Camoon’da 6 ta joy: Camoon Milliy, Saffron Grill, Luna Café, Forno Italiano, Yuzu Kitchen va Zaytun Garden. Katalog: /venues",
      "В Camoon 6 заведений: Camoon Milliy, Saffron Grill, Luna Café, Forno Italiano, Yuzu Kitchen и Zaytun Garden. Каталог: /venues",
      "Camoon has 6 venues: Camoon Milliy, Saffron Grill, Luna Café, Forno Italiano, Yuzu Kitchen and Zaytun Garden. Directory: /venues",
    );
  }

  if (has(text, "aloqa", "telefon", "contact", "телефон", "call", "bog'lan", "support", "yordam", "помощь")) {
    return replyFor(
      locale,
      "Umumiy aloqa: Toshkent, O‘zbekiston · +998 90 123 45 67. Har bir joyning o‘z telefoni ham bor — joy sahifasida ko‘rinadi. Men shu chatda ham yordam beraman.",
      "Общий контакт: Ташкент, Узбекистан · +998 90 123 45 67. У каждого заведения свой номер — на его странице. Я тоже помогу в этом чате.",
      "General contact: Tashkent, Uzbekistan · +998 90 123 45 67. Each venue also lists its own phone. I can help right here in chat too.",
    );
  }

  return replyFor(
    locale,
    "Men Camoon bo‘yicha yordam beraman: joylar, menyu, bron, demo kirish, to‘lov va kabinet. Aniqroq yozing yoki /venues ni oching.",
    "Я помогаю по Camoon: заведения, меню, бронь, демо-вход, оплата и кабинет. Уточните вопрос или откройте /venues.",
    "I can help with Camoon venues, menus, booking, demo login, payments and the guest cabinet. Ask more specifically or open /venues.",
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
      temperature: 0.4,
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
