/* ============================================================
   TWINS GSM SERVER — تطبيق العملاء والإدارة
   بيقرأ ويكتب في نفس مجموعات الموقع: users / memberships / admins /
   tools / serverPlans / site. مفيش أي داتا موازية.
   ============================================================ */
(function () {
  'use strict';

  var CFG = window.TWINS_FIREBASE_CONFIG || {};
  var HAS_CFG = !!(CFG.apiKey && CFG.projectId);
  var DEMO = new URLSearchParams(location.search).get('demo');
  var MOCK = !!DEMO || !HAS_CFG;
  var CONTACT = window.TWINS_CONTACT || {};
  var WA = 'https://wa.me/' + (CONTACT.whatsapp || '201212881889');
  var ROOTS = ['hondastore299@gmail.com', 'dev.asunlock@gmail.com', 'twinsgsm2@gmail.com'];
  var BUILD = window.TWINS_BUILD || {};
  var ADMIN_APP = !!BUILD.admin || new URLSearchParams(location.search).get('adminapp') === '1';

  var db = null, auth = null;
  var NOTIFS = [], READ_IDS = [], NOTIF_BLOCKED = false;
  var me = null, adminData = null;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var view = function (n) { document.body.dataset.view = n; window.scrollTo(0, 0); };

  /* ---------- dates ---------- */
  function toDate(v) {
    if (!v) return null;
    if (v instanceof Date) return v;
    if (typeof v.toDate === 'function') return v.toDate();
    if (typeof v === 'object' && typeof v.seconds === 'number') return new Date(v.seconds * 1000);
    if (typeof v === 'string' || typeof v === 'number') {
      var d = new Date(v);
      return isNaN(d.getTime()) ? null : d;
    }
    return null;
  }
  function fmt(d) {
    if (!d) return '—';
    var y = d.getFullYear(),
      m = String(d.getMonth() + 1).padStart(2, '0'),
      day = String(d.getDate()).padStart(2, '0');
    return day + '/' + m + '/' + y;
  }
  function daysLeft(d) { return d ? Math.round((d.getTime() - Date.now()) / 86400000) : 0; }

  /* ---------- membership state (نفس منطق pro-expiry.js) ---------- */
  function stateOf(m) {
    if (!m || m.level !== 'pro') return 'none';
    var exp = toDate(m.expiresAt);
    if (!exp) return 'none';
    if (exp <= new Date()) return 'expired';
    if (m.active !== true) return 'paused';
    return 'active';
  }

  /* ---------- firebase ---------- */
  function boot() {
    if (!HAS_CFG) return;
    firebase.initializeApp(CFG);
    db = firebase.firestore();
    auth = firebase.auth();
    auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(function () {});
  }

  function isRootEmail(email) { return ROOTS.indexOf((email || '').toLowerCase()) > -1; }

  function loadAdminFlag(user) {
    // باب الشركاء اتقفل: الأدمن = التلات إيميلات بس، ومجموعة admins مش بتدّي صلاحية
    return Promise.resolve(isRootEmail(user.email));
  }

  function denyAccess() {
    var btn = $('#loginBtn');
    if (btn) { btn.disabled = false; btn.textContent = 'دخول'; }
    var p = $('#pass');
    if (p) p.value = '';
    view('login');
    showError('الإيميل ده مش مسموح له يدخل تطبيق الإدارة. التطبيق مخصص لحسابات الإدارة بس.');
  }

  function loadTools() {
    return db.collection('tools').get().then(function (snap) {
      return snap.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); })
        .filter(function (t) { return t.active !== false; })
        .sort(function (a, b) { return (a.order || 999) - (b.order || 999); });
    }).catch(function () { return []; });
  }

  function loadPlans() {
    return db.collection('serverPlans').get().then(function (snap) {
      return snap.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); })
        .sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
    }).catch(function () { return []; });
  }

  function loadMe(user) {
    var uid = user.uid;
    return Promise.all([
      db.collection('users').doc(uid).get().catch(function () { return null; }),
      db.collection('memberships').doc(uid).get().catch(function () { return null; }),
      loadTools(),
      loadPlans()
    ]).then(function (r) {
      var uDoc = r[0] && r[0].exists ? r[0].data() : {};
      var mDoc = r[1] && r[1].exists ? r[1].data() : null;
      return {
        user: {
          uid: uid,
          name: uDoc.name || (user.email || '').split('@')[0],
          email: user.email || '',
          blocked: !!uDoc.blocked
        },
        membership: mDoc,
        tools: r[2],
        plans: r[3],
        readNotifs: uDoc.readNotifs || []
      };
    });
  }

  function loadAdmin() {
    return Promise.all([
      db.collection('users').get(),
      db.collection('memberships').get(),
      loadPlans(),
      loadTools()
    ]).then(function (r) {
      var members = {};
      r[1].docs.forEach(function (d) { members[d.id] = d.data(); });
      var customers = r[0].docs.map(function (d) {
        var u = d.data() || {};
        return {
          id: d.id,
          email: (u.email || '').toLowerCase(),
          name: u.name || (u.email || '').split('@')[0],
          phone: u.phone || '',
          blocked: !!u.blocked,
          deleted: !!u.deleted,
          membership: members[d.id] || null
        };
      }).filter(function (c) { return !isRootEmail(c.email); });
      customers.sort(function (a, b) {
        return (toDate(a.membership && a.membership.expiresAt) || 0) - (toDate(b.membership && b.membership.expiresAt) || 0);
      });
      return { customers: customers, plans: r[2], tools: r[3] };
    });
  }

  /* ---------- notifications ---------- */
  function loadNotifs(uid) {
    return Promise.all([
      db.collection('notifications').where('to', '==', 'all').limit(30).get().catch(function () { return null; }),
      db.collection('notifications').where('to', '==', uid).limit(30).get().catch(function () { return null; })
    ]).then(function (rs) {
      var out = [], blocked = false;
      rs.forEach(function (snap) {
        if (!snap) { blocked = true; return; }
        snap.docs.forEach(function (d) { out.push(Object.assign({ id: d.id }, d.data())); });
      });
      out.sort(function (a, b) {
        var x = toDate(a.createdAt), y = toDate(b.createdAt);
        return (y ? y.getTime() : 0) - (x ? x.getTime() : 0);
      });
      return { items: out.slice(0, 40), blocked: blocked };
    });
  }

  function localReads() {
    try { return JSON.parse(localStorage.getItem('twinsReadNotifs') || '[]'); } catch (e) { return []; }
  }
  function saveLocalReads(ids) {
    try { localStorage.setItem('twinsReadNotifs', JSON.stringify(ids.slice(-200))); } catch (e) {}
  }

  function isRead(id) {
    return READ_IDS.indexOf(id) > -1 || localReads().indexOf(id) > -1;
  }

  /* ---------- إشعارات الموبايل (Push) ---------- */
  function pushSupport() {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window)) return 'unsupported';
    if (!window.firebase || !firebase.messaging) return 'unsupported';
    var v = (window.TWINS_PUSH && TWINS_PUSH.vapidKey) || '';
    if (!v) return 'not-configured';
    return 'ok';
  }

  function enablePush(uid) {
    var s = pushSupport();
    if (s !== 'ok') return Promise.reject({ code: 'push/' + s });
    return Notification.requestPermission().then(function (p) {
      if (p !== 'granted') throw { code: 'push/denied' };
      return navigator.serviceWorker.register('firebase-messaging-sw.js', { scope: './' });
    }).then(function (reg) {
      return firebase.messaging().getToken({ vapidKey: TWINS_PUSH.vapidKey, serviceWorkerRegistration: reg });
    }).then(function (token) {
      if (!token) throw { code: 'push/no-token' };
      return db.collection('users').doc(uid).set({
        pushTokens: firebase.firestore.FieldValue.arrayUnion(token)
      }, { merge: true }).then(function () { return token; });
    });
  }

  function pushMessage(err) {
    var c = (err && err.code) || '';
    if (c === 'push/unsupported') return 'المتصفح ده مش بيدعم إشعارات الموبايل. افتح twinsgsm.com/app من كروم وثبّتها على الشاشة الرئيسية.';
    if (c === 'push/not-configured') return 'الإشعارات لسه مش متظبطة من ناحية السيرفر.';
    if (c === 'push/denied') return 'الإشعارات مقفولة من إعدادات المتصفح. افتحها من إعدادات الموقع وجرب تاني.';
    if (c.indexOf('permission') > -1 || c.indexOf('denied') > -1) return 'الإشعارات مقفولة من إعدادات المتصفح.';
    return 'حصلت مشكلة في تشغيل الإشعارات: ' + (c || 'push/unknown');
  }

  function paintBell() {
    var n = NOTIFS.filter(function (x) { return !isRead(x.id); }).length;
    var b = $('#bellCount');
    if (!b) return;
    b.hidden = n === 0;
    b.textContent = n > 9 ? '9+' : String(n);
  }

  function openNotifs() {
    var rows = NOTIFS.map(function (x) {
      var d = toDate(x.createdAt);
      return '<div class="notif' + (isRead(x.id) ? '' : ' new') + '">' +
        '<b>' + esc(x.title || 'إشعار') + '</b>' +
        '<p>' + esc(x.body || '') + '</p>' +
        (d ? '<span class="when">' + fmt(d) + '</span>' : '') +
        '</div>';
    }).join('');

    var note = NOTIF_BLOCKED
      ? '<p class="hint" style="color:#ffb9b9">الإشعارات مش متاحة لحد ما تتضاف قواعدها في firestore.rules.</p>'
      : '';

    openSheet(
      '<h3>الإشعارات</h3>' + note +
      '<div class="pushrow">' +
        '<div><b>إشعارات على الموبايل</b><small>توصلك حتى والتطبيق مقفول</small></div>' +
        '<button class="pushbtn" id="pushBtn" type="button">تشغيل</button>' +
      '</div>' +
      '<div id="pushMsg" class="hint"></div>' +
      (rows || '<div class="nf-empty">مفيش إشعارات لحد دلوقتي.</div>') +
      (NOTIFS.length ? '<button class="btn btn-ghost" id="markAll" style="margin-top:10px">تحديد الكل كمقروء</button>' : '')
    );

    if ($('#pushBtn')) {
      $('#pushBtn').addEventListener('click', function () {
        var b = $('#pushBtn');
        var msg = $('#pushMsg');
        if (!me || !me.user) return;
        b.disabled = true;
        b.textContent = '...';
        enablePush(me.user.uid).then(function () {
          b.textContent = 'مفعّلة';
          if (msg) msg.textContent = 'تمام، الإشعارات اتفعّلت على الجهاز ده.';
        }).catch(function (err) {
          b.disabled = false;
          b.textContent = 'تشغيل';
          if (msg) msg.textContent = pushMessage(err);
        });
      });
    }

    if ($('#markAll')) {
      $('#markAll').addEventListener('click', function () {
        var ids = NOTIFS.map(function (x) { return x.id; });
        var merged = localReads().concat(ids);
        saveLocalReads(merged);
        READ_IDS = READ_IDS.concat(ids);
        paintBell();
        closeSheet();
        if (!MOCK && me) {
          db.collection('users').doc(me.user.uid).set({
            readNotifs: firebase.firestore.FieldValue.arrayUnion.apply(null, ids)
          }, { merge: true }).catch(function () {});
        }
      });
    }
  }

  /* ---------- dashboard ---------- */
  function renderDash() {
    var u = me.user, m = me.membership;
    var state = stateOf(m);
    var exp = toDate(m && m.expiresAt);
    var left = daysLeft(exp);

    $('#dashName').textContent = 'أهلًا، ' + u.name;
    $('#infoPhone').textContent = u.email || '—';
    $('#infoSince').textContent = m && m.level === 'pro' ? 'PRO' : 'عضو عادي';

    var banner = $('#blockedBanner');
    if (banner) banner.hidden = !u.blocked;

    var panel = $('#expiredPanel');
    if (panel) panel.hidden = !(state === 'expired' || state === 'none');

    if (state === 'none') {
      $('#planName').textContent = 'مفيش عضوية PRO';
      $('#subTitle').textContent = 'فعّل PRO عشان تبدأ';
      $('#subDates').textContent = 'كلّمنا على واتساب ونفعّلك على طول';
      $('#daysNum').textContent = '0';
      setChip('bad', 'غير مفعّل');
      paintRing(0, true);
    } else {
      $('#planName').textContent = 'عضوية PRO';
      $('#subTitle').textContent = state === 'expired' ? 'عضويته انتهت'
        : state === 'paused' ? 'العضوية موقوفة' : 'العضوية شغّالة';
      $('#subDates').textContent = 'تنتهي في ' + fmt(exp);
      $('#daysNum').textContent = Math.max(0, left);
      if (state === 'expired') setChip('bad', 'منتهية');
      else if (state === 'paused') setChip('warn', 'موقوفة');
      else if (left <= 7) setChip('warn', 'قرب يخلص');
      else setChip('ok', 'نشطة');
      paintRing(left, state !== 'active');
    }

    if (panel) {
      var t = state === 'none' ? 'مفيش عضوية PRO' : 'عضوية PRO انتهت';
      var p = state === 'none'
        ? 'فعّل PRO عشان الأدوات ترجع تشتغل.'
        : 'انتهت بتاريخ ' + fmt(exp) + '. جدّد عشان ترجّع أدواتك.';
      var th = $('#expTitle'), pp = $('#expText');
      if (th) th.textContent = t;
      if (pp) pp.textContent = p;
    }

    var unlocked = state === 'active' && !u.blocked;
    var mine = me.tools || [];
    var override = (m && m.tools && m.tools.length) ? m.tools : null;

    var grid = $('#toolsGrid');
    grid.innerHTML = '';
    var on = 0;
    mine.forEach(function (t, i) {
      var has = unlocked && (!override || override.indexOf(t.id) > -1);
      if (has) on++;
      var img = (t.image && String(t.image).indexOf('data:image') === 0)
        ? '<img src="' + t.image + '" alt="" loading="lazy">'
        : '<span class="mono">' + esc(initials(t.name)) + '</span>';
      var sub = has ? (t.version ? esc(t.version) : 'مفعّل') : (unlocked ? 'مش في باقتك' : 'مقفول');
      grid.insertAdjacentHTML('beforeend',
        '<button type="button" class="tool' + (has ? '' : ' locked') + '" data-tool="' + i + '">' +
        '<span class="tool-ic">' + img + '</span>' +
        '<span class="tool-txt"><b>' + esc(t.name || 'أداة') + '</b><small>' + sub + '</small></span>' +
        '<span class="tool-go">' + (has ? '›' : '🔒') + '</span>' +
        '</button>');
    });
    if (!mine.length) {
      grid.innerHTML = '<div class="tools-empty">مفيش أدوات في المكتبة لحد دلوقتي.<br><small>الأدوات بتتضاف من لوحة الإدارة.</small></div>';
    }
    Array.prototype.forEach.call(grid.querySelectorAll('.tool'), function (el) {
      el.addEventListener('click', function () {
        var t = mine[parseInt(el.getAttribute('data-tool'), 10)];
        if (t) openTool(t, unlocked);
      });
    });
    $$('#toolsGrid .tool').forEach(function (el, i) { el.style.setProperty('--i', i); });
    $$('.rows .info').forEach(function (el, i) { el.style.setProperty('--i', i); });

    $('#toolsCount').textContent = on + ' من ' + mine.length;
    $('#toolsFoot').textContent = unlocked
      ? (on < mine.length ? 'عايز أداة زيادة؟ كلّمنا على واتساب.' : 'كل الأدوات متاحة لك.')
      : 'جدّد العضوية عشان ترجّع أدواتك.';

    $('#renewBtn').textContent = unlocked ? 'جدّد العضوية' : 'جدّد دلوقتي';
    paintBell();
    view('dash');
  }

  function initials(name) {
    var n = String(name || '?').trim();
    var parts = n.split(/\s+/);
    if (parts.length > 1) return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
    return n.slice(0, 3).toUpperCase();
  }

  /* ---------- تنبيه سريع فوق ---------- */
  function toast(msg, kind) {
    var el = document.createElement('div');
    el.className = 'toast' + (kind === 'ok' ? ' ok' : '');
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(function () { el.classList.add('in'); }, 10);
    setTimeout(function () {
      el.classList.remove('in');
      setTimeout(function () { el.remove(); }, 260);
    }, 3600);
  }

  /* ---------- تفاصيل أداة ---------- */
  function openTool(t, unlocked) {
    var link = String(t.file || '').trim();
    var hasLink = /^https?:\/\//i.test(link);
    var img = (t.image && String(t.image).indexOf('data:image') === 0)
      ? '<img class="tool-hero" src="' + t.image + '" alt="">' : '';
    var rows = '';
    if (t.version) rows += '<div class="kv"><span>الإصدار</span><b>' + esc(t.version) + '</b></div>';
    if (t.size) rows += '<div class="kv"><span>الحجم</span><b>' + esc(t.size) + '</b></div>';
    if (t.tag) rows += '<div class="kv"><span>الحالة</span><b>' + esc(t.tag) + '</b></div>';
    var action = (unlocked && hasLink)
      ? '<a class="btn btn-primary" style="margin-top:14px" href="' + esc(link) + '" target="_blank" rel="noopener">تحميل الأداة</a>'
      : (unlocked
        ? '<a class="btn btn-wa" style="margin-top:14px" data-contact="wa" href="' + WA + '">اطلب لينك التحميل</a>'
        : '<a class="btn btn-wa" style="margin-top:14px" data-contact="wa" href="' + WA + '">جدّد العضوية عشان تفتح</a>');
    openSheet(
      '<h3>' + esc(t.name || 'أداة') + '</h3>' +
      img +
      (t.desc ? '<p class="hint">' + esc(t.desc) + '</p>' : '') +
      rows + action
    );
  }

  /* ---------- متابعة حية لبيانات العضوية ---------- */
  var LIVE = [];
  function stopWatch() {
    LIVE.forEach(function (f) { try { f(); } catch (e) {} });
    LIVE = [];
  }
  function watchMe(user) {
    stopWatch();
    if (MOCK || !db || !user) return;
    LIVE.push(db.collection('memberships').doc(user.uid).onSnapshot(function (snap) {
      me.membership = snap.exists ? snap.data() : null;
      renderDash();
    }, function () {}));
    LIVE.push(db.collection('users').doc(user.uid).onSnapshot(function (snap) {
      var d = snap.exists ? (snap.data() || {}) : {};
      me.user.blocked = !!d.blocked;
      if (Array.isArray(d.readNotifs)) { READ_IDS = d.readNotifs; me.readNotifs = d.readNotifs; }
      renderDash();
    }, function () {}));
  }

  function setChip(kind, label) {
    var chip = $('#subChip');
    if (!chip) return;
    chip.className = 'chip ' + kind;
    $('span', chip).textContent = label;
  }

  function paintRing(left, locked) {
    var C = 2 * Math.PI * 42;
    var pct = Math.max(0, Math.min(1, left / 182));
    var arc = $('#ringArc');
    arc.setAttribute('stroke-dasharray', C.toFixed(1));
    arc.setAttribute('stroke-dashoffset', (C * (1 - pct)).toFixed(1));
    arc.setAttribute('stroke', locked ? '#ff5c5c' : 'url(#g)');
  }

  /* ---------- admin ---------- */
  var adminQuery = '';

  function statusOf(c) {
    var st = stateOf(c.membership);
    var exp = toDate(c.membership && c.membership.expiresAt);
    var label;
    if (st === 'none') label = 'مفيش عضوية';
    else if (st === 'expired') label = 'منتهية من ' + Math.abs(daysLeft(exp)) + ' يوم';
    else if (st === 'paused') label = 'موقوفة · ' + fmt(exp);
    else label = 'باقي ' + daysLeft(exp) + ' يوم · ' + fmt(exp);
    if (c.blocked) label = 'محظور · ' + label;
    return label;
  }

  function renderAdmin() {
    var list = adminData.customers || [];
    var active = 0, need = 0;
    list.forEach(function (c) {
      var st = stateOf(c.membership);
      if (st === 'active' && !c.blocked) active++;
      if (st !== 'active' || c.blocked) need++;
    });
    $('#stTotal').textContent = list.length;
    $('#stActive').textContent = active;
    $('#stSoon').textContent = need;
    var vb = $('#verifyBtn');
    if (vb) vb.hidden = !(auth && auth.currentUser && auth.currentUser.emailVerified === false);
    paintAdminList();
    if (new URLSearchParams(location.search).get('tab') === 'content') setAdminTab('content');
    view('admin');
  }

  function paintAdminList() {
    var all = adminData.customers || [];
    var q = adminQuery.trim().toLowerCase();
    var list = q ? all.filter(function (c) {
      return (c.name || '').toLowerCase().indexOf(q) > -1
        || (c.email || '').toLowerCase().indexOf(q) > -1
        || (c.phone || '').toLowerCase().indexOf(q) > -1;
    }) : all;

    $('#adminCount').textContent = q ? (list.length + ' من ' + all.length) : (all.length + ' عميل');

    var box = $('#adminList');
    box.innerHTML = '';
    if (!list.length) {
      box.innerHTML = '<div class="tools-foot">مفيش نتايج للبحث ده.</div>';
      return;
    }
    list.forEach(function (c) {
      var row = document.createElement('div');
      row.className = 'cust';
      row.innerHTML =
        '<div class="av">' + esc((c.name || '?').trim().charAt(0)) + '</div>' +
        '<div class="n"><b>' + esc(c.name) + '</b><small>' + esc(c.email) + '</small>' +
        '<small class="ar">' + esc(statusOf(c)) + '</small></div>' +
        '<button class="act">تعديل</button>';
      row.style.setProperty('--i', list.indexOf(c));
      $('.act', row).addEventListener('click', function () { openEdit(c); });
      box.appendChild(row);
    });
  }

  if ($('#adminSearch')) {
    $('#adminSearch').addEventListener('input', function () {
      adminQuery = this.value || '';
      paintAdminList();
    });
  }

  function composeNotif(toUid, label) {
    openSheet(
      '<h3>إشعار — ' + esc(label) + '</h3>' +
      '<div class="err-note" id="ntErr"></div>' +
      '<div class="field"><label>العنوان</label><input id="ntTitle" placeholder="مثال: عرض شهر 12"></div>' +
      '<div class="field"><label>النص</label><input id="ntBody" placeholder="اكتب الرسالة"></div>' +
      '<button class="btn btn-primary" id="ntSend">إرسال</button>'
    );
    function err(e) {
      var b = $('#ntErr');
      b.textContent = writeError(e) + (e && e.code === 'permission-denied'
        ? ' — محتاج قواعد الإشعارات في firestore.rules.' : '');
      b.classList.add('show');
    }
    $('#ntSend').addEventListener('click', function () {
      var title = ($('#ntTitle').value || '').trim();
      var body = ($('#ntBody').value || '').trim();
      if (!title || !body) { err({ message: 'اكتب العنوان والنص.' }); return; }
      db.collection('notifications').add({
        to: toUid,
        title: title,
        body: body,
        from: (auth && auth.currentUser && auth.currentUser.email) || '',
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      }).then(function () {
        openSheet('<h3>تم الإرسال</h3><p class="hint">الإشعار وصل لـ ' + esc(label) + '.</p>' +
          '<button class="btn btn-primary" id="ntDone">تمام</button>');
        $('#ntDone').addEventListener('click', closeSheet);
      }).catch(err);
    });
  }

  if ($('#broadcastBtn')) {
    $('#broadcastBtn').addEventListener('click', function () {
      composeNotif('all', 'كل العملاء');
    });
  }

  function openSheet(html) { $('#sheet').innerHTML = html; $('#modal').classList.add('show'); }
  function closeSheet() { $('#modal').classList.remove('show'); }
  $('#modal').addEventListener('click', function (e) { if (e.target.id === 'modal') closeSheet(); });

  function writeError(err) {
    var code = (err && err.code) || '';
    var msg = (err && err.message) || '';
    if (code === 'permission-denied') {
      return 'الصلاحيات رفضت التعديل ده (permission-denied) — حسابك مش مسموح له يعدّل العميل ده في firestore.rules.';
    }
    if (code === 'unauthenticated') return 'الجلسة انتهت — سجّل دخول تاني.';
    if (code === 'unavailable') return 'مفيش اتصال بالسيرفر — جرّب تاني.';
    return 'التعديل متمش' + (code ? ' (' + code + ')' : '') + (msg ? ': ' + msg : '');
  }

  function openEdit(c) {
    var plans = adminData.plans || [];
    var exp = toDate(c.membership && c.membership.expiresAt);
    var opts = plans.map(function (p) {
      var price = p.price ? (' — ' + p.price + ' ' + (p.currency === 'USD' ? '$' : 'ج')) : '';
      return '<option value="' + esc(p.id) + '">' + esc(p.name || 'باقة') + price + '</option>';
    }).join('');
    var dateVal = exp ? exp.toISOString().slice(0, 10) : '';
    var mDoc = c.membership || null;
    var mExp = toDate(mDoc && mDoc.expiresAt);
    var siteState = !mDoc ? 'مفيش مستند عضوية'
      : (mDoc.level !== 'pro' ? 'مش PRO'
        : (!mExp ? 'مفيش تاريخ'
          : (mExp <= new Date() ? 'منتهية'
            : (mDoc.active !== true ? 'موقوفة (active مش true)' : 'نشطة'))));
    var diag =
      '<details class="diag"><summary>تشخيص العضوية</summary>' +
      '<div class="kv"><span>المستند</span><b dir="ltr">memberships/' + esc(c.id) + '</b></div>' +
      '<div class="kv"><span>level</span><b dir="ltr">' + esc(mDoc ? (mDoc.level || 'مش موجود') : 'المستند مش موجود') + '</b></div>' +
      '<div class="kv"><span>active</span><b dir="ltr">' + esc(mDoc && ('active' in mDoc) ? String(mDoc.active) : 'مش موجود') + '</b></div>' +
      '<div class="kv"><span>expiresAt</span><b dir="ltr">' + (mExp ? fmt(mExp) : '—') + '</b></div>' +
      '<div class="kv"><span>حالة الموقع</span><b>' + esc(siteState) + '</b></div>' +
      '<p class="hint" style="margin:8px 0 0">الموقع بيعتبر العضوية نشطة لما: level = pro و active = true و التاريخ لسه جاي، وكمان إيميل العميل متأكد منه.</p>' +
      '</details>';

    openSheet(
      '<h3>' + esc(c.name) + '</h3>' +
      '<p class="hint">' + esc(c.email) + (c.phone ? ' · ' + esc(c.phone) : '') +
      '<br>' + esc(statusOf(c)) + '</p>' +
      (c.membership && c.membership.level === 'pro' && toDate(c.membership.expiresAt) > new Date() && c.membership.active !== true
        ? '<div class="warn-note show">تاريخها لسه في المستقبل بس حالتها مش «نشطة» (active مش true) — الموقع بيعتبرها موقوفة. أي تعديل تحت هيخلّيها نشطة.</div>'
        : '') +
      diag +
      '<div class="err-note" id="editErr"></div>' +
      '<div class="ok-note" id="editOk"></div>' +

      '<div class="sec-head" style="margin:14px 0 10px"><h3>المدة</h3></div>' +
      '<div class="field"><label>زوّد أو قلّل أيام (السالب ينقص)</label>' +
      '<div class="dur-row"><input id="durDays" type="number" value="30" step="1" dir="ltr">' +
      '<button class="btn btn-ghost" id="durMinus" type="button">−</button>' +
      '<button class="btn btn-primary" id="durApply" type="button">طبّق</button></div></div>' +
      '<div class="field"><label>أو حدّد تاريخ الانتهاء بالظبط</label>' +
      '<div class="dur-row"><input id="durDate" type="date" value="' + dateVal + '" dir="ltr">' +
      '<button class="btn btn-primary" id="dateApply" type="button">حدّد</button></div></div>' +

      (opts ? '<div class="field"><label>أو بباقة من الباقات</label><select id="renewPlan">' + opts + '</select></div>' +
        '<button class="btn btn-ghost" id="renewGo">تجديد بباقة</button>' : '') +

      '<div class="sec-head" style="margin:16px 0 10px"><h3>التحكم</h3></div>' +
      '<button class="btn btn-ghost" id="suspendGo">' + (c.membership && c.membership.active === false ? 'تشغيل العضوية' : 'إيقاف العضوية مؤقتًا') + '</button>' +
      '<button class="btn btn-ghost" id="blockGo" style="margin-top:8px">' + (c.blocked ? 'فك الحظر' : 'حظر الحساب') + '</button>' +
      '<button class="btn btn-ghost" id="notifGo" style="margin-top:8px">إرسال إشعار</button>' +
      '<button class="btn btn-ghost" id="revokeGo" style="margin-top:8px;color:#ffb0b0">سحب العضوية</button>'
    );

    function showErr(err) {
      var box = $('#editErr');
      if (!box) return;
      box.textContent = writeError(err);
      box.classList.add('show');
    }
    function stateLabel(s) {
      return s === 'active' ? 'نشطة'
        : s === 'paused' ? 'موقوفة'
        : s === 'expired' ? 'منتهية'
        : 'مفيش عضوية';
    }
    function refresh() {
      return loadAdmin().then(function (d) { adminData = d; closeSheet(); renderAdmin(); });
    }
    function commit(payload) {
      var ok = $('#editOk');
      payload.level = payload.level || 'pro';
      payload.active = true; /* الموقع بيشترط active === true */
      payload.email = c.email;
      payload.updatedAt = firebase.firestore.FieldValue.serverTimestamp();
      if (ok) { ok.textContent = 'بيتحفظ…'; ok.classList.add('show'); }
      db.collection('memberships').doc(c.id).set(payload, { merge: true })
        .then(function () {
          return db.collection('memberships').doc(c.id).get({ source: 'server' });
        })
        .then(function (snap) {
          var m = snap.exists ? snap.data() : null;
          var exp = toDate(m && m.expiresAt);
          var msg = 'اتحفظ ✓ — الحالة على السيرفر: ' + stateLabel(stateOf(m)) +
            (exp ? ' — تنتهي ' + fmt(exp) : '');
          if (ok) { ok.textContent = msg; ok.classList.add('show'); }
          toast(msg, 'ok');
          return loadAdmin().then(function (d) { adminData = d; renderAdmin(); });
        })
        .catch(function (err) {
          if (ok) { ok.classList.remove('show'); ok.textContent = ''; }
          showErr(err);
          toast(writeError(err));
        });
    }
    function baseDate() { return exp && exp > new Date() ? exp : new Date(); }

    $('#durApply').addEventListener('click', function () {
      var n = parseInt($('#durDays').value, 10);
      if (!n || isNaN(n)) { showErr({ message: 'اكتب عدد أيام صحيح.' }); return; }
      var next = new Date(baseDate().getTime() + n * 86400000);
      commit({
        level: 'pro',
        expiresAt: firebase.firestore.Timestamp.fromDate(next)
      });
    });

    $('#durMinus').addEventListener('click', function () {
      var el = $('#durDays');
      el.value = -(Math.abs(parseInt(el.value, 10) || 30));
    });

    $('#dateApply').addEventListener('click', function () {
      var v = $('#durDate').value;
      if (!v) { showErr({ message: 'اختار التاريخ الأول.' }); return; }
      var next = new Date(v + 'T23:59:59');
      if (isNaN(next.getTime())) { showErr({ message: 'التاريخ مش مظبوط.' }); return; }
      commit({
        level: 'pro',
        expiresAt: firebase.firestore.Timestamp.fromDate(next)
      });
    });

    if ($('#renewGo')) {
      $('#renewGo').addEventListener('click', function () {
        var planId = $('#renewPlan').value;
        var p = plans.filter(function (x) { return x.id === planId; })[0];
        var months = (p && p.months) || 1;
        var next = new Date(baseDate().getTime());
        next.setMonth(next.getMonth() + months);
        var payload = {
          level: 'pro',
          expiresAt: firebase.firestore.Timestamp.fromDate(next)
        };
        if (planId) { payload.planId = planId; payload.planName = (p && p.name) || ''; }
        commit(payload);
      });
    }

    $('#suspendGo').addEventListener('click', function () {
      var next = !(c.membership && c.membership.active === false);
      db.collection('memberships').doc(c.id).set({
        active: next,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true }).then(refresh).catch(showErr);
    });

    $('#blockGo').addEventListener('click', function () {
      var next = !c.blocked;
      db.collection('users').doc(c.id).set({
        blocked: next,
        blockedAt: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true }).then(function () {
        return next
          ? db.collection('memberships').doc(c.id).set({ active: false }, { merge: true })
          : null;
      }).then(refresh).catch(showErr);
    });

    $('#notifGo').addEventListener('click', function () {
      composeNotif(c.id, c.name);
    });

    $('#revokeGo').addEventListener('click', function () {
      db.collection('memberships').doc(c.id).delete().then(refresh).catch(showErr);
    });
  }

  /* ---------- content editor ---------- */
  var CONTENT_SCHEMA = {
    tools: {
      label: 'الأدوات', sub: 'tools', coll: 'tools', order: 'order',
      title: function (d) { return d.name || 'أداة'; },
      sub2: function (d) { return [d.version, d.size].filter(Boolean).join(' · ') || '—'; },
      fields: [
        { k: 'name', l: 'الاسم', t: 'text' },
        { k: 'version', l: 'الإصدار', t: 'text' },
        { k: 'size', l: 'الحجم', t: 'text' },
        { k: 'file', l: 'لينك الملف', t: 'text', ltr: true },
        { k: 'order', l: 'الترتيب', t: 'num' },
        { k: 'active', l: 'ظاهر', t: 'bool' }
      ]
    },
    faqs: {
      label: 'الأسئلة الشائعة', sub: 'faqs', coll: 'faqs', order: 'order',
      title: function (d) { return d.q || 'سؤال'; },
      sub2: function (d) { return d.a || ''; },
      fields: [
        { k: 'q', l: 'السؤال', t: 'text' },
        { k: 'a', l: 'الإجابة', t: 'area' },
        { k: 'order', l: 'الترتيب', t: 'num' },
        { k: 'active', l: 'ظاهر', t: 'bool' }
      ]
    },
    services: {
      label: 'الخدمات', sub: 'services', coll: 'services', order: 'order',
      title: function (d) { return d.title || 'خدمة'; },
      sub2: function (d) { return [d.tag, d.desc].filter(Boolean).join(' · '); },
      fields: [
        { k: 'title', l: 'العنوان', t: 'text' },
        { k: 'tag', l: 'التاج', t: 'text' },
        { k: 'desc', l: 'الوصف', t: 'area' },
        { k: 'order', l: 'الترتيب', t: 'num' },
        { k: 'active', l: 'ظاهر', t: 'bool' }
      ]
    },
    contact: {
      label: 'بيانات التواصل', sub: 'site/contact', doc: ['site', 'contact'],
      title: function (d) { return d.whatsapp || 'site/contact'; },
      sub2: function (d) { return d.email || ''; },
      fields: [
        { k: 'phoneDisplay', l: 'الرقم الظاهر', t: 'text', ltr: true },
        { k: 'whatsapp', l: 'لينك واتساب', t: 'text', ltr: true },
        { k: 'email', l: 'الإيميل', t: 'text', ltr: true },
        { k: 'instagram', l: 'إنستجرام', t: 'text', ltr: true },
        { k: 'facebook', l: 'فيسبوك', t: 'text', ltr: true },
        { k: 'tiktok', l: 'تيك توك', t: 'text', ltr: true }
      ]
    }
  };

  var contentCache = {};

  function contentErr(err) {
    var b = $('#contentErr');
    if (!b) return;
    b.textContent = writeError(err);
    b.classList.add('show');
  }

  function renderContentList() {
    var box = $('#contentList');
    if (!box) return;
    box.innerHTML = Object.keys(CONTENT_SCHEMA).map(function (k) {
      var s = CONTENT_SCHEMA[k];
      return '<button class="sec-btn" data-sec="' + k + '">' +
        '<span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16M4 12h16M4 19h10"/></svg></span>' +
        '<span>' + esc(s.label) + '<small>' + esc(s.sub) + '</small></span></button>';
    }).join('');
    $$('#contentList [data-sec]').forEach(function (b) {
      b.addEventListener('click', function () { openSection(b.getAttribute('data-sec')); });
    });
  }

  function openSection(key) {
    var spec = CONTENT_SCHEMA[key];
    openSheet('<h3>' + esc(spec.label) + '</h3><p class="hint">جاري التحميل…</p>');

    if (spec.doc) {
      db.collection(spec.doc[0]).doc(spec.doc[1]).get().then(function (d) {
        openDocForm(spec, d.exists ? d.data() : {});
      }).catch(function (e) { openSheet('<h3>' + esc(spec.label) + '</h3><div class="err-note show">' + esc(writeError(e)) + '</div>'); });
      return;
    }

    db.collection(spec.coll).get().then(function (snap) {
      var items = snap.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); });
      items.sort(function (a, b) { return (a[spec.order] || 999) - (b[spec.order] || 999); });
      contentCache[key] = items;

      openSheet(
        '<h3>' + esc(spec.label) + '</h3>' +
        '<div id="secList">' + (items.length ? items.map(function (it, i) {
          return '<div class="item-row" data-i="' + i + '"><div class="t"><b>' + esc(spec.title(it)) + '</b>' +
            '<small>' + esc(spec.sub2(it)) + '</small></div>' +
            (it.active === false ? '<span class="off">مخفي</span>' : '') + '</div>';
        }).join('') : '<div class="nf-empty">مفيش عناصر.</div>') + '</div>' +
        '<button class="btn btn-primary" id="secAdd" style="margin-top:10px">+ إضافة عنصر</button>'
      );

      $$('#secList .item-row').forEach(function (row) {
        row.addEventListener('click', function () {
          openItemForm(spec, items[+row.getAttribute('data-i')]);
        });
      });
      $('#secAdd').addEventListener('click', function () { openItemForm(spec, {}); });
    }).catch(function (e) {
      openSheet('<h3>' + esc(spec.label) + '</h3><div class="err-note show">' + esc(writeError(e)) + '</div>');
    });
  }

  function fieldHtml(f, val) {
    var id = 'f_' + f.k;
    if (f.t === 'bool') {
      return '<label class="pr-hot" style="display:flex;align-items:center;gap:8px;margin-bottom:10px">' +
        '<input type="checkbox" id="' + id + '"' + (val !== false ? ' checked' : '') + '> ' + esc(f.l) + '</label>';
    }
    if (f.t === 'area') {
      return '<div class="field"><label>' + esc(f.l) + '</label><textarea class="in" id="' + id + '">' + esc(val || '') + '</textarea></div>';
    }
    return '<div class="field"><label>' + esc(f.l) + '</label>' +
      '<input id="' + id + '" type="' + (f.t === 'num' ? 'number' : 'text') + '"' +
      (f.ltr ? ' dir="ltr"' : '') + ' value="' + esc(val == null ? '' : val) + '"></div>';
  }

  function collect(spec) {
    var out = {};
    spec.fields.forEach(function (f) {
      var el = $('#f_' + f.k);
      if (!el) return;
      if (f.t === 'bool') out[f.k] = el.checked;
      else if (f.t === 'num') out[f.k] = el.value === '' ? 0 : Number(el.value);
      else out[f.k] = el.value.trim();
    });
    return out;
  }

  function openItemForm(spec, item) {
    var isNew = !item.id;
    openSheet(
      '<h3>' + (isNew ? 'إضافة' : 'تعديل') + ' — ' + esc(spec.label) + '</h3>' +
      '<div class="err-note" id="itErr"></div>' +
      spec.fields.map(function (f) { return fieldHtml(f, item[f.k]); }).join('') +
      '<button class="btn btn-primary" id="itSave">حفظ</button>' +
      (isNew ? '' : '<button class="btn btn-ghost" id="itDel" style="margin-top:8px;color:#ffb0b0">حذف</button>')
    );
    function fail(e) {
      var b = $('#itErr');
      b.textContent = writeError(e);
      b.classList.add('show');
    }
    $('#itSave').addEventListener('click', function () {
      var payload = collect(spec);
      var op = isNew
        ? db.collection(spec.coll).add(payload)
        : db.collection(spec.coll).doc(item.id).set(payload, { merge: true });
      op.then(function () { closeSheet(); })
        .catch(fail);
    });
    if (!isNew) {
      $('#itDel').addEventListener('click', function () {
        db.collection(spec.coll).doc(item.id).delete().then(closeSheet).catch(fail);
      });
    }
  }

  function openDocForm(spec, data) {
    openSheet(
      '<h3>' + esc(spec.label) + '</h3>' +
      '<div class="err-note" id="itErr"></div>' +
      spec.fields.map(function (f) { return fieldHtml(f, data[f.k]); }).join('') +
      '<button class="btn btn-primary" id="itSave">حفظ</button>'
    );
    function fail(e) {
      var b = $('#itErr');
      b.textContent = writeError(e);
      b.classList.add('show');
    }
    $('#itSave').addEventListener('click', function () {
      db.collection(spec.doc[0]).doc(spec.doc[1]).set(collect(spec), { merge: true })
        .then(function () {
          openSheet('<h3>تم الحفظ</h3><p class="hint">اتحفظ على الموقع على طول.</p>' +
            '<button class="btn btn-primary" id="okBtn">تمام</button>');
          $('#okBtn').addEventListener('click', closeSheet);
        }).catch(fail);
    });
  }

  function setAdminTab(tab) {
    var c = $('#clientsPane'), k = $('#contentPane');
    if (!c || !k) return;
    c.hidden = tab !== 'clients';
    k.hidden = tab !== 'content';
    if ($('#tabClients')) $('#tabClients').classList.toggle('on', tab === 'clients');
    if ($('#tabContent')) $('#tabContent').classList.toggle('on', tab === 'content');
    if (tab === 'content') renderContentList();
  }
  if ($('#tabClients')) $('#tabClients').addEventListener('click', function () { setAdminTab('clients'); });
  if ($('#tabContent')) $('#tabContent').addEventListener('click', function () { setAdminTab('content'); });

  /* ---------- login ---------- */
  var IN_APP = /TwinsGsmApp/i.test(navigator.userAgent);

  function clearNotes() {
    var a = $('#loginAlert'), b = $('#loginOk');
    if (a) a.classList.remove('show');
    if (b) b.classList.remove('show');
  }
  function okNote(msg) {
    var b = $('#loginOk');
    if (!b) return;
    b.textContent = msg;
    b.classList.add('show');
  }
  function authMessage(err) {
    var code = (err && err.code) || '';
    var map = {
      'auth/invalid-email': 'الإيميل مش مظبوط.',
      'auth/user-not-found': 'مفيش حساب بالإيميل ده.',
      'auth/wrong-password': 'الباسورد غلط.',
      'auth/invalid-credential': 'الإيميل أو الباسورد غلط. لو بتدخل بحساب جوجل فالحساب ده ممكن ميكونش ليه باسورد — استخدم زرار «الدخول بجوجل».',
      'auth/too-many-requests': 'محاولات كتير. استنى شوية وجرّب تاني.',
      'auth/network-request-failed': 'مشكلة في النت. جرّب تاني.',
      'auth/user-disabled': 'الحساب ده متوقف. كلّمنا على واتساب.',
      'auth/operation-not-allowed': 'الدخول بجوجل لسه مش مفعّل في إعدادات Firebase. فعّله من Authentication ← Sign-in method ← Google.',
      'auth/unauthorized-domain': 'الدومين ده مش مضاف في Authorized domains في إعدادات Firebase.',
      'auth/account-exists-with-different-credential': 'الإيميل ده مسجّل بطريقة تانية — ادخل بالإيميل والباسورد.',
      'auth/popup-closed-by-user': 'قفلت نافذة جوجل قبل ما تكمّل.',
      'auth/cancelled-popup-request': 'في محاولة دخول تانية شغالة. جرّب تاني.',
      'auth/web-storage-unsupported': 'المتصفح مانع التخزين، جرّب من كروم.',
      'auth/internal-error': 'حصل خطأ من جوجل. جرّب بالإيميل والباسورد.'
    };
    var base = map[code] || (err && err.message) || 'حصل خطأ، جرّب تاني.';
    return code ? base + '  ·  ' + code : base;
  }

  function showError(msg) {
    var box = $('#loginAlert');
    box.textContent = msg;
    box.classList.add('show');
  }

  $('#loginForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var box = $('#loginAlert');
    box.classList.remove('show');
    var btn = $('#loginBtn');
    btn.disabled = true;
    btn.textContent = 'لحظة…';

    var email = $('#email').value.trim();
    var pass = $('#pass').value;
    try { localStorage.setItem('twinsLastEmail', email); } catch (e) {}

    if (MOCK) {
      if (ADMIN_APP && !isRootEmail(email)) { denyAccess(); return; }
      mockLoad(email).then(function () {
        btn.disabled = false; btn.textContent = 'دخول';
      });
      return;
    }

    if (ADMIN_APP && !isRootEmail(email)) { denyAccess(); return; }

    auth.signInWithEmailAndPassword(email, pass).catch(function (err) {
      showError(authMessage(err));
      btn.disabled = false; btn.textContent = 'دخول';
    });
  });

  function logout() {
    stopWatch();
    if (!MOCK && auth) auth.signOut();
    me = null; adminData = null;
    view('login');
    $('#pass').value = '';
  }
  $('#logoutBtn').addEventListener('click', logout);
  $('#logoutBtn2').addEventListener('click', logout);

  if ($('#bellBtn')) $('#bellBtn').addEventListener('click', openNotifs);

  if ($('#verifyBtn')) {
    $('#verifyBtn').addEventListener('click', function () {
      var u = auth && auth.currentUser;
      if (!u) return;
      u.sendEmailVerification().then(function () {
        toast('بعتنالك رابط تأكيد على إيميلك — افتحه وبعدين سجّل دخول تاني.', 'ok');
      }).catch(function (err) {
        toast('مش عارف أبعت الرابط: ' + ((err && err.code) || ''));
      });
    });
  }

  /* ---------- جوجل ---------- */
  $('#googleBtn').addEventListener('click', function () {
    clearNotes();
    if (MOCK) { okNote('الدخول بجوجل شغّال في النسخة المتصلة بـ Firebase.'); return; }

    if (IN_APP) {
      showError('جوجل مش بتسمح بتسجيل الدخول جوّه التطبيقات من نوع الويب فيو. بنفتحلك صفحة حسابك في المتصفح دلوقتي — ادخل بجوجل هناك.');
      setTimeout(function () {
        window.location.href = 'https://twinsgsm.com/account.html?external=1';
      }, 900);
      return;
    }

    var btn = this;
    btn.disabled = true;
    var provider = new firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    auth.signInWithPopup(provider).catch(function (err) {
      var code = (err && err.code) || '';
      if (code === 'auth/popup-blocked' ||
          code === 'auth/operation-not-supported-in-this-environment' ||
          code === 'auth/web-storage-unsupported') {
        return auth.signInWithRedirect(provider);
      }
      throw err;
    }).catch(function (err) {
      showError(authMessage(err));
      btn.disabled = false;
    }).then(function () { btn.disabled = false; });
  });

  /* ---------- نسيت كلمة السر ---------- */
  $('#resetLink').addEventListener('click', function (e) {
    e.preventDefault();
    clearNotes();
    var email = $('#email').value.trim();
    if (!email) { showError('اكتب إيميلك الأول فوق، وبعدين اضغط «نسيت كلمة السر».'); return; }
    if (MOCK) { okNote('لينك إعادة التعيين بيتبعت من النسخة الحقيقية على إيميلك.'); return; }
    auth.sendPasswordResetEmail(email).then(function () {
      okNote('بعتنالك لينك إعادة تعيين الباسورد على ' + email + ' — شوف الإنبوكس (وكمان Spam).');
    }).catch(function (err) { showError(authMessage(err)); });
  });

  /* ---------- mock (بيانات تجريبية بشكل نفس المجموعات) ---------- */
  function mockLoad() {
    var q = DEMO;
    var file = q === 'admin' ? 'demo/admin.json'
      : q === 'expired' ? 'demo/expired.json'
      : q === 'paused' ? 'demo/paused.json'
      : 'demo/me.json';
    return fetch(file, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (res) {
      var d = res.data;
      if (d.customers) {
        adminData = d; renderAdmin();
        if (new URLSearchParams(location.search).get('sheet') && adminData.customers[0]) {
          openEdit(adminData.customers[0]);
        }
      }
      else {
        me = d;
        NOTIFS = d.notifications || [];
        READ_IDS = d.readNotifs || [];
        renderDash();
      }
    });
  }

  /* ---------- start ---------- */
  boot();

  if (MOCK) {
    if (DEMO) mockLoad();
    return;
  }

  /* ---------- تهيئة شاشة الدخول ---------- */
  (function initLogin() {
    var last = '';
    try { last = localStorage.getItem('twinsLastEmail') || ''; } catch (e) {}
    var e = $('#email'), p = $('#pass'), tg = $('#passToggle');
    if (e && last) e.value = last;
    if (tg && p) {
      tg.addEventListener('click', function () {
        var showing = p.type === 'text';
        p.type = showing ? 'password' : 'text';
        tg.textContent = showing ? 'إظهار' : 'إخفاء';
        p.focus();
      });
    }
    setTimeout(function () {
      if (document.body.dataset.view !== 'login') return;
      if (last && p) p.focus();
      else if (e) e.focus();
    }, 420);
    if (MOCK) view('login');
  })();

  auth.getRedirectResult().catch(function (err) {
    if (err && err.code && err.code !== 'auth/no-auth-event') showError(authMessage(err));
  });

  auth.onAuthStateChanged(function (user) {
    if (!user) { stopWatch(); me = null; view('login'); return; }
    if (ADMIN_APP && !isRootEmail(user.email)) {
      auth.signOut().catch(function () {});
      denyAccess();
      return;
    }
    loadAdminFlag(user).then(function (isAdmin) {
      if (isAdmin) return loadAdmin().then(function (d) { adminData = d; renderAdmin(); });
      return loadMe(user).then(function (d) {
        me = d;
        READ_IDS = d.readNotifs || [];
        return loadNotifs(user.uid).then(function (n) {
          NOTIFS = n.items; NOTIF_BLOCKED = n.blocked;
          renderDash();
          watchMe(user);
        });
      });
    }).catch(function () { view('login'); });
  });
})();
