/* TWINS GSM — مراقبة عضوية PRO لحظياً
   - بيتابع مستند العضوية مباشرة (أي تعديل من الأدمن بيوصل فوراً)
   - بيقفل PRO في نفس اللحظة اللي الصلاحية بتخلص فيها حتى لو الصفحة مفتوحة
   - بيظهر رسالة "عضويتك انتهت — جدّد عشان تفتح من جديد" مرة واحدة لكل انتهاء
   الحماية الحقيقية لسه في firestore.rules (expiresAt > request.time) */
(function () {
  "use strict";
  var MAX_T = 2147483000, unsub = null, timer = null, last = null, cur = null, curUser = null;

  function toDate(t) { return t && t.toDate ? t.toDate() : (t ? new Date(t) : null); }
  function fd(d) { return d.toLocaleDateString("ar-EG", { year: "numeric", month: "long", day: "numeric" }); }
  function wa() { var a = document.querySelector('a[href*="wa.me"]'); return a ? a.href : "index.html#contact"; }

  function stateOf(d) {
    if (!d || d.level !== "pro") return "none";
    var e = toDate(d.expiresAt);
    if (!e) return "none";
    if (e <= new Date()) return "expired";
    if (d.active !== true) return "paused";
    return "active";
  }

  function emit(s, d) {
    window.TWINS_PRO_STATE = { state: s, data: d };
    try { document.dispatchEvent(new CustomEvent("twins:pro-change", { detail: { state: s, data: d } })); } catch (e) {}
  }

  function css() {
    if (document.getElementById("proExpCss")) return;
    var st = document.createElement("style"); st.id = "proExpCss";
    st.textContent =
      ".pxp-bg{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(0,0,0,.6);backdrop-filter:blur(4px);animation:pxpIn .2s ease}" +
      ".pxp{max-width:420px;width:100%;padding:28px 22px 22px;border-radius:20px;text-align:center;background:var(--surface,#16161a);color:var(--text,#fff);border:1px solid rgba(255,90,90,.35);box-shadow:0 20px 60px rgba(0,0,0,.45);font-family:Cairo,sans-serif}" +
      ".pxp>span{display:block;font-size:44px;line-height:1}.pxp h3{margin:10px 0 6px;font-size:21px}.pxp p{margin:0 0 18px;color:var(--muted,#aaa);font-size:15px;line-height:1.7}" +
      ".pxp-act{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}.pxp-x{margin-top:12px;background:none;border:0;color:var(--muted,#aaa);cursor:pointer;font:600 13px Cairo,sans-serif}" +
      "@keyframes pxpIn{from{opacity:0}to{opacity:1}}";
    document.head.appendChild(st);
  }

  function popup(user, d) {
    var exp = toDate(d.expiresAt); if (!exp) return;
    var key = "twinsProExpSeen:" + user.uid + ":" + exp.getTime();
    try { if (localStorage.getItem(key)) return; localStorage.setItem(key, "1"); } catch (e) {}
    if (document.querySelector(".pxp-bg")) return;
    css();
    var onAcc = /account\.html/.test(location.pathname) || !!document.getElementById("proCard");
    var bg = document.createElement("div"); bg.className = "pxp-bg"; bg.setAttribute("role", "dialog"); bg.setAttribute("aria-modal", "true");
    bg.innerHTML = '<div class="pxp"><span>⛔</span><h3>عضويتك PRO انتهت</h3>' +
      '<p>انتهت صلاحية عضويتك بتاريخ ' + fd(exp) + '، واتقفل الوصول لمحتوى PRO.<br>لازم تجدّد العضوية عشان تفتحه من جديد.</p>' +
      '<div class="pxp-act"><a class="btn btn-primary" id="pxpRenew" href="account.html#pro">جدّد العضوية</a>' +
      '<a class="btn btn-ghost" href="' + wa() + '" target="_blank" rel="noopener">كلّمنا واتساب</a></div>' +
      '<button type="button" class="pxp-x" id="pxpClose">إغلاق</button></div>';
    document.body.appendChild(bg);
    function close() { bg.remove(); }
    bg.addEventListener("click", function (e) { if (e.target === bg) close(); });
    bg.querySelector("#pxpClose").onclick = close;
    if (onAcc) bg.querySelector("#pxpRenew").onclick = function (e) { e.preventDefault(); close(); location.hash = "pro"; };
  }

  function evaluate() {
    clearTimeout(timer);
    if (!curUser) return;
    var s = stateOf(cur);
    if (last !== null && s !== last) emit(s, cur); else window.TWINS_PRO_STATE = { state: s, data: cur };
    if (s === "expired" && (last === null || last !== "expired")) popup(curUser, cur);
    last = s;
    if (s === "active") {
      var ms = toDate(cur.expiresAt) - Date.now() + 500;
      timer = setTimeout(evaluate, Math.min(Math.max(ms, 0), MAX_T));
    }
  }

  function start(user) {
    if (unsub) { unsub(); unsub = null; }
    clearTimeout(timer); last = null; cur = null; curUser = user;
    if (!user) return;
    var db = firebase.firestore();
    db.collection("admins").doc((user.email || "").toLowerCase()).get().then(function () { return true; }, function () { return false; })
      .then(function (isAdm) {
        if (isAdm || curUser !== user) return;
        unsub = db.collection("memberships").doc(user.uid).onSnapshot(function (m) {
          cur = m.exists ? m.data() : null; evaluate();
        }, function () {});
      });
  }

  document.addEventListener("visibilitychange", function () { if (!document.hidden) evaluate(); });
  window.addEventListener("focus", evaluate);

  function boot() {
    if (window.firebase && firebase.apps && firebase.apps.length && firebase.auth) firebase.auth().onAuthStateChanged(start);
    else setTimeout(boot, 700);
  }
  boot();
})();
