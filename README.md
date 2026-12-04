# Camoon — restoran va kafelar (ERP demo)

**Muallif: Charos Hasanova**

Jonli sayt: [https://camoon.vercel.app](https://camoon.vercel.app)

Camoon — Toshkentdagi oltita namunaviy restoran va kafe uchun menyu, stol bron qilish va boshqaruv platformasi. Interfeys o‘zbekcha, ruscha va inglizcha ishlaydi; til tanlovi saqlanadi. Masalan, `/venues?lang=ru` va `/venues?lang=en` havolalari tegishli tilda ochiladi. Ma’lumotlar Next.js App Router orqali PostgreSQL bazasida Drizzle ORM bilan saqlanadi.

> **GitHub’ga yuklash va bepul deploy** uchun batafsil qadamlar [`DEPLOY.md`](./DEPLOY.md) faylida.

## Ishga tushirish

1. PostgreSQL bazasini ishga tushiring va `.env` faylida `DATABASE_URL` ni belgilang.
2. Bog‘liqliklar uchun `npm install`, jadvallar uchun `npx drizzle-kit push` ni bajaring.
3. Mahalliy muhitda `npm run dev` ni bajaring. Ishlab chiqarish muhiti uchun `npm run build` va Node.js serverini ishlating.

Ilk so‘rovda oltita joy uchun namunaviy menyu, zallar va stollar yaratiladi. Oldingi demo bazasi yangilansa, uning mavjud yozuvlari Camoon Milliy’ga biriktiriladi.

- `/venues` — restoran va kafelar katalogi; `/venues/luna` — joy tafsilotlari namunasi.
- `/menu?venue=forno` va `/booking?venue=forno` — joyga bog‘langan menyu va bron.
- `/table/5?venue=luna` — Luna Café stoli uchun QR sahifa. `/table/5` Camoon Milliy sahifasini ochadi.
- `/auth` — **Admin**, **Menejer** va **Mehmon** demo hisoblari: parol va ro‘yxatdan o‘tish kerak emas (mahalliy muhitda doim, production’da faqat `CAMOON_DEMO_MODE=true` bo‘lganda). Shaxsiy hisoblar uchun Kirish / Ro‘yxatdan o‘tish har holatda ishlaydi. Demo admin va menejer barcha joylar orasida almasha oladi; yangi menejer faqat yaratish paytida tanlangan joyga biriktiriladi.

Har bir joy mustaqil savat, buyurtmalar, bronlar, ish vaqti va demo rejimiga ega. Mehmon kabinetida barcha joylardan kelgan tarix va sevimlilar birgalikda ko‘rinadi. Payme va Click sinov to‘lovlari; haqiqiy mablag‘ yechilmaydi. Demo rejimi faollashtirilgan joyda server har 60 soniyada bron, 90 soniyada buyurtma yaratadi.

Demo kirishi joriy tabdagi qisqa muddatli sessiyadan foydalanadi va brauzer ichidagi cheklangan preview ham ishlaydi. Tab xotirasi bloklangan bo‘lsa, sessiya ichki navigatsiyada saqlanadi; to‘liq yangilashdan keyin rolni qayta tanlang. Maxfiy sessiya ma’lumoti havolaga yozilmaydi. Shaxsiy hisoblar uchun odatiy himoyalangan cookie ishlatiladi. Demo hisoblari umumiy: ularga shaxsiy ma’lumot kiritmang.

Ixtiyoriy server sozlamalari: `CAMOON_DEMO_MODE=true` parolsiz demo hisoblarini **production’da** ochadi (standart holatda o‘chiq emas); `CAMOON_DISABLE_DEMO_ACCESS=true` uni har qanday muhitda to‘liq o‘chiradi; `NEXT_PUBLIC_CAMOON_ADDRESS` va `NEXT_PUBLIC_CAMOON_PHONE` footer aloqa ma’lumotlarini belgilaydi. Demo ma’lumotlarini qayta yaratish barcha joylardagi demo yozuvlarini tiklaydi va kiritilgan ma’lumotlarni o‘chiradi.

### Xavfsizlik

- Parollar `crypto.scrypt` bilan, har bir parol uchun alohida tasodifiy tuz (salt) orqali shashlanadi.
- Kirish so‘rovlari IP bo‘yicha cheklovdan o‘tadi (rate-limit): login, ro‘yxatdan o‘tish, buyurtma, bron, sharh va QR xizmatlari ajratilgan limitlarga ega.
- Parol o‘zgarganda foydalanuvchining boshqa barcha sessiyalari bekor qilinadi; eskirgan sessiyalar muntazam tozalanadi.
- Sessiya tokenlari 256-bitlik tasodifiy, bazada faqat SHA-256 hash ko‘rinishida saqlanadi.
- Bronlar, buyurtmalar va qolgan ma’lumotlar faqat rolni tekshirgan server so‘rovlari orqali ochiladi; ochiq endpointlar faqat menyu, stol holati va umumiylashtirilgan jadval qaytaradi.
- Bloklangan (qora ro‘yxatdagi) mehmon barcha joylarda bron va buyurtma bera olmaydi.

### Suratlar

Mahalliy stock fotosuratlar [Pexels](https://www.pexels.com/license/) saytidan: Mustafa Erdağ (15388077), Engin Akyurt (2478319, 2456435), Quang Nguyen Vinh (2518860), Zafer Erdoğan (9000104), Valentin Angel Fernandez (17932142), Lebetki Fotografia (37726976), Manuel Mouzo (14840767), Jahra Tasfia Reza (39551175), Lucio Panerai (7719909), Nataliya Vaitkevich (6275187) va Loren Castillo (9213971).
