# Camoon Android APK

Camoon web-sayti (`https://camoon.vercel.app`) Android ilova sifatida ochiladi.
Ilova ichida to‘liq sayt ishlaydi: menyu, bron, kabinet, qo‘llab-quvvatlash AI.

## Tayyor APK

- **Asosiy fayl:** `D:\project\Camoon.apk`
- **Nusxa:** `D:\project\dist\Camoon.apk`
- **Package:** `uz.camoon.app`
- **Min Android:** 6.0+ (API 23) — deyarli barcha zamonaviy telefonlar

### Telefonga o‘rnatish

1. `Camoon.apk` ni telefonga yuboring (Telegram/USB/Drive).
2. Faylni oching → **O‘rnatish**.
3. Agar so‘ralsa: **Noma’lum manbalarga ruxsat** bering.
4. Internet yoqilgan bo‘lsin — ilova jonli saytni ochadi.

> APK — **faqat Android** uchun. iPhone uchun App Store / IPA kerak (alohida).

## Qayta yig‘ish (developer)

```bash
cd mobile
npm install
npx cap sync android
cd android
# JAVA_HOME = JDK 21, ANDROID_HOME = Android SDK
gradlew.bat assembleDebug
```

Chiqish: `mobile/android/app/build/outputs/apk/debug/app-debug.apk`

## Texnik qisqa

| Band | Qiymat |
| --- | --- |
| Texnologiya | Capacitor 7 (WebView) |
| Package | `uz.camoon.app` |
| URL | `https://camoon.vercel.app` |
| Papka | `mobile/` |

Sayt Vercel’da yangilansa, ilova ham yangi kontentni ko‘rsatadi (qayta APK yig‘ish shart emas).
