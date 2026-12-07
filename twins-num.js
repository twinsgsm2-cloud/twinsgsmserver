/* ============================================================
   TWINS GSM — دعم الأرقام العربية (٠١٢٣٤٥٦٧٨٩) في حقول الأرقام
   ملف مستقل: بيتحمّل قبل باقي سكربتات لوحة التحكم.
   الفايدة: تكتب السعر «٣٠٠» أو «300» — الاتنين بيتحولوا لرقم صحيح
   وبيتحفظوا في قاعدة البيانات كرقم، فالسعر يظهر على الموقع عادي.
   ============================================================ */
(function () {
  var AR = "٠١٢٣٤٥٦٧٨٩";   /* عربي-هندي  U+0660..U+0669 */
  var FA = "۰۱۲۳۴۵۶۷۸۹";   /* فارسي       U+06F0..U+06F9 */

  /* بيحوّل أي إدخال لأرقام إنجليزي + فاصلة عشرية واحدة */
  function toLatin(v) {
    return String(v == null ? "" : v)
      .replace(/[٠-٩]/g, function (d) { return String(AR.indexOf(d)); })
      .replace(/[۰-۹]/g, function (d) { return String(FA.indexOf(d)); })
      .replace(/[٫،]/g, ".")          /* فاصلة عشرية عربية / فاصلة عادية */
      .replace(/[٬\u066C\u00A0\s']/g, "") /* فاصلة آلاف + مسافات */
      .replace(/[^0-9.]/g, "");
  }

  /* رقم آمن: بيرجع 0 بدل NaN */
  function parse(v) {
    var n = Number(toLatin(v));
    return isFinite(n) ? n : 0;
  }

  /* تنظيف الحقل نفسه وقت الكتابة (مع الحفاظ على مكان المؤشر) */
  function clean(el) {
    var before = el.value;
    if (!before) return;
    var caret = el.selectionStart;
    var after = toLatin(before);
    var dot = after.indexOf(".");
    if (dot > -1) after = after.slice(0, dot + 1) + after.slice(dot + 1).replace(/\./g, "");
    if (after === before) return;
    var moved = before.length - after.length;
    el.value = after;
    var pos = caret == null ? after.length : Math.max(0, caret - moved);
    try { el.setSelectionRange(pos, pos); } catch (e) {}
  }

  /* أي حقل عليه data-num بيتنضف تلقائياً — حتى الحقول المضافة بعد التحميل */
  document.addEventListener("input", function (e) {
    var el = e.target;
    if (el && el.tagName === "INPUT" && el.hasAttribute("data-num")) clean(el);
  }, true);

  document.addEventListener("blur", function (e) {
    var el = e.target;
    if (el && el.tagName === "INPUT" && el.hasAttribute("data-num")) clean(el);
  }, true);

  window.TWINS_NUM = { toLatin: toLatin, parse: parse, clean: clean };
})();
