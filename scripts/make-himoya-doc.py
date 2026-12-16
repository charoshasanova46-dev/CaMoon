# -*- coding: utf-8 -*-
from pathlib import Path
from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
from docx.shared import Pt, Cm, RGBColor

OUT = Path(__file__).resolve().parents[1] / "Camoon_Himoya_Tushuntirish.docx"


def set_run_font(run, size=12, bold=False, color=None):
    run.font.name = "Times New Roman"
    run._element.rPr.rFonts.set(qn("w:eastAsia"), "Times New Roman")
    run.font.size = Pt(size)
    run.bold = bold
    if color:
        run.font.color.rgb = color


def add_title(doc, text):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run(text)
    set_run_font(run, 18, True)


def add_subtitle(doc, text):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run(text)
    set_run_font(run, 12, False, RGBColor(0x44, 0x44, 0x44))


def add_h1(doc, text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(14)
    p.paragraph_format.space_after = Pt(6)
    run = p.add_run(text)
    set_run_font(run, 14, True)


def add_h2(doc, text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(10)
    p.paragraph_format.space_after = Pt(4)
    run = p.add_run(text)
    set_run_font(run, 12, True)


def add_p(doc, text):
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(6)
    p.paragraph_format.first_line_indent = Cm(0.75)
    p.paragraph_format.line_spacing = 1.3
    run = p.add_run(text)
    set_run_font(run, 12)


def add_bullet(doc, text):
    p = doc.add_paragraph(style="List Bullet")
    p.paragraph_format.space_after = Pt(3)
    p.paragraph_format.line_spacing = 1.25
    # clear default and set font
    if p.runs:
        p.runs[0].text = text
        set_run_font(p.runs[0], 12)
    else:
        run = p.add_run(text)
        set_run_font(run, 12)


def add_code(doc, text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(4)
    p.paragraph_format.space_after = Pt(8)
    p.paragraph_format.left_indent = Cm(0.5)
    run = p.add_run(text)
    run.font.name = "Consolas"
    run._element.rPr.rFonts.set(qn("w:eastAsia"), "Consolas")
    run.font.size = Pt(10)


def main():
    doc = Document()
    section = doc.sections[0]
    section.top_margin = Cm(2)
    section.bottom_margin = Cm(2)
    section.left_margin = Cm(2.5)
    section.right_margin = Cm(2)

    add_title(doc, "CAMOON — RESTORAN VA KAFELAR PLATFORMASI")
    add_subtitle(doc, "Frontend, Backend, AI agent va Deploy")
    add_subtitle(doc, "Himoya / taqdimot uchun to‘liq tushuntirish (0dan)")
    add_subtitle(doc, "Muallif: Charos Hasanova  ·  charoshasanova46@gmail.com")
    add_subtitle(doc, "Jonli sayt: https://camoon.vercel.app")
    add_subtitle(doc, "GitHub: https://github.com/charoshasanova46-dev/CaMoon")

    add_h1(doc, "1. Kirish — loyiha nima?")
    add_p(
        doc,
        "Camoon — Toshkentdagi oltita namunaviy restoran va kafe uchun web-platforma. "
        "Foydalanuvchi (mehmon) restoranlarni ko‘radi, menyuni ochadi, stol bron qiladi, "
        "buyurtma beradi. Xodimlar (ofitsiant, oshpaz, kassir, menejer, admin) alohida panel "
        "orqali ishlaydi. Qo‘shimcha ravishda saytda «Qo‘llab-quvvatlash» AI chati bor — "
        "u saytdagi joriy ma’lumotlar asosida savol-javob qiladi.",
    )
    add_p(
        doc,
        "Asosiy g‘oya: bitta zamonaviy web-ilova ichida frontend (ko‘rinish), backend "
        "(biznes-logika va API), ma’lumotlar bazasi va sun’iy intellekt agentini birlashtirish. "
        "Loyiha bepul xizmatlar orqali internetga chiqarilgan: GitHub (kod), Neon (PostgreSQL), "
        "Vercel (hosting), Groq (bepul LLM API).",
    )
    add_p(doc, "Asosiy texnologiyalar:")
    add_bullet(doc, "Next.js 16 (App Router) + React 19 — frontend va backend bir loyihada")
    add_bullet(doc, "TypeScript — tip xavfsizligi")
    add_bullet(doc, "Drizzle ORM + PostgreSQL — ma’lumotlar bazasi")
    add_bullet(doc, "UZ / RU / EN — ko‘p tillilik")
    add_bullet(doc, "Groq API — aqlli qo‘llab-quvvatlash AI (ixtiyoriy kalit)")

    add_h1(doc, "2. Umumiy arxitektura (sxema)")
    add_p(
        doc,
        "Foydalanuvchi brauzerda saytni ochadi. Sahifalar React komponentlari orqali chiziladi. "
        "Ma’lumot olish yoki saqlash kerak bo‘lganda brauzer serverdagi API endpointlarga "
        "JSON so‘rov yuboradi. Server PostgreSQL bazasiga murojaat qiladi. AI chat uchun "
        "alohida /api/support ishlaydi: avval sayt katalogidan bilim yig‘iladi, keyin "
        "(kalit bo‘lsa) Groq LLM chaqiriladi.",
    )
    add_code(
        doc,
        "[Brauzer / Frontend]\n"
        "  React sahifalar + SupportChat\n"
        "           |\n"
        "           |  fetch (JSON)\n"
        "           v\n"
        "[Next.js Backend / API]\n"
        "  /api/restaurant  ->  menyu, bron, buyurtma, auth, menejer\n"
        "  /api/support     ->  AI agent\n"
        "  /api/health      ->  tizim holati\n"
        "           |\n"
        "     +-----+------+\n"
        "     v            v\n"
        "[Neon Postgres]  [Groq LLM]\n"
        "  menyu, bron     tabiiy til javobi\n"
        "  buyurtma        + sayt konteksti",
    )
    add_p(
        doc,
        "Muhim: frontend to‘g‘ridan-to‘g‘ri bazaga ulanmaydi. Barcha muhim amallar "
        "serverda tekshiriladi (rol, sessiya, rate-limit). Bu xavfsizlik va to‘g‘ri "
        "biznes-qoidalarni ta’minlaydi.",
    )

    add_h1(doc, "3. Frontend — foydalanuvchi interfeysi")
    add_h2(doc, "3.1. Frontend nima?")
    add_p(
        doc,
        "Frontend — foydalanuvchi ko‘radigan va bosadigan qism: tugmalar, menyular, "
        "formalar, chat oynasi. Camoon’da frontend Next.js App Router sahifalari va "
        "React komponentlari sifatida yozilgan. Asosiy papkalar: src/app/(public)/ "
        "(sahifalar) va src/components/ (qayta ishlatiladigan UI).",
    )

    add_h2(doc, "3.2. Asosiy sahifalar")
    add_bullet(doc, "/ — bosh sahifa (hero, joylar ro‘yxati)")
    add_bullet(doc, "/venues va /venues/[id] — restoran/kafe katalogi va tafsilot")
    add_bullet(doc, "/menu?venue=... — tanlangan joyning menyusi")
    add_bullet(doc, "/booking?venue=... — stol bron qilish")
    add_bullet(doc, "/cabinet — mehmon kabineti (buyurtmalar, bronlar, bonuslar)")
    add_bullet(doc, "/auth — kirish, ro‘yxatdan o‘tish, demo rollar")
    add_bullet(doc, "/manager — xodimlar paneli")
    add_bullet(doc, "/table/[raqam] — QR orqali stol sahifasi")

    add_h2(doc, "3.3. Muhim UI qismlari")
    add_bullet(
        doc,
        "PublicShell — barcha ochiq sahifalarni o‘rab turadi: header, footer, savat, "
        "SupportChat (qo‘llab-quvvatlash tugmasi).",
    )
    add_bullet(
        doc,
        "support-chat.tsx — pastki o‘ngdagi «Qo‘llab-quvvatlash» tugmasi va chat oynasi. "
        "Foydalanuvchi xabar yozganda brauzer /api/support ga POST yuboradi.",
    )
    add_bullet(
        doc,
        "i18n — til tizimi. Interfeys o‘zbekcha, ruscha va inglizcha ishlaydi; tanlov saqlanadi.",
    )
    add_bullet(doc, "Savat (cart) — taomlarni yig‘ish, yetkazib berish yoki zaldа buyurtma.")

    add_h2(doc, "3.4. Frontend qanday ma’lumot oladi?")
    add_p(
        doc,
        "Komponentlar request/fetch orqali backendga murojaat qiladi. Masalan, menyu "
        "yuklash, bron yaratish, chatga xabar yuborish. Javob JSON formatida keladi va "
        "ekranda ko‘rsatiladi. Shuning uchun frontend «chiroyli qavat», backend esa "
        "«miya va ombor» hisoblanadi.",
    )

    add_h1(doc, "4. Backend — server va ma’lumotlar")
    add_h2(doc, "4.1. Backend nima?")
    add_p(
        doc,
        "Backend — serverda ishlaydigan mantiq: foydalanuvchini tekshirish, bazadan "
        "o‘qish/yozish, buyurtma va bron qoidalarini bajarish, AI ga kontekst berish. "
        "Camoon’da alohida Express server yo‘q — Next.js ichidagi API Route’lar backend "
        "vazifasini bajaradi. Bu deployni soddalashtiradi: bitta loyiha, bitta hosting.",
    )

    add_h2(doc, "4.2. Asosiy API endpointlar")
    add_bullet(doc, "/api/restaurant — asosiy biznes API: menyu, bron, buyurtma, auth, admin/menejer amallari")
    add_bullet(doc, "/api/support — qo‘llab-quvvatlash AI chati")
    add_bullet(doc, "/api/health — baza ulanishi va AI kaliti bor-yo‘qligini tekshirish")

    add_h2(doc, "4.3. Ma’lumotlar bazasi")
    add_p(
        doc,
        "Ma’lumotlar PostgreSQL’da saqlanadi (production’da Neon bepul cloud). "
        "Jadvallar Drizzle ORM orqali e’lon qilinadi (src/db/schema.ts). "
        "Misollar: joylar sozlamalari, kategoriyalar, taomlar, zallar, stollar, "
        "bronlar, buyurtmalar, sharhlar, sessiyalar, bonuslar.",
    )
    add_p(
        doc,
        "Birinchi so‘rovlarda ensureSeeded() ishlaydi: agar baza bo‘sh bo‘lsa, "
        "6 ta joy uchun namunaviy menyu, zal va stollar yaratiladi. Shuning uchun "
        "demo sayt darhol to‘ldirilgan ko‘rinadi.",
    )

    add_h2(doc, "4.4. Xavfsizlik (himoyada aytish uchun)")
    add_bullet(doc, "Parollar crypto.scrypt + har bir foydalanuvchi uchun alohida salt bilan hashlanadi.")
    add_bullet(doc, "Sessiya tokenlari uzun tasodifiy qiymat; bazada faqat SHA-256 hash saqlanadi.")
    add_bullet(doc, "Rate-limit: login, ro‘yxat, bron, buyurtma, support chat — IP bo‘yicha cheklov.")
    add_bullet(doc, "Rol tekshiruvi serverda: mehmon/menejer/admin ruxsatlari alohida.")
    add_bullet(doc, "Maxfiy kalitlar (.env, GROQ_API_KEY) GitHub’ga yuklanmaydi — faqat hosting env’da.")

    add_h1(doc, "5. AI agent — qo‘llab-quvvatlash")
    add_h2(doc, "5.1. Maqsad")
    add_p(
        doc,
        "AI agent sayt ichidagi ma’lumotlarga tayanib javob beradi: qaysi restoranlar bor, "
        "taom narxi, ish vaqti, telefon, bron qanday qilinadi, lokatsiya qayerda, "
        "demo kirish qanday ishlaydi. Oddiy chatbot emas — u Camoon katalogiga «bog‘langan».",
    )

    add_h2(doc, "5.2. Uch qavatli ishlash")
    add_p(doc, "1) Frontend chat (support-chat.tsx). Foydalanuvchi xabar yozadi.")
    add_p(
        doc,
        "2) Bilim qatlami (support-knowledge.ts). Server barcha joylarning menyusi, "
        "zallari, sozlamalari, telefonlari va qisqa sharhlarini yig‘adi. Natija "
        "qisqa muddatga cache qilinadi (~45 soniya). Agar baza vaqtincha ishlamasa, "
        "seed/namuna katalogdan javob berish mumkin.",
    )
    add_p(
        doc,
        "3) Agent (support-agent.ts). Avval Groq/OpenAI kaliti bor-yo‘qligi tekshiriladi. "
        "Kalit bo‘lsa — LLM chaqiriladi va system promptga sayt ma’lumotlari qo‘yiladi. "
        "Kalit yo‘q yoki xato bo‘lsa — lokal qoida asosidagi agent ishlaydi "
        "(kalit so‘zlar + katalog qidiruv).",
    )

    add_h2(doc, "5.3. Nima uchun Oracle 23ai emas?")
    add_p(
        doc,
        "Oracle 23ai kuchli korporativ yechim, lekin Camoon bepul stackda qurilgan "
        "(Neon Postgres + Vercel). Oracle Cloud hisobi, migratsiya va qo‘shimcha xarajat "
        "talab qiladi. Shu sababli aqlli agent uchun bepul Groq API tanlandi: tez, "
        "kalit orqali ulanadi, mavjud arxitekturani buzmaydi.",
    )

    add_h2(doc, "5.4. Groq qanday ulangan?")
    add_bullet(doc, "console.groq.com da bepul API key olinadi (gsk_...).")
    add_bullet(doc, "Vercel → Project Settings → Environment Variables → GROQ_API_KEY.")
    add_bullet(doc, "Redeploy qilinadi — yangi o‘zgaruvchi runtime’da ko‘rinadi.")
    add_bullet(doc, "Hozirgi bepul model: openai/gpt-oss-20b (Llama 3.x id’lari enterprise bo‘lib qolgan).")
    add_p(
        doc,
        "Tekshiruv: /api/health javobida supportLlm: true va provider: \"groq\" bo‘lsa, "
        "kalit yuklangan. Chat javobida source: \"llm\" bo‘lsa, aqlli model ishlagan; "
        "source: \"local\" bo‘lsa, lokal agent ishlagan.",
    )

    add_h1(doc, "6. Deploy — 0dan internetga chiqarish")
    add_h2(doc, "6.1. Umumiy ketma-ketlik")
    add_p(doc, "Deploy 4 ta asosiy qadamdan iborat:")
    add_bullet(doc, "1. Kodni GitHub’ga joylash")
    add_bullet(doc, "2. PostgreSQL bazani Neon’da yaratish")
    add_bullet(doc, "3. Vercel’ga ulangani va Environment Variables qo‘yish")
    add_bullet(doc, "4. (Ixtiyoriy) Groq API key qo‘shib AI ni yoqish")

    add_h2(doc, "6.2. GitHub")
    add_p(
        doc,
        "Loyiha https://github.com/charoshasanova46-dev/CaMoon repositorysida. "
        "Commitlar muallifi: Charos Hasanova <charoshasanova46@gmail.com>. "
        "Production uchun asosiy branch — main. Har bir muhim o‘zgarish "
        "git commit + git push orqali yuboriladi.",
    )
    add_code(
        doc,
        "git add .\n"
        "git commit -m \"O‘zgarish sababi\"\n"
        "git push origin main",
    )

    add_h2(doc, "6.3. Neon (bepul PostgreSQL)")
    add_bullet(doc, "neon.tech da project ochiladi.")
    add_bullet(doc, "Pooled connection string olinadi (DATABASE_URL).")
    add_bullet(doc, "Bir marta: npx drizzle-kit push — jadvallar yaratiladi.")
    add_bullet(doc, "Shu DATABASE_URL Vercel Environment Variables’ga qo‘yiladi.")

    add_h2(doc, "6.4. Vercel (bepul hosting)")
    add_p(
        doc,
        "Vercel GitHub repositoryni import qiladi, Next.js ni avtomatik aniqlaydi, "
        "build qiladi va https://camoon.vercel.app manziliga chiqaradi. "
        "Kerakli o‘zgaruvchilar:",
    )
    add_bullet(doc, "DATABASE_URL — Neon bog‘lanish satri")
    add_bullet(doc, "CAMOON_DEMO_MODE=true — production’da demo kirishni ochish (ixtiyoriy)")
    add_bullet(doc, "GROQ_API_KEY — aqlli AI uchun (ixtiyoriy, lekin tavsiya etiladi)")
    add_p(
        doc,
        "Muhim: Environment Variables qo‘yilgandan keyin albatta Redeploy kerak. "
        "Aks holda eski deploy eski muhit bilan ishlayveradi. "
        "Keyingi safar git push qilinsa, Vercel odatda avtomatik qayta deploy qiladi.",
    )

    add_h2(doc, "6.5. Nima uchun main branch muhim?")
    add_p(
        doc,
        "Vercel Production odatda main branchni kuzatadi. Agar kod faqat boshqa "
        "branchga (masalan, release) push qilinsa, jonli sayt yangilanmasligi mumkin. "
        "Shuning uchun yakuniy ishlar main ga ham yuborilgan.",
    )

    add_h1(doc, "7. Foydalanuvchi oqimi (misol)")
    add_p(doc, "Oddiy mehmon:")
    add_bullet(doc, "Saytni ochadi → /venues dan restoran tanlaydi")
    add_bullet(doc, "Menyudan taom qo‘shadi yoki stol bron qiladi")
    add_bullet(doc, "Kerak bo‘lsa /auth orqali kiradi, /cabinet da tarixni ko‘radi")
    add_bullet(doc, "Savol bo‘lsa pastki o‘ngdagi Qo‘llab-quvvatlash AI ga yozadi")
    add_p(doc, "AI misol: «Toshkentcha palov narxi qancha?» → bazadagi narx bilan javob.")
    add_p(doc, "AI misol: «Bron qildim, lokatsiya yo‘q» → /cabinet + joy tumanlari/telefonlari.")

    add_h1(doc, "8. Himoya uchun qisqa tezislar")
    add_bullet(doc, "Loyiha full-stack: frontend + backend + DB + AI bitta Next.js ilovada.")
    add_bullet(doc, "Frontend React sahifalari; backend API route’lar; DB — PostgreSQL/Neon.")
    add_bullet(doc, "AI agent sayt katalogiga grounded; Groq kaliti bilan aqlli, kalitsiz ham ishlaydi.")
    add_bullet(doc, "Deploy zanjiri: Kod → GitHub → Vercel; maxfiy kalitlar faqat Vercel Env’da.")
    add_bullet(doc, "Xavfsizlik: hashlangan parol, sessiya, rate-limit, serverdagi rol tekshiruvi.")
    add_bullet(doc, "Natija: https://camoon.vercel.app — bepul hostingda ishlaydigan demo ERP/web-platforma.")

    add_h1(doc, "9. Xulosa")
    add_p(
        doc,
        "Camoon loyihasi restoran-kafe jarayonlarini web orqali ko‘rsatadi: mehmon "
        "uchun qulay interfeys, xodim uchun boshqaruv, ma’lumotlar uchun ishonchli baza "
        "va yordam uchun saytga bog‘langan AI agent. Frontend foydalanuvchi tajribasini "
        "beradi, backend qoidalarni va xavfsizlikni saqlaydi, AI esa tez yordam beradi. "
        "Bepul GitHub + Neon + Vercel + Groq stacki orqali loyiha 0dan internetga "
        "chiqarilgan va Charos Hasanova nomiga hujjatlashtirilgan.",
    )

    add_p(doc, "— Hujjat yakuni —")

    doc.save(OUT)
    print(OUT)


if __name__ == "__main__":
    main()
