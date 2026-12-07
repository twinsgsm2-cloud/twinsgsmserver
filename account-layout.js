/* TWINS GSM — تنظيم صفحة الحساب في تبويبات بسيطة (كمبيوتر + موبايل) */
(function () {
  "use strict";
  var grid = document.querySelector(".account-grid"); if (!grid) return;
  function byH2(t) { var h = Array.prototype.filter.call(grid.querySelectorAll("h2"), function (x) { return x.textContent.trim().indexOf(t) === 0; })[0]; return h ? h.closest("section") : null; }
  var prof = grid.querySelector(".profile-card"), sum = byH2("ملخص");
  var P = { requests: [byH2("طلب صيانة جديد"), document.getElementById("reqCard")], pro: [document.getElementById("proCard")], tools: [byH2("أسعار"), byH2("الأدوات المتاحة"), byH2("تاريخ التحميلات")], review: [document.getElementById("cmtCard")] };
  var TABS = [["requests", "📋", "طلباتي"], ["pro", "👑", "PRO"], ["tools", "⬇", "الأدوات"], ["review", "💬", "رأيك"]];
  var shell = document.createElement("div"); shell.className = "acc-shell";
  var top = document.createElement("div"); top.className = "acc-top"; if (prof) top.appendChild(prof); if (sum) top.appendChild(sum);
  var nav = document.createElement("div"); nav.className = "acc-tabs"; nav.setAttribute("role", "tablist");
  var panes = document.createElement("div"); panes.className = "acc-panes";
  TABS.forEach(function (t) {
    var b = document.createElement("button"); b.type = "button"; b.setAttribute("role", "tab"); b.dataset.tab = t[0]; b.className = t[0] === "pro" ? "is-pro" : ""; b.innerHTML = '<i>' + t[1] + '</i><span>' + t[2] + '</span>'; nav.appendChild(b);
    var p = document.createElement("div"); p.className = "acc-pane"; p.id = "pane-" + t[0]; p.hidden = true;
    P[t[0]].forEach(function (s) { if (s) p.appendChild(s); }); panes.appendChild(p);
  });
  shell.appendChild(top); shell.appendChild(nav); shell.appendChild(panes); grid.replaceWith(shell);
  function show(id) {
    if (!P[id]) id = "requests";
    nav.querySelectorAll("button").forEach(function (b) { var on = b.dataset.tab === id; b.classList.toggle("active", on); b.setAttribute("aria-selected", on); });
    panes.querySelectorAll(".acc-pane").forEach(function (p) { p.hidden = p.id !== "pane-" + id; });
    if (location.hash !== "#" + id) history.replaceState(null, "", "#" + id);
  }
  nav.addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) show(b.dataset.tab); });
  show((location.hash || "").slice(1) || "requests");
})();
