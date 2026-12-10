/* ============================================================
   TWINS GSM — صفحة السيرفر: إضافات الواجهة
   - عدّادات متحركة في كارت الحالة
   - توهّج الهيرو بيتبع الماوس
   - شريط «آخر العمليات»
   - شريط الشراء السفلي على الموبايل
   - إخفاء/إظهار الأقسام الجديدة من إعدادات الموقع (اختياري):
     sv_live_on · sv_vs_on · sv_trust_on · sv_bar_on · sv_reply  (القيمة false تخفي)
   ============================================================ */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function settings() { try { return JSON.parse(localStorage.getItem("twins_settings_v1") || "null") || {}; } catch (e) { return {}; } }
  function flag(k) { return settings()[k] !== false; }

  /* ---------- عدّادات متحركة (CSS counter، من غير ما نلمس النص) ---------- */
  function countUp(el) {
    if (!el || reduce) return;
    var n = parseInt(String(el.textContent).replace(/[^\d]/g, ""), 10);
    if (!isFinite(n) || n <= 0 || el.getAttribute("data-cnt") === String(n)) return;
    el.setAttribute("data-cnt", String(n));
    el.style.setProperty("--to", String(n));
    el.classList.remove("svx-cnt"); void el.offsetWidth; el.classList.add("svx-cnt");
  }
  ["stTools", "stResults", "stPlans"].forEach(function (id) {
    var el = $(id); if (!el) return;
    countUp(el);
    if (window.MutationObserver) new MutationObserver(function () { countUp(el); }).observe(el, { childList: true, characterData: true, subtree: true });
  });

  /* ---------- توهّج الهيرو مع الماوس ---------- */
  var hero = document.querySelector(".svx-hero");
  if (hero && !reduce && window.matchMedia && matchMedia("(pointer: fine)").matches) {
    var raf = 0, mx = 70, my = 20;
    hero.addEventListener("pointermove", function (e) {
      var r = hero.getBoundingClientRect();
      mx = ((e.clientX - r.left) / r.width) * 100; my = ((e.clientY - r.top) / r.height) * 100;
      if (!raf) raf = requestAnimationFrame(function () { raf = 0; hero.style.setProperty("--mx", mx.toFixed(1) + "%"); hero.style.setProperty("--my", my.toFixed(1) + "%"); });
    }, { passive: true });
  }

  /* ---------- سطر الرد السريع ---------- */
  function paintReply() {
    var s = settings(), box = $("svReply"), t = $("svReplyText");
    if (!box) return;
    var custom = typeof s.sv_reply === "string" ? s.sv_reply.trim() : "";
    box.hidden = s.sv_reply === false || custom === "-";
    if (custom && custom !== "-" && t) t.textContent = custom;
  }

  /* ---------- آخر العمليات ---------- */
  function rel(d) {
    var t = Date.parse(d); if (!isFinite(t)) return "";
    var m = Math.round((Date.now() - t) / 60000);
    if (m < 0 || m > 60 * 24 * 45) return "";
    if (m < 2) return "الآن";
    if (m < 60) return "قبل " + m + " دقيقة";
    var h = Math.round(m / 60); if (h < 24) return "قبل " + h + (h === 1 ? " ساعة" : h <= 10 ? " ساعات" : " ساعة");
    var dd = Math.round(h / 24); return "قبل " + dd + (dd === 1 ? " يوم" : dd <= 10 ? " أيام" : " يوم");
  }
  function paintLive() {
    var sec = $("svLive"), track = $("svLiveTrack"); if (!sec || !track) return;
    var S = window.TWINS_SV || {};
    var list = (S.results || []).filter(function (r) { return !r._demo && (r.device || r.service); }).slice(0, 10);
    if (!list.length || !flag("sv_live_on")) { sec.hidden = true; return; }
    var one = list.map(function (r) {
      var when = rel(r.createdAt || r.date);
      return '<span class="svx-live-item"><b>✓</b> ' + esc(r.device || "") + (r.service ? " · " + esc(r.service) : "") + (when ? " <em>" + esc(when) + "</em>" : "") + "</span>";
    }).join("");
    track.innerHTML = reduce || list.length < 3 ? one : one + one;
    track.classList.toggle("static", reduce || list.length < 3);
    sec.hidden = false;
  }

  /* ---------- الأقسام الثابتة (إخفاء من الإعدادات) ---------- */
  function paintStatic() {
    var vs = $("vs"), tr = $("svTrust");
    if (vs) vs.hidden = !flag("sv_vs_on");
    if (tr) tr.hidden = !flag("sv_trust_on");
  }

  /* ---------- شريط الشراء السفلي (موبايل) ---------- */
  var bar = $("svBar"), heroOut = false, plansIn = false;
  function barPrice() {
    var best = null;
    Array.prototype.forEach.call(document.querySelectorAll("#plansGrid .sv-price:not(.ask)"), function (el) {
      var n = parseFloat(String(el.textContent).replace(/[^\d.]/g, ""));
      if (isFinite(n) && n > 0 && (!best || n < best.n)) { var u = el.querySelector("small"); best = { n: n, u: u ? u.textContent.trim() : "" }; }
    });
    var p = $("svBarPrice"); if (!p) return false;
    p.textContent = best ? best.n.toLocaleString("en-US") + " " + best.u : "اختار باقتك";
    return true;
  }
  function paintBar() {
    if (!bar) return;
    barPrice();
    var wa = $("headerWa"), btn = $("svBarBtn");
    if (wa && btn && wa.getAttribute("href") && wa.getAttribute("href") !== "#") { btn.href = wa.href; btn.target = "_blank"; btn.rel = "noopener noreferrer"; }
    var show = flag("sv_bar_on") && heroOut && !plansIn;
    bar.hidden = !show;
    document.body.classList.toggle("svx-has-bar", show);
  }
  if (bar && "IntersectionObserver" in window) {
    var hs = document.querySelector(".svx-hero"), ps = $("plans");
    if (hs) new IntersectionObserver(function (e) { var en = e[0]; heroOut = !en.isIntersecting && en.boundingClientRect.top < 0; paintBar(); }).observe(hs);
    if (ps) new IntersectionObserver(function (e) { plansIn = e[0].isIntersecting; paintBar(); }, { rootMargin: "0px 0px -20% 0px" }).observe(ps);
  }

  /* ---------- تشغيل ---------- */
  function all() { paintReply(); paintStatic(); paintLive(); paintBar(); }
  all();
  document.addEventListener("twins:server-data", all);
  var plansGrid = $("plansGrid");
  if (plansGrid && window.MutationObserver) new MutationObserver(paintBar).observe(plansGrid, { childList: true });
})();
