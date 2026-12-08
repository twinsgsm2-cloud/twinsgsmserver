/* TWINS GSM — Quick control panel: one page, full site control */
(function () {
  "use strict";

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* أرقام عربية (٣٠٠) أو إنجليزية (300) — الاتنين بيتقروا صح */
  var TNum = window.TWINS_NUM || {
    toLatin: function (v) {
      return String(v == null ? "" : v)
        .replace(/[٠-٩]/g, function (d) { return String("٠١٢٣٤٥٦٧٨٩".indexOf(d)); })
        .replace(/[۰-۹]/g, function (d) { return String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)); })
        .replace(/[٫،]/g, ".").replace(/[٬\u00A0\s]/g, "").replace(/[^0-9.]/g, "");
    },
    parse: function (v) { var n = Number(String(v).replace(/[٠-٩]/g, function (d) { return String("٠١٢٣٤٥٦٧٨٩".indexOf(d)); })); return isFinite(n) ? n : 0; }
  };
  var PRIMARY = "hondastore299@gmail.com";
  var ROOTS = ["hondastore299@gmail.com", "dev.asunlock@gmail.com"];
  var SUPERS = ["twinsgsm2@gmail.com"];

  var auth = null, db = null, storage = null, isPrimary = false, toastTimer = null;

  function esc(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#039;");
  }

  function toast(msg) {
    var el = $("#toast");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 3600);
  }

  function showError(msg) {
    var el = $("#loginError");
    if (!el) return;
    el.textContent = msg;
    el.hidden = !msg;
  }

  function friendlyLoginError(err) {
    var code = (err && err.code) ? String(err.code) : "";
    var map = {
      "auth/invalid-credential": "الإيميل أو كلمة المرور غلط. لو غيّرت الباسورد، جرّب الجديد.",
      "auth/wrong-password": "كلمة المرور غلط.",
      "auth/user-not-found": "مفيش حساب بالايميل ده في Firebase Authentication.",
      "auth/user-disabled": "الحساب ده معطّل من Firebase Console.",
      "auth/too-many-requests": "محاولات كثيرة جداً — الحساب مقفول مؤقتاً. استنى دقائق أو أعد تعيين الباسورد.",
      "auth/network-request-failed": "مش قادر أوصل بـ Firebase — تأكد من الإنترنت ومن الدومين المصرح به.",
      "auth/unauthorized-domain": "الدومين ده مش مضاف في Firebase → Authentication → Settings → Authorized Domains.",
      "auth/web-storage-unsupported": "المتصفح بيمنع تخزين Firebase. افتح الموقع من رابط حقيقي (مش ملف محلي).",
      "auth/invalid-api-key": "إعدادات firebase-config.js غلط أو المشروع اتقفل.",
      "auth/operation-not-allowed": "الدخول بالإيميل والباسورد مش مفعّل في Firebase Authentication.",
      "auth/timeout": "الطلب استغرق أكتر من 15 ثانية ومفيش رد — غالباً الدومين مش مصرّح أو الشبكة محجوبة."
    };
    return map[code] || (err && err.message ? err.message : "خطأ غير متوقع. حاول تاني.");
  }

  function setLoginBusy(busy) {
    var btn = $("#loginBtn");
    if (!btn) return;
    btn.disabled = !!busy;
    btn.textContent = busy ? "جاري الدخول…" : "دخول";
  }

  function withTimeout(promise, ms) {
    return Promise.race([
      promise,
      new Promise(function (_, reject) {
        setTimeout(function () {
          var e = new Error("timeout");
          e.code = "auth/timeout";
          reject(e);
        }, ms || 15000);
      })
    ]);
  }

  function fillDiag() {
    var el = $("#loginDiag");
    if (!el) return;
    var cfg = window.TWINS_FIREBASE_CONFIG || {};
    var where = location.host || "ملف محلي (file://) — الدخول مش هيشتغل من هنا";
    el.textContent = "المشروع: " + (cfg.projectId || "—") + " · الرابط: " + where;
  }

  function safeName(name) {
    return String(name || "file").replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "file";
  }

  // لو Storage مش مفعّل: الصور بتتحفظ مباشرة في قاعدة البيانات.
  // المقاس (العرض والارتفاع) بيتاخد اوتوماتيك من الصورة الأصلية، من غير حد ثابت —
  // الضغط بيحصل على الجودة أولاً، ولو لسه الصورة كبيرة بنصغّرها بنسبتها الأصلية.
  function compressImage(file) {
    return new Promise(function (resolve, reject) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var w = Math.max(1, img.naturalWidth || img.width);
        var h = Math.max(1, img.naturalHeight || img.height);
        var q = 0.82, d = "", c, ctx;
        for (var i = 0; i < 8; i++) {
          c = document.createElement("canvas");
          c.width = w; c.height = h;
          ctx = c.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          d = c.toDataURL("image/jpeg", q);
          if (d.length <= 330000) break;
          if (q > 0.5) q -= 0.1; else { w = Math.max(1, Math.round(w * 0.85)); h = Math.max(1, Math.round(h * 0.85)); }
        }
        URL.revokeObjectURL(url);
        resolve(d);
      };
      img.onerror = function () { reject(new Error("تعذر قراءة الصورة.")); };
      img.src = url;
    });
  }

  function uploadFile(file, dir) {
    if (!storage) {
      if (file.type && file.type.indexOf("image/") === 0 && dir === "works") return compressImage(file);
      return Promise.reject(new Error("Firebase Storage غير مفعّل — الصق رابط الملف بدلاً من الرفع."));
    }
    var ref = storage.ref().child(dir + "/" + Date.now() + "-" + safeName(file.name));
    return ref.put(file).then(function () { return ref.getDownloadURL(); });
  }


  (function () { var t = "نسخة اللوحة: " + (window.TWINS_BUILD || "?"); ["#buildLogin", "#buildSide"].forEach(function (s) { var e = document.querySelector(s); if (e) e.textContent = t; }); })();

  /* ---------------- الأيقونات والمجموعات ---------------- */
  var ICONS = {
    overview: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
    serverPlans: '<path d="M20 12V8H6a2 2 0 0 1 0-4h12v4"/><path d="M4 6v12a2 2 0 0 0 2 2h14v-4"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/>',
    serverResults: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    serverTools: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/>',
    serverFaqs: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
    serverSettings: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
    hubWork: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
    hubTool: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/>',
    works: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
    tools: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
    services: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
    stats: '<path d="M3 3v18h18"/><path d="M7 16v-5M12 16V8M17 16v-3"/>',
    steps: '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
    testimonials: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
    faqs: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
    toolCategories: '<path d="M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4z"/><circle cx="7.5" cy="7.5" r=".5"/>',
    workCategories: '<path d="M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4z"/><circle cx="7.5" cy="7.5" r=".5"/>',
    site: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
    requests: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.7 4H7.3a2 2 0 0 0-1.8 1.1z"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    downloads: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    admins: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>'
  };
  function ico(id) {
    return '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[id] || ICONS.overview) + '</svg>';
  }
  var GROUPS = [
    { t: "الرئيسية", ids: ["overview"] },
    { t: "النشر (الأعمال والأدوات)", ids: ["hubWork", "hubTool"] },
    { t: "صفحة السيرفر", ids: ["serverPlans", "serverSettings", "serverFaqs"] },
    { t: "محتوى الموقع", ids: ["services", "stats", "steps", "testimonials", "faqs", "site"] },
    { t: "العملاء", ids: ["requests", "users", "downloads"] },
    { t: "الإدارة", ids: ["admins"] },
    { t: "متقدم (أقسام منفصلة)", adv: true, ids: ["serverResults", "serverTools", "works", "tools", "toolCategories", "workCategories"] }
  ];

  /* ---------------- Sections ---------------- */

  var SECTIONS = [
    { id: "overview", title: "نظرة عامة", icon: "", desc: "ملخص سريع وروابط مباشرة لأهم الأقسام.", special: true },
    {
      id: "works", title: "الصور والأعمال", icon: "🖼",
      desc: "الصورة اللي بتظهر في معرض الأعمال مع الموديل والوصف.",
      imageKey: "image",
      titleFn: function (d) { return d.model || "جهاز بدون اسم"; },
      subFn: function (d) { return (d.brand || "—") + " · " + (d.desc || ""); },
      fields: [
        { key: "brand", label: "البراند", type: "text", required: true },
        { key: "model", label: "الموديل", type: "text", required: true },
        { key: "category", label: "التصنيف", type: "select", options: ["iphone", "samsung", "xiaomi", "tablet", "other"] },
        { key: "image", label: "صورة العمل", type: "image", full: true, hint: "الصق رابط صورة أو ارفع صورة من جهازك." },
        { key: "desc", label: "الوصف", type: "textarea", full: true },
        { key: "order", label: "الترتيب", type: "number" }
      ]
    },
    {
      id: "tools", title: "الأدوات والتحميلات", icon: "⬇",
      desc: "أسماء الأدوات وملفات التحميل. اكتب مسار الملف أو ارفع ZIP.",
      fileKey: "file",
      titleFn: function (d) { return d.name || "أداة بدون اسم"; },
      subFn: function (d) { return (d.tag || d.category || "—") + " · " + (d.version || "v1.0") + " · " + (d.size || "—"); },
      fields: [
        { key: "name", label: "اسم الأداة", type: "text", required: true, full: true },
        { key: "desc", label: "الوصف", type: "textarea", full: true },
        { key: "category", label: "التصنيف", type: "select", options: ["frp", "network", "flash"] },
        { key: "tag", label: "الوسم الظاهر", type: "text" },
        { key: "version", label: "الإصدار", type: "text" },
        { key: "size", label: "الحجم", type: "text" },
        { key: "file", label: "ملف التحميل", type: "file", full: true, hint: "مثال: tools/twins-flash-guide.zip أو رابط مباشر." },
        { key: "order", label: "الترتيب", type: "number" },
        { key: "hot", label: "أداة مميزة", type: "checkbox" }
      ]
    },
    {
      id: "services", title: "الخدمات والأسعار", icon: "⚙",
      desc: "البطاقات والأسعار اللي بتظهر للأعضاء المسجلين.",
      titleFn: function (d) { return d.title || "خدمة بدون اسم"; },
      subFn: function (d) { return (d.price ? d.price + " · " : "") + (d.desc || ""); },
      fields: [
        { key: "title", label: "عنوان الخدمة", type: "text", required: true },
        { key: "tag", label: "النوع ", type: "text" },
        { key: "icon", label: "الأيقونة", type: "select", options: ["bolt", "lock", "globe", "signal", "laptop", "shield"] },
        { key: "desc", label: "الوصف", type: "textarea", full: true, required: true },
        { key: "price", label: "السعر", type: "text" },
        { key: "priceNote", label: "ملاحظة السعر", type: "text" },
        { key: "order", label: "الترتيب", type: "number" }
      ]
    },
    {
      id: "stats", title: "إحصائيات الموقع", icon: "📊",
      desc: "الأرقام تحت قسم البداية زي عدد الأجهزة.",
      titleFn: function (d) { return d.value || "—"; },
      subFn: function (d) { return d.label || ""; },
      fields: [
        { key: "value", label: "القيمة", type: "text", required: true },
        { key: "label", label: "الوصف", type: "text", required: true },
        { key: "order", label: "الترتيب", type: "number" }
      ]
    },
    {
      id: "steps", title: "خطوات العمل", icon: "🧭",
      desc: "الخطوات الثلاث اللي بتظهر في صفحة الموقع.",
      titleFn: function (d) { return d.title || "خطوة"; },
      subFn: function (d) { return d.desc || ""; },
      fields: [
        { key: "title", label: "العنوان", type: "text", required: true },
        { key: "desc", label: "الوصف", type: "textarea", full: true },
        { key: "order", label: "الترتيب", type: "number" }
      ]
    },
    {
      id: "testimonials", title: "آراء العملاء", icon: "⭐",
      desc: "آراء العملاء اللي بتظهر في الموقع.",
      titleFn: function (d) { return d.name || "عميل"; },
      subFn: function (d) { return d.text || ""; },
      fields: [
        { key: "name", label: "الاسم", type: "text", required: true },
        { key: "role", label: "الوصف", type: "text" },
        { key: "text", label: "الرأي", type: "textarea", full: true, required: true },
        { key: "order", label: "الترتيب", type: "number" }
      ]
    },
    {
      id: "faqs", title: "الأسئلة الشائعة", icon: "❓",
      desc: "الأسئلة والأجوبة في آخر الصفحة.",
      titleFn: function (d) { return d.q || "سؤال بدون عنوان"; },
      subFn: function (d) { return d.a || ""; },
      fields: [
        { key: "q", label: "السؤال", type: "text", required: true, full: true },
        { key: "a", label: "الإجابة", type: "textarea", full: true, required: true },
        { key: "order", label: "الترتيب", type: "number" }
      ]
    },
    {
      id: "toolCategories", title: "تصنيفات الأدوات", icon: "🏷",
      desc: "فلتر البحث في قسم الأدوات.",
      titleFn: function (d) { return d.label || "—"; },
      subFn: function (d) { return "id: " + (d.id || "—"); },
      fields: [
        { key: "label", label: "الاسم الظاهر", type: "text", required: true },
        { key: "id", label: "المعرّف", type: "text", required: true },
        { key: "order", label: "الترتيب", type: "number" }
      ]
    },
    {
      id: "workCategories", title: "تصنيفات الأعمال", icon: "🏷",
      desc: "فلتر معرض الأعمال.",
      titleFn: function (d) { return d.label || "—"; },
      subFn: function (d) { return "id: " + (d.id || "—"); },
      fields: [
        { key: "label", label: "الاسم الظاهر", type: "text", required: true },
        { key: "id", label: "المعرّف", type: "text", required: true },
        { key: "order", label: "الترتيب", type: "number" }
      ]
    },
    { id: "hubWork", title: "الأعمال والعمليات", icon: "", desc: "عملية أو عمل واحد بصور قبل/بعد، وتختار تنشره في صفحة السيرفر أو معرض الموقع أو برو (أو أكتر من مكان) بضغطة.", special: true },
    { id: "hubTool", title: "الأدوات", icon: "", desc: "أداة واحدة بشعارها ورابط تحميلها، وتختار تظهر في صفحة السيرفر أو قسم الأدوات أو برو.", special: true },
    { id: "serverPlans", title: "جدول الأسعار (الباقات)", icon: "", desc: "عدّل الأسعار والمدد والمميزات كلها من مكان واحد، ثم اضغط «حفظ كل التعديلات».", special: true },
    {
      id: "serverTools", title: "السيرفر: الأدوات", icon: "◧",
      desc: "الأدوات اللي بتظهر في صفحة السيرفر مع صورتها ورابط التحميل.",
      imageKey: "image",
      titleFn: function (d) { return d.name || "أداة بدون اسم"; },
      subFn: function (d) { return (d.tag || "—") + " · " + (d.link && d.link !== "#" ? "فيه رابط" : "من غير رابط"); },
      fields: [
        { key: "name", label: "اسم الأداة", type: "text", required: true },
        { key: "tag", label: "الوسم (FRP / Flash...)", type: "text" },
        { key: "image", label: "شعار أو صورة الأداة", type: "image", full: true, hint: "الصق رابط صورة أو ارفع صورة من جهازك — المقاس بيتاخد اوتوماتيك من الصورة." },
        { key: "link", label: "رابط التحميل", type: "text", full: true },
        { key: "desc", label: "ملاحظة قصيرة", type: "textarea", full: true },
        { key: "order", label: "الترتيب", type: "number" }
      ]
    },
    {
      id: "serverResults", title: "السيرفر: عمليات المشتركين", icon: "◧",
      desc: "كل عملية بصورة قبل وبعد. بتظهر في معرض منظم بفلتر وبحث.",
      imageKey: "after",
      titleFn: function (d) { return d.device || "جهاز بدون اسم"; },
      subFn: function (d) { return (d.service || "—") + " · " + (d.category || "other"); },
      fields: [
        { key: "device", label: "الجهاز (الموديل)", type: "text", required: true },
        { key: "service", label: "العملية (مثلاً FRP Bypass)", type: "text", required: true },
        { key: "tool", label: "الأداة المستخدمة", type: "text" },
        { key: "category", label: "التصنيف", type: "select", options: ["frp", "unlock", "flash", "network", "other"] },
        { key: "before", label: "صورة قبل", type: "image", full: true, hint: "الصق رابط صورة أو ارفع صورة — المقاس بيتاخد اوتوماتيك من الصورة." },
        { key: "after", label: "صورة بعد", type: "image", full: true, hint: "الصق رابط صورة أو ارفع صورة — المقاس بيتاخد اوتوماتيك من الصورة." },
        { key: "subscriber", label: "اسم المشترك (اختياري)", type: "text" },
        { key: "date", label: "التاريخ (نص حر)", type: "text" },
        { key: "note", label: "ملاحظة", type: "textarea", full: true },
        { key: "order", label: "الترتيب", type: "number" }
      ]
    },
    {
      id: "serverFaqs", title: "السيرفر: الأسئلة الشائعة", icon: "◧",
      desc: "أسئلة صفحة السيرفر (وبتتحول لبيانات منظمة لجوجل تلقائياً).",
      titleFn: function (d) { return d.q || "سؤال بدون عنوان"; },
      subFn: function (d) { return d.a || ""; },
      fields: [
        { key: "q", label: "السؤال", type: "text", required: true, full: true },
        { key: "a", label: "الإجابة", type: "textarea", full: true, required: true },
        { key: "order", label: "الترتيب", type: "number" }
      ]
    },
    { id: "serverSettings", title: "السيرفر: الإعدادات", icon: "◧", desc: "عنوان الصفحة وسعر الدولار والفيديو والتنبيه.", special: true },
    { id: "site", title: "بيانات التواصل", icon: "✆", desc: "رقم واتساب والإيميل والروابط.", special: true },
    { id: "requests", title: "طلبات العملاء", icon: "📥", desc: "تابع الطلبات وغيّر حالتها.", special: true },
    { id: "users", title: "الأعضاء المسجلين", icon: "👥", desc: "كل من عمل حساب (للقراءة فقط).", special: true },
    { id: "downloads", title: "سجل التحميلات", icon: "📈", desc: "آخر التحميلات (للقراءة فقط).", special: true },
    { id: "admins", title: "الشركاء / الأدمنز", icon: "🔑", desc: "إضافة شركاء جدد — للأدمن الأساسي فقط.", special: true }
  ];

  /* ---------------- Forms ---------------- */

  function fieldHtml(f, value) {
    var v = value == null ? "" : value;
    var cls = "ctrl-field" + (f.full ? " full" : "") + (f.type === "checkbox" ? " checkbox" : "");
    var html = '<div class="' + cls + '">';

    if (f.type === "checkbox") {
      html += '<input type="checkbox" id="f_' + f.key + '" ' + (v === true ? "checked" : "") + ' />';
      html += '<label for="f_' + f.key + '">' + esc(f.label) + '</label>';
    } else if (f.type === "textarea") {
      html += '<label for="f_' + f.key + '">' + esc(f.label) + (f.required ? " *" : "") + '</label>';
      html += '<textarea id="f_' + f.key + '" ' + (f.required ? "required" : "") + '>' + esc(v) + '</textarea>';
    } else if (f.type === "select") {
      html += '<label for="f_' + f.key + '">' + esc(f.label) + '</label><select id="f_' + f.key + '">';
      (f.options || []).forEach(function (o) {
        html += '<option value="' + esc(o) + '" ' + (v === o ? "selected" : "") + '>' + esc(o) + '</option>';
      });
      html += '</select>';
    } else if (f.type === "image" || f.type === "file") {
      var accept = f.type === "image" ? "image/*" : ".zip,.rar,.7z,.pdf,.exe,.apk,.txt";
      html += '<label for="f_' + f.key + '">' + esc(f.label) + '</label>';
      html += '<div class="ctrl-file-row"><input type="text" id="f_' + f.key + '" value="' + esc(v) + '" placeholder="رابط أو مسار الملف" />';
      html += '<input type="file" id="f_' + f.key + '_file" accept="' + accept + '" /></div>';
      html += '<span class="hint">' + esc(f.hint || (f.type === "image" ? "الصق رابط أو ارفع صورة." : "الصق رابط أو ارفع ملف.")) + '</span>';
    } else {
      html += '<label for="f_' + f.key + '">' + esc(f.label) + (f.required ? " *" : "") + '</label>';
      html += f.type === "number"
        ? '<input type="text" inputmode="decimal" dir="ltr" data-num id="f_' + f.key + '" value="' + esc(v) + '" ' + (f.required ? "required" : "") + ' />'
        : '<input type="text" id="f_' + f.key + '" value="' + esc(v) + '" ' + (f.required ? "required" : "") + ' />';
    }
    return html + '</div>';
  }

  function formHtml(sec, doc) {
    var html = '<form class="ctrl-form" id="form-' + sec.id + '" hidden>';
    html += '<h3>' + (doc ? "تعديل: " + esc(sec.titleFn(doc)) : "إضافة جديدة في «" + esc(sec.title) + "»") + '</h3>';
    html += '<div class="ctrl-grid">';
    sec.fields.forEach(function (f) {
      html += fieldHtml(f, doc ? doc[f.key] : (f.type === "number" ? 0 : (f.type === "checkbox" ? false : "")));
    });
    html += '</div><div class="ctrl-actions"><button class="btn btn-primary" type="submit">حفظ</button>';
    html += '<button class="btn btn-ghost" type="button" data-cancel="' + sec.id + '">إلغاء</button></div></form>';
    return html;
  }

  function collectData(sec, form) {
    var tasks = [];
    var data = {};

    sec.fields.forEach(function (f) {
      var el = $("#f_" + f.key, form);
      if (!el) return;

      if (f.type === "checkbox") { data[f.key] = el.checked; return; }
      if (f.type === "number") { data[f.key] = TNum.parse(el.value); return; }
      if (f.type === "image" || f.type === "file") {
        var url = String(el.value || "").trim();
        var fileInput = $("#f_" + f.key + "_file", form);
        var file = fileInput && fileInput.files && fileInput.files[0];
        if (file) {
          tasks.push(uploadFile(file, f.type === "image" ? "works" : "tools").then(function (u) {
            data[f.key] = u;
            if (sec.id === "tools" && f.key === "file" && (!data.size || data.size === "—")) {
              data.size = Math.max(1, Math.round(file.size / 1024 / 1024)) + " MB";
            }
          }));
        } else {
          data[f.key] = url || "#";
        }
        return;
      }
      data[f.key] = String(el.value || "").trim();
    });

    return Promise.all(tasks).then(function () { return data; });
  }

  /* ---------------- Collection rendering ---------------- */

  function renderCollection(sec) {
    var host = $("#sec-" + sec.id);
    if (!host) return;
    var list = $("#list-" + sec.id, host);

    db.collection(sec.id).get().then(function (snap) {
      var docs = snap.docs.map(function (d) {
        var x = d.data() || {};
        x._id = d.id;
        if (typeof x.order !== "number") x.order = 999;
        return x;
      }).sort(function (a, b) { return a.order - b.order; });

      if (!docs.length) {
        list.innerHTML = '<div class="ctrl-empty">مفيش عناصر هنا لسه — اضغط «+ إضافة».</div>';
        return;
      }

      list.innerHTML = docs.map(function (d) {
        var thumb = "";
        if (sec.imageKey && d[sec.imageKey] && d[sec.imageKey] !== "#") {
          thumb = '<img class="thumb" src="' + esc(d[sec.imageKey]) + '" alt="" data-fallback="hide" />';
        }
        var fileLink = "";
        if (sec.fileKey && d[sec.fileKey] && d[sec.fileKey] !== "#") {
          fileLink = ' <a href="' + esc(window.TWINS_SECURE.safeLink(d[sec.fileKey])) + '" target="_blank" rel="noopener noreferrer">فتح الملف ↗</a>';
        }
        return '<div class="ctrl-row">' + thumb +
          '<div class="main"><b>' + esc(sec.titleFn(d)) + '</b><small>' + esc(sec.subFn(d)) + fileLink + '</small></div>' +
          '<div class="btns"><button type="button" class="icon-btn" data-edit="' + esc(d._id) + '" title="تعديل">✎</button>' +
          '<button type="button" class="icon-btn danger" data-delete="' + esc(d._id) + '" title="حذف">🗑</button></div></div>';
      }).join("");

      $$("[data-edit]", list).forEach(function (btn) {
        btn.addEventListener("click", function () {
          var doc = docs.filter(function (d) { return d._id === btn.getAttribute("data-edit"); })[0];
          var form = $("#form-" + sec.id, host);
          form.innerHTML = formHtml(sec, doc).replace(/^<form[^>]*>|<\/form>$/g, "");
          form.dataset.id = doc._id;
          form.hidden = false;
          form.scrollIntoView({ behavior: "smooth", block: "center" });
        });
      });

      $$("[data-delete]", list).forEach(function (btn) {
        btn.addEventListener("click", function () {
          if (!confirm("متأكد إنك عايز تمسح العنصر ده؟")) return;
          db.collection(sec.id).doc(btn.getAttribute("data-delete")).delete().then(function () {
            toast("تم الحذف");
            renderCollection(sec);
          }).catch(function (e) { toast("خطأ في الحذف: " + e.message); });
        });
      });
    }).catch(function (e) {
      list.innerHTML = '<div class="ctrl-empty">تعذر تحميل البيانات: ' + esc(e.message) + '</div>';
    });
  }

  /* ---------------- Special sections ---------------- */

  function renderSite() {
    var host = $("#sec-site");
    var list = $("#list-site", host);
    var keys = ["phoneDisplay", "whatsapp", "email", "facebook", "tiktok", "instagram"];
    var labels = { phoneDisplay: "الرقم الظاهر", whatsapp: "رابط واتساب", email: "الإيميل", facebook: "فيسبوك", tiktok: "تيك توك", instagram: "إنستغرام" };
    var form = $("#form-site", host);
    form.innerHTML = '<h3>تعديل بيانات التواصل</h3><div class="ctrl-grid">' +
      keys.map(function (k) {
        return '<div class="ctrl-field' + (k === "whatsapp" ? " full" : "") + '"><label>' + labels[k] + '</label><input type="text" id="f_' + k + '" /></div>';
      }).join("") + '</div><div class="ctrl-actions"><button class="btn btn-primary" type="submit">حفظ</button></div>';
    form.hidden = false;

    db.doc("site/contact").get().then(function (doc) {
      var data = doc.exists ? (doc.data() || {}) : {};
      keys.forEach(function (k) { var el = $("#f_" + k, form); if (el) el.value = data[k] || ""; });
    });

    form.onsubmit = function (e) {
      e.preventDefault();
      var data = {};
      keys.forEach(function (k) { data[k] = $("#f_" + k, form).value.trim(); });
      db.doc("site/contact").set(data, { merge: true })
        .then(function () { toast("تم حفظ بيانات التواصل"); renderSite(); })
        .catch(function (err) { toast("خطأ: " + err.message); });
    };

    list.innerHTML = '<div class="ctrl-empty">بيانات التواصل بتظهر في الهيدر والفوتر وصفحة التواصل.</div>';
  }

  function renderOverview() {
    var host = $("#sec-overview"), list = $("#list-overview", host);
    $("#form-overview", host).hidden = true;
    var cards = [
      ["serverPlans", "باقات السيرفر"], ["serverResults", "عمليات المشتركين"], ["serverTools", "أدوات السيرفر"],
      ["works", "أعمال الموقع"], ["requests", "طلبات العملاء"], ["users", "الأعضاء"]
    ];
    list.innerHTML = '<div class="ov-grid">' + cards.map(function (c) {
      return '<button type="button" class="ov-card" data-open="' + ({ serverResults: "hubWork", works: "hubWork", serverTools: "hubTool" }[c[0]] || c[0]) + '">' + ico(c[0]) + '<b id="ov-' + c[0] + '">-</b><span>' + esc(c[1]) + '</span></button>';
    }).join("") + '</div>' +
      '<div class="ov-actions">' +
      '<a class="btn btn-primary btn-sm" href="server.html" target="_blank" rel="noopener noreferrer">صفحة السيرفر</a>' +
      '<a class="btn btn-ghost btn-sm" href="server.html?demo" target="_blank" rel="noopener noreferrer">معاينة بأمثلة تجريبية</a>' +
      '<a class="btn btn-ghost btn-sm" href="index.html" target="_blank" rel="noopener noreferrer">الموقع الرئيسي</a></div>' +
      '<div class="ov-tip"><b>نصيحة:</b> للأسعار افتح «جدول الأسعار». وللأعمال والعمليات والأدوات افتح قسم «النشر» — بتضيف العنصر مرة واحدة وتختار تنشره في السيرفر أو الموقع أو برو. أي تعديل بيظهر على الموقع فوراً.</div>';
    cards.forEach(function (c) {
      db.collection(c[0]).limit(500).get().then(function (snap) {
        var el = $("#ov-" + c[0]); if (el) el.textContent = snap.size >= 500 ? "500+" : snap.size;
      }).catch(function () { var el = $("#ov-" + c[0]); if (el) el.textContent = "-"; });
    });
  }

  /* محرر الأسعار السريع: كل الباقات في صفحة واحدة وحفظ بضغطة */
  function renderServerPlans() {
    var host = $("#sec-serverPlans"), list = $("#list-serverPlans", host);
    $("#form-serverPlans", host).hidden = true;
    list.innerHTML = '<div class="ctrl-empty">جاري التحميل...</div>';

    Promise.all([db.collection("serverPlans").get(), db.doc("site/server").get()]).then(function (r) {
      var plans = r[0].docs.map(function (d) { var x = d.data() || {}; x._id = d.id; return x; })
        .sort(function (a, b) { return TNum.parse(a.order) - TNum.parse(b.order); });
      var st = r[1].exists ? (r[1].data() || {}) : {};
      var removed = [];

      list.innerHTML =
        '<div class="pr-bar"><label>سعر الدولار بالجنيه<input class="cp-in" type="text" inputmode="decimal" dir="ltr" data-num id="pr-rate" value="' + esc(st.rate || 0) + '" /></label>' +
        '<p>لو كتبت سعر الدولار هيظهر للزائر زرار تبديل بين الدولار والجنيه. سيبه 0 لإخفاء الزرار. السعر 0 في أي باقة = «اسأل عن السعر». الأرقام العربية (٣٠٠) والإنجليزية (300) مقبولة.</p></div>' +
        '<div class="pr-cards" id="pr-cards"></div>' +
        '<div class="pr-actions"><button class="btn btn-ghost btn-sm" type="button" id="pr-add">+ إضافة باقة</button>' +
        '<button class="btn btn-primary" type="button" id="pr-save">حفظ كل التعديلات</button><span class="pr-note" id="pr-note"></span></div>';

      var cards = $("#pr-cards", list);
      function cardHtml(p, i) {
        return '<div class="pr-card' + (p.featured ? " hot" : "") + '" data-id="' + esc(p._id || "") + '">' +
          '<div class="pr-top"><label>اسم الباقة<input class="cp-in" data-k="name" type="text" value="' + esc(p.name || "") + '" /></label>' +
          '<button type="button" class="icon-btn danger" data-del title="حذف الباقة">حذف</button></div>' +
          '<div class="pr-row"><label>السعر<input class="cp-in" data-k="price" type="text" inputmode="decimal" dir="ltr" data-num value="' + esc(p.price || 0) + '" /></label>' +
          '<label>العملة<select class="cp-in" data-k="currency"><option value="USD"' + (p.currency === "EGP" ? "" : " selected") + '>USD $</option><option value="EGP"' + (p.currency === "EGP" ? " selected" : "") + '>EGP ج.م</option></select></label></div>' +
          '<div class="pr-row"><label>المدة (شهور)<input class="cp-in" data-k="months" type="text" inputmode="numeric" dir="ltr" data-num value="' + esc(p.months || 0) + '" /></label>' +
          '<label>الترتيب<input class="cp-in" data-k="order" type="text" inputmode="numeric" dir="ltr" data-num value="' + esc(p.order == null ? i : p.order) + '" /></label></div>' +
          '<label class="pr-hot"><input data-k="featured" type="checkbox"' + (p.featured ? " checked" : "") + ' /> الأكثر طلباً (تمييز)</label>' +
          '<label>شارة اختيارية<input class="cp-in" data-k="badge" type="text" value="' + esc(p.badge || "") + '" /></label>' +
          '<label>المميزات (كل سطر ميزة)<textarea class="cp-in" data-k="perks">' + esc(p.perks || "") + '</textarea></label></div>';
      }
      function paint() { cards.innerHTML = plans.map(cardHtml).join("") || '<div class="ctrl-empty">مفيش باقات. اضغط «+ إضافة باقة».</div>'; }
      paint();

      cards.addEventListener("click", function (e) {
        var del = e.target.closest("[data-del]");
        if (!del) return;
        var card = del.closest(".pr-card"), id = card.getAttribute("data-id");
        if (id) removed.push(id);
        card.classList.add("gone");
        card.setAttribute("data-gone", "1");
      });
      cards.addEventListener("change", function (e) {
        if (e.target.matches('[data-k="featured"]')) e.target.closest(".pr-card").classList.toggle("hot", e.target.checked);
      });
      $("#pr-add", list).addEventListener("click", function () {
        var empty = cards.querySelector(".ctrl-empty"); if (empty) empty.remove();
        var n = cards.querySelectorAll(".pr-card").length;
        cards.insertAdjacentHTML("beforeend", cardHtml({ currency: "EGP", order: n }, n));
        cards.lastElementChild.querySelector('[data-k="name"]').focus();
      });
      $("#pr-save", list).addEventListener("click", function () {
        var btn = this, batch = db.batch(), bad = false, count = 0;
        $$(".pr-card", cards).forEach(function (card) {
          if (card.getAttribute("data-gone")) return;
          var d = {};
          $$("[data-k]", card).forEach(function (el) {
            var k = el.getAttribute("data-k");
            d[k] = el.type === "checkbox" ? el.checked : (el.hasAttribute("data-num") || el.type === "number" ? TNum.parse(el.value) : String(el.value || "").trim());
          });
          if (!d.name) { bad = true; return; }
          var id = card.getAttribute("data-id");
          batch.set(id ? db.collection("serverPlans").doc(id) : db.collection("serverPlans").doc(), d, { merge: true });
          count++;
        });
        if (bad) { toast("اكتب اسم لكل باقة الأول."); return; }
        removed.forEach(function (id) { batch.delete(db.collection("serverPlans").doc(id)); });
        batch.set(db.doc("site/server"), { rate: TNum.parse($("#pr-rate", list).value), pricesUpdated: new Date().toISOString() }, { merge: true });
        btn.disabled = true;
        batch.commit().then(function () { toast("تم حفظ " + count + " باقة"); renderServerPlans(); })
          .catch(function (err) { toast("خطأ: " + (err && err.message ? err.message : err)); btn.disabled = false; });
      });
    }).catch(function (err) {
      list.innerHTML = '<div class="ctrl-empty">تعذر تحميل الباقات: ' + esc(err && err.message ? err.message : err) + '</div>';
    });
  }

  function renderServerSettings() {
    var host = $("#sec-serverSettings");
    var list = $("#list-serverSettings", host);
    var form = $("#form-serverSettings", host);
    var fields = [
      ["heroTitle", "عنوان الصفحة", "text", false], ["heroSub", "الوصف تحت العنوان", "text", true],
      ["rate", "سعر الدولار بالجنيه (للتبديل بين العملات، 0 = إخفاء الزرار)", "number", false],
      ["toolsCount", "عدد الأدوات (بتكتبه بنفسك — بيظهر في كارت حالة السيرفر، مش بيتحسب من الأدوات المرفوعة)", "number", false],
      ["videoId", "معرّف فيديو يوتيوب (11 حرف، اختياري)", "text", false],
      ["notice", "تنبيه أسفل الصفحة", "textarea", true]
    ];
    form.innerHTML = '<h3>إعدادات صفحة السيرفر</h3><div class="ctrl-grid">' + fields.map(function (f) {
      var el = f[2] === "textarea" ? '<textarea id="f_' + f[0] + '"></textarea>' : (f[2] === "number"
        ? '<input type="text" inputmode="decimal" dir="ltr" data-num id="f_' + f[0] + '" />'
        : '<input type="text" id="f_' + f[0] + '" />');
      return '<div class="ctrl-field' + (f[3] ? " full" : "") + '"><label>' + f[1] + '</label>' + el + '</div>';
    }).join("") + '</div><div class="ctrl-actions"><button class="btn btn-primary" type="submit">حفظ</button></div>';
    form.hidden = false;

    db.doc("site/server").get().then(function (doc) {
      var data = doc.exists ? (doc.data() || {}) : {};
      fields.forEach(function (f) { var el = $("#f_" + f[0], form); if (el) el.value = data[f[0]] == null ? "" : data[f[0]]; });
    });

    form.onsubmit = function (e) {
      e.preventDefault();
      var data = {};
      fields.forEach(function (f) {
        var v = $("#f_" + f[0], form).value.trim();
        data[f[0]] = f[2] === "number" ? TNum.parse(v) : v;
      });
      db.doc("site/server").set(data, { merge: true })
        .then(function () { toast("تم حفظ إعدادات السيرفر"); })
        .catch(function (err) { toast("خطأ: " + err.message); });
    };
    list.innerHTML = '<div class="ctrl-empty">الصفحة العامة: server.html — وللمعاينة بأمثلة تجريبية افتحها بـ server.html?demo</div>';
  }

  function fmt(ts) {
    if (!ts) return "—";
    try { return ts.toDate ? ts.toDate().toLocaleString("ar-EG") : new Date(ts).toLocaleString("ar-EG"); }
    catch (e) { return "—"; }
  }

  function renderRequests() {
    var list = $("#list-requests", $("#sec-requests"));
    $("#form-requests", $("#sec-requests")).hidden = true;
    db.collection("requests").orderBy("createdAt", "desc").get().then(function (snap) {
      if (!snap.size) { list.innerHTML = '<div class="ctrl-empty">مفيش طلبات لسه.</div>'; return; }
      list.innerHTML = snap.docs.map(function (d) {
        var r = d.data() || {};
        var st = r.status || "جديد";
        return '<div class="ctrl-row"><div class="main"><b>' + esc(r.device || "جهاز") + ' — ' + esc(r.service || "خدمة") + '</b>' +
          '<small>' + esc(r.email || "—") + ' · ' + esc(r.note || "") + ' · ' + fmt(r.createdAt) + '</small></div>' +
          '<div class="btns">' + ["جديد", "قيد التنفيذ", "تم التنفيذ"].map(function (s) {
            return '<button type="button" class="icon-btn' + (st === s ? ' active' : '') + '" data-status="' + esc(d.id) + '" data-value="' + s + '" title="' + s + '">' +
              (s === "جديد" ? "↺" : s === "قيد التنفيذ" ? "◷" : "✓") + '</button>';
          }).join("") + '</div></div>';
      }).join("");

      $$("[data-status]", list).forEach(function (btn) {
        btn.addEventListener("click", function () {
          db.collection("requests").doc(btn.getAttribute("data-status"))
            .update({ status: btn.getAttribute("data-value") })
            .then(function () { toast("تم تحديث الحالة"); renderRequests(); })
            .catch(function (e) { toast("خطأ: " + e.message); });
        });
      });
    }).catch(function (e) { list.innerHTML = '<div class="ctrl-empty">خطأ: ' + esc(e.message) + '</div>'; });
  }

  function renderReadOnly(id, fields) {
    var list = $("#list-" + id, $("#sec-" + id));
    $("#form-" + id, $("#sec-" + id)).hidden = true;
    db.collection(id).orderBy("createdAt", "desc").limit(100).get().then(function (snap) {
      if (!snap.size) { list.innerHTML = '<div class="ctrl-empty">لسه مفيش بيانات.</div>'; return; }
      list.innerHTML = snap.docs.map(function (d) {
        var r = d.data() || {};
        var main = fields.map(function (f) { return r[f]; }).filter(Boolean).map(esc).join(" · ") || "—";
        return '<div class="ctrl-row"><div class="main"><b>' + esc(main) + '</b><small>' + fmt(r.createdAt) + '</small></div></div>';
      }).join("");
    }).catch(function () {
      list.innerHTML = '<div class="ctrl-empty">تعذر التحميل. لو ظهر خطأ فهرس، اعمل Index في Firestore.</div>';
    });
  }

  function renderAdmins() {
    var host = $("#sec-admins");
    var list = $("#list-admins", host);
    var form = $("#form-admins", host);
    form.innerHTML = isPrimary
      ? '<h3>إضافة شريك</h3><div class="ctrl-grid"><div class="ctrl-field"><label>إيميل الشريك</label><input type="text" id="f_email" /></div>' +
        '<div class="ctrl-field"><label>الاسم</label><input type="text" id="f_name" /></div></div>' +
        '<div class="ctrl-actions"><button class="btn btn-primary" type="submit">إضافة / تحديث</button></div>'
      : '<h3>الصلاحية</h3><p class="ctrl-empty">إضافة الشركاء للأدمن الأساسي فقط.</p>';
    form.hidden = false;

    if (isPrimary) {
      form.onsubmit = function (e) {
        e.preventDefault();
        var email = $("#f_email", form).value.trim().toLowerCase();
        if (!email) return;
        db.collection("admins").doc(email).set({
          email: email,
          name: $("#f_name", form).value.trim() || email.split("@")[0],
          active: true,
          addedAt: firebase.firestore.FieldValue.serverTimestamp()
        }, { merge: true }).then(function () { toast("تمت إضافة الشريك"); renderAdmins(); })
          .catch(function (err) { toast("خطأ: " + err.message); });
      };
    }

    db.collection("admins").get().then(function (snap) {
      var docs = snap.docs.map(function (d) { var x = d.data() || {}; x._id = d.id; return x; });
      list.innerHTML = docs.map(function (d) {
        var main = ROOTS.indexOf(d._id) > -1;
        return '<div class="ctrl-row"><div class="main"><b>' + esc(d.name || d._id) + (main ? " 👑" : "") + '</b>' +
          '<small>' + esc(d._id) + ' · ' + (d.active === false ? "معطّل" : "نشط") + '</small></div>' +
          '<div class="btns">' + (!main && isPrimary ? '<button type="button" class="icon-btn danger" data-remove="' + esc(d._id) + '" title="إزالة">🗑</button>' : "") + '</div></div>';
      }).join("") || '<div class="ctrl-empty">لسه مفيش شركاء.</div>';

      $$("[data-remove]", list).forEach(function (btn) {
        btn.addEventListener("click", function () {
          if (!confirm("متأكد إنك عايز تشيل الشريك ده؟")) return;
          db.collection("admins").doc(btn.getAttribute("data-remove")).delete()
            .then(function () { toast("تمت الإزالة"); renderAdmins(); })
            .catch(function (e) { toast("خطأ: " + e.message); });
        });
      });
    }).catch(function () { list.innerHTML = '<div class="ctrl-empty">تعذر تحميل الشركاء.</div>'; });
  }

  /* ---------------- مركز النشر: عمل / أداة واحدة → تنشرها في أكتر من مكان ---------------- */
  // كل عنصر بيتحفظ بنفس الـ ID في كل مكان اتنشر فيه (hubId)، فالتعديل بيتزامن والحذف بيشيله من الكل.
  var CAT_OPS = ["frp", "unlock", "flash", "network", "other"];
  var HUB = {
    hubWork: {
      kind: "work", addLabel: "+ إضافة عمل / عملية", noun: "عمل",
      dests: [
        { k: "server", label: "صفحة السيرفر", coll: "serverResults", ico: "🖥" },
        { k: "site", label: "معرض الموقع", coll: "works", ico: "🖼" },
        { k: "pro", label: "برو", coll: "proVault", ico: "👑" }
      ],
      fields: [
        { key: "device", label: "الجهاز (الموديل)", type: "text", required: true },
        { key: "service", label: "العملية (مثلاً FRP Bypass)", type: "text", required: true },
        { key: "tool", label: "الأداة المستخدمة", type: "text" },
        { key: "category", label: "تصنيف العملية", type: "select", options: CAT_OPS },
        { key: "before", label: "صورة قبل", type: "image", full: true, hint: "الصق رابط أو ارفع صورة." },
        { key: "after", label: "صورة بعد (دي الصورة الأساسية للعنصر)", type: "image", full: true, hint: "الصق رابط أو ارفع صورة." },
        { key: "subscriber", label: "اسم المشترك (اختياري)", type: "text" },
        { key: "date", label: "التاريخ (نص حر)", type: "text" },
        { key: "note", label: "ملاحظة", type: "textarea", full: true },
        { key: "siteBrand", label: "البراند (لمعرض الموقع)", type: "text", only: "site" },
        { key: "siteCategory", label: "تصنيف المعرض", type: "select", options: ["other", "iphone", "samsung", "xiaomi", "tablet"], only: "site" },
        { key: "order", label: "الترتيب", type: "number" }
      ]
    },
    hubTool: {
      kind: "tool", addLabel: "+ إضافة أداة", noun: "أداة",
      dests: [
        { k: "server", label: "صفحة السيرفر", coll: "serverTools", ico: "🖥" },
        { k: "site", label: "الأدوات والتحميلات", coll: "tools", ico: "⬇" },
        { k: "pro", label: "برو", coll: "proVault", ico: "👑" }
      ],
      fields: [
        { key: "name", label: "اسم الأداة", type: "text", required: true },
        { key: "tag", label: "الوسم الظاهر (FRP / Flash...)", type: "text" },
        { key: "image", label: "شعار أو صورة الأداة", type: "image", full: true, hint: "الصق رابط أو ارفع صورة." },
        { key: "link", label: "رابط التحميل أو مسار الملف", type: "text", full: true, hint: "مثال: tools/twins-flash-guide.zip أو رابط مباشر. فاضي = «قريباً»." },
        { key: "desc", label: "وصف قصير", type: "textarea", full: true },
        { key: "category", label: "التصنيف", type: "select", options: ["frp", "network", "flash"], only: "site" },
        { key: "version", label: "الإصدار", type: "text", only: "site" },
        { key: "size", label: "الحجم", type: "text", only: "site" },
        { key: "order", label: "الترتيب", type: "number" }
      ]
    }
  };

  function hubClean(v) { v = String(v == null ? "" : v).trim(); return v === "#" ? "" : v; }
  function hubFirst() { for (var i = 0; i < arguments.length; i++) { var v = arguments[i]; if (v !== undefined && v !== null && v !== "") return v; } return ""; }

  // يبني بيانات موحدة للعنصر من أي مكان موجود فيه (حتى العناصر القديمة اللي اتضافت قبل المركز)
  function hubData(kind, g) {
    var s = g.docs.server || {}, w = g.docs.site || {}, p = g.docs.pro || {}, d;
    if (kind === "work") {
      d = {
        device: hubFirst(s.device, w.model, p.title), service: hubFirst(s.service, w.desc),
        tool: s.tool || "", category: s.category || "other",
        before: hubClean(s.before), after: hubClean(hubFirst(s.after, w.image, p.image)),
        subscriber: s.subscriber || "", date: s.date || "", note: hubFirst(s.note, p.notes),
        siteBrand: w.brand || "", siteCategory: w.category || "other"
      };
    } else {
      var lnk = hubClean(s.link) || hubClean(w.file) || hubClean(p.url);
      d = {
        name: hubFirst(s.name, w.name, p.title), tag: hubFirst(s.tag, w.tag), image: hubClean(hubFirst(s.image, w.image, p.image)),
        link: lnk, desc: hubFirst(s.desc, w.desc, p.notes), category: w.category || "frp", version: w.version || "v1.0", size: w.size || ""
      };
    }
    d.order = TNum.parse(hubFirst(s.order, w.order, p.order, 0));
    return d;
  }

  // يحوّل البيانات الموحدة لشكل كل مكان
  function hubMap(kind, dk, d, hubId, isNew) {
    var o, base = { active: true, hubId: hubId, hubKind: kind, order: TNum.parse(d.order) };
    if (kind === "work") {
      var img = d.after || d.before || "";
      if (dk === "server") o = { device: d.device, service: d.service, tool: d.tool, category: d.category || "other", before: d.before, after: d.after, subscriber: d.subscriber, date: d.date, note: d.note };
      else if (dk === "site") o = { brand: d.siteBrand || String(d.device || "").split(/\s+/)[0] || "—", model: d.device, category: d.siteCategory || "other", image: img, desc: d.service + (d.note ? " · " + d.note : "") };
      else o = { title: d.device + (d.service ? " — " + d.service : ""), image: img, notes: d.note || d.service || "" };
    } else {
      if (dk === "server") o = { name: d.name, tag: d.tag, image: d.image, link: d.link || "#", desc: d.desc };
      else if (dk === "site") o = { name: d.name, desc: d.desc, category: d.category || "frp", tag: d.tag, version: d.version || "v1.0", size: d.size, file: d.link || "#", image: d.image };
      else o = { title: d.name, image: d.image, url: d.link, notes: d.desc };
    }
    if (dk === "pro" && isNew) o.forAll = false; // برو: لأعضاء PRO بس (غيّره من اللوحة الكاملة لو عايز لكل الأعضاء)
    for (var k in o) base[k] = o[k];
    return base;
  }

  function hubLoad(cfg) {
    return Promise.all(cfg.dests.map(function (dst) {
      return db.collection(dst.coll).limit(500).get().then(function (snap) {
        return snap.docs.map(function (x) { return { id: x.id, data: x.data() || {} }; });
      }).catch(function () { return []; });
    })).then(function (res) {
      var groups = {};
      cfg.dests.forEach(function (dst, i) {
        res[i].forEach(function (r) {
          if (dst.k === "pro" && r.data.hubKind !== cfg.kind) return; // محتوى برو القديم (يوزر/باسورد) بيتدار من اللوحة الكاملة
          var gid = r.data.hubId ? "h:" + r.data.hubId : dst.k + ":" + r.id;
          var g = groups[gid] || (groups[gid] = { gid: gid, hubId: r.data.hubId || r.id, present: {}, docs: {} });
          g.present[dst.k] = r.id; g.docs[dst.k] = r.data;
        });
      });
      return Object.keys(groups).map(function (k) { return groups[k]; });
    });
  }

  function hubCommit(cfg, g, data, wanted) {
    var hubId = g ? g.hubId : db.collection(cfg.dests[0].coll).doc().id;
    var present = g ? g.present : {};
    var batch = db.batch();
    cfg.dests.forEach(function (dst) {
      var has = present[dst.k], want = wanted.indexOf(dst.k) > -1;
      if (want) batch.set(db.collection(dst.coll).doc(has || hubId), hubMap(cfg.kind, dst.k, data, hubId, !has), { merge: true });
      else if (has) batch.delete(db.collection(dst.coll).doc(has));
    });
    return batch.commit();
  }

  function hubFormHtml(cfg, item, extra, pool) {
    var d = item ? item.d : {}, on = item ? Object.keys(item.g.present).concat(extra || []) : ["server"];
    var html = '<h3>' + (item ? "تعديل: " + esc(d.device || d.name || "") : "إضافة جديدة") + '</h3>' +
      (!item && pool && pool.length ? '<div class="hub-prefill"><label>⤓ أو ابدأ من عنصر موجود (من غير ما تكتب من جديد)</label><select class="cp-in" data-hub-prefill><option value="">— اختار عنصر —</option>' +
        pool.map(function (i, n) { return '<option value="' + n + '">' + esc(i.d.device || i.d.name || "بدون اسم") + '</option>'; }).join("") + '</select></div>' : "") +
      '<div class="hub-dests"><b>ينشر في:</b>' + cfg.dests.map(function (dst) {
        return '<label class="hub-dest"><input type="checkbox" data-dest="' + dst.k + '"' + (on.indexOf(dst.k) > -1 ? " checked" : "") + ' /><span>' + dst.ico + ' ' + esc(dst.label) + '</span></label>';
      }).join("") + '</div><div class="ctrl-grid">';
    cfg.fields.forEach(function (f) {
      html += fieldHtml(f, item ? d[f.key] : (f.type === "number" ? 0 : "")).replace('class="ctrl-field', 'data-only="' + (f.only || "") + '" class="ctrl-field');
    });
    return html + '</div><div class="ctrl-actions"><button class="btn btn-primary" type="submit">حفظ ونشر</button><button class="btn btn-ghost" type="button" data-hub-cancel>إلغاء</button></div>';
  }

  function renderHub(secId) {
    var cfg = HUB[secId], host = $("#sec-" + secId), list = $("#list-" + secId, host), form = $("#form-" + secId, host);
    form.hidden = true;
    list.innerHTML = '<div class="ctrl-empty">جاري التحميل...</div>';
    var fcfg = { id: secId, fields: cfg.fields };

    hubLoad(cfg).then(function (groups) {
      var items = groups.map(function (g) { return { g: g, d: hubData(cfg.kind, g) }; })
        .sort(function (a, b) { return TNum.parse(a.d.order) - TNum.parse(b.d.order); });
      var maxOrder = items.reduce(function (m, i) { return Math.max(m, TNum.parse(i.d.order)); }, 0);
      var st = { q: "", f: "all" };

      var counts = {}; cfg.dests.forEach(function (x) { counts[x.k] = items.filter(function (i) { return i.g.present[x.k]; }).length; });
      list.innerHTML =
        '<div class="hub-bar"><button class="btn btn-primary btn-sm" type="button" data-hub-add>' + cfg.addLabel + '</button>' +
        '<button class="btn btn-ghost btn-sm" type="button" data-hub-import title="انسخ عناصر موجودة لمكان تاني من غير ما تكتبها من جديد">⤓ استيراد من مكان آخر</button>' +
        '<input class="cp-in" type="search" placeholder="ابحث بالاسم..." data-hub-q />' +
        '<select class="cp-in" data-hub-f><option value="all">كل الأماكن (' + items.length + ')</option>' +
        cfg.dests.map(function (x) { return '<option value="' + x.k + '">' + esc(x.label) + ' (' + counts[x.k] + ')</option>'; }).join("") +
        '</select></div><p class="hub-help">كل عنصر ليه أزرار صغيرة: اضغط على المكان عشان <b>تنشره</b> فيه أو <b>تشيله</b> منه بضغطة واحدة. التعديل بيتزامن في كل الأماكن.</p>' +
        '<div class="hub-import" hidden></div><div class="hub-rows"></div>';
      var rows = $(".hub-rows", list);

      function paint() {
        var q = st.q.trim().toLowerCase();
        var shown = items.filter(function (i) {
          if (st.f !== "all" && !i.g.present[st.f]) return false;
          return !q || [i.d.device, i.d.name, i.d.service, i.d.tool, i.d.tag, i.d.subscriber].join(" ").toLowerCase().indexOf(q) > -1;
        });
        if (!shown.length) { rows.innerHTML = '<div class="ctrl-empty">' + (items.length ? "مفيش نتايج مطابقة." : "مفيش عناصر لسه — اضغط «" + esc(cfg.addLabel) + "».") + '</div>'; return; }
        rows.innerHTML = shown.map(function (i) {
          var im = i.d.after || i.d.image || i.d.before;
          var title = i.d.device || i.d.name || "بدون اسم", sub = cfg.kind === "work" ? [i.d.service, i.d.tool].filter(Boolean).join(" · ") : [i.d.tag, i.d.link ? "فيه رابط" : "قريباً"].filter(Boolean).join(" · ");
          return '<div class="ctrl-row hub-row" data-gid="' + esc(i.g.gid) + '">' +
            (im ? '<img class="thumb" src="' + esc(im) + '" alt="" data-fallback="hide" />' : '<span class="thumb hub-noimg">' + (cfg.kind === "work" ? "🖼" : "⬇") + '</span>') +
            '<div class="main"><b>' + esc(title) + '</b><small>' + esc(sub || "—") + '</small>' +
            '<div class="hub-chips">' + cfg.dests.map(function (x) {
              var on = !!i.g.present[x.k];
              return '<button type="button" class="hub-chip ' + (on ? "on" : "off") + '" data-toggle="' + x.k + '" aria-pressed="' + on + '" title="' + (on ? "منشور — اضغط للإزالة" : "مش منشور — اضغط للنشر") + '">' + (on ? "✓ " : "+ ") + esc(x.label) + '</button>';
            }).join("") + '</div></div>' +
            '<div class="btns"><button type="button" class="icon-btn" data-edit title="تعديل">✎</button><button type="button" class="icon-btn danger" data-del title="حذف من كل الأماكن">🗑</button></div></div>';
        }).join("");
      }
      paint();

      function byGid(el) { var r = el.closest("[data-gid]"); if (!r) return null; var gid = r.getAttribute("data-gid"); return items.filter(function (i) { return i.g.gid === gid; })[0] || null; }
      function done(msg) { toast(msg); renderHub(secId); }
      function fail(e) { toast("خطأ: " + (e && e.message ? e.message : e)); }

      function openForm(item, extra) {
        form.innerHTML = hubFormHtml(cfg, item, extra, items);
        var pf = $("[data-hub-prefill]", form);
        if (pf) pf.addEventListener("change", function () {
          var it = items[+pf.value]; if (!it) return;
          var more = cfg.dests.map(function (x) { return x.k; }).filter(function (k) { return !it.g.present[k]; });
          openForm(it, more.indexOf("pro") > -1 ? ["pro"] : more.slice(0, 1));
          toast("اتملت البيانات من العنصر الموجود — راجع الأماكن واضغط «حفظ ونشر».");
        });
        form.dataset.gid = item ? item.g.gid : "";
        if (!item) { var o = $("#f_order", form); if (o) o.value = maxOrder + 1; }
        function sync() {
          var onNow = $$("[data-dest]", form).filter(function (c) { return c.checked; }).map(function (c) { return c.getAttribute("data-dest"); });
          $$("[data-only]", form).forEach(function (el) { var k = el.getAttribute("data-only"); if (k) el.style.display = onNow.indexOf(k) > -1 ? "" : "none"; });
        }
        $$("[data-dest]", form).forEach(function (c) { c.addEventListener("change", sync); });
        sync();
        $("[data-hub-cancel]", form).addEventListener("click", function () { form.hidden = true; });
        form.hidden = false;
        form.scrollIntoView({ behavior: "smooth", block: "center" });
      }

      var imp = $(".hub-import", list);
      function openImport() {
        var firstMissing = cfg.dests[cfg.dests.length - 1].k;
        function draw(target) {
          var pool = items.filter(function (i) { return !i.g.present[target]; });
          var dst = cfg.dests.filter(function (x) { return x.k === target; })[0];
          imp.innerHTML = '<div class="hub-imp-head"><b>⤓ استيراد إلى:</b>' +
            cfg.dests.map(function (x) { return '<label class="hub-dest"><input type="radio" name="impT" value="' + x.k + '"' + (x.k === target ? " checked" : "") + ' /><span>' + x.ico + " " + esc(x.label) + '</span></label>'; }).join("") +
            '<button type="button" class="icon-btn" data-imp-close title="إغلاق">✕</button></div>' +
            (pool.length
              ? '<p class="hub-help">اختار العناصر اللي عايز تظهرها كمان في «' + esc(dst.label) + '». بياناتها وصورها بتتنسخ تلقائياً من غير ما تكتب حاجة.</p>' +
                '<label class="hub-imp-all"><input type="checkbox" data-imp-all /> تحديد الكل (' + pool.length + ')</label><div class="hub-imp-list">' +
                pool.map(function (i, n) {
                  var im = i.d.after || i.d.image || i.d.before, nm = i.d.device || i.d.name || "بدون اسم";
                  return '<label class="hub-imp-item"><input type="checkbox" data-imp="' + n + '" />' +
                    (im ? '<img class="thumb" src="' + esc(im) + '" alt="" data-fallback="hide" />' : '<span class="thumb hub-noimg">' + (cfg.kind === "work" ? "🖼" : "⬇") + '</span>') +
                    '<span class="main"><b>' + esc(nm) + '</b><small>' + esc((i.d.service || i.d.tag || "") + " · موجود في: " + cfg.dests.filter(function (x) { return i.g.present[x.k]; }).map(function (x) { return x.label; }).join("، ")) + '</small></span></label>';
                }).join("") + '</div><div class="ctrl-actions"><button type="button" class="btn btn-primary btn-sm" data-imp-go>استيراد المحدد</button></div>'
              : '<div class="ctrl-empty">كل العناصر منشورة بالفعل في «' + esc(dst.label) + '» 👌</div>');
          imp.hidden = false;
          $$("[name=impT]", imp).forEach(function (r) { r.addEventListener("change", function () { draw(r.value); }); });
          $("[data-imp-close]", imp).addEventListener("click", function () { imp.hidden = true; });
          var all = $("[data-imp-all]", imp);
          if (all) all.addEventListener("change", function () { $$("[data-imp]", imp).forEach(function (c) { c.checked = all.checked; }); });
          var go = $("[data-imp-go]", imp);
          if (go) go.addEventListener("click", function () {
            var picked = $$("[data-imp]", imp).filter(function (c) { return c.checked; }).map(function (c) { return pool[+c.getAttribute("data-imp")]; });
            if (!picked.length) { toast("اختار عنصر واحد على الأقل."); return; }
            go.disabled = true;
            Promise.all(picked.map(function (it) { return hubCommit(cfg, it.g, it.d, Object.keys(it.g.present).concat([target])); }))
              .then(function () { done("اتستورد " + picked.length + " عنصر إلى «" + dst.label + "»"); }).catch(fail);
          });
        }
        draw(items.some(function (i) { return !i.g.present.pro; }) ? "pro" : firstMissing);
        imp.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }

      list.onclick = function (e) {
        var t = e.target;
        if (t.closest("[data-hub-import]")) return openImport();
        if (t.closest("[data-hub-add]")) return openForm(null);
        var item = byGid(t); if (!item) return;
        var tg = t.closest("[data-toggle]");
        if (tg) {
          var dk = tg.getAttribute("data-toggle"), has = Object.keys(item.g.present), on = !!item.g.present[dk];
          var dst = cfg.dests.filter(function (x) { return x.k === dk; })[0];
          if (on && has.length <= 1) { toast("ده المكان الوحيد للعنصر — لو عايز تمسحه نهائياً استخدم زر الحذف 🗑"); return; }
          if (on && !confirm("تشيل العنصر ده من «" + dst.label + "»؟ (هيفضل في باقي الأماكن)")) return;
          var wanted = has.filter(function (k) { return !(on && k === dk); }); if (!on) wanted.push(dk);
          tg.disabled = true;
          hubCommit(cfg, item.g, item.d, wanted).then(function () { done(on ? "اتشال من «" + dst.label + "»" : "اتنشر في «" + dst.label + "»"); }).catch(fail);
          return;
        }
        if (t.closest("[data-edit]")) return openForm(item);
        if (t.closest("[data-del]")) {
          if (!confirm("هتمسح العنصر ده نهائياً من كل الأماكن اللي منشور فيها. متأكد؟")) return;
          hubCommit(cfg, item.g, item.d, []).then(function () { done("تم الحذف"); }).catch(fail);
        }
      };
      $("[data-hub-q]", list).addEventListener("input", function (e) { st.q = e.target.value; paint(); });
      $("[data-hub-f]", list).addEventListener("change", function (e) { st.f = e.target.value; paint(); });

      form.onsubmit = function (e) {
        e.preventDefault();
        var wanted = $$("[data-dest]", form).filter(function (c) { return c.checked; }).map(function (c) { return c.getAttribute("data-dest"); });
        if (!wanted.length) { toast("اختار مكان واحد على الأقل تنشر فيه."); return; }
        var gid = form.dataset.gid, item = gid ? items.filter(function (i) { return i.g.gid === gid; })[0] : null;
        var btn = $('button[type="submit"]', form); if (btn) btn.disabled = true;
        collectData(fcfg, form).then(function (data) {
          Object.keys(data).forEach(function (k) { if (data[k] === "#") data[k] = ""; });
          return hubCommit(cfg, item ? item.g : null, data, wanted);
        }).then(function () { done(item ? "تم الحفظ" : "تمت الإضافة والنشر"); })
          .catch(fail).then(function () { if (btn) btn.disabled = false; });
      };
    }).catch(function (e) { list.innerHTML = '<div class="ctrl-empty">تعذر تحميل البيانات: ' + esc(e && e.message) + '</div>'; });
  }

  /* ---------------- Build panel ---------------- */

  function buildPanel() {
    var nav = $("#ctrlNav");
    var host = $("#sectionHost");

    var byId = {};
    SECTIONS.forEach(function (s) { byId[s.id] = s; });
    var used = {};
    var navHtml = "";
    GROUPS.forEach(function (g) {
      var items = g.ids.filter(function (id) { return byId[id]; });
      if (!items.length) return;
      var btns = items.map(function (id) {
        used[id] = 1;
        return '<button type="button" data-goto="' + id + '">' + ico(id) + '<span>' + esc(byId[id].title) + '</span></button>';
      }).join("");
      navHtml += g.adv
        ? '<details class="cp-adv"><summary>' + esc(g.t) + '</summary>' + btns + '</details>'
        : '<div class="cp-group">' + esc(g.t) + '</div>' + btns;
    });
    SECTIONS.forEach(function (s) {
      if (used[s.id]) return;
      navHtml += '<button type="button" data-goto="' + s.id + '">' + ico(s.id) + '<span>' + esc(s.title) + '</span></button>';
    });
    nav.innerHTML = navHtml;

    host.innerHTML = SECTIONS.map(function (s) {
      var form = s.special || s.id === "admins" ? '<form class="ctrl-form" id="form-' + s.id + '" hidden></form>'
        : formHtml(s, null);
      return '<section class="ctrl-section" id="sec-' + s.id + '">' +
        '<div class="ctrl-head"><div><h2>' + esc(s.title) + '</h2><p>' + esc(s.desc) + '</p></div>' +
        (s.special ? "" : '<button class="btn btn-primary btn-sm" type="button" data-add="' + s.id + '">+ إضافة</button>') +
        '</div>' + form + '<div class="ctrl-list" id="list-' + s.id + '"><div class="ctrl-empty">جاري التحميل...</div></div></section>';
    }).join("");

    SECTIONS.forEach(function (s) {
      if (s.special) return;
      var hostSection = $("#sec-" + s.id);
      var form = $("#form-" + s.id, hostSection);

      $('[data-add="' + s.id + '"]', hostSection).addEventListener("click", function () {
        form.innerHTML = formHtml(s, null).replace(/^<form[^>]*>|<\/form>$/g, "");
        form.dataset.id = "";
        form.hidden = false;
        form.scrollIntoView({ behavior: "smooth", block: "center" });
      });

      $('[data-cancel="' + s.id + '"]', hostSection).addEventListener("click", function () { form.hidden = true; });

      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var id = form.dataset.id || "";
        var btn = $('button[type="submit"]', form);
        if (btn) btn.disabled = true;

        collectData(s, form).then(function (data) {
          if (s.id === "tools" && !data.file) data.file = "#";
          var task = id ? db.collection(s.id).doc(id).set(data, { merge: true }) : db.collection(s.id).add(data);
          if (s.id === "serverPlans") {
            task = task.then(function () { return db.doc("site/server").set({ pricesUpdated: new Date().toISOString() }, { merge: true }); });
          }
          return task;
        }).then(function () {
          toast(id ? "تم حفظ التعديلات" : "تمت الإضافة بنجاح");
          form.hidden = true;
          renderCollection(s);
        }).catch(function (err) {
          toast("خطأ: " + (err && err.message ? err.message : err));
        }).then(function () { if (btn) btn.disabled = false; });
      });

      renderCollection(s);
    });

    renderSite();
    renderServerSettings();
    renderOverview();
    renderServerPlans();
    renderHub("hubWork");
    renderHub("hubTool");
    renderRequests();
    renderReadOnly("users", ["name", "email", "role"]);
    renderReadOnly("downloads", ["toolName", "email"]);
    renderAdmins();

    function groupOf(id) {
      for (var i = 0; i < GROUPS.length; i++) if (GROUPS[i].ids.indexOf(id) > -1) return GROUPS[i].t;
      return "لوحة التحكم";
    }
    function showSection(id, noHash) {
      if (!byId[id]) id = "overview";
      $$(".ctrl-section").forEach(function (el) { el.classList.toggle("active", el.id === "sec-" + id); });
      $$("#ctrlNav button").forEach(function (b) { b.classList.toggle("active", b.getAttribute("data-goto") === id); });
      var act = $("#ctrlNav button.active"); if (act && act.parentNode && act.parentNode.tagName === "DETAILS") act.parentNode.open = true;
      $("#pageTitle").textContent = byId[id].title;
      $("#pageGroup").textContent = groupOf(id);
      document.body.classList.remove("admin-menu-open");
      var mt = $("#menuToggle"); if (mt) mt.setAttribute("aria-expanded", "false");
      if (!noHash) { try { history.replaceState(null, "", "#" + id); } catch (e) { /* ignore */ } }
      window.scrollTo(0, 0);
    }
    window.__cpShow = showSection;

    nav.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-goto]");
      if (btn) showSection(btn.getAttribute("data-goto"));
    });
    host.addEventListener("click", function (e) {
      var go = e.target.closest("[data-open]");
      if (go) showSection(go.getAttribute("data-open"));
    });
    showSection((location.hash || "").replace("#", "") || "overview", true);
  }

  /* ---------------- Auth ---------------- */

  function checkAdmin(user) {
    var email = (user.email || "").toLowerCase();
    isPrimary = ROOTS.indexOf(email) > -1;
    if (isPrimary || SUPERS.indexOf(email) > -1) return Promise.resolve(true);
    return db.collection("admins").doc(email).get().then(function (d) {
      return d.exists && d.data().active !== false;
    }).catch(function () { return false; });
  }

  function bindLogin() {
    fillDiag();

    $("#pwToggle").addEventListener("click", function () {
      var input = $("#loginPassword");
      var show = input.type === "password";
      input.type = show ? "text" : "password";
      this.textContent = show ? "إخفاء كلمة المرور" : "إظهار كلمة المرور";
      this.setAttribute("aria-pressed", String(show));
      input.focus();
    });

    $("#loginForm").addEventListener("submit", function (e) {
      e.preventDefault();
      showError("");
      setLoginBusy(true);
      var task = withTimeout(auth.signInWithEmailAndPassword(
        $("#loginEmail").value.trim(), $("#loginPassword").value), 15000);
      task.catch(function (err) {
        showError(friendlyLoginError(err) + "  (" + ((err && err.code) || "unknown") + ")");
      }).then(function () { setLoginBusy(false); });
    });

    $("#logoutBtn").addEventListener("click", function () { auth.signOut(); });
    $("#navBackdrop").addEventListener("click", function () { document.body.classList.remove("admin-menu-open"); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") document.body.classList.remove("admin-menu-open"); });
    $("#menuToggle").addEventListener("click", function () {
      var open = document.body.classList.toggle("admin-menu-open");
      $("#menuToggle").setAttribute("aria-expanded", String(open));
    });
  }

  function init() {
    bindLogin();

    if (!window.firebase || !window.TWINS_FIREBASE_CONFIG) {
      showError("Firebase مش محمّل — تأكد من الاتصال بالإنترنت.");
      return;
    }
    try {
      if (!firebase.apps.length) firebase.initializeApp(window.TWINS_FIREBASE_CONFIG);
      auth = firebase.auth();
      db = firebase.firestore();
      storage = firebase.storage ? firebase.storage() : null;
    } catch (e) {
      showError("خطأ في إعداد Firebase: " + (e && e.message ? e.message : e));
      return;
    }

    auth.onAuthStateChanged(function (user) {
      if (!user) {
        $("#loginView").hidden = false;
        $("#panelView").hidden = true;
        setLoginBusy(false);
        return;
      }
      checkAdmin(user).then(function (allowed) {
        if (!allowed) {
          auth.signOut();
          showError("هذا الحساب ليس لديه صلاحية أدمن. ضيفه من قسم «الشركاء / الأدمنز» في اللوحة الكاملة.");
          return;
        }
        $("#loginView").hidden = true;
        $("#panelView").hidden = false;
        $("#userEmail").textContent = (isPrimary ? "Honda Store · " : "") + (user.email || "");
        buildPanel();
      }).catch(function (err) { showError(friendlyLoginError(err)); });
    }, function (err) {
      showError(friendlyLoginError(err));
      setLoginBusy(false);
    });
  }

  init();
})();
