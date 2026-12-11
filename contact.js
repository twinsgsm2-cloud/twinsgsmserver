/* يحط أرقام التواصل من config.js في كل اللينكات اللي في الصفحة */
(function () {
  var C = window.TWINS_CONTACT;
  if (!C) return;

  var msg = C.waMessage ? '?text=' + encodeURIComponent(C.waMessage) : '';

  document.querySelectorAll('[data-contact="wa"]').forEach(function (a) {
    if (C.whatsapp) a.href = 'https://wa.me/' + C.whatsapp + msg;
  });
  document.querySelectorAll('[data-contact="phone1"]').forEach(function (a) {
    if (C.whatsapp) a.href = 'tel:+' + C.whatsapp;
  });
  document.querySelectorAll('[data-contact="phone2"]').forEach(function (a) {
    if (C.phone2) a.href = 'tel:+' + C.phone2;
  });
  document.querySelectorAll('[data-contact="email"]').forEach(function (a) {
    if (C.email) a.href = 'mailto:' + C.email;
  });
  document.querySelectorAll('[data-contact="site"]').forEach(function (a) {
    if (C.site) a.href = C.site;
  });

  var text = {
    phone1Label: C.whatsappLabel,
    phone2Label: C.phone2Label,
    emailLabel: C.email,
    siteLabel: C.site ? C.site.replace(/^https?:\/\//, '').replace(/\/$/, '') : ''
  };
  Object.keys(text).forEach(function (k) {
    if (!text[k]) return;
    document.querySelectorAll('[data-contact-text="' + k + '"]').forEach(function (n) {
      n.textContent = text[k];
    });
  });
})();
