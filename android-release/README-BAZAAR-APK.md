# راهنمای خروجی گرفتن فایل APK اختصاصی فایلینکس برای انتشار در کافه‌بازار

## مشخصات اختصاصی اپلیکیشن
- **نام اپلیکیشن:** فایلینکس
- **پکیج نیم (Package Name / Application ID):** `ir.filelinx.app`
- **مسیر فایل کی‌استور اختصاصی (غیراشتراکی):** `android-release/filinex-release.keystore`
- **نوع کی‌استور:** `PKCS12` (RSA 2048-bit، اعتبار ۲۷ سال، سازگار با Android Studio، Gradle و کافه‌بازار)
- **نام مستعار (Key Alias):** `filinex`
- **اثر انگشت عمومی SHA-256:** `91:9E:FF:F1:E2:4C:77:FC:D3:E0:F5:8B:8B:89:E3:D3:EA:5B:30:CC:63:24:38:56:BD:BD:B2:FC:46:A8:69:F3`

> **نکته امنیتی بسیار مهم:** فایل `android-release/filinex-release.keystore` و رمز عبور اختصاصی آن (`android-release/keystore.properties`) در `.gitignore` ثبت شده‌اند تا در مخازن عمومی آپلود نشوند. این فایل را حتماً در جای امن نگهداری کنید؛ برای تمام به‌روزرسانی‌های آینده در کافه‌بازار به همین کلید اختصاصی نیاز خواهید داشت.

---

## مراحل ساخت فایل APK امضاشده (روش پیشنهادی Capacitor + Android Studio)

1. پس از دانلود پروژه روی سیستم خود، وابستگی‌ها را نصب و نسخه نهایی وب را بسازید:
   ```bash
   npm install
   npm run build
   ```
2. پلتفرم اندروید Capacitor را اضافه و همگام‌سازی کنید:
   ```bash
   npm install @capacitor/core @capacitor/cli @capacitor/android
   npx cap add android
   npx cap sync android
   ```
3. فایل نمونه `android-release/keystore.properties.example` را با نام `android-release/keystore.properties` کپی کرده و رمز عبور کی‌استور خود را در آن وارد کنید.
4. در انتهای فایل `android/app/build.gradle` این خط را اضافه کنید:
   ```gradle
   apply from: '../../android-release/signing-config.gradle'
   ```
5. فایل APK نهایی امضاشده (Release) را بسازید:
   ```bash
   cd android
   ./gradlew assembleRelease
   ```
6. فایل آماده انتشار برای **کافه‌بازار** در مسیر زیر ساخته می‌شود:
   ```
   android/app/build/outputs/apk/release/app-release.apk
   ```
