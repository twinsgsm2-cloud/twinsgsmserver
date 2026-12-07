/* ============================================================
   TWINS GSM — security.js  (حماية الواجهة الأمامية)
   يتحمّل أول سكريبت في كل صفحة.
   1) منع التضمين (Clickjacking)
   2) أي ملف أو رابط خارجي يتفتح في تاب جديد بـ noopener
   3) بديل آمن لـ onerror المضمّن (عشان CSP)
   4) حماية الدخول: قفل مؤقت بعد محاولات فاشلة + سياسة باسورد قوية
   ============================================================ */
window.TWINS_BUILD = "2026.12.06-r3";
(function () {
  "use strict";

  /* ---------- 1) Clickjacking ---------- */
  try {
    if (window.top !== window.self) {
      document.documentElement.style.display = "none";
      window.top.location = window.self.location;
    }
  } catch (e) { document.documentElement.style.display = "none"; }

  /* ---------- 2) الملفات والروابط الخارجية في تاب جديد ---------- */
  var FILE_EXT = /\.(zip|rar|7z|tar|gz|pdf|apk|exe|msi|dmg|iso|bin|img|doc|docx|xls|xlsx|ppt|pptx|txt|csv|json|xml|mp3|mp4|wav|webm|png|jpe?g|gif|webp|svg)$/i;
  var SKIP = /^(#|mailto:|tel:|sms:|javascript:|blob:|data:)/i;

  function mergeRel(rel) {
    var set = {};
    (rel || "").split(/\s+/).forEach(function (r) { if (r) set[r.toLowerCase()] = 1; });
    set.noopener = 1; set.noreferrer = 1;
    return Object.keys(set).join(" ");
  }

  function fixLink(a) {
    var h = a.getAttribute("href");
    if (!h || SKIP.test(h.trim())) return;
    var u;
    try { u = new URL(h, location.href); } catch (e) { return; }
    if (u.protocol !== "http:" && u.protocol !== "https:") return;
    var external = u.origin !== location.origin;
    var isFile = FILE_EXT.test(u.pathname);
    if (!external && !isFile) return;
    a.setAttribute("target", "_blank");
    a.setAttribute("rel", mergeRel(a.getAttribute("rel")));
    if (a.hasAttribute("download")) a.removeAttribute("download"); // يتفتح في تاب جديد بدل ما يشغّل الصفحة الحالية
  }

  function scan(root) {
    if (!root || !root.querySelectorAll) return;
    if (root.tagName === "A") fixLink(root);
    var list = root.querySelectorAll("a[href]");
    for (var i = 0; i < list.length; i++) fixLink(list[i]);
  }

  var queued = false, pending = [];
  function flush() { queued = false; var p = pending; pending = []; p.forEach(scan); }
  function schedule(n) {
    pending.push(n);
    if (!queued) { queued = true; (window.requestAnimationFrame || setTimeout)(flush); }
  }

  function startObserver() {
    scan(document);
    if (!window.MutationObserver) return;
    new MutationObserver(function (muts) {
      muts.forEach(function (m) {
        if (m.type === "attributes") { schedule(m.target); return; }
        for (var i = 0; i < m.addedNodes.length; i++) if (m.addedNodes[i].nodeType === 1) schedule(m.addedNodes[i]);
      });
    }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["href"] });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", startObserver);
  else startObserver();

  // شبكة أمان: لو رابط اتضاف قبل ما الـ observer يلحقه
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (a) fixLink(a);
  }, true);

  /* ---------- 3) بديل onerror المضمّن ---------- */
  window.addEventListener("error", function (e) {
    var t = e.target;
    if (!t || t.tagName !== "IMG") return;
    var mode = t.getAttribute("data-fallback");
    if (!mode) return;
    if (mode === "hide") { t.style.display = "none"; return; }
    if (mode === "work") {
      var p = t.parentElement;
      if (!p) return;
      p.classList.remove("has-image");
      p.textContent = "";
      var d = document.createElement("div");
      d.className = "work-device";
      p.appendChild(d);
    }
  }, true);

  /* ---------- 4) حماية الدخول ---------- */
  var KEY = "tw_auth_guard", MAX_FAILS = 5;
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; } }
  function save(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }
  function strongPassword(p) {
    p = String(p || "");
    return p.length >= 8 && /\d/.test(p) && /[A-Za-z\u0600-\u06FF]/.test(p);
  }
  function fail(code) { var e = new Error(code); e.code = code; return Promise.reject(e); }

  function hookAuth() {
    var P = window.firebase && firebase.auth && firebase.auth.Auth && firebase.auth.Auth.prototype;
    if (!P || P.__twHooked) return !!(P && P.__twHooked);
    P.__twHooked = true;

    var signIn = P.signInWithEmailAndPassword;
    P.signInWithEmailAndPassword = function (email) {
      var k = String(email || "").trim().toLowerCase(), st = load(), rec = st[k] || { n: 0, until: 0 };
      if (rec.until > Date.now()) return fail("auth/too-many-requests");
      return signIn.apply(this, arguments).then(function (r) {
        delete st[k]; save(st); return r;
      }, function (err) {
        if (/wrong-password|invalid-credential|user-not-found|invalid-login/.test((err && err.code) || "")) {
          rec.n = (rec.n || 0) + 1;
          if (rec.n >= MAX_FAILS) rec.until = Date.now() + Math.min(15 * 60000, 30000 * Math.pow(2, rec.n - MAX_FAILS));
          st[k] = rec; save(st);
        }
        throw err;
      });
    };

    var create = P.createUserWithEmailAndPassword;
    P.createUserWithEmailAndPassword = function (email, pass) {
      if (!strongPassword(pass)) return fail("auth/weak-password");
      return create.apply(this, arguments);
    };
    return true;
  }
  var tries = 0, timer = setInterval(function () {
    if (hookAuth() || ++tries > 200) clearInterval(timer);
  }, 50);

  /* ---------- أدوات مساعدة ---------- */
  window.TWINS_SECURE = {
    strongPassword: strongPassword,
    safeLink: function (u) {
      u = String(u == null ? "" : u).trim();
      if (/^https?:\/\/[^\s"'<>]+$/i.test(u)) return u;
      if (/^[A-Za-z0-9_\-./]+$/.test(u) && u.indexOf("..") === -1) return u;
      return "#";
    }
  };
})();
