/* TWINS GSM — آراء الأعضاء: عرض المعتمد فقط + نموذج كتابة تقييم (يظهر بعد موافقة الإدارة من لوحة التحكم) */
(function () {
  "use strict";
  var tries = 0, rating = 5, wired = false;

  function $(s) { return document.querySelector(s); }
  function ready() { return window.firebase && firebase.apps && firebase.apps.length; }

  /* ---------- 1) عرض التعليقات المعتمدة داخل نفس شبكة الآراء ---------- */
  function loadApproved() {
    firebase.firestore().collection("comments").where("status", "==", "approved").limit(30).get().then(function (s) {
      window.TWINS_COMMENTS = s.docs.map(function (d) { return d.data(); }).sort(function (a, b) {
        return (b.createdAt && b.createdAt.seconds || 0) - (a.createdAt && a.createdAt.seconds || 0);
      });
      document.dispatchEvent(new Event("twins:comments"));
    }).catch(function () {});
  }

  /* ---------- 2) نموذج "اكتب تقييمك أو رأيك" ---------- */
  function stars() {
    var h = "";
    for (var i = 1; i <= 5; i++) h += '<button type="button" class="rf-star' + (i <= rating ? " on" : "") + '" data-r="' + i + '" aria-label="' + i + ' من 5">★</button>';
    return h;
  }

  function draw(user) {
    var box = $("#reviewForm");
    if (!box) return;
    if (!user) {
      box.innerHTML = '<div class="rf-card rf-login"><p>سجّل دخولك الأول عشان تقدر تكتب تقييمك أو رأيك.</p>' +
        '<a class="btn btn-primary" href="account.html">تسجيل الدخول / إنشاء حساب</a></div>';
      return;
    }
    box.innerHTML = '<div class="rf-card">' +
      '<div class="rf-row"><span>تقييمك</span><div class="rf-stars" id="rfStars" role="radiogroup" aria-label="التقييم">' + stars() + '</div></div>' +
      '<textarea id="rfText" rows="4" maxlength="400" placeholder="اكتب رأيك في الخدمة… (من 5 إلى 400 حرف)"></textarea>' +
      '<div class="rf-foot"><small id="rfCount">0 / 400</small>' +
      '<button type="button" class="btn btn-primary" id="rfSend">إرسال</button></div>' +
      '<p class="rf-msg" id="rfMsg" role="status"></p>' +
      '<p class="rf-note">رأيك بيتراجع من الإدارة قبل ما يظهر على الموقع.</p></div>';
  }

  function msg(t, ok) { var m = $("#rfMsg"); if (m) { m.textContent = t; m.className = "rf-msg " + (ok ? "ok" : "bad"); } }

  function send(user) {
    var ta = $("#rfText"), btn = $("#rfSend");
    var t = ta ? ta.value.trim() : "";
    if (t.length < 5) { msg("اكتب 5 أحرف على الأقل.", false); return; }
    btn.disabled = true;
    firebase.firestore().collection("comments").add({
      uid: user.uid,
      name: (user.displayName || (user.email || "").split("@")[0] || "عضو").slice(0, 60),
      text: t.slice(0, 400),
      rating: rating,
      status: "pending",
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    }).then(function () {
      ta.value = ""; $("#rfCount").textContent = "0 / 400";
      msg("✅ وصل رأيك — شكراً ليك! هيظهر بعد موافقة الإدارة.", true);
    }).catch(function () {
      msg("تعذّر الإرسال. تأكد إنك مسجّل دخول وجرّب تاني.", false);
    }).then(function () { btn.disabled = false; });
  }

  function wire() {
    if (wired) return; wired = true;
    var open = $("#reviewOpen"), box = $("#reviewForm");
    if (!open || !box) return;

    open.addEventListener("click", function () {
      var show = box.hidden;
      box.hidden = !show;
      open.setAttribute("aria-expanded", show ? "true" : "false");
      if (show) { draw(firebase.auth().currentUser); var t = $("#rfText"); if (t) t.focus(); }
    });

    box.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest(".rf-star");
      if (b) {
        rating = parseInt(b.getAttribute("data-r"), 10) || 5;
        var all = box.querySelectorAll(".rf-star");
        for (var i = 0; i < all.length; i++) all[i].classList.toggle("on", i < rating);
        return;
      }
      if (e.target.id === "rfSend") send(firebase.auth().currentUser);
    });
    box.addEventListener("input", function (e) {
      if (e.target.id === "rfText") $("#rfCount").textContent = e.target.value.length + " / 400";
    });
    firebase.auth().onAuthStateChanged(function (u) { if (!box.hidden) draw(u); });
  }

  function go() {
    if (!ready()) { if (tries++ < 10) setTimeout(go, 800); return; }
    loadApproved();
    wire();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(go, 500); }); else setTimeout(go, 500);
})();
