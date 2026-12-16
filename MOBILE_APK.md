# Camoon Android APK

Camoon web-sayti (`https://camoon.vercel.app`) Android ilova sifatida ochiladi.
Ilova ichida to‘liq sayt ishlaydi: menyu, bron, kabinet, qo‘llab-quvvatlash AI.

## APK ni qayerdan olish

### Usul 1 — GitHub Actions (tavsiya)

1. Kod `main` ga push qilingandan keyin Actions ishga tushadi.
2. Ochiladi: https://github.com/charoshasanova46-dev/CaMoon/actions
3. **Build Camoon APK** → muvaffaqiyatli run → **Artifacts** → `camoon-debug-apk`
4. Yuklab olingan `app-debug.apk` ni telefonga ko‘chiring va o‘rnating.

> Birinchi marta: telefon sozlamalarida «Noma’lum manbalardan o‘rnatish» ga ruxsat bering.

### Usul 2 — Android Studio (kompyuterda)

1. JDK 17+ va Android Studio o‘rnating.
2. Terminalda:

```bash
cd mobile
npm install
npx cap sync android
npx cap open android
```

3. Android Studio: **Build → Build Bundle(s) / APK(s) → Build APK(s)**
4. APK yo‘li: `mobile/android/app/build/outputs/apk/debug/app-debug.apk`

## Texnik qisqa

| Band | Qiymat |
| --- | --- |
| Texnologiya | Capacitor 7 (WebView) |
| Package | `uz.camoon.app` |
| URL | `https://camoon.vercel.app` |
| Papka | `mobile/` |

Sayt Vercel’da yangilansa, ilova ham yangi kontentni ko‘rsatadi (qayta APK yig‘ish shart emas).
