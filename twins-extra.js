/* TWINS GSM — أدوات مشتركة: ضغط الصور، تفعيل الأكواد، عرض الصور */
(function () {
  "use strict";
  window.TWINS_COMPRESS = function (file) {
    return new Promise(function (ok, no) {
      if (!file || !/^image\//.test(file.type)) return no(new Error("ملف غير صالح"));
      var fr = new FileReader();
      fr.onerror = function () { no(new Error("read")); };
      fr.onload = function () {
        var im = new Image();
        im.onerror = function () { no(new Error("img")); };
        im.onload = function () {
          var w = Math.min(900, im.width), q = .82, out = "";
          for (var k = 0; k < 6; k++) {
            var c = document.createElement("canvas"); c.width = w; c.height = Math.round(im.height * w / im.width);
            c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
            out = c.toDataURL("image/jpeg", q);
            if (out.length < 150000) return ok(out);
            w = Math.round(w * .8); q = Math.max(.5, q - .08);
          }
          no(new Error("big"));
        };
        im.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  };

  window.TWINS_REDEEM = function (user, raw) {
    var db = firebase.firestore(), code = String(raw || "").trim().toUpperCase().replace(/\s+/g, "");
    if (!user || !user.uid) return Promise.reject(new Error("سجّل الدخول أولاً."));
    if (code.length < 8) return Promise.reject(new Error("اكتب الكود صح."));
    var cref = db.collection("proCodes").doc(code), mref = db.collection("memberships").doc(user.uid);
    // تحديث التوكن: لو الإيميل اتحقق بعد تسجيل الدخول، القواعد محتاجة التوكن الجديد.
    var pre = (user.reload && user.getIdToken)
      ? user.reload().then(function () { return user.getIdToken(true); }).catch(function () {})
      : Promise.resolve();
    return pre.then(function () {
      if (user.emailVerified === false) throw new Error("أكّد بريدك الإلكتروني أولاً (رسالة Firebase في بريدك)، ثم جرّب الكود.");
      return Promise.all([cref.get(), mref.get()]);
    }).then(function (r) {
      if (!r[0].exists) throw new Error("الكود غير صحيح.");
      var d = r[0].data(), now = new Date();
      if (d.active !== true) throw new Error("الكود موقوف.");
      var codeExp = d.expiresAt ? (d.expiresAt.toDate ? d.expiresAt.toDate() : new Date(d.expiresAt)) : null;
      if (codeExp && codeExp < now) throw new Error("الكود منتهي.");
      if (typeof d.days !== "number" || typeof d.maxUses !== "number" || d.maxUses < 1) {
        throw new Error("إعداد الكود غير مكتمل في قاعدة البيانات. اطلب من الأدمن إعادة إنشائه.");
      }
      if ((d.used || 0) >= d.maxUses) throw new Error("الكود اتستخدم بالكامل.");
      var m = r[1].exists ? r[1].data() : null, base = now;
      var memExp = m && m.expiresAt ? (m.expiresAt.toDate ? m.expiresAt.toDate() : new Date(m.expiresAt)) : null;
      if (memExp && memExp > now) base = memExp;
      var exp = new Date(base.getTime() + d.days * 864e5), TS = firebase.firestore.FieldValue.serverTimestamp(), b = db.batch();
      b.update(cref, { used: (d.used || 0) + 1, lastUsedBy: user.uid });
      b.set(db.collection("redemptions").doc(code + "_" + user.uid), { code: code, uid: user.uid, email: user.email || "", at: TS });
      b.set(mref, { email: user.email || "", name: user.displayName || "", level: "pro", active: true, expiresAt: firebase.firestore.Timestamp.fromDate(exp), startAt: (m && m.startAt) || TS, redeemedCode: code, updatedAt: TS, note: (m && m.note) || "" }, { merge: true });
      return b.commit().then(function () { return { days: d.days, exp: exp }; });
    }).catch(function (e) {
      if (e && e.code === "permission-denied") {
        console.error("[TWINS_REDEEM] permission-denied:", e);
        throw new Error("الصلاحيات رفضت التفعيل. تأكد من نشر firestore.rules على مشروع twinsgsmserver، وتأكيد الإيميل، وإن الكود مش مستخدم قبل كده.");
      }
      throw e;
    });
  };

  window.TWINS_REDEEM_FORM = function (host, user, done) {
    host.insertAdjacentHTML("beforeend", '<div class="redeem"><b>🎟 عندك كود تفعيل؟</b><div><input class="rd-in" placeholder="PRO-XXXX-XXXX-XXXX" dir="ltr" autocomplete="off" maxlength="32"><button type="button" class="btn btn-primary btn-sm rd-go">فعّل</button></div><small class="rd-msg"></small></div>');
    var box = host.querySelector(".redeem:last-of-type") || host.lastElementChild, go = box.querySelector(".rd-go"), msg = box.querySelector(".rd-msg");
    if (user && user.emailVerified === false) {
      msg.textContent = "⚠️ أكّد إيميلك أولاً عشان الكود يشتغل. ";
      var resend = document.createElement("button");
      resend.type = "button"; resend.className = "text-btn"; resend.textContent = "إعادة إرسال التأكيد";
      resend.onclick = function () {
        resend.disabled = true;
        (user.sendEmailVerification ? user.sendEmailVerification() : Promise.reject()).then(function () {
          msg.textContent = "✅ اتبعتت رسالة التأكيد. افتحها ثم اضغط فعّل تاني.";
        }).catch(function () { msg.textContent = "تعذّر الإرسال. جرّب تسجيل الخروج والدخول."; resend.disabled = false; });
      };
      msg.appendChild(resend);
    }
    go.onclick = function () {
      go.disabled = true; msg.textContent = "جاري التفعيل…";
      window.TWINS_REDEEM(user, box.querySelector(".rd-in").value).then(function (r) { msg.textContent = "✅ اتفعّلت عضوية PRO لمدة " + r.days + " يوم."; setTimeout(done, 900); })
        .catch(function (e) { msg.textContent = "❌ " + (e.message || "تعذّر التفعيل."); go.disabled = false; });
    };
  };

  document.addEventListener("click", function (e) {
    var im = e.target.closest && e.target.closest(".msg-img"); if (!im) return;
    var o = document.createElement("div"); o.className = "lightbox"; o.innerHTML = '<img alt="">'; o.firstChild.src = im.src;
    o.onclick = function () { o.remove(); }; document.body.appendChild(o);
  });
})();

/* ---- كروت وتفاصيل محتوى PRO (الكارت كله قابل للضغط) ---- */
(function () {
  "use strict";
  var REG = window.__proItems = [];
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  window.TWINS_FIXURL = function (u) {
    u = String(u || "").trim(); if (!u) return "";
    if (!/^[a-z][a-z0-9+.-]*:/i.test(u)) u = "https://" + u.replace(/^\/\//, "");
    return /^https?:\/\/[^\s"'<>]+$/i.test(u) ? u : "";
  };
  function img(i) { return i.image && /^(data:image\/(png|jpe?g|webp|gif);base64,|https:\/\/)/i.test(i.image) ? i.image : ""; }
  window.TWINS_PRO_CARD = function (i) {
    var k = REG.push(i) - 1, im = img(i);
    return '<div class="pro-item" role="button" tabindex="0" data-pro="' + k + '">' + (im ? '<img class="card-img" src="' + esc(im) + '" alt="" loading="lazy">' : '<div class="pro-ico">🔐</div>') +
      '<b>' + esc(i.title) + '</b>' + (i.notes ? '<small>' + esc(i.notes).slice(0, 90) + '</small>' : "") +
      '<span class="pro-open">' + (window.TWINS_FIXURL(i.url) ? "فتح / تحميل ←" : "عرض التفاصيل ←") + '</span></div>';
  };
  window.TWINS_PRO_ROW = function (i) {
    var k = REG.push(i) - 1, im = img(i);
    return '<div class="pro-row" role="button" tabindex="0" data-pro="' + k + '"><span class="pro-thumb">' + (im ? '<img src="' + esc(im) + '" alt="" loading="lazy">' : (window.TWINS_FIXURL(i.url) ? "⬇" : "🔑")) + '</span><span class="pro-row-main"><b>' + esc(i.title) + '</b>' + (i.notes ? '<small>' + esc(i.notes) + '</small>' : "") + '</span><span class="pro-go">' + (window.TWINS_FIXURL(i.url) ? "فتح" : "تفاصيل") + ' ←</span></div>';
  };
  function row(l, v) {
    return v ? '<div class="pm-row"><span>' + l + '</span><code data-v="' + esc(v) + '">••••••••</code><button type="button" class="text-btn" data-pm-show>إظهار</button><button type="button" class="text-btn" data-pm-copy>نسخ</button></div>' : "";
  }
  function openModal(i) {
    var u = window.TWINS_FIXURL(i.url), im = img(i), o = document.createElement("div");
    o.className = "pro-modal";
    o.innerHTML = '<div class="pm-box" role="dialog" aria-modal="true"><button type="button" class="pm-x" aria-label="إغلاق">✕</button>' + (im ? '<img class="pm-img" src="' + esc(im) + '" alt="">' : "") +
      '<h3>' + esc(i.title) + '</h3>' + (i.notes ? '<p class="pm-notes">' + esc(i.notes) + '</p>' : "") +
      (u ? '<a class="btn btn-primary" target="_blank" rel="noopener noreferrer" href="' + esc(u) + '">فتح / تحميل ↗</a>' : '<p class="pm-none">مفيش رابط تحميل لهذا العنصر. التفاصيل اللي تحت هي المتاحة.</p>') +
      row("اليوزر", i.username) + row("الباسورد", i.password) + '</div>';
    o.addEventListener("click", function (e) {
      var t = e.target;
      if (t === o || t.classList.contains("pm-x")) { o.remove(); return; }
      var c = t.parentNode && t.parentNode.querySelector && t.parentNode.querySelector("code");
      if (t.hasAttribute && t.hasAttribute("data-pm-show") && c) { var h = c.textContent.charAt(0) === "•"; c.textContent = h ? c.dataset.v : "••••••••"; t.textContent = h ? "إخفاء" : "إظهار"; }
      if (t.hasAttribute && t.hasAttribute("data-pm-copy") && c && navigator.clipboard) navigator.clipboard.writeText(c.dataset.v).then(function () { t.textContent = "تم ✓"; });
    });
    document.body.appendChild(o);
  }
  function go(e) {
    var c = e.target.closest && e.target.closest("[data-pro]"); if (!c) return;
    if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault(); var i = REG[+c.getAttribute("data-pro")]; if (i) openModal(i);
  }
  document.addEventListener("click", go); document.addEventListener("keydown", go);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") { var m = document.querySelector(".pro-modal"); if (m) m.remove(); } });
})();
