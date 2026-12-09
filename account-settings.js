/* TWINS GSM — إعدادات الحساب (الاسم، الأمان، المظهر، معلومات الحساب) */
(function () {
  "use strict";
  var root = document.documentElement;
  function lsGet(k) { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } }
  function lsSet(k, v) { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) {} }
  // تفضيلات العرض بتتطبق فوراً حتى قبل فتح الإعدادات
  function applyPrefs() {
    var f = lsGet("twins-acc-font"), m = lsGet("twins-acc-motion");
    if (f) root.setAttribute("data-acc-font", f); else root.removeAttribute("data-acc-font");
    if (m) root.setAttribute("data-acc-motion", m); else root.removeAttribute("data-acc-motion");
  }
  applyPrefs();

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

  var NAV = [["profile", "👤", "حسابي"], ["security", "🔒", "الأمان"], ["prefs", "🎛", "التفضيلات"], ["data", "🗂", "بياناتي"]];
  var activeSet = "profile";

  function seg(name, opts, cur) {
    return '<div class="set-seg" role="radiogroup" data-seg="' + name + '">' + opts.map(function (o) {
      return '<button type="button" role="radio" data-v="' + o[0] + '" class="' + (cur === o[0] ? "on" : "") + '" aria-checked="' + (cur === o[0]) + '">' + o[1] + '</button>';
    }).join("") + '</div>';
  }

  function render(user) {
    if (!user) { host.innerHTML = ""; return; }
    var providers = (user.providerData || []).map(function (p) { return p.providerId; });
    var hasPw = providers.indexOf("password") > -1, hasGoogle = providers.indexOf("google.com") > -1;
    var name = user.displayName || "";
    var theme = lsGet("twins-theme"), font = lsGet("twins-acc-font"), motion = lsGet("twins-acc-motion"), startTab = lsGet("twins-acc-tab");
    var meta = user.metadata || {};

    var profile = card("👤", "الملف الشخصي", "الاسم اللي بيظهر في حسابك وطلباتك.",
      '<form class="set-form" data-f="profile"><label class="field compact"><span>الاسم</span><input id="setName" maxlength="60" value="' + esc(name) + '" placeholder="اسمك الكامل" autocomplete="name" /></label>' +
      '<label class="field compact"><span>البريد الإلكتروني</span><input value="' + esc(user.email || "") + '" readonly dir="ltr" /></label>' +
      '<div class="set-verify ' + (user.emailVerified ? "ok" : "no") + '">' + (user.emailVerified ? "✓ البريد مؤكَّد" : "⚠ البريد غير مؤكَّد — لازم تأكده عشان تفعّل كود PRO") +
      (user.emailVerified ? "" : ' <button type="button" class="text-btn strong" data-act="verify">إعادة إرسال رسالة التأكيد</button>') + '</div>' +
      '<div class="set-actions"><button class="btn btn-primary btn-sm" type="submit">حفظ الاسم</button></div></form>');

    var contact = card("📞", "بيانات التواصل", "عشان نتواصل معاك بسرعة بخصوص طلباتك.",
      '<form class="set-form" data-f="contact"><label class="field compact"><span>رقم الموبايل / واتساب</span><input id="setPhone" type="tel" inputmode="tel" dir="ltr" maxlength="20" placeholder="+20 10 0000 0000" autocomplete="tel" /></label>' +
      '<label class="field compact"><span>المدينة / الدولة (اختياري)</span><input id="setCity" maxlength="60" placeholder="مثال: الإسكندرية، مصر" autocomplete="address-level2" /></label>' +
      '<label class="field compact"><span>طريقة التواصل المفضلة</span><select id="setContactPref"><option value="">— بدون تفضيل —</option><option value="whatsapp">واتساب</option><option value="email">البريد الإلكتروني</option><option value="call">مكالمة</option></select></label>' +
      '<div class="set-actions"><button class="btn btn-primary btn-sm" type="submit">حفظ بيانات التواصل</button></div></form>');

    var security = card("🔒", "كلمة المرور", hasPw ? "غيّر كلمة المرور بعد تأكيد الحالية." : "حسابك مربوط بـ Google — الأمان بيتدار من حساب Google.",
      (hasPw
        ? '<form class="set-form" data-f="password"><label class="field compact"><span>كلمة المرور الحالية</span><input type="password" id="pwCur" autocomplete="current-password" required /></label>' +
          '<label class="field compact"><span>كلمة المرور الجديدة</span><input type="password" id="pwNew" autocomplete="new-password" minlength="6" required placeholder="6 أحرف على الأقل" /></label>' +
          '<label class="field compact"><span>تأكيد كلمة المرور الجديدة</span><input type="password" id="pwNew2" autocomplete="new-password" minlength="6" required /></label>' +
          '<label class="set-check"><input type="checkbox" id="pwShow" /> إظهار كلمات المرور</label>' +
          '<div class="set-actions"><button class="btn btn-primary btn-sm" type="submit">تغيير كلمة المرور</button><button type="button" class="btn btn-ghost btn-sm" data-act="reset">إرسال رابط إعادة تعيين بالبريد</button></div></form>'
        : '<div class="set-note">تسجيل الدخول الحالي: <b>Google</b>. مفيش كلمة مرور خاصة بالموقع.</div>'));

    var sessions = card("🛡", "الجلسة", "إدارة دخولك على الجهاز ده.",
      '<div class="set-actions col"><button type="button" class="btn btn-outline btn-sm" data-act="logout">تسجيل خروج</button>' +
      '<small class="set-hint">لو دخلت من جهاز مش بتاعك، غيّر كلمة المرور من تبويب «الأمان».</small></div>');

    var appearance = card("🎨", "المظهر", "اختار الوضع اللي يريحك.",
      '<div class="set-seg" role="radiogroup" aria-label="المظهر">' +
      [["dark", "🌙 داكن"], ["light", "☀️ فاتح"], ["", "🖥 تلقائي"]].map(function (o) { return '<button type="button" role="radio" data-theme-set="' + o[0] + '" class="' + (theme === o[0] ? "on" : "") + '" aria-checked="' + (theme === o[0]) + '">' + o[1] + '</button>'; }).join("") + '</div>');

    var display = card("🔠", "العرض", "حجم الخط والحركة (بتتحفظ على الجهاز ده).",
      '<div class="set-field"><b>حجم الخط</b>' + seg("font", [["", "عادي"], ["lg", "كبير"], ["xl", "كبير جداً"]], font) + '</div>' +
      '<div class="set-field"><b>حركة الواجهة</b>' + seg("motion", [["", "مفعّلة"], ["off", "بدون حركة"]], motion) + '</div>' +
      '<div class="set-field"><b>الصفحة اللي تفتح أول ما تدخل</b>' + seg("starttab", [["", "الرئيسية"], ["requests", "طلباتي"], ["tools", "الأدوات"], ["pro", "PRO"]], startTab) + '</div>');

    var info = card("ℹ", "معلومات الحساب", "",
      '<dl class="set-info"><div><dt>طريقة الدخول</dt><dd>' + (hasGoogle ? "Google" : "") + (hasGoogle && hasPw ? " + " : "") + (hasPw ? "بريد وكلمة مرور" : "") + '</dd></div>' +
      '<div><dt>تاريخ الانضمام</dt><dd>' + (meta.creationTime ? fmt(meta.creationTime) : "—") + '</dd></div>' +
      '<div><dt>آخر دخول</dt><dd>' + (meta.lastSignInTime ? fmt(meta.lastSignInTime) : "—") + '</dd></div>' +
      '<div><dt>معرّف الحساب</dt><dd><code dir="ltr">' + esc(user.uid.slice(0, 10)) + '…</code> <button type="button" class="text-btn strong" data-act="copyuid">نسخ</button></dd></div></dl>');

    var mydata = card("📦", "بياناتي", "نزّل نسخة من بيانات حسابك أو امسح سجل التحميلات.",
      '<div class="set-actions col"><button type="button" class="btn btn-outline btn-sm" data-act="export">⤓ تنزيل بياناتي (JSON)</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-act="cleardl">🧹 مسح سجل التحميلات</button></div>');

    var danger = card("⚠", "حذف الحساب", "",
      '<div class="set-actions col"><button type="button" class="btn btn-ghost btn-sm set-danger" data-act="delete">طلب حذف الحساب</button>' +
      '<small class="set-hint">حذف الحساب بيتم بعد مراجعة الدعم عشان نتأكد إنه طلبك. هنتواصل معاك على بريدك.</small></div>');

    var panels = {
      profile: '<div class="set-grid"><div>' + profile + '</div><div>' + contact + '</div></div>',
      security: '<div class="set-grid"><div>' + security + '</div><div>' + sessions + '</div></div>',
      prefs: '<div class="set-grid"><div>' + appearance + '</div><div>' + display + '</div></div>',
      data: '<div class="set-grid"><div>' + info + mydata + '</div><div>' + danger + '</div></div>'
    };
    host.innerHTML = '<nav class="set-nav" role="tablist" aria-label="أقسام الإعدادات">' + NAV.map(function (n) {
      return '<button type="button" role="tab" data-sn="' + n[0] + '" class="' + (activeSet === n[0] ? "on" : "") + '" aria-selected="' + (activeSet === n[0]) + '"><i aria-hidden="true">' + n[1] + '</i><span>' + n[2] + '</span></button>';
    }).join("") + '</nav>' + NAV.map(function (n) {
      return '<div class="set-panel" data-sp="' + n[0] + '"' + (activeSet === n[0] ? "" : " hidden") + '>' + panels[n[0]] + '</div>';
    }).join("");
    bind(user);
    loadContact(user);
  }

  function loadContact(user) {
    db.collection("users").doc(user.uid).get().then(function (d) {
      var x = d.exists ? (d.data() || {}) : {};
      var set = function (id, v) { var el = $("#" + id); if (el && v) el.value = v; };
      set("setPhone", x.phone); set("setCity", x.city); set("setContactPref", x.contactPref);
    }).catch(function () {});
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

    host.querySelectorAll("[data-sn]").forEach(function (b) {
      b.addEventListener("click", function () {
        activeSet = b.getAttribute("data-sn");
        host.querySelectorAll("[data-sn]").forEach(function (x) { var on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-selected", on); });
        host.querySelectorAll("[data-sp]").forEach(function (p) { p.hidden = p.getAttribute("data-sp") !== activeSet; });
        var nav = host.querySelector(".set-nav"); if (nav && nav.getBoundingClientRect().top < 0) nav.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });

    var cf = $('[data-f="contact"]');
    cf.addEventListener("submit", function (e) {
      e.preventDefault();
      var phone = $("#setPhone").value.trim().replace(/\s+/g, " ");
      if (phone && !/^\+?[0-9 ()\-]{6,20}$/.test(phone)) { say("رقم الموبايل غير صحيح — أرقام و + بس.", false); return; }
      var btn = cf.querySelector('button[type="submit"]'); busy(btn, true);
      db.collection("users").doc(user.uid).set({ phone: phone, city: $("#setCity").value.trim().slice(0, 60), contactPref: $("#setContactPref").value }, { merge: true })
        .then(function () { say("تم حفظ بيانات التواصل ✓"); })
        .catch(function (er) { say(errMsg(er), false); })
        .then(function () { busy(btn, false); });
    });

    host.querySelectorAll("[data-seg]").forEach(function (g) {
      g.addEventListener("click", function (e) {
        var b = e.target.closest("[data-v]"); if (!b) return;
        var k = g.getAttribute("data-seg"), v = b.getAttribute("data-v");
        if (k === "font") { lsSet("twins-acc-font", v); }
        else if (k === "motion") { lsSet("twins-acc-motion", v); }
        else if (k === "starttab") { lsSet("twins-acc-tab", v); }
        applyPrefs();
        g.querySelectorAll("[data-v]").forEach(function (x) { var on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-checked", on); });
        say("تم الحفظ ✓");
      });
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
      if (act === "export") {
        a.disabled = true; var lbl = a.textContent; a.textContent = "جاري التجهيز…";
        var plain = function (snap) { return snap.docs.map(function (d) { var x = d.data() || {}; x._id = d.id; return x; }); };
        Promise.all([db.collection("users").doc(user.uid).get(), db.collection("requests").where("uid", "==", user.uid).get(), db.collection("downloads").where("uid", "==", user.uid).get()]).then(function (r) {
          var out = { exportedAt: new Date().toISOString(), account: { uid: user.uid, email: user.email, name: user.displayName || "", created: (user.metadata || {}).creationTime || "" }, profile: r[0].exists ? r[0].data() : {}, requests: plain(r[1]), downloads: plain(r[2]) };
          var blob = new Blob([JSON.stringify(out, function (k, v) { return v && typeof v.toDate === "function" ? v.toDate().toISOString() : v; }, 2)], { type: "application/json" });
          var l = document.createElement("a"); l.href = URL.createObjectURL(blob); l.download = "twins-gsm-my-data.json"; document.body.appendChild(l); l.click();
          setTimeout(function () { URL.revokeObjectURL(l.href); l.remove(); }, 500); say("تم تنزيل بياناتك ✓");
        }).catch(function (er) { say(errMsg(er), false); }).then(function () { a.disabled = false; a.textContent = lbl; });
      }
      if (act === "cleardl") {
        if (!confirm("مسح سجل التحميلات بتاعك؟ مينفعش التراجع.")) return;
        a.disabled = true;
        db.collection("downloads").where("uid", "==", user.uid).get().then(function (snap) {
          var b = db.batch(); snap.docs.forEach(function (d) { b.delete(d.ref); }); return snap.size ? b.commit().then(function () { return snap.size; }) : 0;
        }).then(function (n) { say(n ? "تم مسح " + n + " سجل ✓" : "السجل فاضي أصلاً."); var dl = document.getElementById("myDownloads"); if (dl && n) dl.innerHTML = '<div class="mini-empty">لسه مفيش تحميلات.</div>'; })
          .catch(function (er) { say(errMsg(er), false); }).then(function () { a.disabled = false; });
      }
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
