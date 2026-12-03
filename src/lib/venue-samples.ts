import type { Category, DiningTable, Dish, Hall, PublicData, Settings } from "./domain";
import { copy, type Copy } from "./locale";
import { defaultSettings, initialPublic, sampleCategories, sampleDishes, sampleHalls, sampleTables } from "./sample";
import { DEFAULT_VENUE, venueById, type VenueId } from "./venues";

const image = (file: string) => `/images/${file}.webp`;
const i18n = (name: Copy, description?: Copy) => ({ ru: { name: name.ru, ...(description && { description: description.ru }) }, en: { name: name.en, ...(description && { description: description.en }) } });
const cater = (venueId: VenueId, id: string, position: number, name: Copy): Category => ({ venueId, id: `${venueId}-${id}`, name: name.uz, position, i18n: i18n(name) });
function item(venueId: VenueId, id: string, category: string, name: Copy, description: Copy, price: number, weight: string, minutes: number, photo: string, tags: string[] = []): Dish {
  return { venueId, id: `${venueId}-${id}`, categoryId: `${venueId}-${category}`, name: name.uz, description: description.uz, price, weight, minutes, image: image(photo), tags, available: true, featured: true, i18n: i18n(name, description) };
}
const categoriesByVenue = {
  saffron: [copy("Ko‘mirda pishgan taomlar", "Блюда на углях", "From the grill"), copy("Garnir va salatlar", "Гарниры и салаты", "Sides & salads")],
  luna: [copy("Qahva", "Кофе", "Coffee"), copy("Desertlar", "Десерты", "Desserts")],
  forno: [copy("Pitsa", "Пицца", "Pizza"), copy("Pasta va salatlar", "Паста и салаты", "Pasta & salads")],
  yuzu: [copy("Ramen va ugra", "Рамен и лапша", "Ramen & noodles"), copy("Gazaklar", "Закуски", "Small plates")],
  zaytun: [copy("Meze", "Мезе", "Mezze"), copy("Salatlar va boullar", "Салаты и боулы", "Salads & bowls")],
};
const menuByVenue = {
  saffron: [
    item("saffron", "chicken", "main", copy("Tovuq kabobi", "Куриный шашлык", "Chicken skewers"), copy("Ziravorli marinadda tindirilgan tovuq, sabzavot va yupqa non.", "Курица в пряном маринаде, овощи и лепёшка.", "Spiced marinated chicken with vegetables and flatbread."), 52000, "280 g", 20, "saffron", ["Xit"]),
    item("saffron", "lamb", "main", copy("Qo‘y go‘shtli shashlik", "Шашлык из баранины", "Lamb shashlik"), copy("Ko‘mirda pishgan qo‘y go‘shti, qizil piyoz va ko‘katlar.", "Баранина на углях с красным луком и зеленью.", "Charcoal-grilled lamb with red onion and fresh herbs."), 59000, "250 g", 22, "shashlik"),
    item("saffron", "tomato", "side", copy("Pomidor va rayhon salati", "Салат из томатов с базиликом", "Tomato & basil salad"), copy("Piyoz, rayhon va yangi pomidor bilan yengil salat.", "Свежие томаты, лук и базилик.", "A light salad with fresh tomatoes, onion and basil."), 29000, "200 g", 8, "salad", ["Vegetarian"]),
  ],
  luna: [
    item("luna", "flat-white", "main", copy("Flet uayt", "Флэт уайт", "Flat white"), copy("Ikki porsiya espresso va mayin sut ko‘pigi.", "Двойной эспрессо с нежной молочной пеной.", "A double espresso with silky steamed milk."), 29000, "200 ml", 6, "coffee", ["Xit"]),
    item("luna", "cheesecake", "side", copy("Qulupnayli chizkeyk", "Клубничный чизкейк", "Strawberry cheesecake"), copy("Qaymoqli chizkeyk va yangi qulupnay.", "Сливочный чизкейк со свежей клубникой.", "Creamy cheesecake with fresh strawberries."), 41000, "150 g", 8, "luna"),
    item("luna", "mocha", "main", copy("Shokoladli mokka", "Шоколадный мокко", "Chocolate mocha"), copy("Espresso, issiq sut va to‘q shokolad.", "Эспрессо, горячее молоко и тёмный шоколад.", "Espresso, hot milk and dark chocolate."), 34000, "280 ml", 8, "mocha"),
  ],
  forno: [
    item("forno", "margherita", "main", copy("Margarita pitsasi", "Пицца Маргарита", "Margherita pizza"), copy("Pomidor, motsarella va yangi rayhonli klassik pitsa.", "Классическая пицца с томатами, моцареллой и базиликом.", "Classic pizza with tomato, mozzarella and fresh basil."), 79000, "430 g", 20, "forno", ["Vegetarian"]),
    item("forno", "tagliatelle", "side", copy("Qo‘ziqorinli talyatelle", "Тальятелле с грибами", "Mushroom tagliatelle"), copy("Qo‘lda tayyorlangan pasta, qo‘ziqorin, qaymoq va parmezan.", "Паста ручной работы с грибами, сливками и пармезаном.", "Handmade pasta with mushrooms, cream and parmesan."), 74000, "320 g", 20, "pasta"),
    item("forno", "caprese", "side", copy("Kapreze salati", "Салат Капрезе", "Caprese salad"), copy("Pomidor, motsarella, rayhon va zaytun moyi.", "Томаты, моцарелла, базилик и оливковое масло.", "Tomato, mozzarella, basil and olive oil."), 42000, "220 g", 9, "caprese", ["Vegetarian"]),
  ],
  yuzu: [
    item("yuzu", "ramen", "main", copy("Tovuqli ramen", "Рамен с курицей", "Chicken ramen"), copy("Xushbo‘y tovuq bulyoni, ugra, tuxum va ko‘k piyoz.", "Ароматный куриный бульон, лапша, яйцо и зелёный лук.", "Fragrant chicken broth, noodles, a soft egg and scallions."), 69000, "500 g", 23, "yuzu", ["Xit"]),
    item("yuzu", "gyoza", "side", copy("Qovurilgan gyoza", "Жареные гёдза", "Pan-fried gyoza"), copy("Tovuq va sabzavotli qarsildoq chuchvaralar, soya sousi bilan.", "Хрустящие гёдза с курицей и овощами, с соевым соусом.", "Crisp chicken and vegetable dumplings with soy dipping sauce."), 46000, "6 dona", 15, "gyoza"),
    item("yuzu", "noodles", "main", copy("Sabzavotli wok ugra", "Лапша вок с овощами", "Vegetable wok noodles"), copy("Sabzavot, kunjut va soya sousi bilan qovurilgan ugra.", "Лапша с овощами, кунжутом и соевым соусом.", "Wok-tossed noodles with vegetables, sesame and soy sauce."), 57000, "360 g", 17, "noodles", ["Vegetarian"]),
  ],
  zaytun: [
    item("zaytun", "hummus", "main", copy("Xumus va falafel", "Хумус и фалафель", "Hummus & falafel"), copy("Zaytun moyli xumus, qarsildoq falafel va iliq non.", "Хумус с оливковым маслом, хрустящий фалафель и тёплая лепёшка.", "Olive oil hummus, crisp falafel and warm flatbread."), 45000, "280 g", 13, "zaytun", ["Vegetarian"]),
    item("zaytun", "bowl", "side", copy("Zaytun bouli", "Боул Zaytun", "Zaytun bowl"), copy("Nohut, sabzavot, ko‘kat va limonli sous.", "Нут, овощи, зелень и лимонная заправка.", "Chickpeas, vegetables, herbs and a lemon dressing."), 53000, "360 g", 15, "zaytun-bowl", ["Vegetarian"]),
    item("zaytun", "garden", "side", copy("Bog‘ salati", "Садовый салат", "Garden salad"), copy("Mavsumiy pomidorlar va yangi ko‘katlar, zaytun moyi bilan.", "Сезонные томаты, свежая зелень и оливковое масло.", "Seasonal tomatoes and fresh herbs with olive oil."), 36000, "230 g", 9, "salad", ["Vegetarian"]),
  ],
};
export const venueSettings = (id: VenueId): Settings => ({ ...defaultSettings, opens: venueById(id).opens, closes: venueById(id).closes });
export function venueSamples(id: VenueId): { categories: Category[]; dishes: Dish[]; halls: Hall[]; tables: DiningTable[] } {
  if (id === DEFAULT_VENUE) return { categories: sampleCategories, dishes: sampleDishes, halls: sampleHalls, tables: sampleTables };
  const venue = venueById(id);
  const lobby = id === "luna" ? copy("Qahvaxona zali", "Зал кафе", "Café lounge") : copy("Asosiy zal", "Основной зал", "Main hall");
  const outdoor = id === "zaytun" || id === "luna" || id === "saffron";
  const second = outdoor ? copy("Terrasa", "Терраса", "Terrace") : copy("Kichik zal", "Малый зал", "Private dining room");
  const halls = [lobby, second].map((name, position): Hall => ({ venueId: id, id: `${id}-hall-${position + 1}`, name: name.uz, description: position === 0 ? venue.description.uz : "", i18n: i18n(name, position === 0 ? venue.description : undefined), image: position === 0 ? venue.interior : image(outdoor ? "terrace" : "vip"), position }));
  const shapes: DiningTable["shape"][] = ["round", "square", "round", "square", "round", "square"];
  const tables = halls.flatMap((hall, group) => (group === 0 ? [2, 4, 4, 6, 8, 4] : [2, 4, 6]).map((seats, index): DiningTable => {
    const number = group === 0 ? index + 1 : 7 + index;
    return { id: `${id}-table-${number}`, venueId: id, hallId: hall.id, number, seats, shape: shapes[index], x: [22, 49, 76][index % 3], y: index < 3 ? 33 : 65, status: "free" };
  }));
  return { categories: categoriesByVenue[id].map((name, index) => cater(id, index ? "side" : "main", index, name)), dishes: menuByVenue[id], halls, tables };
}
export function publicSample(id: VenueId): PublicData {
  if (id === DEFAULT_VENUE) return initialPublic;
  const { categories, dishes, halls } = venueSamples(id);
  return { venueId: id, profile: null, dishes, categories, halls, reviews: [], favoriteIds: [], settings: venueSettings(id) };
}
