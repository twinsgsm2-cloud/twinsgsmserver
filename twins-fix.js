/* TWINS GSM — تصحيح الإملاء تلقائياً + أرقام التواصل تفتح واتساب برسالة جاهزة */
(function () {
  "use strict";

  /* ---------- 1) تصحيح الأخطاء الإملائية (حتى لو جاية من لوحة التحكم/Firestore) ---------- */
  var FIXES = [
    [/ابعثلنا/g, "ابعتلنا"], [/ابعثلي/g, "ابعتلي"], [/ابعثلك/g, "ابعتلك"],
    [/واصلاح/g, "وإصلاح"], [/عرايز/g, "عايز"], [/أحلا تيم/g, "أحلى تيم"]
  ];
  function fix(s) {
    if (!s) return s;
    for (var i = 0; i < FIXES.length; i++) s = s.replace(FIXES[i][0], FIXES[i][1]);
    return s;
  }
  function fixTree(root) {
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) {
      var p = n.parentNode && n.parentNode.nodeName;
      if (p === "SCRIPT" || p === "STYLE") continue;
      var f = fix(n.nodeValue);
      if (f !== n.nodeValue) n.nodeValue = f;
    }
    if (root.querySelectorAll) {
      root.querySelectorAll("a[href*='wa.me']").forEach(function (a) {
        var h = a.getAttribute("href"), q = h.indexOf("text=");
        if (q < 0) return;
        try {
          var t = decodeURIComponent(h.slice(q + 5)), ft = fix(t);
          if (ft !== t) a.setAttribute("href", h.slice(0, q + 5) + encodeURIComponent(ft));
        } catch (e) {}
      });
      root.querySelectorAll("[placeholder]").forEach(function (el) {
        var v = el.getAttribute("placeholder"), f = fix(v);
        if (f !== v) el.setAttribute("placeholder", f);
      });
    }
  }

  /* ---------- 2) أرقام التواصل → واتساب برسالة منسّقة ---------- */
  var MESSAGE = [
    "السلام عليكم TWINS GSM 👋",
    "محتاج مساعدة في جهازي:",
    "",
    "📱 نوع الجهاز: ",
    "⚠️ المشكلة: ",
    "",
    "ياريت تردوا عليّا في أقرب وقت. شكراً 🙏"
  ].join("\n");

  function toWaNumber(txt) {
    var d = String(txt || "").replace(/[٠-٩]/g, function (c) { return "٠١٢٣٤٥٦٧٨٩".indexOf(c); }).replace(/\D/g, "");
    if (d.indexOf("00") === 0) d = d.slice(2);
    if (d.charAt(0) === "0") d = "20" + d.slice(1);
    return d.length >= 10 ? d : "";
  }

  function linkPhone(b) {
    var num = toWaNumber(b.textContent);
    if (!num) return;
    var href = "https://wa.me/" + num + "?text=" + encodeURIComponent(MESSAGE);
    var a = b.firstElementChild;
    if (a && a.tagName === "A" && a.getAttribute("href") === href) return;
    var label = b.textContent.trim();
    b.textContent = "";
    a = document.createElement("a");
    a.href = href; a.target = "_blank"; a.rel = "noopener noreferrer";
    a.textContent = label; a.title = "كلمنا على واتساب";
    a.setAttribute("data-analytics", "whatsapp");
    a.style.cssText = "color:inherit;text-decoration:none;cursor:pointer;direction:ltr;unicode-bidi:plaintext";
    b.appendChild(a);
  }

  function run() {
    document.querySelectorAll("#contactPhone, #contactPhone2").forEach(linkPhone);
    fixTree(document.body);
  }

  var timer = null;
  function later() { clearTimeout(timer); timer = setTimeout(run, 150); }

  run();
  new MutationObserver(later).observe(document.body, { childList: true, subtree: true, characterData: true });
})();
