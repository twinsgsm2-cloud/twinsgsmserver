/* TWINS GSM — شريط روابط موحّد يربط كل صفحات الموقع ببعض */
(function () {
  "use strict";
  if (document.querySelector(".tw-hub")) return;

  var LINKS = [
    { href: "index.html", key: "home", icon: "🏠", label: "الرئيسية" },
    { href: "server.html", key: "server", icon: "🖥", label: "السيرفر" },
    { href: "index.html#work", key: "work", icon: "🖼", label: "أعمالنا" },
    { href: "index.html#tools", key: "tools", icon: "⬇", label: "الأدوات" },
    { href: "index.html#tools", key: "pro", icon: "👑", label: "PRO", openTab: "pro" },
    { href: "account.html", key: "account", icon: "👤", label: "حسابي" },
    { href: "admin.html", key: "admin", icon: "🔑", label: "لوحة التحكم", owner: true }
  ];

  var file = (location.pathname.split("/").pop() || "index.html").toLowerCase();
  if (!file || file === "") file = "index.html";
  var isIndex = file.indexOf("index") === 0;
  LINKS.forEach(function (l) {
    if (isIndex) {
      if (l.key === "work") l.href = "#work";
      else if (l.key === "tools" || l.key === "pro") l.href = "#tools";
    } else if (l.openTab === "pro") l.href = "index.html?pro#tools";
  });
  var active = file.indexOf("server") === 0 ? "server" :
    (file.indexOf("account") === 0 ? "account" :
      (file.indexOf("admin") === 0 || file.indexOf("control") === 0 ? "admin" : "home"));

  var nav = document.createElement("nav");
  nav.className = "tw-hub";
  nav.setAttribute("aria-label", "كل أقسام الموقع");
  nav.innerHTML = '<div class="container tw-hub-inner">' +
    '<span class="tw-hub-label"><i aria-hidden="true"></i> كل حاجة في مكان واحد</span>' +
    LINKS.map(function (l) {
      var on = l.key === active || (active === "home" && l.key === "home");
      return '<a href="' + l.href + '" class="tw-hub-link' + (on ? " on" : "") + (l.owner ? " tw-hub-owner" : "") + '"' +
        (l.openTab ? ' data-open-tab="' + l.openTab + '"' : "") + '>' +
        '<span aria-hidden="true">' + l.icon + "</span>" + l.label + "</a>";
    }).join("") + "</div>";

  var header = document.querySelector("header.site-header, header");
  if (/^account/.test(file) || !header || !header.parentNode) document.body.insertBefore(nav, document.body.firstChild);
  else header.insertAdjacentElement("afterend", nav);
})();
