/* TWINS GSM — منطقة PRO في حساب العضو (الحماية الحقيقية في firestore.rules) */
(function () {
  "use strict";
  if (!window.firebase || !firebase.apps.length) return;
  var auth = firebase.auth(), db = firebase.firestore(), $ = function (s) { return document.querySelector(s); };
  function toDate(t) { return t && t.toDate ? t.toDate() : (t ? new Date(t) : null); }
  function fd(d) { return d.toLocaleDateString("ar-EG", { year: "numeric", month: "long", day: "numeric" }); }
  var PERKS = [["🛠", "أدوات حصرية"], ["🔑", "حسابات جاهزة"], ["⚡", "تحديثات أول بأول"], ["💬", "دعم بأولوية"]];
  function perks() { return '<div class="pro-perks">' + PERKS.map(function (p) { return '<span><i>' + p[0] + '</i>' + p[1] + '</span>'; }).join("") + '</div>'; }
  function head(state, title, sub) {
    return '<div class="pro-top"><span class="pro-crown">👑</span><div><span class="pro-eyebrow">TWINS <b>PRO</b></span><h2>' + title + '</h2><p>' + sub + '</p></div><span class="pro-state ' + state[0] + '">' + state[1] + '</span></div>';
  }
  function listHtml(items, title) {
    items = items.filter(function (x) { return x.active !== false; }).sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
    return items.length ? '<div class="pro-list"><div class="pro-list-h"><b>' + title + '</b><span>' + items.length + '</span></div>' + items.map(function (i) { return TWINS_PRO_ROW(i); }).join("") + '</div>' : "";
  }

  function locked(user, body, why) {
    body.innerHTML = head(["off", "غير مفعّلة"], "افتح كل المميزات الحصرية", why) +
      '<div class="pro-pad">' + perks() +
      '<div class="pro-cta"><button class="btn btn-primary" id="reqPro" type="button">اطلب تفعيل PRO</button><a class="btn btn-ghost" href="index.html#contact">كلّمنا واتساب</a></div><div id="proRedeem"></div><div id="freeVault"></div></div>';
    $("#reqPro").onclick = function () {
      var b = this; b.disabled = true;
      db.collection("requests").add({ uid: user.uid, email: user.email || "", service: "ترقية PRO", device: "—", note: "طلب تفعيل PRO", status: "جديد", createdAt: firebase.firestore.FieldValue.serverTimestamp() })
        .then(function () { b.textContent = "✅ وصل طلبك، هنتواصل معاك"; }).catch(function () { b.disabled = false; });
    };
    if (window.TWINS_REDEEM_FORM) TWINS_REDEEM_FORM($("#proRedeem"), user, function () { render(user); });
    db.collection("proVault").where("forAll", "==", true).get().then(function (s) {
      $("#freeVault").innerHTML = listHtml(s.docs.map(function (x) { return x.data(); }), "متاح لكل الأعضاء");
    }).catch(function () {});
  }

  function render(user) {
    var card = $("#proCard"), body = $("#proBody"); if (!card) return;
    if (!user) { card.hidden = true; return; }
    card.hidden = false; body.innerHTML = '<div class="pro-pad"><span class="pro-wait">جاري التحميل…</span></div>';
    var isAdm = false;
    db.collection("admins").doc((user.email || "").toLowerCase()).get().then(function () { isAdm = true; }, function () {})
      .then(function () { return db.collection("memberships").doc(user.uid).get(); })
      .then(function (m) {
        var d = m.exists ? m.data() : null, exp = d && toDate(d.expiresAt), now = new Date();
        var ok = isAdm || (d && d.active === true && d.level === "pro" && exp && exp > now && user.emailVerified !== false);
        if (!ok) return locked(user, body, !d ? "اشترك في PRO وادخل لأدوات وحسابات مش متاحة لأي حد تاني." : (exp && exp <= now ? "عضويتك انتهت بتاريخ " + fd(exp) + ". جدّدها عشان ترجع لكل المميزات." : "عضويتك موقوفة حالياً. تواصل معانا."));
        var days = exp ? Math.max(0, Math.ceil((exp - now) / 864e5)) : 0, st = d && toDate(d.startAt), tot = st && exp ? Math.max(1, Math.ceil((exp - st) / 864e5)) : Math.max(days, 30);
        var pct = isAdm ? 100 : Math.min(100, Math.round(days / tot * 100)), soon = !isAdm && days <= 7;
        body.innerHTML = head(isAdm ? ["adm", "ADMIN"] : ["on", "PRO نشطة"], isAdm ? "صلاحية كاملة" : "عضويتك مفعّلة", isAdm ? "كأدمن تقدر توصل لكل المحتوى الحصري بدون انتهاء." : "تنتهي في " + fd(exp)) +
          '<div class="pro-status"><div class="pro-ring" style="--p:' + pct + '"><div><b>' + (isAdm ? "∞" : days) + '</b><small>' + (isAdm ? "بدون انتهاء" : "يوم متبقي") + '</small></div></div>' +
          '<div class="pro-status-info">' + perks() + (soon ? '<div class="pro-warn">⏳ عضويتك قربت تنتهي. جدّدها بكود تفعيل أو كلّمنا.</div><div id="proRedeem"></div>' : "") + '</div></div>' +
          '<div id="vault" class="pro-pad0"><div class="pro-pad"><span class="pro-wait">جاري تحميل المحتوى…</span></div></div>';
        if (soon && window.TWINS_REDEEM_FORM) TWINS_REDEEM_FORM($("#proRedeem"), user, function () { render(user); });
        return Promise.all([db.collection("proVault").get(), db.collection("tools").get(), db.collection("works").get()]).then(function (rr) {
          var P = window.TWINS_PLACE;
          var items = rr[0].docs.map(function (x) { return x.data(); });
          if (P) {
            items = items.concat(rr[1].docs.map(function (d) { var x = d.data() || {}; return x; })
              .filter(function (x) { return P.explicit(x, "pro"); })
              .map(function (x) { return { title: x.name, image: x.image, notes: x.desc, url: (x.file && x.file !== "#") ? x.file : "", order: 500 + (x.order || 0), _from: "tools" }; }));
            items = items.concat(rr[2].docs.map(function (d) { var x = d.data() || {}; return x; })
              .filter(function (x) { return P.explicit(x, "pro"); })
              .map(function (x) { return { title: [x.brand, x.model].filter(Boolean).join(" ") || "عمل", image: x.image, notes: x.desc, url: "", order: 800 + (x.order || 0), _from: "works" }; }));
          }
          var h = listHtml(items, "محتواك الحصري");
          $("#vault").innerHTML = h || '<div class="pro-pad"><span class="pro-wait">لسه مفيش محتوى PRO. هيتضاف قريب.</span></div>';
        }).catch(function (e) { $("#vault").innerHTML = '<div class="pro-pad"><span class="pro-wait">' + (e && e.code === "permission-denied" ? "الصلاحيات رفضت القراءة — انشر firestore.rules وتأكد من تأكيد إيميلك." : "تعذّر تحميل المحتوى.") + '</span></div>'; });
      }).catch(function (e) {
        console.error("[TWINS_PRO] membership load failed:", e);
        body.innerHTML = '<div class="pro-pad"><span class="pro-wait" id="proErr"></span></div>';
        var err = body.querySelector("#proErr");
        err.textContent = "تعذّر تحميل العضوية" + (e && e.code ? " (" + e.code + ")" : "") + " — " +
          (e && e.code === "permission-denied"
            ? "انشر firestore.rules على twinsgsmserver وتأكد إنك مسجل دخول."
            : (e && e.message ? e.message : "حاول تاني."));
      });
  }

  auth.onAuthStateChanged(function (u) {
    if (!u) return render(null);
    db.collection("users").doc(u.uid).get().then(function (d) {
      if (d.exists && d.data().blocked === true) {
        return db.collection("admins").doc((u.email || "").toLowerCase()).get().then(function () { render(u); }, function () {
          auth.signOut().then(function () { alert("تم إيقاف هذا الحساب. تواصل مع الدعم."); });
        });
      }
      if (d.exists) db.collection("users").doc(u.uid).set({ lastLoginAt: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true }).catch(function () {});
      render(u);
    }).catch(function () { render(u); });
  });
})();
