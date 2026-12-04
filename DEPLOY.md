# Camoon — GitHub va bepul deploy qo‘llanmasi

Loyiha **Hasanova Charos** nomiga commit qilingan. Quyidagi qadamlarni o‘z kompyuteringizda bajaring.

---

## 1. GitHub’ga yuklash

Loyiha allaqachon `main` nomli branchga bitta commit sifatida yig‘ilgan. Faqat bo‘sh repository yarating va yuboring.

### 1.1. Bo‘sh repository yarating

1. <https://github.com/new> manziliga o‘ting.
2. **Repository name**: `camoon` (istagan nomingizni yozsangiz ham bo‘ladi).
3. **Public** ni tanlang.
4. **“Add a README file”**, **“.gitignore”** va **“license”** ni **bo‘sh qoldiring** — ular loyihada allaqachon bor.
5. **Create repository** tugmasini bosing.

### 1.2. Loyiha papkasida quyidagini bajaring

```bash
cd /app

git remote set-url origin https://github.com/ehehjehe156-jpg/camoon.git
git push -u origin main
```

> Repository nomini `camoon` dan boshqa qo‘ysangiz, yuqoridagi URL’da ham o‘sha nomni yozing.

Brauzerda `github.com/ehehjehe156-jpg/camoon` ochilsa — yuklash tayyor.

Agar push so‘ralsa, GitHub’da **Settings → Developer settings → Personal access tokens** dan token yarating
(scope: `repo`) va parol o‘rniga shu tokenni kiriting. Email va parolni hech qachon kodga yozmang.

---

## 2. Bepul PostgreSQL (Neon)

Camoon’ga PostgreSQL kerak. **Neon** bepul rejasi yetarli.

1. <https://neon.tech> ga kiring (GitHub orqali ham bo‘ladi) → **New project**.
2. Region: **Singapore** yoki **Frankfurt** (o‘zingizga yaqinini tanlang) → **Create**.
3. Loyiha ichida **Connection Details** → **Pooled connection** ustiga bosing (async pooled).
4. Ko‘rsatilgan connection string’ni nusxalang. Ko‘rinishi shunday bo‘ladi:

```
postgresql://USER:PASSWORD@ep-xxxx-pooler.region.aws.neon.tech/neondb?sslmode=require
```

### 2.1. Jadvallarni yarating

Bu bir marta, mahalliy kompyuterda bajariladi:

```bash
cd /app
DATABASE_URL="bu_yerga_neon_connection_string" npx drizzle-kit push
```

`✓ Changes applied` chiqishi kerak. Bu buyruq 16 ta jadvalni yaratadi.

---

## 3. Deploy — Variant A: Vercel (tavsiya etiladi)

Eng oson va eng barqaror bepul variant.

1. <https://vercel.com/new> ga kiring → **Import Git Repository** → `camoon` ni toping.
2. **Framework Preset**: `Next.js` avtomatik tanlanadi.
3. **Environment Variables** bo‘limida qo‘shing:

   | Name | Value |
   | --- | --- |
| `DATABASE_URL` | Neon’dan olingan pooled connection string |
| `CAMOON_DEMO_MODE` | `true` (demo tugmalarini ochish uchun) |

> **Xavfsizlik:** parolsiz demo hisoblari (Mehmon / Menejer / Admin) production’da
> **standard holatda o‘chiq emas**. Ular faqat `CAMOON_DEMO_MODE=true` bo‘lganda ishlaydi.
> Namoyish uchun yoqing, o‘zingiz uchun qoldirsangiz `false` qoldiring — shaxsiy hisoblar
> (Kirish / Ro‘yxatdan o‘tish) har holatda ishlayveradi.

4. **Deploy** tugmasini bosing. 2–3 daqiqada tayyor bo‘ladi.
5. Keyingi o‘zgarishlarni yuborish uchun faqat `git push` kifoya — Vercel avtomatik qayta deploy qiladi.

### Vercel’da jadval yangilanganda

Schema o‘zgargan bo‘lsa (masalan, yangi ustun), Neon’dagi bazaga qo‘lda:

```bash
DATABASE_URL="neon_connection_string" npx drizzle-kit push
```

---

## 4. Deploy — Variant B: Render

Render’da Next.js serveri uzluksiz ishlaydi, shuning uchun **Demo rejimi** taymeri
(har 60 soniyada bron, 90 soniyada buyurtma) ham ishlaydi.

Loyihada `render.yaml` tayyor. Ikki yo‘l bor:

**Yo‘l 1 — Blueprint (bir bosishda):**
<https://dashboard.render.com/blueprints> → GitHub’ni ulang → `camoon` ni tanlang →
`DATABASE_URL` ga Neon connection string’ni kiriting → **Apply**.

**Yo‘l 2 — qo‘lda:**
<https://dashboard.render.com/select?type=web> → `camoon` ni tanlang:

| Sozlama | Qiymat |
| --- | --- |
| Runtime | Node |
| Branch | `main` |
| Build Command | `npm install && npm run build` |
| Start Command | `npm run start` |
| Instance Type | Free |
| Health Check Path | `/api/health` |

Environment Variables ga `DATABASE_URL` (Neon) ni qo‘shing.

> **Eslatma:** Render’ning bepul rejasi 15 daqiqa bo‘sh turgach servaysni “uxlatadi”.
> Birinchi so‘rov 30–60 soniya davom etishi mumkin. Bu bepul rejaga xos.

---

## 5. Deploydan keyin tekshirish

1. Saytni oching → `/venues` sahifasida 6 ta restoran va kafe ko‘rinadi.
2. **Demo kirish** tugmasi orqali **Mehmon**, **Menejer** va **Admin** rolini sinab ko‘ring.
3. `/table/5` — QR stol xizmati sahifasi.

Birinchi so‘rovda demo menyular, zallar va stollar avtomatik yaratiladi.

---

## 6. Muammolarga yechim

| Muammo | Yechim |
| --- | --- |
| `DATABASE_URL is required` | Vercel/Render’dagi Environment Variables’da `DATABASE_URL` borligini tekshiring, so‘ng qayta deploy qiling. |
| Sahifada `relation "safar_accounts" does not exist` | 2.1-bosqichdagi `npx drizzle-kit push` Neon’ga qarshi bajarilmagan. |
| Neon ulanishida `too many connections` | Pooled (katta hovuzli) connection string’ni ishlatganingizni tekshiring — direct emas. |
| Demo tugmalari ko‘rinmayapti | `CAMOON_DISABLE_DEMO_ACCESS` qiymati `true` bo‘lmasligi kerak. |
| Parol bilan kirish ishlamayapti | Demo hisoblari parolsiz — faqat demo tugmalari ishlaydi. Shaxsiy hisob uchun ro‘yxatdan o‘ting. |

---

## 7. Muhim xavfsizlik eslatmalari

- `.env` fayli `.gitignore` ichida — **hech qachon** GitHub’ga tushmaydi.
- Neon parolini faqat Vercel/Render’ning Environment Variables qismiga kiriting.
- Bu demo loyiha: Payme va Click to‘lovlari taqlid qilinadi, haqiqiy pul yechilmaydi.
- Demo hisoblari **umumiy** — ularga shaxsiy ma’lumot kiritmang.
