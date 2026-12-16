# Camoon Android ilova (APK)

Bu papka Camoon saytini (`https://camoon.vercel.app`) Android ilova sifatida ochadi.

## Tayyor APK

GitHub Actions har `mobile/` o‘zgarishida **debug APK** yig‘adi:

1. https://github.com/charoshasanova46-dev/CaMoon/actions
2. Eng yangi **Build Camoon APK** ishini oching
3. **Artifacts** → `camoon-debug-apk` ni yuklab oling
4. Telefoningizda APK ni o‘rnating (noma’lum manbalarga ruxsat bering)

## Lokal (Android Studio)

1. JDK 17 + Android Studio o‘rnating
2. `cd mobile && npm install && npx cap sync android`
3. `npx cap open android` → **Build → Build APK(s)**
