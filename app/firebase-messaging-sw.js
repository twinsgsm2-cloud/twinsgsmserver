/* Service Worker لإشعارات الموبايل — لازم يكون في نفس مجلد التطبيق */
self.window = self;

importScripts('../vendor/firebase-app-compat.js');
importScripts('../vendor/firebase-messaging-compat.js');
importScripts('firebase-config.js');
importScripts('push-config.js');

try {
  firebase.initializeApp(self.TWINS_FIREBASE_CONFIG);
  var messaging = firebase.messaging();

  messaging.onBackgroundMessage(function (payload) {
    var n = (payload && payload.notification) || {};
    var d = (payload && payload.data) || {};
    self.registration.showNotification(n.title || 'TWINS GSM SERVER', {
      body: n.body || '',
      icon: '../icons/icon-192.png',
      badge: '../icons/icon-180.png',
      dir: 'rtl',
      lang: 'ar',
      data: { link: d.link || '../' }
    });
  });
} catch (e) {
  /* لو الإعداد ناقص، الـ SW بيفضل مسجل من غير ما يعطّل الصفحة */
}

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var link = (event.notification.data && event.notification.data.link) || '../';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        if (list[i].url.indexOf('/app/') > -1 && 'focus' in list[i]) return list[i].focus();
      }
      return clients.openWindow(link);
    })
  );
});
