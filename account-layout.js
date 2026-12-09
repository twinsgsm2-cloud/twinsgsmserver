/* TWINS GSM — صفحة الحساب: شريط جانبي على الكمبيوتر + شريط سفلي على الموبايل */
(function () {
  "use strict";
  var grid = document.querySelector(".account-grid"); if (!grid) return;
  var doc = document;
  function byH2(t) { var h = Array.prototype.filter.call(grid.querySelectorAll("h2"), function (x) { return x.textContent.trim().indexOf(t) === 0; })[0]; return h ? h.closest("section") : null; }
  function el(tag, cls, html) { var e = doc.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  var prof = grid.querySelector(".profile-card"), sum = byH2("ملخص");
  var reqNew = byH2("طلب صيانة جديد"), reqCard = doc.getElementById("reqCard"), cmt = doc.getElementById("cmtCard"), pro = doc.getElementById("proCard");
  var prices = byH2("أسعار"), tools = byH2("الأدوات المتاحة"), dls = byH2("تاريخ التحميلات");

  var TABS = [
    { id: "home", ico: "🏠", label: "الرئيسية" },
    { id: "requests", ico: "📋", label: "طلباتي" },
    { id: "pro", ico: "👑", label: "PRO", cls: "is-pro" },
    { id: "tools", ico: "⬇", label: "الأدوات" },
    { id: "settings", ico: "⚙", label: "الإعدادات" }
  ];
  var PANES = {
    home: [null, sum, cmt], requests: [reqNew, reqCard], pro: [pro], tools: [tools, prices, dls], settings: []
  };

  // تعديل بسيط في عناوين الكروت
  if (tools) { var th = tools.querySelector("h2"); if (th) th.textContent = "الأدوات المتاحة للتحميل"; }

  var shell = el("div", "acc2");
  var side = el("aside", "acc2-side");
  if (prof) side.appendChild(prof);
  var nav = el("nav", "acc2-nav"); nav.setAttribute("role", "tablist"); nav.setAttribute("aria-label", "أقسام الحساب");
  var main = el("div", "acc2-main");

  TABS.forEach(function (t) {
    var b = el("button", t.cls || "", '<i aria-hidden="true">' + t.ico + '</i><span>' + t.label + '</span>');
    b.type = "button"; b.setAttribute("role", "tab"); b.dataset.tab = t.id; nav.appendChild(b);
    var p = el("div", "acc2-pane"); p.id = "pane-" + t.id; p.hidden = true; p.setAttribute("role", "tabpanel");
    if (t.id === "home") {
      p.appendChild(el("section", "account-card acc2-quick",
        '<h2>اختصارات سريعة</h2><div class="acc2-tiles">' +
        '<button type="button" data-go="requests"><i>🛠</i><b>طلب صيانة</b><small>ابعت جهازك وتابع الحالة</small></button>' +
        '<button type="button" data-go="tools"><i>⬇</i><b>الأدوات</b><small>تحميل وأسعار الخدمات</small></button>' +
        '<button type="button" data-go="pro"><i>👑</i><b>PRO</b><small>محتوى حصري للأعضاء</small></button>' +
        '<a href="server.html"><i>🖥</i><b>السيرفر</b><small>باقات وأدوات السيرفر</small></a></div>'));
    }
    PANES[t.id].forEach(function (s) { if (s) p.appendChild(s); });
    main.appendChild(p);
  });
  side.appendChild(nav);
  shell.appendChild(side); shell.appendChild(main);
  grid.replaceWith(shell);

  function show(id, keepHash) {
    if (!PANES[id]) id = "home";
    nav.querySelectorAll("button").forEach(function (b) { var on = b.dataset.tab === id; b.classList.toggle("active", on); b.setAttribute("aria-selected", on); });
    main.querySelectorAll(".acc2-pane").forEach(function (p) { p.hidden = p.id !== "pane-" + id; });
    doc.body.setAttribute("data-acc-tab", id);
    if (!keepHash && location.hash !== "#" + id) { try { history.replaceState(null, "", "#" + id); } catch (e) {} }
    if (!keepHash) window.scrollTo({ top: 0, behavior: "smooth" });
  }
  nav.addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) show(b.dataset.tab); });
  shell.addEventListener("click", function (e) { var g = e.target.closest("[data-go]"); if (g) show(g.getAttribute("data-go")); });
  window.addEventListener("hashchange", function () { show((location.hash || "").slice(1), true); });
  window.TWINS_ACC_SHOW = show;
  var saved = ""; try { saved = localStorage.getItem("twins-acc-tab") || ""; } catch (e) {}
  show((location.hash || "").slice(1) || saved || "home", true);
})();
