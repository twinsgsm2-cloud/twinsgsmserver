# تقرير الأمان — TWINS GSM

## اللي اتصلّح في الكود (جاهز)

| # | المشكلة | الخطورة | الحل |
|---|---|---|---|
| 1 | مفيش CSP في أي صفحة، وGitHub Pages بيتجاهل هيدرز `firebase.json` | عالية | CSP + referrer في `<head>` كل صفحة، وهيدرز كاملة في `firebase.json` لو استضفت على Firebase |
| 2 | الملفات والروابط الخارجية بتتفتح في نفس تاب الموقع | متوسطة | `security.js`: أي ملف أو رابط خارجي يتفتح في تاب جديد بـ `noopener noreferrer`، حتى اللي بيتولّد ديناميكياً |
| 3 | الموقع ممكن يتحط جوه iframe (Clickjacking) | عالية للأدمن | منع التضمين في `security.js` و`X-Frame-Options: DENY` و`frame-ancestors 'none'` |
| 4 | سكريبت `ADM.start()` و`onerror=` مكتوبين inline، وده بيمنع CSP القوي | متوسطة | اتنقلوا لـ `admin-start.js` ومعالج عام في `security.js` |
| 5 | `data-id` في `account-requests.js` من غير تعقيم | منخفضة | `esc()` |
| 6 | رابط الملف في `control.js` من غير فحص (ممكن `javascript:`) | متوسطة | `TWINS_SECURE.safeLink()` |
| 7 | `safeHref` / `safeImg` بيقبلوا `//evil.com` | متوسطة | اتمنعت |
| 8 | صور الشات بتقبل `data:image/svg` وأي نوع | منخفضة | PNG/JPEG/WEBP/GIF بس، في الكود والقواعد |
| 9 | الحد الأدنى للباسورد 6 | متوسطة | 8 + حروف وأرقام عند التسجيل (من غير ما يتأثر الدخول للحسابات القديمة) |
| 10 | مفيش حماية ضد تخمين الباسورد | عالية | قفل مؤقت متصاعد بعد 5 محاولات فاشلة (ده حاجز إضافي، وFirebase بيحمي من ناحيته كمان) |
| 11 | قواعد Firestore: مفيش حد لحجم أو عدد حقول `requests` و`downloads` و`users` و`comments` | متوسطة | سقف للحقول والأحجام |
| 12 | `storage.rules`: كتابة من غير حد حجم أو نوع | متوسطة | إيميل مؤكد + أقل من 25MB + أنواع محددة |
| 13 | GitHub Pages بيرفع الريبو كله (قواعد، وثائق، صور تجريبية، زيبات مكررة) | متوسطة | `static.yml` بيبني `_site` بالملفات العامة بس |

## لازم تعملها بنفسك (من الكونسول، مش ممكن بالكود)

1. **Firebase App Check** مع reCAPTCHA، وفعّل Enforce على Firestore. أهم خطوة ضد البوتات والاستخدام المسيء.
2. **قيّد الـ API Key**: Google Cloud Console → Credentials → HTTP referrers (دومين موقعك فقط). المفتاح ظاهر في `firebase-config.js` وده طبيعي، لكن لازم يتقيّد.
3. **Authentication**: فعّل Email enumeration protection، وPassword policy (8+)، وشيل الدومينات الزايدة من Authorized domains.
4. **تحقق بخطوتين (MFA)** لحسابات الأدمن (`hondastore299` و`dev.asunlock`) وكمان لحساب GitHub.
5. **GitHub**: فعّل Branch protection على `main`، وSecret scanning، وخلي الريبو خاص لو ممكن.
6. **Budget alert** في Google Cloud عشان أي استخدام غير طبيعي يوصلك تنبيه.
7. **انشر القواعد**: `firebase deploy --only firestore:rules` (القواعد الجديدة متاحة في `firestore.rules`).
8. لو بتستخدم Storage فعلاً، انشر `storage.rules` وأضف `"storage": {"rules": "storage.rules"}` في `firebase.json`.

## ملاحظات

- **`proVault` بيخزّن يوزر وباسورد نص صريح** في Firestore، ويقدر يقراه أي أدمن وأي عضو PRO. لو حساب أدمن اتسرق، كل الباسوردات هتتسرب. الأفضل ما تخزنش باسوردات حساسة هناك.
- إيميلات الأدمن مكتوبة في ملفات JS عامة، فخلي حساباتهم عليها MFA وباسورد طويل.
- الـ CSP بيسمح بـ `https:` للصور (عشان الصور اللي بتحطها من لوحة التحكم)، وبـ `unsafe-inline` للـ style بس. لو ظهر أي مورد متحجب بعد النشر، افتح Console وابعت لي رسالة المخالفة.
- الملفات في `tools/` حالياً ملفات تجريبية (placeholder). افحص أي ملف حقيقي بـ antivirus قبل ما ترفعه.
