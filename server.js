/* ============================================================
   TWINS GSM — صفحة اشتراك السيرفر
   البيانات بتيجي من Firestore (بتتعدّل من لوحة التحكم)،
   ولو مفيش اتصال بتظهر القيم الاحتياطية من server-data.js.
   للمعاينة بأمثلة تجريبية افتح الصفحة بـ  server.html?demo
   ============================================================ */
(function () {
  "use strict";

  var DEF = window.TWINS_SERVER_DEFAULTS || { settings: {}, plans: [], tools: [], results: [], faqs: [] };
  var TS = window.TWINS_SECURE || { safeLink: function (u) { return u || "#"; } };
  var DEMO = /[?&]demo\b/.test(location.search);
  var CAT = { frp: "FRP", unlock: "فك حماية", flash: "فلاشة وسوفت وير", network: "شبكة وإشارة", other: "أخرى" };
  var PAGE = 9;

  var S = { settings: {}, plans: [], tools: [], results: [], faqs: [], cur: "USD", cat: "all", q: "", shown: PAGE, wa: "", list: [], idx: -1, opener: null };

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  /* ---------- أدوات DOM آمنة (من غير innerHTML) ---------- */
  function h(tag, attrs, kids) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === "class") e.className = v;
      else if (k === "text") e.textContent = v;
      else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? "" : v);
    });
    (kids || []).forEach(function (c) {
      if (c == null || c === false) return;
      e.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    });
    return e;
  }
  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }

  function safeImg(u, trusted) {
    u = String(u == null ? "" : u).trim();
    if (!u || u === "#") return "";
    if (trusted && /^data:image\/svg\+xml/.test(u)) return u;
    if (/^https:\/\/[^\s"'<>]+$/i.test(u)) return u;
    if (/^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+\/=]+$/.test(u)) return u;
    if (/^[A-Za-z0-9_\-.\/]+$/.test(u) && u.indexOf("..") === -1) return u;
    return "";
  }
  function num(v) {
    var s = String(v == null ? "" : v)
      .replace(/[٠-٩]/g, function (d) { return String("٠١٢٣٤٥٦٧٨٩".indexOf(d)); })
      .replace(/[۰-۹]/g, function (d) { return String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)); })
      .replace(/[٫،]/g, ".");
    var n = Number(s);
    return isFinite(n) ? n : 0;
  }
  function byOrder(a, b) { return num(a.order) - num(b.order); }

  /* ---------- واتساب ---------- */
  function waNumber(url) { var m = String(url || "").match(/wa\.me\/(\d{6,15})/); return m ? m[1] : ""; }
  function waLink(text) { return S.wa ? "https://wa.me/" + S.wa + (text ? "?text=" + encodeURIComponent(text) : "") : "#"; }

  /* ---------- الأسعار ---------- */
  function priceOf(p, cur) {
    var price = num(p.price), rate = num(S.settings.rate), base = (p.currency === "EGP") ? "EGP" : "USD";
    if (price <= 0) return null;
    if (cur === base) return price;
    if (rate <= 0) return null;
    return base === "USD" ? price * rate : price / rate;
  }
  function fmt(v, cur) {
    var n = cur === "EGP" ? Math.round(v) : (Math.round(v * 100) / 100);
    var t = n.toLocaleString("en-US", { maximumFractionDigits: 2 });
    return cur === "EGP" ? t + " ج.م" : "$" + t;
  }
  function planCur(p) { return S.cur === "EGP" && num(S.settings.rate) > 0 ? "EGP" : (S.cur === "USD" ? "USD" : "USD"); }

  /* ---------- الهيرو ---------- */
  function renderHero() {
    var st = S.settings;
    $("#heroTitle").textContent = st.heroTitle || "سيرفر TWINS GSM";
    $("#heroSub").textContent = st.heroSub || "";
    // عدد الأدوات بيتكتب يدوياً من لوحة التحكم — مش بيتحسب من عدد الأدوات المرفوعة
    var tc = st.toolsCount;
    $("#stTools").textContent = (tc === undefined || tc === null || tc === "") ? 0 : num(tc);
    $("#stResults").textContent = S.results.length;
    $("#stPlans").textContent = S.plans.length;
    var upd = st.pricesUpdated ? new Date(st.pricesUpdated) : null;
    var txt = upd && !isNaN(upd) ? "آخر تحديث للأسعار: " + upd.toLocaleDateString("ar-EG", { day: "numeric", month: "long", year: "numeric" }) : "";
    $("#stUpdated").textContent = txt;
    $("#plansUpdated").textContent = txt;
    $("#notice").textContent = st.notice || "";
    var panel = $(".sv-panel"), figOld = $(".sv-hero-img");
    if (figOld) figOld.remove();
    var hi = safeImg(st.heroImage);
    if (hi && panel) panel.insertBefore(h("figure", { class: "sv-hero-img" }, [h("img", { src: hi, alt: st.heroTitle || "TWINS GSM", loading: "eager" })]), panel.firstChild);
    document.title = (st.heroTitle || "اشتراك السيرفر") + " | TWINS GSM";
  }

  /* ---------- الباقات ---------- */
  function renderPlans() {
    var grid = clear($("#plansGrid"));
    var plans = S.plans;
    var anyPrice = plans.some(function (p) { return num(p.price) > 0; });
    var rate = num(S.settings.rate);
    $("#curToggle").hidden = !(rate > 0 && anyPrice);
    $$("#curToggle button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-cur") === S.cur); });

    if (!plans.length) { grid.appendChild(h("div", { class: "sv-empty", text: "الباقات هتظهر هنا قريباً." })); return; }

    // أقل سعر شهري لحساب نسبة التوفير
    // لو مفيش سعر دولار محدد: نعرض بعملة الباقات نفسها بدل ما السعر يختفي
    var cur = (rate > 0) ? S.cur : (plans.some(function (p) { return num(p.price) > 0 && p.currency === "EGP"; }) ? "EGP" : "USD");
    var monthly = plans.map(function (p) { var v = priceOf(p, cur); return v && num(p.months) > 0 ? v / num(p.months) : null; });
    var shortest = null;
    plans.forEach(function (p, i) { if (monthly[i] && (shortest === null || num(p.months) < num(plans[shortest].months))) shortest = i; });
    plans.forEach(function (p, i) {
      var v = priceOf(p, cur);
      var hot = !!p.featured;
      var badge = p.badge || (hot ? "الأكثر طلباً" : "");
      var saving = (shortest !== null && i !== shortest && monthly[i]) ? Math.round((1 - monthly[i] / monthly[shortest]) * 100) : 0;
      var perks = String(p.perks || "").split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean);
      var msg = "عايز أشترك في سيرفر TWINS GSM - باقة " + (p.name || "") + (v ? " - " + fmt(v, cur) : "");
      var color = /^#[0-9a-f]{6}$/i.test(p.color || "") ? p.color : "";
      var img = safeImg(p.image, p._demo);
      var bars = Math.min(4, i + 1);

      var card = h("article", { class: "sv-plan" + (hot ? " hot" : "") }, [
        h("div", { class: "sv-plan-media" + (img ? " has-img" : "") }, [
          img ? h("img", { src: img, alt: p.name || "", loading: "lazy" }) : h("span", { class: "sv-sim", "aria-hidden": "true" }),
          badge ? h("span", { class: "sv-badge", text: badge }) : null,
          num(p.months) > 0 ? h("span", { class: "sv-dur", text: p.months + " شهر" }) : null,
          h("span", { class: "sv-bars", "aria-hidden": "true" }, [1, 2, 3, 4].map(function (n) { return h("i", { class: n <= bars ? "on" : "" }); }))
        ]),
        h("div", { class: "sv-plan-body" }, [
          h("h3", { text: p.name || "باقة" }),
          p.desc ? h("p", { class: "sv-plan-desc", text: p.desc }) : null,
          v ? h("div", { class: "sv-price" }, [fmt(v, cur).replace(/\s?ج\.م$/, ""), h("small", { text: cur === "EGP" ? "ج.م" : "USD" })])
            : h("div", { class: "sv-price ask", text: "اسأل عن السعر" }),
          h("div", { class: "sv-permonth", text: (v && num(p.months) > 0) ? "يعادل " + fmt(v / num(p.months), cur) + " في الشهر" : "" }),
          saving > 0 ? h("span", { class: "sv-save", text: "وفّر " + saving + "%" }) : null,
          perks.length ? h("ul", { class: "sv-perks" }, perks.map(function (t) { return h("li", { text: t }); })) : null,
          h("a", { class: "btn " + (hot ? "btn-primary" : "btn-ghost"), href: waLink(msg), target: "_blank", rel: "noopener noreferrer", text: "اشترك الآن" })
        ])
      ]);
      if (color) {
        var n = parseInt(color.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, bl = n & 255;
        card.style.setProperty("--pc", color);
        card.style.setProperty("--pc-rgb", r + "," + g + "," + bl);
        card.style.setProperty("--pc-ink", (0.299 * r + 0.587 * g + 0.114 * bl) > 150 ? "#0b0b0c" : "#ffffff");
      }
      grid.appendChild(card);
    });
    renderCompare(cur);
  }

  function renderCompare(cur) {
    var wrap = $("#compareWrap"), t = clear($("#compareTable"));
    if (S.plans.length < 2) { wrap.hidden = true; return; }
    wrap.hidden = false;
    var perkSet = [];
    S.plans.forEach(function (p) {
      String(p.perks || "").split(/\n+/).forEach(function (x) { x = x.trim(); if (x && perkSet.indexOf(x) < 0) perkSet.push(x); });
    });
    var head = h("tr", null, [h("th", { text: "الميزة" })].concat(S.plans.map(function (p) { return h("th", { text: p.name || "" }); })));
    var body = h("tbody");
    function row(label, fn) { body.appendChild(h("tr", null, [h("td", { text: label })].concat(S.plans.map(function (p) { var c = fn(p); return typeof c === "string" ? h("td", { text: c }) : c; })))); }
    row("المدة", function (p) { return num(p.months) ? p.months + " شهر" : "—"; });
    row("السعر", function (p) { var v = priceOf(p, cur); return v ? fmt(v, cur) : "اسأل"; });
    row("سعر الشهر", function (p) { var v = priceOf(p, cur); return v && num(p.months) ? fmt(v / num(p.months), cur) : "—"; });
    perkSet.forEach(function (k) {
      row(k, function (p) {
        var has = String(p.perks || "").split(/\n+/).some(function (x) { return x.trim() === k; });
        return h("td", { class: has ? "sv-yes" : "sv-no", text: has ? "✓" : "—" });
      });
    });
    t.appendChild(h("thead", null, [head])); t.appendChild(body);
  }

  /* ---------- الفيديو ---------- */
  function renderVideo() {
    var id = String(S.settings.videoId || "").trim();
    var sec = $("#demo");
    if (!/^[\w-]{11}$/.test(id)) { sec.hidden = true; return; }
    sec.hidden = false;
    var box = clear($("#videoBox"));
    box.appendChild(h("img", { src: "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg", alt: "فيديو تجربة السيرفر", loading: "lazy" }));
    box.appendChild(h("button", { class: "sv-play", type: "button", "aria-label": "تشغيل الفيديو", text: "▶", onclick: function () {
      clear(box).appendChild(h("iframe", { src: "https://www.youtube-nocookie.com/embed/" + id + "?autoplay=1", title: "فيديو تجربة السيرفر", allow: "autoplay; encrypted-media; picture-in-picture", allowfullscreen: true, referrerpolicy: "strict-origin-when-cross-origin" }));
    } }));
  }

  /* ---------- الأدوات ---------- */
  function renderTools() {
    var grid = clear($("#toolsGrid"));
    if (!S.tools.length) { grid.appendChild(h("div", { class: "sv-empty", text: "قايمة الأدوات هتظهر هنا قريباً." })); return; }
    S.tools.forEach(function (t) {
      var img = safeImg(t.image), link = TS.safeLink(t.link);
      var ok = link && link !== "#";
      grid.appendChild(h("article", { class: "sv-tool" }, [
        h("div", { class: "sv-tool-img" }, [img ? h("img", { src: img, alt: t.name || "", loading: "lazy" }) : h("span", { text: String(t.name || "?").trim().charAt(0).toUpperCase() })]),
        t.tag ? h("span", { class: "sv-tag", text: t.tag }) : null,
        h("h3", { text: t.name || "أداة" }),
        t.desc ? h("p", { text: t.desc }) : h("p"),
        ok ? h("a", { class: "btn btn-ghost btn-sm", href: link, target: "_blank", rel: "noopener noreferrer", text: "تحميل" })
           : h("span", { class: "btn btn-ghost btn-sm", "aria-disabled": "true", style: "opacity:.5;cursor:default", text: "قريباً" })
      ]));
    });
  }

  /* ---------- شريط قبل / بعد ---------- */
  // النسبة بتتاخد اوتوماتيك من أبعاد الصورة نفسها (بدل نسبة 4/3 الثابتة)
  function autoRatio(box, imgs) {
    function set(img) {
      if (img.naturalWidth && img.naturalHeight) box.style.aspectRatio = img.naturalWidth + " / " + img.naturalHeight;
    }
    imgs.forEach(function (img) {
      if (!img) return;
      if (img.complete && img.naturalWidth) set(img);
      else img.addEventListener("load", function () { set(img); });
    });
  }
  function slider(r, big) {
    var b = safeImg(r.before, r._demo), a = safeImg(r.after, r._demo);
    if (!b && !a) {
      return h("div", { class: "ba single" }, [h("div", { class: "ph a", text: "DONE" })]);
    }
    if (!(b && a)) {
      var one = h("img", { src: a || b, alt: (r.device || "") + " - " + (r.service || ""), loading: "lazy" });
      var single = h("div", { class: "ba single" }, [one, h("span", { class: "ba-tag r", text: a ? "بعد" : "قبل" })]);
      autoRatio(single, [one]);
      return single;
    }
    var bi = h("img", { src: b, alt: "قبل: " + (r.device || ""), loading: "lazy" });
    var ai = h("img", { class: "top", src: a, alt: "بعد: " + (r.device || ""), loading: "lazy" });
    var box = h("div", { class: "ba" }, [
      bi, ai,
      h("span", { class: "ba-tag l", text: "بعد" }), h("span", { class: "ba-tag r", text: "قبل" }),
      h("span", { class: "ba-line" })
    ]);
    autoRatio(box, [ai]); // نعتمد نسبة صورة «بعد» عشان المقاس ما يتغيرش بين الصورتين
    var rng = h("input", { type: "range", min: "0", max: "100", value: "50", "aria-label": "قارن بين قبل وبعد" });
    rng.addEventListener("input", function () { box.style.setProperty("--pos", rng.value + "%"); });
    box.appendChild(rng);
    return box;
  }

  /* ---------- العمليات ---------- */
  function filtered() {
    var q = S.q.trim().toLowerCase();
    return S.results.filter(function (r) {
      if (S.cat !== "all" && (r.category || "other") !== S.cat) return false;
      if (!q) return true;
      return [r.device, r.service, r.tool, r.subscriber].join(" ").toLowerCase().indexOf(q) > -1;
    });
  }
  function renderChips() {
    var chips = clear($("#resChips")), counts = {};
    S.results.forEach(function (r) { var c = r.category || "other"; counts[c] = (counts[c] || 0) + 1; });
    var cats = Object.keys(CAT).filter(function (k) { return counts[k]; });
    if (cats.length < 2) { S.cat = "all"; return; }
    function chip(key, label, n) {
      return h("button", { type: "button", class: "sv-chip" + (S.cat === key ? " on" : ""), "aria-pressed": String(S.cat === key), onclick: function () { S.cat = key; S.shown = PAGE; renderChips(); renderResults(); } }, [label, h("b", { text: String(n) })]);
    }
    chips.appendChild(chip("all", "الكل", S.results.length));
    cats.forEach(function (k) { chips.appendChild(chip(k, CAT[k], counts[k])); });
  }
  function shareLink(r) {
    var url = String(location.href).split("#")[0] + "#results";
    return "https://wa.me/?text=" + encodeURIComponent("شوف العملية دي على سيرفر TWINS GSM: " + (r.device || "") + (r.service ? " - " + r.service : "") + "\n" + url);
  }
  function renderResults() {
    var grid = clear($("#resGrid"));
    S.list = filtered();
    $("#resCount").textContent = S.results.length ? "عدد العمليات: " + S.list.length : "";
    if (!S.list.length) {
      grid.appendChild(h("div", { class: "sv-empty", text: S.results.length ? "مفيش نتايج مطابقة للبحث." : "هنضيف عمليات المشتركين هنا قريباً، ابقى تابعنا." }));
      $("#resMore").hidden = true; return;
    }
    S.list.slice(0, S.shown).forEach(function (r, i) {
      grid.appendChild(h("article", { class: "sv-res" }, [
        slider(r),
        h("div", { class: "sv-res-body" }, [
          (!r._demo || r.duration) ? h("div", { class: "sv-res-top" }, [!r._demo ? h("span", { class: "sv-verified", text: "✓ موثّقة" }) : null, r.duration ? h("span", { class: "sv-dur-chip", text: "⏱ " + r.duration }) : null]) : null,
          h("h3", { text: r.device || "جهاز" }),
          h("div", { class: "op", text: r.service || "" }),
          h("div", { class: "sv-meta" }, [r.tool ? h("span", { text: "الأداة: " + r.tool }) : null, r.subscriber ? h("span", { text: "المشترك: " + r.subscriber }) : null, r.date ? h("span", { text: r.date }) : null]),
          h("div", { class: "sv-res-actions" }, [
            h("button", { class: "sv-open", type: "button", text: "عرض التفاصيل", onclick: function (e) { openModal(i, e.currentTarget); } }),
            h("a", { class: "sv-share", href: shareLink(r), target: "_blank", rel: "noopener noreferrer", "aria-label": "شارك العملية على واتساب", title: "شارك على واتساب", text: "↗ شارك" })
          ])
        ])
      ]));
    });
    $("#resMore").hidden = S.list.length <= S.shown;
  }

  /* ---------- النافذة ---------- */
  function openModal(i, opener) {
    S.idx = i; if (opener) S.opener = opener;
    var r = S.list[i]; if (!r) return;
    var body = clear($("#mBody"));
    body.appendChild(slider(r, true));
    body.appendChild(h("div", { class: "sv-m-info" }, [
      h("h3", { id: "mTitle", text: (r.device || "جهاز") + (r.service ? " - " + r.service : "") }),
      h("div", { class: "sv-meta" }, [r.tool ? h("span", { text: "الأداة: " + r.tool }) : null, r.subscriber ? h("span", { text: "المشترك: " + r.subscriber }) : null, r.date ? h("span", { text: r.date }) : null, r.category ? h("span", { text: CAT[r.category] || "" }) : null]),
      r.note ? h("p", { text: r.note }) : null,
      h("a", { class: "btn btn-primary btn-sm", target: "_blank", rel: "noopener noreferrer", href: waLink("عايز أعمل نفس العملية دي: " + (r.device || "") + " - " + (r.service || "")), text: "عايز نفس الخدمة" }),
      h("a", { class: "btn btn-ghost btn-sm", target: "_blank", rel: "noopener noreferrer", href: shareLink(r), text: "↗ شارك على واتساب" })
    ]));
    $("#mPrev").disabled = i <= 0; $("#mNext").disabled = i >= Math.min(S.list.length, S.shown) - 1;
    $("#svModal").hidden = false; document.body.classList.add("sv-lock");
    $("#mClose").focus();
  }
  function closeModal() {
    $("#svModal").hidden = true; document.body.classList.remove("sv-lock");
    if (S.opener && S.opener.focus) S.opener.focus();
  }

  /* ---------- الأسئلة + بيانات جوجل ---------- */
  function renderFaq() {
    var box = clear($("#faqList"));
    S.faqs.forEach(function (f) { box.appendChild(h("details", null, [h("summary", { text: f.q || "" }), h("p", { text: f.a || "" })])); });
    if (!S.faqs.length) box.appendChild(h("div", { class: "sv-empty", text: "الأسئلة هتظهر هنا قريباً." }));
  }
  function renderSchema() {
    var old = $("#svSchema"); if (old) old.remove();
    var graph = [], usd = S.plans.map(function (p) { return priceOf(p, "USD"); }).filter(Boolean);
    if (usd.length) {
      graph.push({ "@type": "Product", name: S.settings.heroTitle || "اشتراك سيرفر TWINS GSM", description: S.settings.heroSub || "",
        offers: { "@type": "AggregateOffer", priceCurrency: "USD", lowPrice: Math.min.apply(null, usd), highPrice: Math.max.apply(null, usd), offerCount: usd.length } });
    }
    if (S.faqs.length) {
      graph.push({ "@type": "FAQPage", mainEntity: S.faqs.map(function (f) { return { "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } }; }) });
    }
    if (!graph.length) return;
    var s = document.createElement("script"); s.type = "application/ld+json"; s.id = "svSchema";
    s.textContent = JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c");
    document.head.appendChild(s);
  }

  function renderAll() {
    var wa = waLink("عايز أستفسر عن اشتراك سيرفر TWINS GSM");
    ["#headerWa", "#finalWa", "#floatWa"].forEach(function (id) { var a = $(id); if (a) { a.href = wa; } });
    $("#floatWa").hidden = !S.wa;
    renderHero(); renderPlans(); renderVideo(); renderTools(); renderChips(); renderResults(); renderFaq(); renderSchema();
  }

  /* ---------- تحميل البيانات ---------- */
  function demoData() {
    function svg(label, c1, c2, fg) { return "data:image/svg+xml;utf8," + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 300'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='" + c1 + "'/><stop offset='1' stop-color='" + c2 + "'/></linearGradient></defs><rect width='400' height='300' fill='url(#g)'/><rect x='140' y='40' width='120' height='220' rx='18' fill='none' stroke='" + fg + "' stroke-width='4' opacity='.7'/><text x='200' y='160' font-family='Arial' font-weight='700' font-size='26' fill='" + fg + "' text-anchor='middle'>" + label + "</text></svg>"); }
    var B = svg("LOCKED", "#2a1414", "#12090a", "#ff6b6b"), A = svg("DONE", "#0f2a22", "#08130f", "#38d39f");
    function R(device, service, tool, cat, who, date) { return { device: device, service: service, tool: tool, category: cat, subscriber: who, date: date, before: B, after: A, note: "عملية تجريبية للمعاينة فقط.", _demo: true }; }
    return {
      settings: { heroTitle: "سيرفر TWINS GSM", heroSub: "كل أدوات السوفت وير في اشتراك واحد، ودعم فني مباشر على واتساب.", rate: 50, toolsCount: 3, pricesUpdated: new Date().toISOString(), notice: DEF.settings.notice, videoId: "" },
      plans: [{ name: "3 شهور", months: 3, price: 20, currency: "USD", color: "#2f9bff", desc: "للتجربة والاستخدام الخفيف", perks: "كل أدوات السيرفر\nدعم فني على واتساب", _demo: true }, { name: "6 شهور", months: 6, price: 36, currency: "USD", featured: true, color: "#ff7a1a", desc: "الأنسب لمعظم الفنيين", perks: "كل أدوات السيرفر\nدعم فني على واتساب\nأولوية في الرد", _demo: true }, { name: "12 شهر", months: 12, price: 60, currency: "USD", color: "#a855f7", desc: "أوفر سعر للشهر", perks: "كل أدوات السيرفر\nدعم فني على واتساب\nأولوية في الرد\nتحديثات مبكرة", _demo: true }],
      tools: [{ name: "Tool A", tag: "FRP", desc: "وصف مختصر للأداة وطريقة التثبيت.", link: "https://example.com" }, { name: "Tool B", tag: "Flash", desc: "ثبّت الأداة المساعدة الأول.", link: "https://example.com" }, { name: "Tool C", tag: "Network", desc: "", link: "#" }],
      results: [R("Samsung A32", "FRP Bypass", "Tool A", "frp", "مشترك 1", "ديسمبر 2026"), R("Redmi Note 11", "فك حساب", "Tool B", "unlock", "مشترك 2", "ديسمبر 2026"), R("Honor X8b", "فلاشة سوفت وير", "Tool B", "flash", "مشترك 3", "نوفمبر 2026"), R("Infinix Hot 11", "FRP Reset", "Tool C", "frp", "مشترك 4", "نوفمبر 2026")],
      faqs: DEF.faqs
    };
  }

  function apply(data) {
    function vis(a) { return (a || []).filter(function (x) { return x.active !== false; }).sort(byOrder); }
    S.settings = data.settings || {}; S.plans = vis(data.plans); S.tools = vis(data.tools);
    S.results = vis(data.results); S.faqs = vis(data.faqs);
    S.wa = waNumber(S.waUrl);
    renderAll();
    try { window.TWINS_SV = S; document.dispatchEvent(new CustomEvent("twins:server-data")); } catch (e) {}
  }

  function load() {
    var contact = (window.TWINS_DATA && window.TWINS_DATA.contact) || {};
    S.waUrl = contact.whatsapp || "";
    if (DEMO) { apply(demoData()); return; }
    apply({ settings: DEF.settings, plans: DEF.plans, tools: DEF.tools, results: DEF.results, faqs: DEF.faqs }); // عرض فوري بالقيم الاحتياطية
    try {
      var cfg = window.TWINS_FIREBASE_CONFIG;
      if (!window.firebase || !cfg) return;
      var app = firebase.apps.length ? firebase.app() : firebase.initializeApp(cfg);
      var db = firebase.firestore(app);
      var get = function (c) { return db.collection(c).get().then(function (s) { return s.docs.map(function (d) { var x = d.data() || {}; x._id = d.id; return x; }); }); };
      var timeout = new Promise(function (_, rej) { setTimeout(function () { rej(new Error("timeout")); }, 8000); });
      Promise.race([Promise.all([db.doc("site/server").get(), db.doc("site/contact").get(), get("serverPlans"), get("serverTools"), get("serverResults"), get("serverFaqs")]), timeout]).then(function (r) {
        var st = r[0].exists ? r[0].data() : {};
        var ct = r[1].exists ? r[1].data() : {};
        if (ct.whatsapp) S.waUrl = ct.whatsapp;
        var anyData = r[2].length || r[3].length || r[4].length || r[5].length || r[0].exists;
        if (!anyData) return; // لسه مفيش بيانات: سيب الاحتياطي
        apply({
          settings: Object.assign({}, DEF.settings, st),
          plans: r[2].length ? r[2] : DEF.plans, tools: r[3], results: r[4],
          faqs: r[5].length ? r[5] : DEF.faqs
        });
      }).catch(function () { /* فضل على القيم الاحتياطية */ });
    } catch (e) { /* ignore */ }
  }

  /* ---------- أحداث ---------- */
  function bind() {
    $("#year").textContent = new Date().getFullYear();
    $$("#curToggle button").forEach(function (b) { b.addEventListener("click", function () { S.cur = b.getAttribute("data-cur"); renderPlans(); }); });
    var t; $("#resSearch").addEventListener("input", function (e) { clearTimeout(t); var v = e.target.value; t = setTimeout(function () { S.q = v; S.shown = PAGE; renderResults(); }, 180); });
    $("#resMore").addEventListener("click", function () { S.shown += PAGE; renderResults(); });
    $("#mClose").addEventListener("click", closeModal);
    $("#svModal").addEventListener("click", function (e) { if (e.target.id === "svModal") closeModal(); });
    $("#mPrev").addEventListener("click", function () { openModal(S.idx - 1); });
    $("#mNext").addEventListener("click", function () { openModal(S.idx + 1); });
    document.addEventListener("keydown", function (e) {
      if ($("#svModal").hidden) return;
      if (e.key === "Escape") closeModal();
      if (e.key === "ArrowRight" && S.idx > 0) openModal(S.idx - 1);
      if (e.key === "ArrowLeft" && S.idx < Math.min(S.list.length, S.shown) - 1) openModal(S.idx + 1);
    });
    var mt = $("#menuToggle");
    mt.addEventListener("click", function () { var o = document.body.classList.toggle("menu-open"); mt.setAttribute("aria-expanded", String(o)); });
    $$("#mainNav a").forEach(function (a) { a.addEventListener("click", function () { document.body.classList.remove("menu-open"); mt.setAttribute("aria-expanded", "false"); }); });
  }

  bind(); load();
})();
