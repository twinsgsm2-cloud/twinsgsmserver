/* TWINS GSM — وجهات النشر (مكان ظهور المحتوى)
   بتستخدمها صفحات الموقع ولوحة التحكم عشان نفس العنصر يظهر في أكتر من مكان. */
window.TWINS_PLACE = (function () {
  "use strict";

  var MAP = {
    home: { label: "الرئيسية", short: "الرئيسية", icon: "🏠" },
    server: { label: "السيرفر", short: "السيرفر", icon: "🖥" },
    pro: { label: "PRO", short: "PRO", icon: "👑" },
    tools: { label: "الأدوات", short: "الأدوات", icon: "⬇" }
  };
  var ORDER = ["home", "server", "pro", "tools"];

  function list(item) {
    var p = item && item.place;
    if (!p) return [];
    if (typeof p === "string") p = p.split(",");
    if (!Array.isArray(p)) return [];
    return p.map(function (x) { return String(x || "").trim(); }).filter(function (x) { return !!MAP[x]; });
  }

  // لو مفيش مكان محدد (عناصر قديمة) → بتظهر في مكانها الطبيعي
  function has(item, dest) {
    var p = list(item);
    return !p.length || p.indexOf(dest) > -1;
  }

  // للنسخ بين الأقسام: لازم المستخدم يختار المكان صراحةً
  function explicit(item, dest) {
    return list(item).indexOf(dest) > -1;
  }

  function badges(item) {
    var p = list(item);
    if (!p.length) return "";
    return p.map(function (k) {
      var m = MAP[k];
      return '<span class="place-badge place-' + k + '" title="ظاهر في ' + m.label + '">' + m.icon + " " + m.short + "</span>";
    }).join("");
  }

  function labels(item) {
    return list(item).map(function (k) { return MAP[k].label; }).join(" · ");
  }

  return { MAP: MAP, ORDER: ORDER, list: list, has: has, explicit: explicit, badges: badges, labels: labels };
})();
