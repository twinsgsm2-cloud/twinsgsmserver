# لماذا بيقول «الكود مش صالح أو استخدمته قبل كده»؟

الرسالة دي مش جاية من الكود نفسه، دي رسالة عامة في `twins-extra.js` بتظهر لما Firestore يرفض العملية بـ `permission-denied` (أو الكود مستخدم/موقوف/منتهي).

## الترتيب اللي لازم يتعمل (مهم جداً)

1. **انشر قواعد Firestore** على مشروع `twinsgsmserver` (مش كافي ترفع الملف على GitHub Pages / Hosting):
   - افتح https://console.firebase.google.com/project/twinsgsmserver/firestore/rules
   - الصق محتوى `firestore.rules` واضغط **Publish**، أو:
     ```bash
     npm install -g firebase-tools
     firebase login
     firebase use twinsgsmserver
     firebase deploy --only firestore:rules
     ```
   - رفع الموقع بـ GitHub Pages (`static.yml`) بينشر الملفات الثابتة بس، **مش القواعد**.

2. **أكّد إيميل الحساب اللي بيفعّل الكود**. القواعد بتطلب `request.auth.token.email_verified == true`.
   - بعد التسجيل افتح رسالة Firebase في البريد.
   - لو أكّدت الإيميل أثناء تسجيل الدخول، اعمل logout/login أو استخدم النسخة المعدّلة اللي بتعمل `reload()` + `getIdToken(true)`.

3. **تأكد إن مستند الكود في `proCodes` سليم**:
   - `active: true`
   - `used` أقل من `maxUses`
   - `days` و `maxUses` أرقام (مش نصوص)
   - `expiresAt` إما غير موجود أو تاريخ في المستقبل

4. **تأكد إن العضو مش محظور**: مستند `users/{uid}` لازم `blocked` يكون `false` أو غير موجود.

5. لو الكود `maxUses: 1` واتستخدم بالفعل، هيظهر «الكود اتستخدم بالكامل». لو نفس المستخدم حاول تاني، مستند `redemptions/CODE_UID` موجود و Firestore هيرفض التحديث — ده متوقع.

## لو ظهر «تعذّر تحميل العضوية.»

دي رسالة عامة في `account-pro.js` (السطر 55) بتظهر لما قراءة `memberships/{uid}` تفشل. القاعدة هي:

```js
match /memberships/{uid} { allow read: if isOwner(uid) || isAdmin(); }
```

يعني السبب غالباً إن **القواعد مش منشورة** (أو منشورة على مشروع غلط)، فالقراءة مرفوضة بـ `permission-denied`. النسخة المعدّلة بقت تطبع الخطأ الحقيقي في Console وتعرض `code` جنب الرسالة.

## إيه اللي اتعدّل في النسخة دي

- `account-pro.js` / `pro-tab.js`:
  - `console.error` مع عرض `e.code` ورسالة Firestore بدل «تعذّر…» المبهمة.
- `twins-extra.js`:
  - فحص صريح لـ `user.emailVerified === false` مع رسالة واضحة وزر «إعادة إرسال التأكيد».
  - تحديث توكن Firebase بعد تأكيد الإيميل (`reload()` + `getIdToken(true)`).
  - رسالة أدق عند `permission-denied` بدل الرسالة المبهمة، مع `console.error` بالخطأ الأصلي (افتح Console عشان تشوف السبب).
  - حماية من `expiresAt` كنص/تاريخ بدل Timestamp، ومن `days` / `maxUses` كنصوص.

> ملاحظة: لو القواعد مش منشورة، أي تعديل في JavaScript مش هيحل المشكلة. انشر القواعد أولاً.
