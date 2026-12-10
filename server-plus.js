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

  /* ---------- الحالة والسيرفرات والمميزات ---------- */
  var ST = {
    online: { pill: "Online", badge: "السيرفر شغال الآن", word: "شغال", net: "الشبكة أونلاين", tag: "ONLINE", ok: "OK" },
    maintenance: { pill: "صيانة", badge: "السيرفر في صيانة / تحديث", word: "صيانة", net: "الشبكة في صيانة", tag: "MAINTENANCE", ok: "MAINT" },
    offline: { pill: "Offline", badge: "السيرفر متوقف مؤقتاً", word: "متوقف", net: "الشبكة أوفلاين", tag: "OFFLINE", ok: "OFF" }
  };
  function norm(v) { v = String(v || "").toLowerCase().trim(); return /off|متوقف|اوف|أوف/.test(v) ? "offline" : /main|صيان|تحديث|update/.test(v) ? "maintenance" : "online"; }

  function paintStatus() {
    var g = ST[S.sv_status] ? S.sv_status : "online";
    var panel = $("svPanel"); if (panel) panel.setAttribute("data-status", g);
    var bw = $("svBadgeWrap"); if (bw) bw.setAttribute("data-status", g);
    setText("svPillText", ST[g].pill);
    setText("svBadge", txt(S.sv_badge, "") && g === "online" ? S.sv_badge.trim() : ST[g].badge);
    var note = $("svNote");
    if (note) { var n = txt(S.sv_status_note, ""); note.hidden = g === "online" || !n; note.textContent = n; }
    setText("svPanelTitle", txt(S.sv_panel_title, "TWINS GSM SERVER"));
    try { setText("svPanelSub", "آخر تحديث للحالة: " + new Date().toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })); } catch (e) {}

    var rows = lines(S.sv_servers, []).map(function (l) {
      var p = l.split("|"); return { n: p[0].trim(), s: g === "offline" ? "offline" : norm(p[1]) };
    }).filter(function (r) { return r.n; });
    var wrap = $("svServersWrap");
    if (wrap) {
      wrap.hidden = !rows.length;
      var onN = rows.filter(function (r) { return r.s === "online"; }).length;
      setText("svCount", String(rows.length));
      setText("svCountText", rows.length === 1 ? "سيرفر" : rows.length <= 10 ? "سيرفرات" : "سيرفر");
      var co = $("svCountOn"); if (co) co.textContent = onN + " شغال الآن";
      var ul = $("svServers");
      if (ul) ul.innerHTML = rows.map(function (r) {
        return '<li data-s="' + r.s + '"><i></i><span>' + esc(r.n) + '</span><em>' + ST[r.s].word + '</em></li>';
      }).join("");
    }

    var feats = lines(S.sv_features, ["كل أدوات FRP وفك الحمايات", "فلاشات رسمية وتحديثات مستمرة", "إصلاح IMEI والشبكة", "دعم فني مباشر على واتساب"]);
    var fw = $("svFeatsWrap"), fu = $("svFeats");
    if (fu) fu.innerHTML = feats.slice(0, 8).map(function (f) { return "<li>" + esc(f) + "</li>"; }).join("");
    if (fw) fw.hidden = !feats.length;
    paintCard(g);
  }

  /* ---------- شكل الكارت: زجاجي / تيرمنال / قديم ---------- */
  function safeLogo(u) { u = typeof u === "string" ? u.trim() : ""; return /^(data:image\/(png|jpe?g|webp|gif|svg\+xml);base64,|https:\/\/)/i.test(u) ? u : ""; }
  function cnt(id) { var el = $(id); return el ? (el.textContent || "0").trim() : "0"; }
  function paintCard(g) {
    var panel = $("svPanel"); if (!panel) return;
    g = g || (ST[S.sv_status] ? S.sv_status : "online");
    var style = /^(glass|terminal|classic)$/.test(S.sv_card_style) ? S.sv_card_style : "glass";
    panel.setAttribute("data-card", style);
    var name = txt(S.sv_panel_title, "TWINS GSM SERVER");

    // زجاجي
    setText("svGlassName", name);
    setText("svNetText", ST[g].net);
    setText("svGlassTools", cnt("stTools"));
    var gl = $("svGlassLogo"); if (gl) { var lg = safeLogo(S.logo); gl.src = lg || "logo-tile-192.png"; }
    var net = $("svNet"); if (net) net.setAttribute("data-status", g);

    // تيرمنال
    var body = $("svTermBody"); if (!body) return;
    setText("svTermTitle", txt(S.sv_term_title, "twins-gsm-server — bash"));
    var cmd = txt(S.sv_term_cmd, "twins gsm server --status");
    var rows = lines(S.sv_servers, []).map(function (l) { var p = l.split("|"); return { n: p[0].trim(), s: g === "offline" ? "offline" : norm(p[1]) }; }).filter(function (r) { return r.n; });
    if (!rows.length) rows = list(S.sv_chips, ["FRP Bypass", "IMEI Repair", "Flash ROM", "Unlock", "iCloud", "Bootloop", "Network Fix", "Data Recovery"]).map(function (n) { return { n: n, s: g }; });
    var out = ['<p class="t-cmd"><b>$</b> ' + esc(cmd) + '</p>',
      '<p class="t-kv"><span>' + esc(name) + '</span></p>',
      '<p class="t-kv"><span>network</span><em>:</em><strong class="t-' + g + '">' + ST[g].tag + '</strong></p>',
      '<p class="t-kv"><span>tools</span><em>:</em><strong>' + esc(cnt("stTools")) + '</strong></p>',
      '<p class="t-kv"><span>services</span><em>:</em><strong>' + rows.length + '</strong></p>'];
    rows.slice(0, 14).forEach(function (r) { out.push('<p class="t-row t-' + r.s + '"><b>[ ' + ST[r.s].ok + ' ]</b> ' + esc(r.n) + '</p>'); });
    lines(S.sv_term_lines, []).slice(0, 6).forEach(function (l) { out.push('<p class="t-kv"><span>' + esc(l) + '</span></p>'); });
    out.push('<p class="t-cmd"><b>$</b> <span class="t-cur"></span></p>');
    body.innerHTML = out.join("");
    Array.prototype.forEach.call(body.children, function (p, i) { p.style.setProperty("--d", (i * 0.12) + "s"); });
  }
  // أرقام الأدوات بتتحدث من server.js بعد تحميل البيانات — نلحقها في الكارت
  ["stTools", "stResults", "stPlans"].forEach(function (id) {
    var el = $(id); if (el && window.MutationObserver) new MutationObserver(function () { paintCard(); }).observe(el, { childList: true, characterData: true, subtree: true });
  });

  /* ---------- تطبيق الإعدادات ---------- */
  var titleWanted = "", subWanted = "";
  function apply() {
    titleWanted = txt(S.sv_title, ""); subWanted = txt(S.sv_sub, "");
    enforceHero();
    setText("svCta1", txt(S.sv_cta1, ""));
    setText("svCta2", txt(S.sv_cta2, ""));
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
    paintStatus();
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
    // onSnapshot: لو غيّرت الحالة من اللوحة، الصفحة المفتوحة بتتحدث لوحدها
    db.doc("site/settings").onSnapshot(function (d) {
      if (d.exists) { S = d.data() || {}; try { localStorage.setItem("twins_settings_v1", JSON.stringify(S)); } catch (e) {} apply(); }
    }, function () {});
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
