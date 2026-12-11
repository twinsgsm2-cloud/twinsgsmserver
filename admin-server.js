/* ============================================================
   TWINS GSM — قسم السيرفر داخل لوحة التحكم (admin.html)
   - لوحة السيرفر + مشتركو السيرفر (مدة الاشتراك، المدفوع، تاريخ الانتهاء، تذكير واتساب)
   - جدول الأسعار (الباقات) + عمليات المشتركين + الأدوات + الأسئلة + الإعدادات
   ============================================================ */
(function (A) {
  "use strict";
  var $ = A.$, $$ = A.$$, esc = A.esc;
  var DAY = 86400000;

  /* أرقام عربية (٣٠٠) أو إنجليزية (300) — الاتنين بيتقروا صح */
  var TNum = window.TWINS_NUM || {
    toLatin: function (v) {
      return String(v == null ? "" : v)
        .replace(/[٠-٩]/g, function (d) { return String("٠١٢٣٤٥٦٧٨٩".indexOf(d)); })
        .replace(/[۰-۹]/g, function (d) { return String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)); })
        .replace(/[٫،]/g, ".").replace(/[٬\u00A0\s]/g, "").replace(/[^0-9.]/g, "");
    }
  };

  /* ---------------- الأيقونات ---------------- */
  var P = {
    overview: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
    serverHome: '<rect x="2" y="2" width="20" height="8" rx="2"/><rect x="2" y="14" width="20" height="8" rx="2"/><path d="M6 6h.01M6 18h.01"/>',
    serverClients: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="m16 11 2 2 4-4"/>',
    serverPlans: '<path d="M20 12V8H6a2 2 0 0 1 0-4h12v4"/><path d="M4 6v12a2 2 0 0 0 2 2h14v-4"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/>',
    serverResults: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    serverTools: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/>',
    serverFaqs: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
    serverSettings: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
    settings: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
    services: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
    steps: '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
    works: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
    tools: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
    testimonials: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
    faqs: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
    stats: '<path d="M3 3v18h18"/><path d="M7 16v-5M12 16V8M17 16v-3"/>',
    toolCategories: '<path d="M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4z"/><circle cx="7.5" cy="7.5" r=".5"/>',
    workCategories: '<path d="M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4z"/><circle cx="7.5" cy="7.5" r=".5"/>',
    media: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
    requests: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.7 4H7.3a2 2 0 0 0-1.8 1.1z"/>',
    members: '<path d="M6 3h12l4 6-10 13L2 9z"/><path d="M11 3 8 9l4 13 4-13-3-6"/><path d="M2 9h20"/>',
    proVault: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    downloads: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    comments: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    codes: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2z"/><path d="M13 5v2M13 17v2M13 11v2"/>',
    activity: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    admins: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>',
    backup: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>',
    alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
    money: '<circle cx="12" cy="12" r="10"/><path d="M15 9.5a3 3 0 0 0-3-1.5c-1.7 0-3 .9-3 2.2 0 3 6 1.6 6 4.6 0 1.3-1.3 2.2-3 2.2a3.2 3.2 0 0 1-3.2-1.6M12 6v2M12 16v2"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    check: '<path d="M20 6 9 17l-5-5"/>'
  };
  function svg(id) {
    return '<svg class="ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[id] || P.overview) + '</svg>';
  }
  A.svg = svg;

  /* ---------------- القائمة الجانبية ---------------- */
  var SERVER_NAV = [
    { g: "السيرفر" },
    { id: "serverHome", label: "لوحة السيرفر" },
    { id: "serverClients", label: "مشتركو السيرفر", badge: true },
    { id: "serverPlans", label: "الباقات والأسعار" },
    { id: "serverResults", label: "عمليات المشتركين" },
    { id: "serverTools", label: "أدوات السيرفر" },
    { id: "serverFaqs", label: "أسئلة السيرفر" },
    { id: "serverSettings", label: "إعدادات السيرفر" }
  ];
  var at = -1;
  A.NAV.forEach(function (n, i) { if (n.g === "محتوى الموقع") at = i; });
  A.NAV.splice.apply(A.NAV, [at < 0 ? A.NAV.length : at, 0].concat(SERVER_NAV));
  A.NAV.forEach(function (n) { if (n.id) n.ico = svg(n.id); });

  /* ---------------- أدوات التاريخ والفلوس ---------------- */
  function today() { var d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function parse(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ""); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
  function pad(n) { return String(n).length < 2 ? "0" + n : String(n); }
  function iso(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function addMonths(d, n) {
    var last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate();
    return new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), last));
  }
  function fmtD(s) {
    var d = parse(s); if (!d) return "—";
    return d.toLocaleDateString("ar-EG", { day: "numeric", month: "short", year: "numeric" });
  }
  function left(c) { var e = parse(c.endAt); return e ? Math.round((e - today()) / DAY) : null; }
  function state(c) { var l = left(c); if (l == null) return "none"; return l < 0 ? "expired" : (l <= 7 ? "soon" : "active"); }
  function num(v) { var n = Number(TNum.toLatin(v)); return isFinite(n) ? n : 0; }
  function paid(c) {
    var t = { EGP: 0, USD: 0 };
    (c.payments || []).forEach(function (p) { t[p.currency === "USD" ? "USD" : "EGP"] += num(p.amount); });
    return t;
  }
  function money(t) {
    var a = [];
    if (t.EGP) a.push(t.EGP.toLocaleString("en-US") + " ج.م");
    if (t.USD) a.push("$" + t.USD.toLocaleString("en-US"));
    return a.join(" + ") || "0";
  }
  function normPhone(p) {
    var d = String(p || "").replace(/\D/g, "");
    if (!d) return "";
    if (d.indexOf("00") === 0) return d.slice(2);
    if (d.charAt(0) === "0") return "20" + d.slice(1);
    return d;
  }
  function remainText(c) {
    var l = left(c);
    if (l == null) return "بدون تاريخ";
    if (l < 0) return "منتهي من " + Math.abs(l) + " يوم";
    if (l === 0) return "ينتهي النهارده";
    return "باقي " + l + " يوم";
  }
  function waHref(c, text) {
    var n = normPhone(c.phone);
    return n ? "https://wa.me/" + n + "?text=" + encodeURIComponent(text) : "";
  }
  function remindText(c) {
    var l = left(c);
    return "أهلاً " + (c.name || "") + "، اشتراكك في سيرفر TWINS GSM" + (c.plan ? " (باقة " + c.plan + ")" : "") +
      (l != null && l < 0 ? " انتهى بتاريخ " + fmtD(c.endAt) : " هينتهي بتاريخ " + fmtD(c.endAt) + (l === 0 ? " (النهارده)" : " (باقي " + l + " يوم)")) +
      ". تحب نجدد لك الاشتراك؟";
  }
  function progress(c) {
    var s = parse(c.periodStart || c.startAt), e = parse(c.endAt);
    if (!s || !e || e <= s) return 0;
    return Math.max(0, Math.min(100, Math.round((today() - s) / (e - s) * 100)));
  }

  function loadClients() {
    return A.col("serverClients").get().then(function (snap) {
      return snap.docs.map(function (d) { var x = d.data() || {}; x._id = d.id; return x; })
        .sort(function (a, b) { return String(a.endAt || "9999").localeCompare(String(b.endAt || "9999")); });
    });
  }
  function summary(list) {
    var s = { all: list.length, active: 0, soon: 0, expired: 0, EGP: 0, USD: 0, monthEGP: 0, monthUSD: 0 };
    var ym = iso(today()).slice(0, 7);
    list.forEach(function (c) {
      var st = state(c); if (st === "active") s.active++; else if (st === "soon") s.soon++; else if (st === "expired") s.expired++;
      (c.payments || []).forEach(function (p) {
        var cur = p.currency === "USD" ? "USD" : "EGP";
        s[cur] += num(p.amount);
        if (String(p.at || "").slice(0, 7) === ym) s["month" + cur] += num(p.amount);
      });
    });
    return s;
  }
  function pill(st) {
    var m = { active: ["ok", "نشط"], soon: ["warn", "قارب على الانتهاء"], expired: ["bad", "منتهي"], none: ["", "—"] }[st];
    return '<span class="pill ' + m[0] + '">' + m[1] + '</span>';
  }
  function stat(icon, value, label, tone) {
    return '<div class="sv-stat ' + (tone || "") + '"><span class="sv-stat-ico">' + svg(icon) + '</span><b>' + value + '</b><span>' + esc(label) + '</span></div>';
  }
  function fail(root, e) { root.innerHTML = '<div class="empty-state">' + esc(A.errMsg ? A.errMsg(e) : (e && e.message) || e) + '</div>'; }

  /* ---------------- شارة + تنبيه النظرة العامة ---------------- */
  A.refreshServerBadge = function () {
    loadClients().then(function (l) { var s = summary(l); A.setBadge("serverClients", s.soon + s.expired); }).catch(function () { /* تجاهل */ });
  };
  var baseBadges = A.refreshBadges;
  A.refreshBadges = function () { baseBadges(); A.refreshServerBadge(); };

  var baseOverview = A.views.overview;
  A.views.overview = function (root) {
    baseOverview(root);
    loadClients().then(function (list) {
      var s = summary(list);
      if (!list.length) return;
      var tries = 0, t = setInterval(function () {
        tries++;
        if (!root.querySelector(".overview-grid") || root.querySelector(".sv-alert")) { if (tries > 60) clearInterval(t); return; }
        clearInterval(t);
        var bar = document.createElement("div");
        var warn = s.soon + s.expired;
        bar.className = "sv-alert" + (warn ? " warn" : "");
        bar.innerHTML = '<span class="sv-alert-ico">' + svg(warn ? "alert" : "serverHome") + '</span><div><b>' +
          (warn ? (s.soon ? s.soon + " اشتراك على وشك الانتهاء" : "") + (s.soon && s.expired ? " و" : "") + (s.expired ? s.expired + " منتهي" : "") : "اشتراكات السيرفر تمام") +
          '</b><small>' + s.active + ' نشط · ' + s.all + ' مشترك إجمالاً</small></div><button type="button" class="btn btn-ghost btn-sm" data-go="serverClients">فتح مشتركي السيرفر</button>';
        root.insertBefore(bar, root.firstChild);
      }, 100);
    }).catch(function () { /* تجاهل */ });
  };

  /* ---------------- لوحة السيرفر ---------------- */
  A.views.serverHome = function (root) {
    root.innerHTML = '<div class="empty-state">جاري التحميل…</div>';
    loadClients().then(function (list) {
      var s = summary(list);
      var soon = list.filter(function (c) { var st = state(c); return st === "soon" || st === "expired"; });
      var links = [["serverClients", "مشتركو السيرفر"], ["serverPlans", "الباقات والأسعار"], ["serverResults", "عمليات المشتركين"], ["serverTools", "أدوات السيرفر"], ["serverFaqs", "أسئلة السيرفر"], ["serverSettings", "إعدادات السيرفر"]];
      root.innerHTML =
        '<div class="quick"><button class="btn btn-primary btn-sm" data-go="serverClients" data-new="1">+ إضافة مشترك</button>' +
        '<button class="btn btn-ghost btn-sm" data-go="serverPlans">تعديل الأسعار</button>' +
        '<button class="btn btn-ghost btn-sm" data-go="serverResults">+ إضافة عملية</button>' +
        '<a class="btn btn-ghost btn-sm" href="server.html" target="_blank" rel="noopener noreferrer">عرض صفحة السيرفر</a></div>' +
        '<div class="sv-stats">' + stat("serverClients", s.active, "اشتراك نشط", "ok") + stat("clock", s.soon, "ينتهي خلال 7 أيام", s.soon ? "warn" : "") +
        stat("alert", s.expired, "منتهي", s.expired ? "bad" : "") + stat("money", money({ EGP: s.monthEGP, USD: s.monthUSD }), "مدفوعات الشهر") +
        stat("money", money({ EGP: s.EGP, USD: s.USD }), "إجمالي المدفوعات") + '</div>' +
        '<div class="sv-two"><div class="box"><h3>محتاجين متابعة <span class="pill ' + (soon.length ? "warn" : "ok") + '">' + soon.length + '</span></h3>' +
        (soon.length ? soon.slice(0, 8).map(function (c) {
          var href = waHref(c, remindText(c));
          return '<div class="mini-row"><div><b>' + esc(c.name) + '</b><small>' + esc(fmtD(c.endAt)) + ' · ' + esc(remainText(c)) + '</small></div>' +
            (href ? '<a class="btn btn-ghost btn-sm" href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">تذكير واتساب</a>' : '<span class="pill">من غير رقم</span>') + '</div>';
        }).join("") : '<div class="mini-row"><small>مفيش اشتراكات قاربت على الانتهاء.</small></div>') + '</div>' +
        '<div class="box"><h3>أقسام السيرفر</h3><div class="sv-links">' + links.map(function (l) {
          return '<button type="button" class="sv-link" data-go="' + l[0] + '">' + svg(l[0]) + '<span>' + esc(l[1]) + '</span></button>';
        }).join("") + '</div></div></div>';

      root.onclick = function (e) {
        var g = e.target.closest("[data-go]");
        if (!g) return;
        if (g.getAttribute("data-new")) A._openNewClient = true;
        A.go(g.getAttribute("data-go"));
      };
    }).catch(function (e) { fail(root, e); });
  };

  /* ---------------- مشتركو السيرفر ---------------- */
  A.views.serverClients = function (root) {
    var docs = [], plans = [], filter = "all", q = "";
    root.innerHTML =
      '<div class="panel-head"><div><h2>مشتركو السيرفر <span class="pill" id="scCount"></span></h2><p>سجّل كل مشترك: الباقة، مدة الاشتراك، المبلغ المدفوع بالجنيه أو الدولار، وتاريخ الانتهاء. هتتنبه للي قارب ينتهي وتبعت له تذكير واتساب بضغطة.</p></div>' +
      '<div class="head-actions"><button class="btn btn-primary btn-sm" type="button" id="scAdd">+ إضافة مشترك</button></div></div>' +
      '<div class="sv-stats" id="scStats"></div>' +
      '<div class="toolbar"><div class="chips" id="scChips"></div><label class="search-box"><span aria-hidden="true">⌕</span><input type="search" id="scSearch" placeholder="بحث بالاسم أو الرقم…" /></label></div>' +
      '<div class="sc-list" id="scList"><div class="empty-state">جاري التحميل…</div></div>';

    function reload() {
      return Promise.all([loadClients(), A.col("serverPlans").get()]).then(function (r) {
        docs = r[0];
        plans = r[1].docs.map(function (d) { var x = d.data() || {}; x._id = d.id; return x; }).sort(function (a, b) { return num(a.order) - num(b.order); });
        draw(); A.refreshServerBadge(); syncPro(docs);
      }).catch(function (e) { $("#scList").innerHTML = '<div class="empty-state">' + esc(A.errMsg(e)) + '</div>'; });
    }

    function draw() {
      var s = summary(docs);
      $("#scCount").textContent = docs.length;
      $("#scStats").innerHTML = stat("serverClients", s.active, "نشط", "ok") + stat("clock", s.soon, "قارب على الانتهاء", s.soon ? "warn" : "") +
        stat("alert", s.expired, "منتهي", s.expired ? "bad" : "") + stat("money", money({ EGP: s.EGP, USD: s.USD }), "إجمالي المدفوع");
      var counts = { all: docs.length, active: s.active, soon: s.soon, expired: s.expired };
      $("#scChips").innerHTML = [["all", "الكل"], ["active", "نشط"], ["soon", "قارب"], ["expired", "منتهي"]].map(function (c) {
        return '<button type="button" data-f="' + c[0] + '" class="' + (filter === c[0] ? "active" : "") + '">' + c[1] + ' (' + counts[c[0]] + ')</button>';
      }).join("");
      var list = docs.filter(function (c) {
        if (filter !== "all" && state(c) !== filter) return false;
        return !q || [c.name, c.phone, c.plan, c.email].join(" ").toLowerCase().indexOf(q) > -1;
      });
      var box = $("#scList");
      if (!docs.length) { box.innerHTML = '<div class="empty-state">مفيش مشتركين لسه. اضغط «+ إضافة مشترك».</div>'; return; }
      if (!list.length) { box.innerHTML = '<div class="empty-state">مفيش نتائج.</div>'; return; }
      box.innerHTML = list.map(function (c) {
        var st = state(c), href = waHref(c, remindText(c)), pays = (c.payments || []).length;
        return '<article class="sc-row ' + st + '" data-id="' + esc(c._id) + '">' +
          '<div class="sc-id"><b>' + esc(c.name || "—") + '</b>' + (c.phone ? '<small dir="ltr">' + esc(c.phone) + '</small>' : "") + (c.email ? '<small dir="ltr">' + (c.grantPro === false ? "" : "👑 ") + esc(c.email) + '</small>' : "") + (c.plan ? '<span class="sc-plan">' + esc(c.plan) + '</span>' : "") + '</div>' +
          '<div class="sc-period"><span>' + esc(fmtD(c.periodStart || c.startAt)) + ' ← ' + esc(fmtD(c.endAt)) + '</span><div class="sc-bar"><i style="width:' + progress(c) + '%"></i></div><small>' + esc(remainText(c)) + '</small></div>' +
          '<div class="sc-money"><b>' + esc(money(paid(c))) + '</b><small>' + pays + ' دفعة</small></div>' +
          '<div class="sc-act">' + pill(st) + '<div class="sc-btns">' +
          '<button class="btn btn-primary btn-sm" data-a="renew">تجديد</button>' +
          (href ? '<a class="btn btn-ghost btn-sm" href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">' + (st === "soon" || st === "expired" ? "تذكير" : "واتساب") + '</a>' : "") +
          (c.email ? '<button class="icon-btn" data-a="unpro" title="سحب PRO من الموقع">👑✕</button>' : "") + '<button class="icon-btn" data-a="log" title="سجل المدفوعات">' + svg("money") + '</button>' +
          '<button class="icon-btn" data-a="edit" title="تعديل">✎</button>' +
          '<button class="icon-btn danger" data-a="del" title="حذف">🗑</button></div></div></article>';
      }).join("");
    }

    function byId(id) { return docs.filter(function (d) { return d._id === id; })[0]; }
    function dateField(id, label, v) { return '<div class="form-field"><label for="' + id + '">' + label + '</label><input type="date" id="' + id + '" value="' + esc(v || "") + '" /></div>'; }

    /* منح PRO في الموقع بنفس مدة اشتراك السيرفر (بيتربط بحساب العضو عن طريق الإيميل) */
    /* كل الحسابات (UIDs) اللي بنفس الإيميل + أي عضوية متسجلة بالإيميل ده */
    function idsForEmail(email) {
      var low = String(email || "").trim().toLowerCase(), raw = String(email || "").trim(), ids = {}, live = {};
      var qs = [A.col("users").where("email", "==", low).get(), A.col("memberships").where("email", "==", low).get()];
      if (raw && raw !== low) qs.push(A.col("users").where("email", "==", raw).get());
      return Promise.all(qs).then(function (r) {
        r.forEach(function (s, k) { s.docs.forEach(function (d) { ids[d.id] = 1; if (k !== 1 && !d.data().deleted) live[d.id] = 1; }); });
        return { all: Object.keys(ids), live: Object.keys(live) };
      });
    }
    /* exact = true: التاريخ يتحط زي ما هو (تعديل/تقليل). false: التجديد مايقصّرش عضوية أطول */
    function grantPro(email, endIso, name, exact) {
      email = String(email || "").trim();
      if (!email) return Promise.resolve({ ok: false, why: "noemail" });
      var low = email.toLowerCase();
      return idsForEmail(email).then(function (f) {
        if (!f.live.length) return { ok: false, why: "nouser" };
        return Promise.all(f.all.map(function (id) { return A.col("memberships").doc(id).get(); })).then(function (ms) {
          var old = null; ms.forEach(function (m) { if (!m.exists) return; var d = m.data(); if (!old || (d.expiresAt && (!old.expiresAt || d.expiresAt.toMillis() > old.expiresAt.toMillis()))) old = d; });
          var oldExp = old && old.expiresAt && old.expiresAt.toDate ? old.expiresAt.toDate() : null;
          var exp = new Date(endIso + "T23:59:59");
          if (!exact && oldExp && oldExp > exp && old.active === true) exp = oldExp;
          var doc = { email: low, name: name || (old && old.name) || "", level: "pro", active: true, expiresAt: firebase.firestore.Timestamp.fromDate(exp), updatedAt: firebase.firestore.FieldValue.serverTimestamp(), note: "مع اشتراك السيرفر" };
          if (!old || !old.startAt) doc.startAt = firebase.firestore.FieldValue.serverTimestamp();
          var b = A.db.batch(); f.all.forEach(function (id) { b.set(A.col("memberships").doc(id), doc, { merge: true }); });
          return b.commit().then(function () { A.log("membership", low, "pro حتى " + iso(exp) + " (مع اشتراك السيرفر)"); return { ok: true }; });
        });
      });
    }
    /* PRO المربوط باشتراك السيرفر بيمشي على تاريخ انتهاء الاشتراك بالظبط:
       لو الاشتراك خلص → PRO يخلص معاه. (شيل علامة 👑 من المشترك لو عايز تفصلهم) */
    var syncing = false;
    function syncPro(list) {
      if (syncing) return; syncing = true;
      var want = {};
      list.forEach(function (c) {
        var em = String(c.email || "").trim().toLowerCase();
        if (!em || c.grantPro === false || !parse(c.endAt)) return;
        if (!want[em] || c.endAt > want[em].end) want[em] = { end: c.endAt, name: c.name };
      });
      var ems = Object.keys(want); if (!ems.length) { syncing = false; return; }
      Promise.all([A.col("users").get(), A.col("memberships").get()]).then(function (r) {
        var byEm = {}, mem = {};
        r[1].docs.forEach(function (d) { mem[d.id] = d.data(); var e = String(d.data().email || "").toLowerCase(); if (e) (byEm[e] = byEm[e] || {})[d.id] = 1; });
        r[0].docs.forEach(function (d) { var e = String(d.data().email || "").toLowerCase(); if (e && mem[d.id]) (byEm[e] = byEm[e] || {})[d.id] = 1; });
        var b = A.db.batch(), n = 0;
        ems.forEach(function (em) {
          var target = new Date(want[em].end + "T23:59:59").getTime();
          Object.keys(byEm[em] || {}).forEach(function (id) {
            var m = mem[id], cur = m.expiresAt && m.expiresAt.toMillis ? m.expiresAt.toMillis() : 0;
            if (m.level === "pro" && Math.abs(cur - target) > 60000) {
              b.set(A.col("memberships").doc(id), { expiresAt: firebase.firestore.Timestamp.fromMillis(target), updatedAt: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true }); n++;
            }
          });
        });
        if (!n) return;
        return b.commit().then(function () { A.log("membership", "sync", n + " عضوية اتظبطت على تاريخ اشتراك السيرفر"); A.toast("تم ضبط " + n + " عضوية PRO على تاريخ انتهاء اشتراك السيرفر"); });
      }).catch(function (e) { console.error("[syncPro]", e); }).then(function () { syncing = false; });
    }
    function proMsg(r) {
      return r.ok ? " + تم تفعيل PRO في الموقع" : (r.why === "nouser" ? " — بس مفيش حساب بالإيميل ده في الموقع (لازم يسجّل ويأكد إيميله، وبعدها اضغط ✎ تعديل ← حفظ)" : "");
    }

    /* نموذج إضافة / تعديل */
    function openForm(c) {
      var edit = !!c; c = c || {};
      var planSel = '<option value="">— مخصص —</option>' + plans.map(function (p) {
        return '<option value="' + esc(p.name) + '"' + (c.plan === p.name ? " selected" : "") + '>' + esc(p.name) + (num(p.months) ? " (" + p.months + " شهر)" : "") + '</option>';
      }).join("");
      var start = c.periodStart || c.startAt || iso(today());
      var box = A.modal.open('<h3>' + (edit ? "تعديل مشترك" : "إضافة مشترك") + '</h3><form id="scForm"><div class="form-grid">' +
        '<div class="form-field full"><label for="cf_name">اسم العميل *</label><input type="text" id="cf_name" value="' + esc(c.name || "") + '" required /></div>' +
        '<div class="form-field"><label for="cf_phone">رقم واتساب</label><input type="text" id="cf_phone" dir="ltr" value="' + esc(c.phone || "") + '" placeholder="01XXXXXXXXX" /></div>' +
        '<div class="form-field full"><label for="cf_email">إيميل حسابه في الموقع</label><input type="email" id="cf_email" dir="ltr" value="' + esc(c.email || "") + '" placeholder="name@gmail.com" /></div>' +
        '<div class="form-field full"><label><input type="checkbox" id="cf_pro" ' + (c.grantPro === false ? "" : "checked") + ' /> 👑 امنحه PRO في الموقع بنفس مدة الاشتراك (لازم يكون سجّل بنفس الإيميل)</label></div>' +
        '<div class="form-field"><label for="cf_plan">الباقة</label><select id="cf_plan">' + planSel + '</select></div>' +
        dateField("cf_start", "تاريخ البداية", start) +
        '<div class="form-field"><label for="cf_months">المدة (شهور)</label><input type="text" inputmode="numeric" dir="ltr" data-num id="cf_months" value="' + esc(c.months || 1) + '" /></div>' +
        dateField("cf_end", "تاريخ الانتهاء", c.endAt || "") +
        (edit ? "" : '<div class="form-field"><label for="cf_amount">المبلغ المدفوع</label><input type="text" inputmode="decimal" dir="ltr" data-num id="cf_amount" value="0" /></div>' +
          '<div class="form-field"><label for="cf_cur">العملة</label><select id="cf_cur"><option value="EGP">جنيه مصري</option><option value="USD">دولار</option></select></div>') +
        '<div class="form-field full"><label for="cf_note">ملاحظات</label><textarea id="cf_note">' + esc(c.note || "") + '</textarea></div></div>' +
        '<p class="hint" id="cf_hint"></p><div class="modal-actions"><button class="btn btn-primary" type="submit">' + (edit ? "حفظ" : "إضافة") + '</button><button class="btn btn-ghost" type="button" data-no>إلغاء</button></div></form>', true);
      var manualEnd = edit;
      function recalc() {
        var s = parse($("#cf_start", box).value), m = Math.max(1, num($("#cf_months", box).value));
        if (s && !manualEnd) $("#cf_end", box).value = iso(addMonths(s, m));
        var e = parse($("#cf_end", box).value);
        $("#cf_hint", box).textContent = e ? "هينتهي يوم " + fmtD($("#cf_end", box).value) + " (" + (Math.round((e - today()) / DAY)) + " يوم من النهارده)" : "";
      }
      recalc();
      $("#cf_start", box).oninput = $("#cf_months", box).oninput = recalc;
      $("#cf_end", box).oninput = function () { manualEnd = true; recalc(); };
      $("#cf_plan", box).onchange = function () {
        var p = plans.filter(function (x) { return x.name === this.value; }, this)[0];
        if (!p) return;
        if (num(p.months)) { $("#cf_months", box).value = p.months; manualEnd = false; }
        if (!edit && num(p.price)) { $("#cf_amount", box).value = p.price; $("#cf_cur", box).value = p.currency === "EGP" ? "EGP" : "USD"; }
        recalc();
      };
      $("[data-no]", box).onclick = A.modal.close;
      $("#scForm", box).onsubmit = function (e) {
        e.preventDefault();
        var name = $("#cf_name", box).value.trim();
        if (!name) { A.toast("اكتب اسم العميل.", true); return; }
        var startV = $("#cf_start", box).value, endV = $("#cf_end", box).value;
        if (!parse(startV) || !parse(endV)) { A.toast("اختار تاريخ البداية والانتهاء.", true); return; }
        var data = { name: name, phone: $("#cf_phone", box).value.trim(), plan: $("#cf_plan", box).value, months: Math.max(1, num($("#cf_months", box).value)), periodStart: startV, endAt: endV, note: $("#cf_note", box).value.trim(), email: $("#cf_email", box).value.trim().toLowerCase(), grantPro: $("#cf_pro", box).checked };
        var task;
        if (edit) {
          task = A.col("serverClients").doc(c._id).set(data, { merge: true });
        } else {
          var amt = num($("#cf_amount", box).value);
          data.startAt = startV;
          data.payments = amt > 0 ? [{ at: startV, amount: amt, currency: $("#cf_cur", box).value, months: data.months, note: "اشتراك جديد" }] : [];
          data.createdAt = firebase.firestore.FieldValue.serverTimestamp();
          task = A.col("serverClients").add(data);
        }
        task.then(function () { return data.grantPro && data.email ? grantPro(data.email, endV, name, true) : { ok: false, why: "off" }; })
          .then(function (r) { A.modal.close(); A.toast((edit ? "تم حفظ التعديلات" : "تمت إضافة المشترك") + proMsg(r), r.why === "nouser"); return reload(); })
          .catch(function (er) { A.toast(A.errMsg(er), true); });
      };
    }

    /* تجديد */
    function openRenew(c) {
      var last = (c.payments || [])[(c.payments || []).length - 1] || {};
      var l = left(c), base = (l != null && l >= 0) ? parse(c.endAt) : today();
      var box = A.modal.open('<h3>تجديد اشتراك: ' + esc(c.name) + '</h3><p>' + (l != null && l >= 0 ? "الاشتراك الحالي ينتهي " + esc(fmtD(c.endAt)) + "، والتجديد هيكمّل من بعده." : "الاشتراك منتهي، والتجديد هيبدأ من النهارده.") + '</p>' +
        '<form id="rnForm"><div class="form-grid"><div class="form-field"><label for="rn_months">مدة التجديد (شهور)</label><input type="text" inputmode="numeric" dir="ltr" data-num id="rn_months" value="' + esc(c.months || 1) + '" /></div>' +
        '<div class="form-field"><label for="rn_amount">المبلغ المدفوع</label><input type="text" inputmode="decimal" dir="ltr" data-num id="rn_amount" value="' + esc(last.amount || 0) + '" /></div>' +
        '<div class="form-field"><label for="rn_cur">العملة</label><select id="rn_cur"><option value="EGP"' + (last.currency === "USD" ? "" : " selected") + '>جنيه مصري</option><option value="USD"' + (last.currency === "USD" ? " selected" : "") + '>دولار</option></select></div>' +
        '<div class="form-field"><label>هينتهي يوم</label><input type="text" id="rn_end" readonly /></div></div>' +
        '<div class="modal-actions"><button class="btn btn-primary" type="submit">تأكيد التجديد</button><button class="btn btn-ghost" type="button" data-no>إلغاء</button></div></form>');
      function upd() { $("#rn_end", box).value = fmtD(iso(addMonths(base, Math.max(1, num($("#rn_months", box).value))))); }
      upd(); $("#rn_months", box).oninput = upd;
      $("[data-no]", box).onclick = A.modal.close;
      $("#rnForm", box).onsubmit = function (e) {
        e.preventDefault();
        var m = Math.max(1, num($("#rn_months", box).value)), amt = num($("#rn_amount", box).value), end = iso(addMonths(base, m));
        var pays = (c.payments || []).concat(amt > 0 ? [{ at: iso(today()), amount: amt, currency: $("#rn_cur", box).value, months: m, note: "تجديد" }] : []);
        A.col("serverClients").doc(c._id).set({ endAt: end, periodStart: iso(base), months: m, payments: pays }, { merge: true })
          .then(function () { return c.grantPro !== false && c.email ? grantPro(c.email, end, c.name, true) : { ok: false, why: "off" }; })
          .then(function (r) { A.modal.close(); A.toast("تم التجديد لحد " + fmtD(end) + proMsg(r), r.why === "nouser"); return reload(); })
          .catch(function (er) { A.toast(A.errMsg(er), true); });
      };
    }

    function openLog(c) {
      var pays = (c.payments || []).slice().reverse();
      var box = A.modal.open('<h3>مدفوعات: ' + esc(c.name) + '</h3><p>الإجمالي: <b>' + esc(money(paid(c))) + '</b></p>' +
        (pays.length ? pays.map(function (p) {
          return '<div class="mini-row"><div><b>' + esc(num(p.amount).toLocaleString("en-US")) + ' ' + (p.currency === "USD" ? "دولار" : "جنيه") + '</b><small>' + esc(fmtD(p.at)) + ' · ' + esc(p.months || "") + ' شهر · ' + esc(p.note || "") + '</small></div></div>';
        }).join("") : '<div class="mini-row"><small>مفيش مدفوعات مسجلة.</small></div>') +
        '<div class="modal-actions"><button class="btn btn-ghost" data-no>إغلاق</button></div>');
      $("[data-no]", box).onclick = A.modal.close;
    }

    $("#scAdd").onclick = function () { openForm(null); };
    $("#scSearch").addEventListener("input", function () { q = this.value.trim().toLowerCase(); draw(); });
    $("#scChips").addEventListener("click", function (e) { var b = e.target.closest("[data-f]"); if (b) { filter = b.getAttribute("data-f"); draw(); } });
    $("#scList").addEventListener("click", function (e) {
      var b = e.target.closest("[data-a]"); if (!b) return;
      var c = byId(b.closest(".sc-row").getAttribute("data-id")); if (!c) return;
      var a = b.getAttribute("data-a");
      if (a === "edit") openForm(c);
      else if (a === "renew") openRenew(c);
      else if (a === "log") openLog(c);
      else if (a === "unpro") {
        A.confirm("سحب PRO؟", "هيتسحب PRO من حساب " + c.email + " في الموقع فوراً (اشتراك السيرفر نفسه مش هيتأثر).", { ok: "سحب PRO" }).then(function (ok) {
          if (!ok) return;
          idsForEmail(c.email).then(function (f) {
            if (!f.all.length) { A.toast("مفيش حساب بالإيميل ده.", true); return; }
            var b = A.db.batch(); f.all.forEach(function (id) { b.delete(A.col("memberships").doc(id)); });
            return b.commit().then(function () { return A.col("serverClients").doc(c._id).set({ grantPro: false }, { merge: true }); })
              .then(function () { A.log("membership", c.email, "سحب PRO"); A.toast("تم سحب PRO"); return reload(); });
          }).catch(function (er) { A.toast(A.errMsg(er), true); });
        });
      }
      else if (a === "del") {
        A.confirm("حذف المشترك؟", "هيتحذف «" + c.name + "» وكل سجل مدفوعاته نهائياً.").then(function (ok) {
          if (!ok) return;
          A.col("serverClients").doc(c._id).delete().then(function () { A.toast("تم الحذف"); return reload(); }).catch(function (er) { A.toast(A.errMsg(er), true); });
        });
      }
    });

    reload().then(function () { if (A._openNewClient) { A._openNewClient = false; openForm(null); } });
  };

  /* ---------------- جدول الأسعار (الباقات) ---------------- */
  var SWATCHES = ["#ff7a1a", "#2f9bff", "#22c55e", "#a855f7", "#ef4444", "#ec4899", "#eab308", "#14b8a6"];
  var PLAN_IMG = { maxW: 900, maxH: 560, maxBytes: 150 * 1024 };
  var uidSeq = 0;
  function okColor(c) { return /^#[0-9a-f]{6}$/i.test(c || "") ? c : ""; }

  A.views.serverPlans = function (root) {
    root.innerHTML = '<div class="empty-state">جاري التحميل…</div>';
    Promise.all([A.col("serverPlans").get(), A.db.doc("site/server").get()]).then(function (r) {
      var plans = r[0].docs.map(function (d) { var x = d.data() || {}; x._id = d.id; return x; }).sort(function (a, b) { return num(a.order) - num(b.order); });
      var st = r[1].exists ? (r[1].data() || {}) : {};
      var removed = [];

      root.innerHTML =
        '<div class="panel-head"><div><h2>الباقات والأسعار</h2><p>كل باقة ليها صورة ولون ومميزات تضيفها بنفسك. رتّب الباقات بالأسهم، وبعدين اضغط «حفظ كل التعديلات». السعر 0 = «اسأل عن السعر».</p></div>' +
        '<div class="head-actions"><button class="btn btn-ghost btn-sm" id="spAdd" type="button">+ إضافة باقة</button><button class="btn btn-primary btn-sm" id="spSave" type="button">حفظ كل التعديلات</button></div></div>' +
        '<div class="sp-bar"><label>سعر الدولار بالجنيه<input type="text" inputmode="decimal" dir="ltr" data-num id="spRate" value="' + esc(st.rate || 0) + '" /></label><p>لو كتبت سعر الدولار هيظهر للزائر زرار تبديل بين الدولار والجنيه. سيبه 0 لإخفاء الزرار. الأرقام العربية (٣٠٠) والإنجليزية (300) مقبولة.</p></div>' +
        '<div class="pl-list" id="plList"></div>';
      var list = $("#plList");

      function featRow(v) {
        return '<div class="pl-feat"><input type="text" data-f value="' + esc(v) + '" placeholder="مثال: كل أدوات السيرفر" /><button type="button" class="icon-btn danger" data-fdel title="حذف الميزة">×</button></div>';
      }
      function swatch(c, on) {
        return '<button type="button" class="pl-sw' + (on ? " on" : "") + '" data-swatch="' + c + '" style="--c:' + c + '" title="' + c + '"></button>';
      }
      function cardHtml(p) {
        var u = ++uidSeq, col = okColor(p.color);
        var feats = String(p.perks || "").split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean);
        return '<article class="pl-card' + (p.featured ? " hot" : "") + '" data-id="' + esc(p._id || "") + '" data-u="' + u + '" data-color="' + col + '" style="--pc:' + (col || "#ff7a1a") + '">' +
          '<header class="pl-head"><span class="pl-num"></span><b class="pl-title">' + esc(p.name || "باقة جديدة") + '</b>' +
          '<div class="pl-tools"><button type="button" class="icon-btn" data-up title="لأعلى">▲</button><button type="button" class="icon-btn" data-down title="لأسفل">▼</button><button type="button" class="icon-btn danger" data-del title="حذف الباقة">🗑</button></div></header>' +
          '<div class="pl-body"><div class="pl-side">' +
          A._img.fieldHtml({ key: "img" + u, label: "صورة الباقة (اختياري)", hint: "بتظهر أعلى كارت الباقة في الصفحة العامة. لو سيبتها فاضية بيظهر شكل شريحة SIM بلون الباقة." }) +
          '<div class="form-field full"><label>لون الباقة</label><div class="pl-colors"><button type="button" class="pl-sw def' + (col ? "" : " on") + '" data-swatch="" title="اللون الافتراضي"></button>' +
          SWATCHES.map(function (c) { return swatch(c, c === col); }).join("") + '<input type="color" data-colorpick value="' + (col || "#ff7a1a") + '" aria-label="لون مخصص" /></div></div>' +
          '<label class="pl-check"><input data-k="featured" type="checkbox"' + (p.featured ? " checked" : "") + ' /> الأكثر طلباً (تمييز الباقة)</label>' +
          '<label class="pl-f">شارة اختيارية<input data-k="badge" type="text" value="' + esc(p.badge || "") + '" placeholder="مثال: وفّر 20%" /></label></div>' +
          '<div class="pl-main"><div class="pl-grid">' +
          '<label class="pl-f full">اسم الباقة<input data-k="name" type="text" value="' + esc(p.name || "") + '" placeholder="مثال: 6 شهور" /></label>' +
          '<label class="pl-f full">وصف قصير (اختياري)<input data-k="desc" type="text" value="' + esc(p.desc || "") + '" placeholder="مثال: الأنسب لمعظم الفنيين" /></label>' +
          '<label class="pl-f">السعر<input data-k="price" type="text" inputmode="decimal" dir="ltr" data-num value="' + esc(p.price || 0) + '" /></label>' +
          '<label class="pl-f">العملة<select data-k="currency"><option value="USD"' + (p.currency === "EGP" ? "" : " selected") + '>USD $</option><option value="EGP"' + (p.currency === "EGP" ? " selected" : "") + '>EGP ج.م</option></select></label>' +
          '<label class="pl-f">المدة (شهور)<input data-k="months" type="text" inputmode="numeric" dir="ltr" data-num value="' + esc(p.months || 0) + '" /></label></div>' +
          '<div class="pl-feats"><div class="pl-feats-head"><b>المميزات</b><button type="button" class="btn btn-ghost btn-sm" data-fadd>+ إضافة ميزة</button></div><div class="pl-feat-list">' + feats.map(featRow).join("") + '</div></div>' +
          '</div></div></article>';
      }
      function mount(p) {
        list.insertAdjacentHTML("beforeend", cardHtml(p));
        var card = list.lastElementChild, u = card.getAttribute("data-u");
        A._img.bind(list, { key: "img" + u, opts: PLAN_IMG }, p.image || "");
        return card;
      }
      function renumber() {
        $$(".pl-card", list).forEach(function (c, i) { $(".pl-num", c).textContent = i + 1; });
        if (!list.querySelector(".pl-card")) list.innerHTML = '<div class="empty-state">مفيش باقات. اضغط «+ إضافة باقة».</div>';
      }
      function setColor(card, col) {
        card.setAttribute("data-color", col);
        card.style.setProperty("--pc", col || "#ff7a1a");
        $$(".pl-sw", card).forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-swatch") === col); });
        if (col) $("[data-colorpick]", card).value = col;
      }

      plans.forEach(mount);
      renumber();

      list.addEventListener("click", function (e) {
        var card = e.target.closest(".pl-card"); if (!card) return;
        var t;
        if ((t = e.target.closest("[data-del]"))) {
          var id = card.getAttribute("data-id"); if (id) removed.push(id);
          card.remove(); renumber();
        } else if (e.target.closest("[data-up]")) {
          var prev = card.previousElementSibling; if (prev) list.insertBefore(card, prev); renumber();
        } else if (e.target.closest("[data-down]")) {
          var next = card.nextElementSibling; if (next) list.insertBefore(next, card); renumber();
        } else if (e.target.closest("[data-fadd]")) {
          var fl = $(".pl-feat-list", card); fl.insertAdjacentHTML("beforeend", featRow(""));
          fl.lastElementChild.querySelector("input").focus();
        } else if ((t = e.target.closest("[data-fdel]"))) {
          t.closest(".pl-feat").remove();
        } else if ((t = e.target.closest("[data-swatch]"))) {
          setColor(card, t.getAttribute("data-swatch"));
        }
      });
      list.addEventListener("input", function (e) {
        var card = e.target.closest(".pl-card"); if (!card) return;
        if (e.target.matches('[data-k="name"]')) $(".pl-title", card).textContent = e.target.value.trim() || "باقة جديدة";
        if (e.target.matches("[data-colorpick]")) setColor(card, e.target.value);
      });
      list.addEventListener("change", function (e) {
        if (e.target.matches('[data-k="featured"]')) e.target.closest(".pl-card").classList.toggle("hot", e.target.checked);
      });
      list.addEventListener("keydown", function (e) {
        if (e.key === "Enter" && e.target.matches("[data-f]")) {
          e.preventDefault();
          var fl = e.target.closest(".pl-feat-list"); fl.insertAdjacentHTML("beforeend", featRow(""));
          fl.lastElementChild.querySelector("input").focus();
        }
      });

      $("#spAdd").onclick = function () {
        var empty = list.querySelector(".empty-state"); if (empty) empty.remove();
        var card = mount({ currency: "EGP" }); renumber();
        $('[data-k="name"]', card).focus(); card.scrollIntoView({ behavior: "smooth", block: "center" });
      };
      $("#spSave").onclick = function () {
        var btn = this, ops = [], bad = false, count = 0;
        $$(".pl-card", list).forEach(function (card, i) {
          var u = card.getAttribute("data-u"), d = { order: i };
          $$("[data-k]", card).forEach(function (el) {
            var k = el.getAttribute("data-k");
            d[k] = el.type === "checkbox" ? el.checked : (el.hasAttribute("data-num") || el.type === "number" ? num(el.value) : String(el.value || "").trim());
          });
          if (!d.name) { bad = true; return; }
          d.perks = $$("[data-f]", card).map(function (x) { return x.value.trim(); }).filter(Boolean).join("\n");
          d.color = okColor(card.getAttribute("data-color"));
          d.image = (list._img && list._img["img" + u]) || "";
          var id = card.getAttribute("data-id");
          ops.push({ type: "set", merge: true, ref: id ? A.col("serverPlans").doc(id) : A.col("serverPlans").doc(), data: d });
          count++;
        });
        if (bad) { A.toast("اكتب اسم لكل باقة الأول.", true); return; }
        removed.forEach(function (id) { ops.push({ type: "delete", ref: A.col("serverPlans").doc(id) }); });
        ops.push({ type: "set", merge: true, ref: A.db.doc("site/server"), data: { rate: num($("#spRate").value), pricesUpdated: new Date().toISOString() } });
        btn.disabled = true;
        A.batchRun(ops, 10).then(function () { A.toast("تم حفظ " + count + " باقة"); A.go("serverPlans", true); })
          .catch(function (er) { A.toast(A.errMsg(er), true); btn.disabled = false; });
      };
    }).catch(function (e) { fail(root, e); });
  };

  /* ---------------- إعدادات صفحة السيرفر ---------------- */
  A.views.serverSettings = function (root) {
    Promise.all([A.db.doc("site/server").get(), A.db.doc("site/settings").get()]).then(function (rs) {
      var doc = rs[0], d = doc.exists ? (doc.data() || {}) : {};
      var W = rs[1].exists ? (rs[1].data() || {}) : {};   // site/settings: بتغذي كارت الحالة + موبايل الرئيسية
      function opt(v, cur, label) { return '<option value="' + v + '"' + (cur === v ? " selected" : "") + ">" + label + "</option>"; }
      var stCur = W.sv_status === "offline" || W.sv_status === "maintenance" ? W.sv_status : "online";
      var cardCur = /^(glass|terminal|classic)$/.test(W.sv_card_style) ? W.sv_card_style : "glass";
      var CARD = '<div class="form-field full"><h3 style="margin:18px 0 0;font-size:17px">🎛 كارت حالة السيرفر</h3></div>' +
        '<div class="form-field"><label for="cd_status">حالة الشبكة / السيرفر</label><select id="cd_status">' +
          opt("online", stCur, "🟢 أونلاين — شغال") + opt("maintenance", stCur, "🟠 صيانة / تحديث") + opt("offline", stCur, "🔴 أوفلاين — متوقف") + '</select></div>' +
        '<div class="form-field"><label for="cd_style">شكل الكارت</label><select id="cd_style">' +
          opt("glass", cardCur, "🪟 كارت زجاجي (لوجو + عدد الأدوات + الشبكة)") + opt("terminal", cardCur, "💻 تيرمنال (twins gsm server + الخدمات)") + opt("classic", cardCur, "📋 الشكل القديم") + '</select></div>' +
        '<div class="form-field full"><label for="cd_note">رسالة وقت الصيانة أو التوقف (بتظهر للزوار)</label><input type="text" id="cd_note" value="' + esc(W.sv_status_note || "") + '" placeholder="السيرفر في تحديث وهيرجع خلال ساعة" /></div>' +
        '<div class="form-field"><label for="cd_name">اسم السيرفر في الكارت</label><input type="text" id="cd_name" dir="ltr" value="' + esc(W.sv_panel_title || "") + '" placeholder="TWINS GSM SERVER" /></div>' +
        '<div class="form-field"><label for="cd_ttitle">عنوان نافذة التيرمنال</label><input type="text" id="cd_ttitle" dir="ltr" value="' + esc(W.sv_term_title || "") + '" placeholder="twins-gsm-server — bash" /></div>' +
        '<div class="form-field full"><label for="cd_cmd">الأمر المكتوب في التيرمنال</label><input type="text" id="cd_cmd" dir="ltr" value="' + esc(W.sv_term_cmd || "") + '" placeholder="twins gsm server --status" /></div>' +
        '<div class="form-field full"><label for="cd_srv">الخدمات (كل سطر: الاسم | online أو offline أو maintenance)</label><textarea id="cd_srv" dir="ltr" placeholder="Samsung FRP | online&#10;Xiaomi / Redmi | online&#10;Huawei | maintenance&#10;iPhone iCloud | offline">' + esc(W.sv_servers || "") + '</textarea></div>' +
        '<div class="form-field full"><label for="cd_lines">أسطر إضافية في آخر التيرمنال (كل سطر لوحده)</label><textarea id="cd_lines" dir="ltr" placeholder="support: whatsapp 24/7&#10;activation: instant">' + esc(W.sv_term_lines || "") + '</textarea></div>';
      var F = [["heroTitle", "عنوان الصفحة", "text", 0], ["heroSub", "الوصف تحت العنوان", "text", 1], ["rate", "سعر الدولار بالجنيه (0 = إخفاء زرار العملة)", "number", 0], ["toolsCount", "عدد الأدوات (بتكتبه بنفسك — بيظهر في كارت حالة السيرفر)", "number", 0], ["videoId", "معرّف فيديو يوتيوب (11 حرف، اختياري)", "text", 0], ["notice", "تنبيه أسفل الصفحة", "textarea", 1]];
      root.innerHTML = '<div class="panel-head"><div><h2>إعدادات صفحة السيرفر</h2><p>نصوص وإعدادات الصفحة العامة server.html.</p></div></div>' +
        '<form class="form-card" id="ssForm"><div class="form-grid">' + A._img.fieldHtml({ key: "heroImage", label: "صورة أعلى الصفحة (اختياري)", hint: "بتظهر فوق لوحة حالة السيرفر في أول الصفحة العامة." }) + F.map(function (f) {
          var v = d[f[0]] == null ? "" : d[f[0]];
          return '<div class="form-field' + (f[3] ? " full" : "") + '"><label for="ss_' + f[0] + '">' + esc(f[1]) + '</label>' +
            (f[2] === "textarea" ? '<textarea id="ss_' + f[0] + '">' + esc(v) + '</textarea>' : '<input type="' + f[2] + '" id="ss_' + f[0] + '" value="' + esc(v) + '" />') + '</div>';
        }).join("") + CARD + '</div><div class="form-actions"><button class="btn btn-primary" type="submit">حفظ</button><a class="btn btn-ghost" href="server.html" target="_blank" rel="noopener noreferrer">عرض الصفحة</a></div></form>';
      var ssForm = $("#ssForm");
      A._img.bind(ssForm, { key: "heroImage", opts: { maxW: 1200, maxH: 760, maxBytes: 200 * 1024 } }, d.heroImage || "");
      ssForm.onsubmit = function (e) {
        e.preventDefault();
        var out = { heroImage: (ssForm._img && ssForm._img.heroImage) || "" };
        F.forEach(function (f) { var v = $("#ss_" + f[0]).value.trim(); out[f[0]] = f[2] === "number" ? num(v) : v; });
        var card = { sv_status: $("#cd_status").value, sv_card_style: $("#cd_style").value, sv_status_note: $("#cd_note").value.trim(), sv_panel_title: $("#cd_name").value.trim(),
          sv_term_title: $("#cd_ttitle").value.trim(), sv_term_cmd: $("#cd_cmd").value.trim(), sv_servers: $("#cd_srv").value.trim(), sv_term_lines: $("#cd_lines").value.trim() };
        Promise.all([A.db.doc("site/server").set(out, { merge: true }), A.db.doc("site/settings").set(card, { merge: true })]).then(function () { A.toast("تم حفظ الإعدادات"); }).catch(function (er) { A.toast(A.errMsg(er), true); });
      };
    }).catch(function (e) { fail(root, e); });
  };

  /* ---------------- عمليات المشتركين / الأدوات / الأسئلة (بالمحرر العام) ---------------- */
  var thumb = function (d) { var s = d.after || d.before || d.image; return s ? '<img src="' + esc(s) + '" alt="" loading="lazy" />' : svg("works"); };
  var ACTIVE = { key: "active", label: "ظاهر في الصفحة (أوقفه لإخفائه بدون حذف)", type: "checkbox", full: true };
  A.SCHEMAS.serverResults = {
    title: "عمليات المشتركين", desc: "كل عملية بصورة قبل وبعد. بتظهر في معرض منظم على صفحة السيرفر بفلتر وبحث.",
    titleKey: "device", thumb: thumb, listTitle: function (d) { return d.device || "جهاز بدون اسم"; },
    listSub: function (d) { return [d.service, d.tool, d.before && d.after ? "قبل وبعد" : (d.after || d.before ? "صورة واحدة" : "بدون صور")].filter(Boolean).join(" · "); },
    fields: [
      { key: "before", label: "صورة قبل", type: "image", opts: { auto: true, maxBytes: 250 * 1024 }, hint: "المقاس بيتاخد اوتوماتيك من الصورة، والضغط بيحصل لو احتاج." },
      { key: "after", label: "صورة بعد", type: "image", opts: { auto: true, maxBytes: 250 * 1024 }, hint: "المقاس بيتاخد اوتوماتيك من الصورة، والضغط بيحصل لو احتاج." },
      { key: "device", label: "الجهاز (الموديل)", type: "text", required: true },
      { key: "service", label: "العملية (مثلاً FRP Bypass)", type: "text", required: true },
      { key: "tool", label: "الأداة المستخدمة", type: "text" },
      { key: "category", label: "التصنيف", type: "select", options: [["frp", "FRP"], ["unlock", "فك حماية"], ["flash", "فلاشة وسوفت وير"], ["network", "شبكة وإشارة"], ["other", "أخرى"]] },
      { key: "subscriber", label: "اسم المشترك (اختياري)", type: "text" },
      { key: "date", label: "التاريخ (نص حر)", type: "text" },
      { key: "note", label: "ملاحظة", type: "textarea", full: true },
      ACTIVE
    ]
  };
  A.SCHEMAS.serverTools = {
    title: "أدوات السيرفر", desc: "الأدوات اللي بتظهر في صفحة السيرفر مع صورتها ورابط التحميل (بيتفتح في تاب جديد).",
    titleKey: "name", thumb: thumb, listTitle: function (d) { return d.name || "أداة بدون اسم"; },
    listSub: function (d) { return [d.tag, d.link && d.link !== "#" ? "فيه رابط" : "قريباً"].filter(Boolean).join(" · "); },
    fields: [
      { key: "image", label: "شعار أو صورة الأداة", type: "image", opts: { auto: true, maxBytes: 150 * 1024 }, hint: "المقاس بيتاخد اوتوماتيك من الصورة، والضغط بيحصل لو احتاج." },
      { key: "name", label: "اسم الأداة", type: "text", required: true, full: true },
      { key: "tag", label: "الوسم (FRP / Flash ...)", type: "text" },
      { key: "link", label: "رابط التحميل", type: "text", full: true, ltr: true, hint: "اتركه فاضي لتظهر «قريباً»." },
      { key: "desc", label: "ملاحظة قصيرة", type: "textarea", full: true },
      ACTIVE
    ]
  };
  A.SCHEMAS.serverFaqs = {
    title: "أسئلة السيرفر", desc: "الأسئلة الشائعة في صفحة السيرفر (وبتتحول لبيانات منظمة لجوجل تلقائياً).",
    titleKey: "q", listTitle: function (d) { return d.q || "سؤال"; }, listSub: function (d) { return d.a || ""; },
    fields: [
      { key: "q", label: "السؤال", type: "text", required: true, full: true },
      { key: "a", label: "الإجابة", type: "textarea", required: true, full: true },
      ACTIVE
    ]
  };

  /* ربط الأقسام ببعض: نسخ بنفس الصورة والاسم والرابط والوصف من غير إعادة كتابة.
     in  = تحويل عنصر من القسم الآخر إلى شكل القسم ده، out = العكس.
     ملحوظة: اليوزر والباسورد في «محتوى PRO» مش بيتنقلوا أبداً لأن الأقسام التانية عامة. */
  var tools2pro = function (d) { return { image: d.image || "", title: d.name || "", url: d.file && d.file !== "#" ? d.file : "", notes: d.desc || "", forAll: false, active: d.active !== false }; };
  var pro2tools = function (d) { return { image: d.image || "", name: d.title || "", desc: d.notes || "", tag: "", file: d.url || "#", version: "v1.0", size: "", category: "", hot: false, active: d.active !== false }; };
  var st2pro = function (d) { return { image: d.image || "", title: d.name || "", url: d.link && d.link !== "#" ? d.link : "", notes: d.desc || "", forAll: false, active: d.active !== false }; };
  var pro2st = function (d) { return { image: d.image || "", name: d.title || "", desc: d.notes || "", tag: "", link: d.url || "", active: d.active !== false }; };
  var tools2st = function (d) { return { image: d.image || "", name: d.name || "", desc: d.desc || "", tag: d.tag || "", link: d.file && d.file !== "#" ? d.file : "", active: d.active !== false }; };
  var st2tools = function (d) { return { image: d.image || "", name: d.name || "", desc: d.desc || "", tag: d.tag || "", file: d.link && d.link !== "#" ? d.link : "#", version: "v1.0", size: "", category: "", hot: false, active: d.active !== false }; };
  var work2res = function (d) { return { before: "", after: d.image || "", device: [d.brand, d.model].filter(Boolean).join(" "), service: "", tool: "", category: "other", subscriber: "", date: "", note: d.desc || "", active: d.active !== false }; };
  var res2work = function (d) {
    var dev = String(d.device || "").trim(), i = dev.indexOf(" ");
    return { image: d.after || d.before || "", brand: i > 0 ? dev.slice(0, i) : dev, model: i > 0 ? dev.slice(i + 1) : dev, category: "other", desc: [d.service, d.note].filter(Boolean).join(" — "), active: d.active !== false };
  };
  var HINT_PRO = "اليوزر والباسورد مش بيتنقلوا. والنسخة في الأقسام التانية بتظهر للزوار كلهم مش لأعضاء PRO بس.";
  A.SCHEMAS.proVault.links = [
    { col: "tools", label: "الأدوات (الموقع)", in: tools2pro, out: pro2tools },
    { col: "serverTools", label: "أدوات السيرفر", in: st2pro, out: pro2st }
  ];
  A.SCHEMAS.proVault.alsoHint = HINT_PRO;
  A.SCHEMAS.tools.links = [
    { col: "serverTools", label: "أدوات السيرفر", in: st2tools, out: tools2st },
    { col: "proVault", label: "محتوى PRO", in: pro2tools, out: tools2pro }
  ];
  A.SCHEMAS.serverTools.links = [
    { col: "tools", label: "الأدوات (الموقع)", in: tools2st, out: st2tools },
    { col: "proVault", label: "محتوى PRO", in: pro2st, out: st2pro }
  ];
  A.SCHEMAS.works.links = [{ col: "serverResults", label: "عمليات المشتركين", in: res2work, out: work2res }];
  A.SCHEMAS.serverResults.links = [{ col: "works", label: "عملياتنا (معرض الأعمال)", in: work2res, out: res2work }];
  ["serverResults", "serverTools", "serverFaqs"].forEach(function (n) { A.views[n] = A.collectionView(n); });
})(window.ADM);
