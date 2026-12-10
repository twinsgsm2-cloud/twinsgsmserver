/* ============================================================
   TWINS GSM — صفحة السيرفر: الواجهة الجديدة + الربط بلوحة التحكم
   كل النصوص من: لوحة التحكم ← إعدادات الموقع ← 🖥 السيرفر والباقات
   (site/settings في Firestore). server.js لسه هو اللي بيرسم الباقات والأدوات والعمليات.
   ============================================================ */
(function () {
  "use strict";
  var D = window.TWINS_DATA || {};
  var S = {};
  var $ = function (id) { return document.getElementById(id); };
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function txt(v, d) { return typeof v === "string" && v.trim() ? v.trim() : d; }
  function on(k) { return S[k] !== false; }
  function lines(v, d) { var r = String(v || "").split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean); return r.length ? r : d; }
  function list(v, d) { var r = String(v || "").split(/[,،]/).map(function (x) { return x.trim(); }).filter(Boolean); return r.length ? r : d; }
  function setText(id, v) { var el = $(id); if (el && v) el.textContent = v; }

  try { S = JSON.parse(localStorage.getItem("twins_settings_v1") || "null") || {}; } catch (e) { S = {}; }

  /* ---------- الساعة ---------- */
  function tick() { var d = new Date(); setText("svClock", ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2)); }
  tick(); setInterval(tick, 20000);

  /* ---------- سجل العمليات الحية ---------- */
  var works = (D.works || []).slice();
  var feedTimer = null;
  function feedItems() {
    var custom = lines(S.sv_feed, []).map(function (l) { var p = l.split("|"); return { m: p[0].trim(), d: (p[1] || "Done").trim() }; });
    if (custom.length) return custom;
    return works.filter(function (w) { return w && w.model; }).slice(0, 10).map(function (w) { return { m: w.model, d: w.desc || w.brand || "Done" }; });
  }
  function paintFeed() {
    var ul = $("svFeed"); if (!ul) return;
    var items = feedItems();
    if (!items.length) { ul.parentNode.hidden = true; return; }
    ul.parentNode.hidden = false;
    var i = 0;
    function render() {
      var show = [];
      for (var k = 0; k < Math.min(4, items.length); k++) show.push(items[(i + k) % items.length]);
      ul.innerHTML = show.map(function (x, n) {
        return '<li class="' + (n === 0 ? "new" : "") + '"><span class="svx-ok">✓</span><div><b>' + esc(x.m) + '</b><small>' + esc(x.d) + '</small></div></li>';
      }).join("");
      i = (i + 1) % items.length;
    }
    render();
    clearInterval(feedTimer);
    var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduce && items.length > 4) feedTimer = setInterval(render, 3200);
  }

  /* ---------- تطبيق الإعدادات ---------- */
  var titleWanted = "", subWanted = "";
  function apply() {
    setText("svBadge", txt(S.sv_badge, ""));
    titleWanted = txt(S.sv_title, ""); subWanted = txt(S.sv_sub, "");
    enforceHero();
    setText("svCta1", txt(S.sv_cta1, ""));
    setText("svCta2", txt(S.sv_cta2, ""));
    setText("svPhoneTitle", txt(S.sv_phone_title, ""));
    setText("svSupport", txt(S.sv_support, ""));

    var pts = $("svPoints");
    if (pts) {
      var p = list(S.sv_points, ["تفعيل خلال دقائق", "دعم واتساب 24/7", "تحديثات مستمرة"]).filter(function (x) { return x !== "-"; });
      pts.hidden = !p.length;
      pts.innerHTML = p.slice(0, 4).map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("");
    }

    var tk = $("svTicker");
    if (tk) {
      var chips = list(S.sv_chips, ["FRP Bypass", "IMEI Repair", "Flash ROM", "Unlock", "iCloud", "Bootloop", "Network Fix", "Data Recovery"]);
      var one = chips.map(function (c) { return "<span>" + esc(c) + "</span>"; }).join("");
      tk.innerHTML = one + one;
    }

    var hlSec = $("why"), hl = $("svHl");
    if (hlSec && hl) {
      hlSec.hidden = !on("sv_hl_on");
      setText("svHlTitle", txt(S.sv_hl_title, ""));
      var items = lines(S.sv_hl_items, ["⚡ | أدوات محدّثة | FRP وفك حمايات وفلاشات وIMEI", "💬 | دعم على واتساب | رد سريع وحل مع الاشتراك", "🚀 | تفعيل فوري | حسابك بيشتغل بعد الدفع على طول", "🛡️ | آمن ومجرّب | عمليات حقيقية من المشتركين يومياً"]);
      hl.innerHTML = items.map(function (l) {
        var p = l.split("|").map(function (x) { return x.trim(); });
        if (p.length < 3) p = ["✦", p[0] || "", p[1] || ""];
        return '<article class="svx-hl-card"><span class="svx-hl-ico">' + esc(p[0]) + '</span><h3>' + esc(p[1]) + '</h3><p>' + esc(p[2]) + '</p></article>';
      }).join("");
    }

    var stSec = $("how"), st = $("svSteps");
    if (stSec && st) {
      stSec.hidden = !on("sv_steps_on");
      setText("svStepsTitle", txt(S.sv_steps_title, ""));
      var steps = lines(S.sv_steps, ["اختار باقتك | حدد المدة اللي تناسب شغلك", "كلمنا واتساب | ابعت اسم الباقة وادفع بالطريقة اللي تريحك", "ابدأ الشغل | حسابك بيتفعّل فوراً وتبدأ تستخدم الأدوات"]);
      st.innerHTML = steps.map(function (l, i) {
        var p = l.split("|").map(function (x) { return x.trim(); });
        return '<li><span class="svx-step-n">' + (i + 1) + '</span><h3>' + esc(p[0]) + '</h3>' + (p[1] ? '<p>' + esc(p[1]) + '</p>' : '') + '</li>';
      }).join("");
    }

    setText("svFinalTitle", txt(S.sv_final_title, ""));
    setText("svFinalText", txt(S.sv_final_text, ""));
    if (txt(S.sv_final_btn, "")) setText("finalWa", S.sv_final_btn.trim());
    paintFeed();
  }

  // server.js بيكتب العنوان من إعدادات السيرفر — لو اتكتب عنوان في اللوحة هنا، يفضل هو الظاهر
  function enforceHero() {
    var t = $("heroTitle"), s = $("heroSub");
    if (t && titleWanted && t.textContent !== titleWanted) t.textContent = titleWanted;
    if (s && subWanted && s.textContent !== subWanted) s.textContent = subWanted;
  }
  if (window.MutationObserver) {
    ["heroTitle", "heroSub"].forEach(function (id) {
      var el = $(id); if (el) new MutationObserver(enforceHero).observe(el, { childList: true, characterData: true, subtree: true });
    });
  }

  apply();

  /* ---------- تحميل الإعدادات من Firebase ---------- */
  function load(db) {
    db.doc("site/settings").get().then(function (d) {
      if (d.exists) { S = d.data() || {}; try { localStorage.setItem("twins_settings_v1", JSON.stringify(S)); } catch (e) {} apply(); }
    }).catch(function () {});
    if (!txt(S.sv_feed, "")) {
      db.collection("works").limit(20).get().then(function (snap) {
        if (!snap.size) return;
        works = snap.docs.map(function (x) { return x.data() || {}; }).filter(function (w) { return w.active !== false; });
        paintFeed();
      }).catch(function () {});
    }
  }
  var tries = 0;
  (function waitFb() {
    if (window.firebase && firebase.firestore) {
      if (firebase.apps.length) return load(firebase.firestore());
      var cfg = window.TWINS_FIREBASE_CONFIG;
      if (tries > 25 && cfg && cfg.apiKey) {
        try { firebase.initializeApp(cfg); return load(firebase.firestore()); } catch (e) { return; }
      }
    }
    if (tries++ < 40) setTimeout(waitFb, 150);
  })();
})();
