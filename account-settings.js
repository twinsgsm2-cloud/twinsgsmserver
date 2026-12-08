/* TWINS GSM — إعدادات الحساب (الاسم، الأمان، المظهر، معلومات الحساب) */
(function () {
  "use strict";
  var host = document.getElementById("pane-settings");
  if (!host || !window.firebase || !firebase.apps.length) return;
  var auth = firebase.auth(), db = firebase.firestore();
  var $ = function (s, r) { return (r || host).querySelector(s); };
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function say(msg, ok) { var t = document.getElementById("toast"); if (!t) return; t.textContent = msg; t.hidden = false; t.style.borderColor = ok === false ? "rgba(255,107,107,.6)" : ""; clearTimeout(say.t); say.t = setTimeout(function () { t.hidden = true; }, 3600); }
  function fmt(d) { try { return new Date(d).toLocaleDateString("ar-EG", { year: "numeric", month: "long", day: "numeric" }); } catch (e) { return "—"; } }
  function errMsg(e) {
    var m = {
      "auth/wrong-password": "كلمة المرور الحالية غلط.", "auth/invalid-credential": "كلمة المرور الحالية غلط.",
      "auth/weak-password": "كلمة المرور الجديدة ضعيفة — استخدم 6 أحرف على الأقل.",
      "auth/requires-recent-login": "لأسباب أمنية سجّل خروج وادخل تاني وبعدها جرّب.",
      "auth/too-many-requests": "محاولات كتير. استنى شوية وجرّب تاني.", "auth/network-request-failed": "مشكلة في الإنترنت."
    };
    return (e && m[e.code]) || (e && e.message) || "حصل خطأ. حاول تاني.";
  }
  function busy(btn, on, label) { if (!btn) return; if (on) { btn.dataset.l = btn.textContent; btn.disabled = true; btn.textContent = label || "جاري الحفظ…"; } else { btn.disabled = false; btn.textContent = btn.dataset.l || btn.textContent; } }

  function card(ico, title, sub, body) {
    return '<section class="account-card set-card"><header class="set-head"><i aria-hidden="true">' + ico + '</i><div><h2>' + title + '</h2>' + (sub ? '<p>' + sub + '</p>' : '') + '</div></header>' + body + '</section>';
  }

  function render(user) {
    if (!user) { host.innerHTML = ""; return; }
    var providers = (user.providerData || []).map(function (p) { return p.providerId; });
    var hasPw = providers.indexOf("password") > -1, hasGoogle = providers.indexOf("google.com") > -1;
    var name = user.displayName || "";
    var theme = ""; try { theme = localStorage.getItem("twins-theme") || ""; } catch (e) {}
    var meta = user.metadata || {};

    var profile = card("👤", "الملف الشخصي", "الاسم اللي بيظهر في حسابك وطلباتك.",
      '<form class="set-form" data-f="profile"><label class="field compact"><span>الاسم</span><input id="setName" maxlength="60" value="' + esc(name) + '" placeholder="اسمك الكامل" autocomplete="name" /></label>' +
      '<label class="field compact"><span>البريد الإلكتروني</span><input value="' + esc(user.email || "") + '" readonly dir="ltr" /></label>' +
      '<div class="set-verify ' + (user.emailVerified ? "ok" : "no") + '">' + (user.emailVerified ? "✓ البريد مؤكَّد" : "⚠ البريد غير مؤكَّد — لازم تأكده عشان تفعّل كود PRO") +
      (user.emailVerified ? "" : ' <button type="button" class="text-btn strong" data-act="verify">إعادة إرسال رسالة التأكيد</button>') + '</div>' +
      '<div class="set-actions"><button class="btn btn-primary btn-sm" type="submit">حفظ الاسم</button></div></form>');

    var security = card("🔒", "الأمان وكلمة المرور", hasPw ? "غيّر كلمة المرور بعد تأكيد الحالية." : "حسابك مربوط بـ Google — الأمان بيتدار من حساب Google.",
      (hasPw
        ? '<form class="set-form" data-f="password"><label class="field compact"><span>كلمة المرور الحالية</span><input type="password" id="pwCur" autocomplete="current-password" required /></label>' +
          '<label class="field compact"><span>كلمة المرور الجديدة</span><input type="password" id="pwNew" autocomplete="new-password" minlength="6" required placeholder="6 أحرف على الأقل" /></label>' +
          '<label class="field compact"><span>تأكيد كلمة المرور الجديدة</span><input type="password" id="pwNew2" autocomplete="new-password" minlength="6" required /></label>' +
          '<label class="set-check"><input type="checkbox" id="pwShow" /> إظهار كلمات المرور</label>' +
          '<div class="set-actions"><button class="btn btn-primary btn-sm" type="submit">تغيير كلمة المرور</button><button type="button" class="btn btn-ghost btn-sm" data-act="reset">إرسال رابط إعادة تعيين بالبريد</button></div></form>'
        : '<div class="set-note">تسجيل الدخول الحالي: <b>Google</b>. مفيش كلمة مرور خاصة بالموقع.</div>'));

    var appearance = card("🎨", "المظهر", "اختار الوضع اللي يريحك.",
      '<div class="set-seg" role="radiogroup" aria-label="المظهر">' +
      [["dark", "🌙 داكن"], ["light", "☀️ فاتح"], ["", "🖥 تلقائي"]].map(function (o) { return '<button type="button" role="radio" data-theme-set="' + o[0] + '" class="' + (theme === o[0] ? "on" : "") + '" aria-checked="' + (theme === o[0]) + '">' + o[1] + '</button>'; }).join("") + '</div>');

    var info = card("ℹ", "معلومات الحساب", "",
      '<dl class="set-info"><div><dt>طريقة الدخول</dt><dd>' + (hasGoogle ? "Google" : "") + (hasGoogle && hasPw ? " + " : "") + (hasPw ? "بريد وكلمة مرور" : "") + '</dd></div>' +
      '<div><dt>تاريخ الانضمام</dt><dd>' + (meta.creationTime ? fmt(meta.creationTime) : "—") + '</dd></div>' +
      '<div><dt>آخر دخول</dt><dd>' + (meta.lastSignInTime ? fmt(meta.lastSignInTime) : "—") + '</dd></div>' +
      '<div><dt>معرّف الحساب</dt><dd><code dir="ltr">' + esc(user.uid.slice(0, 10)) + '…</code> <button type="button" class="text-btn strong" data-act="copyuid">نسخ</button></dd></div></dl>');

    var danger = card("⚠", "الجلسة والحساب", "",
      '<div class="set-actions col"><button type="button" class="btn btn-outline btn-sm" data-act="logout">تسجيل خروج</button>' +
      '<button type="button" class="btn btn-ghost btn-sm set-danger" data-act="delete">طلب حذف الحساب</button>' +
      '<small class="set-hint">حذف الحساب بيتم بعد مراجعة الدعم عشان نتأكد إنه طلبك. هنتواصل معاك على بريدك.</small></div>');

    host.innerHTML = '<div class="set-grid"><div>' + profile + security + '</div><div>' + appearance + info + danger + '</div></div>';
    bind(user);
  }

  function bind(user) {
    var pf = $('[data-f="profile"]');
    pf.addEventListener("submit", function (e) {
      e.preventDefault();
      var n = $("#setName").value.trim(); if (!n) { say("اكتب اسمك الأول.", false); return; }
      var btn = pf.querySelector('button[type="submit"]'); busy(btn, true);
      Promise.all([user.updateProfile({ displayName: n }), db.collection("users").doc(user.uid).set({ name: n }, { merge: true })]).then(function () {
        var pn = document.getElementById("profileName"), pl = document.getElementById("profileLetter");
        if (pn) { if (pn.firstChild && pn.firstChild.nodeType === 3) pn.firstChild.nodeValue = n; else pn.textContent = n; }
        if (pl) pl.textContent = n.charAt(0).toUpperCase();
        say("تم حفظ الاسم ✓");
      }).catch(function (er) { say(errMsg(er), false); }).then(function () { busy(btn, false); });
    });

    var pw = $('[data-f="password"]');
    if (pw) {
      $("#pwShow").addEventListener("change", function (e) { ["#pwCur", "#pwNew", "#pwNew2"].forEach(function (s) { $(s).type = e.target.checked ? "text" : "password"; }); });
      pw.addEventListener("submit", function (e) {
        e.preventDefault();
        var cur = $("#pwCur").value, nw = $("#pwNew").value, n2 = $("#pwNew2").value;
        if (nw.length < 6) { say("كلمة المرور الجديدة لازم 6 أحرف على الأقل.", false); return; }
        if (nw !== n2) { say("تأكيد كلمة المرور مش مطابق.", false); return; }
        if (nw === cur) { say("الجديدة لازم تختلف عن الحالية.", false); return; }
        var btn = pw.querySelector('button[type="submit"]'); busy(btn, true, "جاري التغيير…");
        user.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(user.email, cur))
          .then(function () { return user.updatePassword(nw); })
          .then(function () { pw.reset(); say("تم تغيير كلمة المرور ✓"); })
          .catch(function (er) { say(errMsg(er), false); })
          .then(function () { busy(btn, false); });
      });
    }

    host.querySelectorAll("[data-theme-set]").forEach(function (b) {
      b.addEventListener("click", function () {
        var v = b.getAttribute("data-theme-set"), root = document.documentElement;
        try { if (v) localStorage.setItem("twins-theme", v); else localStorage.removeItem("twins-theme"); } catch (e) {}
        root.setAttribute("data-theme", v || (window.matchMedia && matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark"));
        host.querySelectorAll("[data-theme-set]").forEach(function (x) { var on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-checked", on); });
      });
    });

    host.onclick = function (e) {
      var a = e.target.closest("[data-act]"); if (!a) return; var act = a.getAttribute("data-act");
      if (act === "verify") { user.sendEmailVerification().then(function () { say("بعتنالك رسالة التأكيد، شوف بريدك."); }).catch(function (er) { say(errMsg(er), false); }); }
      if (act === "reset") { auth.sendPasswordResetEmail(user.email).then(function () { say("بعتنالك رابط إعادة التعيين على " + user.email); }).catch(function (er) { say(errMsg(er), false); }); }
      if (act === "copyuid") { if (navigator.clipboard) navigator.clipboard.writeText(user.uid).then(function () { a.textContent = "تم ✓"; }); }
      if (act === "logout") { auth.signOut(); }
      if (act === "delete") {
        if (!confirm("متأكد إنك عايز تطلب حذف حسابك؟ هيتراجع من الدعم قبل التنفيذ.")) return;
        a.disabled = true;
        db.collection("requests").add({ uid: user.uid, email: user.email || "", service: "طلب حذف حساب", device: "—", note: "العضو طلب حذف حسابه من صفحة الإعدادات.", status: "جديد", createdAt: firebase.firestore.FieldValue.serverTimestamp() })
          .then(function () { a.textContent = "✓ وصل طلبك — هنتواصل معاك"; })
          .catch(function (er) { a.disabled = false; say(errMsg(er), false); });
      }
    };
  }

  auth.onAuthStateChanged(function (u) { render(u); });
})();
