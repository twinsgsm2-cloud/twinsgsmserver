/* ============================================================
   TWINS GSM — موبايل تفاعلي (TWINS GSM SERVER) في الهيرو
   خدمات + أعمال حقيقية من data.js + روابط التواصل من إعدادات الموقع
   ============================================================ */
(function () {
  "use strict";
  var host = document.getElementById("twinsPhone");
  if (!host) return;

  var SERVICES = [
    { id: "frp", icon: "🔓", name: "FRP Bypass", c1: "#ff9d45", c2: "#ff5a00",
      desc: "تخطي حسابات Google وMi Account وHuawei ID بعد الفورمات لأغلب موديلات أندرويد.", tags: ["Samsung", "Xiaomi", "Huawei", "Oppo"] },
    { id: "boot", icon: "🔁", name: "Bootloop", c1: "#ff6b6b", c2: "#c92a4b",
      desc: "إحياء الأجهزة العالقة: الريستارت التلقائي والـ Bootloop وتفليش الروم الرسمي بأمان.", tags: ["Reboot", "Stuck logo", "Recovery"] },
    { id: "imei", icon: "📶", name: "IMEI Repair", c1: "#38d39f", c2: "#0f9d74",
      desc: "إصلاح السيريال والـ IMEI وفقدان الشبكة عشان الجهاز يرجع يشتغل طبيعي.", tags: ["IMEI", "Serial", "Baseband"] },
    { id: "flash", icon: "⚡", name: "Flash ROM", c1: "#ffd84a", c2: "#f59f00",
      desc: "تفليش الروم الرسمي وتحديث السوفت وير مع اختبار كامل قبل التسليم.", tags: ["Official ROM", "Update", "Downgrade"] },
    { id: "unlock", icon: "🔑", name: "Unlock", c1: "#5aa9ff", c2: "#2f6fe0",
      desc: "فك الحمايات ورموز الشاشة مع الحفاظ على البيانات حيثما أمكن.", tags: ["Pattern", "PIN", "Password"] },
    { id: "icloud", icon: "☁️", name: "iCloud", c1: "#9aa7ff", c2: "#5a5fe0",
      desc: "حلول لأجهزة آيفون حسب الموديل ونسخة iOS — ابعتلنا بيانات الجهاز ونحدد المتاح.", tags: ["iPhone", "iOS", "Passcode"] },
    { id: "data", icon: "💾", name: "Data Recovery", c1: "#c77dff", c2: "#8a3fd1",
      desc: "حفظ واسترجاع بيانات الجهاز أثناء الصيانة حسب حالته.", tags: ["Photos", "Contacts", "Backup"] },
    { id: "net", icon: "📡", name: "Network Fix", c1: "#4dd2ff", c2: "#0e9ac9",
      desc: "تشخيص مشاكل الشبكة والإشارة وإرجاع الخدمة للعمل.", tags: ["No service", "Signal", "SIM"] }
  ];

  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function data() { return window.TWINS_DATA || {}; }
  function contact() { return data().contact || {}; }

  function waUrl(text) {
    var w = String(contact().whatsapp || "");
    var m = w.match(/wa\.me\/(\d{6,15})/);
    if (m) return "https://wa.me/" + m[1] + "?text=" + encodeURIComponent(text);
    return /^https?:\/\//i.test(w) ? w : "#contact";
  }
  function open(url) {
    if (!url || url === "#") return;
    if (url.charAt(0) === "#") { var t = document.querySelector(url); if (t) t.scrollIntoView({ behavior: "smooth" }); return; }
    window.open(url, "_blank", "noopener,noreferrer");
  }

  /* ---------- بناء الجهاز ---------- */
  var apps = SERVICES.map(function (s) {
    return '<button type="button" class="twp-app" data-svc="' + s.id + '">' +
      '<span class="twp-ico" style="--c1:' + s.c1 + ';--c2:' + s.c2 + '">' + s.icon + '</span>' +
      '<span class="twp-lbl">' + esc(s.name) + '</span></button>';
  }).join("");

  host.innerHTML =
    '<div class="twp-glow" aria-hidden="true"></div>' +
    '<div class="twp-float twp-f1" id="twpF1" hidden></div>' +
    '<div class="twp-float twp-f2" id="twpF2" hidden></div>' +
    '<div class="twp-tilt" id="twpTilt">' +
    '<div class="twp-device" role="group" aria-label="موبايل TWINS GSM SERVER التفاعلي">' +
      '<span class="twp-btn twp-b1" aria-hidden="true"></span><span class="twp-btn twp-b2" aria-hidden="true"></span>' +
      '<div class="twp-screen">' +
        '<div class="twp-wall" aria-hidden="true"></div>' +
        '<div class="twp-island" aria-hidden="true"></div>' +
        '<div class="twp-status" aria-hidden="true"><span id="twpTime">09:41</span><span class="twp-sicons"><i>5G</i><i class="twp-sig"></i><i class="twp-bat"></i></span></div>' +
        '<div class="twp-toast" id="twpToast" role="status" aria-live="polite" hidden></div>' +

        '<div class="twp-home" id="twpHome">' +
          '<div class="twp-clock"><b id="twpBig">09:41</b><small id="twpDate"></small></div>' +
          '<div class="twp-brand"><img src="logo-tile-64.png" alt="" width="34" height="34" />' +
            '<div><strong>TWINS GSM <em>SERVER</em></strong><small id="twpBrandSub">اضغط على أي خدمة</small></div>' +
            '<span class="twp-live" title="السيرفر شغّال"><i></i><span id="twpStatus">Online</span></span></div>' +
          '<div class="twp-apps">' + apps + '</div>' +
          '<div class="twp-widget" id="twpWidget"></div>' +
          '<div class="twp-dock">' +
            '<button type="button" class="twp-dk" data-act="group" aria-label="جروب واتساب"><span style="--c1:#3be07b;--c2:#13a24a">💬</span></button>' +
            '<button type="button" class="twp-dk" data-act="server" aria-label="السيرفر"><span style="--c1:#ff9d45;--c2:#ff5a00">🖥️</span></button>' +
            '<button type="button" class="twp-dk" data-act="tools" aria-label="الأدوات"><span style="--c1:#5aa9ff;--c2:#2f6fe0">🧰</span></button>' +
            '<button type="button" class="twp-dk" data-act="account" aria-label="حسابي"><span style="--c1:#c77dff;--c2:#8a3fd1">👤</span></button>' +
          '</div>' +
        '</div>' +

        '<div class="twp-view" id="twpView" hidden>' +
          '<div class="twp-bar"><button type="button" class="twp-back" id="twpBack" aria-label="رجوع">›</button><b id="twpTitle"></b></div>' +
          '<div class="twp-body" id="twpBody"></div>' +
        '</div>' +
        '<button type="button" class="twp-homebar" id="twpHomeBar" aria-label="الشاشة الرئيسية"></button>' +
      '</div>' +
    '</div></div>';

  var $ = function (id) { return document.getElementById(id); };
  var home = $("twpHome"), view = $("twpView"), body = $("twpBody"), title = $("twpTitle");

  /* ---------- الساعة والتاريخ ---------- */
  function tick() {
    var d = new Date(), t = ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2);
    $("twpTime").textContent = t; $("twpBig").textContent = t;
    try { $("twpDate").textContent = d.toLocaleDateString("ar-EG", { weekday: "long", day: "numeric", month: "long" }); } catch (e) {}
  }
  tick(); setInterval(tick, 20000);

  /* ---------- ويدجت الأرقام + الكروت العائمة + شريط الثقة (من لوحة التحكم ← 📱 الموبايل والأرقام) ---------- */
  function cfg() { return data().settings || {}; }
  function txt(v, def) { return typeof v === "string" && v.trim() ? v.trim() : def; }
  function on(k) { return cfg()[k] !== false; }
  function list(v) { return String(v || "").split(/[,،]/).map(function (x) { return x.trim(); }).filter(Boolean); }

  var lastSig = "";
  function fillStats() {
    var S = cfg(), st = data().stats || [];
    var sig = JSON.stringify([S, st.slice(0, 3)]);
    if (sig === lastSig) return;
    lastSig = sig;

    var bs = $("twpBrandSub"); if (bs) bs.textContent = txt(S.phone_brand_sub, "اضغط على أي خدمة");
    var gs = S.sv_status === "offline" || S.sv_status === "maintenance" ? S.sv_status : "online";
    var ss = $("twpStatus");
    if (ss) {
      ss.textContent = gs === "offline" ? "Offline" : gs === "maintenance" ? "صيانة" : txt(S.phone_status, "Online");
      if (ss.parentNode) ss.parentNode.setAttribute("data-status", gs);
    }

    // ويدجت الأرقام: قيمة اللوحة ← وإلا شريط الإحصائيات
    var cells = [1, 2, 3].map(function (n, i) {
      var f = st[i] || {};
      return { v: txt(S["phone_s" + n + "_value"], f.value || ""), l: txt(S["phone_s" + n + "_label"], f.label || "") };
    }).filter(function (c) { return c.v; });
    var w = $("twpWidget");
    if (w) {
      var show = on("phone_widget_on") && cells.length;
      w.hidden = !show;
      w.innerHTML = show
        ? '<div class="twp-wh"><span><i></i>' + esc(txt(S.phone_widget_title, "إحصائيات السيرفر")) + '</span><em>LIVE</em></div>' +
          '<div class="twp-wg" style="--n:' + cells.length + '">' + cells.map(function (c) {
            return '<div><b>' + esc(c.v) + '</b><small>' + esc(c.l) + '</small></div>';
          }).join("") + '</div>'
        : "";
    }

    [["1", st[0], "⚡"], ["2", st[1], "🛡️"]].forEach(function (x) {
      var el = $("twpF" + x[0]); if (!el) return;
      var p = "float" + x[0] + "_", f = x[1] || {};
      var v = txt(S[p + "value"], f.value || ""), l = txt(S[p + "label"], f.label || "");
      if (!on(p + "on") || !v) { el.hidden = true; return; }
      el.hidden = false;
      el.innerHTML = '<span class="twp-fi">' + esc(txt(S[p + "icon"], x[2])) + '</span><div><b>' + esc(v) + '</b><small>' + esc(l) + '</small></div>';
    });

    // شريط الثقة في الهيرو
    var tr = document.getElementById("heroTrust");
    if (tr) {
      tr.hidden = !on("trust_on");
      var av = document.getElementById("trustAvatars");
      var letters = list(S.trust_avatars);
      if (!letters.length || letters.join("").toUpperCase().split("").sort().join("") === "AHMT") letters = ["T", "W", "I", "N", "S"];
      if (av) av.innerHTML = letters.slice(0, 5).map(function (l) { return '<span>' + esc(l.slice(0, 2)) + '</span>'; }).join("") + '<span class="more">+</span>';
      var rt = document.getElementById("trustRating");
      var r = S.trust_rating == null ? "4.9" : String(S.trust_rating).trim();
      if (r === "0" || r === "-") r = "";
      if (rt) { rt.hidden = !r; rt.innerHTML = '<i aria-hidden="true">★★★★★</i><b>' + esc(r) + '</b>'; }
      var ch = document.getElementById("trustChips");
      var chips = S.trust_chips == null ? ["دعم 24/7", "تفعيل فوري", "ضمان"] : list(S.trust_chips).filter(function (c) { return c !== "-"; });
      if (ch) { ch.hidden = !chips.length; ch.innerHTML = chips.slice(0, 4).map(function (c) { return '<li>' + esc(c) + '</li>'; }).join(""); }
    }
  }
  fillStats();

  /* ---------- شاشة الخدمة ---------- */
  function showService(id) {
    var s = SERVICES.filter(function (x) { return x.id === id; })[0];
    if (!s) return;
    title.textContent = s.name;
    body.innerHTML =
      '<div class="twp-hero"><span class="twp-ico big" style="--c1:' + s.c1 + ';--c2:' + s.c2 + '">' + s.icon + '</span>' +
      '<h4>' + esc(s.name) + '</h4><span class="twp-ok">● متاح الآن</span></div>' +
      '<p>' + esc(s.desc) + '</p>' +
      '<div class="twp-tags">' + s.tags.map(function (t) { return '<i>' + esc(t) + '</i>'; }).join("") + '</div>' +
      '<button type="button" class="twp-cta" data-order="' + s.id + '">اطلب الخدمة على واتساب ←</button>' +
      '<button type="button" class="twp-cta ghost" data-act="server">شوف سيرفر TWINS GSM</button>';
    home.classList.add("away");
    view.hidden = false;
    view.classList.remove("in"); void view.offsetWidth; view.classList.add("in");
    body.scrollTop = 0;
  }
  function goHome() { view.hidden = true; home.classList.remove("away"); }

  /* ---------- إشعارات من "أعمالنا" الحقيقية في data.js ---------- */
  var toast = $("twpToast"), ti = 0, tt;
  function nextToast() {
    var w = (data().works || []).filter(function (x) { return x && x.model; });
    if (!w.length || !home || view.hidden === false || cfg().phone_toasts_on === false) { tt = setTimeout(nextToast, 6000); return; }
    var it = w[ti++ % Math.min(w.length, 6)];
    toast.innerHTML = '<span>✅</span><div><b>' + esc(it.model) + '</b><small>' + esc(it.desc || it.brand || "") + '</small></div>';
    toast.hidden = false; toast.classList.remove("show"); void toast.offsetWidth; toast.classList.add("show");
    setTimeout(function () { toast.classList.remove("show"); }, 4200);
    tt = setTimeout(nextToast, 9000);
  }
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduce) tt = setTimeout(nextToast, 2800);

  /* ---------- الأحداث ---------- */
  host.addEventListener("click", function (e) {
    var a = e.target.closest("[data-svc]"); if (a) { showService(a.getAttribute("data-svc")); return; }
    var o = e.target.closest("[data-order]");
    if (o) {
      var s = SERVICES.filter(function (x) { return x.id === o.getAttribute("data-order"); })[0];
      open(waUrl("السلام عليكم، عايز أستفسر عن خدمة " + (s ? s.name : "") + " من TWINS GSM")); return;
    }
    var d = e.target.closest("[data-act]");
    if (d) {
      var k = d.getAttribute("data-act");
      if (k === "group") open(contact().waGroup || waUrl("السلام عليكم"));
      else if (k === "server") window.location.href = "server.html";
      else if (k === "tools") open("#tools");
      else if (k === "account") window.location.href = "account.html";
      return;
    }
    if (e.target.closest("#twpBack") || e.target.closest("#twpHomeBar")) goHome();
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !view.hidden) goHome(); });
  document.addEventListener("twins:data", fillStats);
  setInterval(fillStats, 2000); // يلقط تعديلات لوحة التحكم أول ما تتحمّل من Firebase

  /* ---------- ميلان ثلاثي الأبعاد مع الماوس ---------- */
  var tilt = $("twpTilt");
  if (!reduce && window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches) {
    host.addEventListener("pointermove", function (e) {
      var r = host.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      tilt.style.transform = "rotateY(" + (x * 14).toFixed(2) + "deg) rotateX(" + (-y * 10).toFixed(2) + "deg)";
    });
    host.addEventListener("pointerleave", function () { tilt.style.transform = ""; });
  }
})();
