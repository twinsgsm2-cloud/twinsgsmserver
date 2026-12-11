TWINS GSM SERVER — تطبيق العملاء + تطبيق الإدارة
===============================================

التطبيقين بيقروا ويكتبوا في نفس مجموعات مشروعك (twinsgsmserver).
مفيش داتا موازية، ومفيش سيرفر جديد.


1) إيه اللي بيقراه التطبيق
--------------------------
users/{uid}            name, email, blocked            ← اسم العميل وحالة الحظر
memberships/{uid}      level:"pro", active, expiresAt  ← العضوية والصلاحية
admins/{email}         active                          ← مين أدمن/شريك
tools                  name, version, order, active    ← مكتبة الأدوات
serverPlans            name, price, currency, months   ← باقات التجديد
site/contact           (مش مستخدم حاليًا في التطبيق)


2) قواعد العرض (زي pro-expiry.js بالظبط)
----------------------------------------
- العضوية شغالة = level == "pro" و active != false و expiresAt > دلوقتي.
- موقوفة       = نفس الشروط بس active == false.
- منتهية       = expiresAt خلص.
- مفيش عضوية   = مفيش مستند memberships.

لما العضوية تنتهي، التطبيق بيقفل الأدوات في نفس اللحظة ويعرض شاشة
«عضوية PRO انتهت» مع زرار التجديد والواتساب. الحماية الحقيقية برضه في
firestore.rules (expiresAt > request.time).


3) مين يقدر يفتح تطبيق الإدارة
------------------------------
- إيميلات root المكتوبة في الـ rules (hondastore299 / dev.asunlock / twinsgsm2).
- أو أي إيميل ليه مستند في admins/{email} و active != false.

التطبيق بيحاول يقرأ admins/{email}؛ لو الصلاحيات رفضت (يعني مش أدمن)
بيروح لواجهة العميل العادية.


4) إيه اللي تطبيق الإدارة بيعمله
---------------------------------
- تجديد / تفعيل بباقة من serverPlans: بيزوّد المدة على expiresAt الحالي
  (أو من النهاردة لو منتهي)، ويحط level:"pro" و active:true.
- إيقاف / تشغيل العضوية مؤقتًا  → memberships.active
- حظر / فك حظر                  → users.blocked + memberships.active=false
- سحب العضوية                   → حذف مستند memberships


5) الرفع
--------
- ارفع فولدر app/ وفولدر vendor/ على الموقع (مثلًا twinsgsm.com/app/).
- التطبيق بيفتح twinsgsm.com/app/؛ ولو الصفحة مش متاحة بيشتغل من النسخة
  اللي جوّه التطبيق (نفس الملفات محفوظة في assets/www).


6) ملاحظة مهمة عن الأدوات
-------------------------
في موديلك الحالي PRO بتفتح كل الأدوات (proVault). مفيش في الداتا حقل
«الأدوات بتاعة العميل ده». التطبيق بيحترم memberships.tools لو موجود
(مصفوفة ids)، ولو مش موجود بيعرض كل الأدوات لمّا العضوية تكون شغالة.
لو عايز التحكم لكل عميل يبقى لازم الحقل ده يتقرأ في proVault برضه.


7) الإشعارات — محتاجة بلوك واحد في firestore.rules
--------------------------------------------------
التطبيق بيقرأ ويبعت من مجموعة notifications:
   notifications/{id}: { to: uid أو "all", title, body, from, createdAt }
   حالة القراءة بتتخزن في users/{uid}.readNotifs (مصفوفة ids).

الصق البلوك ده جوّه service cloud.firestore / match /databases/{database}/documents
(قبل match /{document=**}) وبعدين Publish:

    // الإشعارات: الأدمن بيبعت، والعميل بيقرأ إشعاره أو العام
    match /notifications/{id} {
      allow read: if request.auth != null
        && (resource.data.get('to','') == 'all'
            || resource.data.get('to','') == request.auth.uid
            || isAdmin());
      allow create: if isAdmin()
        && request.resource.data.keys().size() <= 10
        && request.resource.data.to is string
        && request.resource.data.title is string
        && request.resource.data.title.size() <= 120
        && request.resource.data.body is string
        && request.resource.data.body.size() <= 1000;
      allow update, delete: if isAdmin();
    }

لحد ما تضيفه:
- الإرسال من حساب root شغّال أصلًا (قاعدتك العامة بتسمح له).
- حساب شريك أو عميل هيشوف رسالة واضحة إن الصلاحيات رفضت.

ملحوظة: قراءة العميل لإشعاراته بتتخزن في مستنده users/{uid}.readNotifs،
وقواعدك بتسمح له يكتب في مستنده لو عدد الحقول <= 25.

8) إشعارات الموبايل (Push / FCM)
--------------------------------
مش متصلة. الإشعارات دلوقتي داخل التطبيق بس (جرس + عدّاد + قائمة).
الـ Push محتاج سيرفر أو Cloud Function بمفتاح خدمة (service account) يبعت
على أجهزة العملاء — مش حاجة بتتعمل من ملفات الموقع لوحدها.
