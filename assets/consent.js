/* Vive Japón — cookie consent (GDPR). GetYourGuide's script loads only after "Accept". */
(function () {
  var KEY = 'vj-consent';
  var GYG_SRC = 'https://widget.getyourguide.com/dist/pa.umd.production.min.js';
  var PID = 'FKH3YYZ';
  var lang = (document.documentElement.lang || 'es').slice(0, 2);
  var T = {
    es: { text: 'Usamos cookies de GetYourGuide para mostrar fechas y precios de las experiencias y saber qué reservas llegan desde esta web. Tú decides.',
          accept: 'Aceptar', reject: 'Rechazar',
          ph: 'El calendario de reservas usa cookies de GetYourGuide.', ph_accept: 'Aceptar y ver fechas', ph_open: 'Abrir en GetYourGuide', label: 'Cookies' },
    ja: { text: 'ツアーの日付・料金の表示と、このサイトからの予約の計測のために GetYourGuide のクッキーを使います。同意するかどうかを選んでください。',
          accept: '同意する', reject: '同意しない',
          ph: '予約カレンダーは GetYourGuide のクッキーを使います。', ph_accept: '同意して日付を見る', ph_open: 'GetYourGuideで開く', label: 'クッキー設定' },
    en: { text: 'We use GetYourGuide cookies to show experience dates and prices and to know which bookings come from this site. Your choice.',
          accept: 'Accept', reject: 'Reject',
          ph: 'The booking calendar uses GetYourGuide cookies.', ph_accept: 'Accept and see dates', ph_open: 'Open on GetYourGuide', label: 'Cookies' }
  }[lang] || null;
  T = T || { text: '', accept: 'Accept', reject: 'Reject', ph: '', ph_accept: 'Accept', ph_open: 'GetYourGuide', label: 'Cookies' };

  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function set(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }

  var loaded = false;
  function loadGyg() {
    if (loaded) return; loaded = true;
    var s = document.createElement('script');
    s.async = true; s.defer = true; s.src = GYG_SRC;
    s.setAttribute('data-gyg-partner-id', PID);
    document.head.appendChild(s);
  }

  /* placeholder shown instead of each booking widget until consent */
  function decorate(el) {
    if (get() === 'yes' || el.__vjph) return;
    el.__vjph = true;
    var link = el.getAttribute('data-vj-link');
    var ph = document.createElement('div');
    ph.className = 'gyg-consent';
    ph.innerHTML = '<p>' + T.ph + '</p><div class="gyg-consent-actions"><button type="button" class="btn btn-shu btn-sm" data-consent-accept>' + T.ph_accept + '</button>' +
      (link ? '<a class="tour-link" href="' + link + '" target="_blank" rel="sponsored noopener">' + T.ph_open + '</a>' : '') + '</div>';
    el.parentNode.insertBefore(ph, el);
  }
  function decorateAll(root) { [].forEach.call((root || document).querySelectorAll('[data-gyg-widget]'), decorate); }
  function clearPlaceholders() { [].forEach.call(document.querySelectorAll('.gyg-consent'), function (n) { n.remove(); }); }

  var bar;
  function showBar() {
    if (bar) { bar.hidden = false; return; }
    bar = document.createElement('div');
    bar.className = 'consent-bar';
    bar.setAttribute('role', 'dialog');
    bar.setAttribute('aria-label', T.label);
    bar.innerHTML = '<p>' + T.text + '</p><div class="consent-actions">' +
      '<button type="button" class="btn btn-sm consent-reject" data-consent-reject>' + T.reject + '</button>' +
      '<button type="button" class="btn btn-shu btn-sm" data-consent-accept>' + T.accept + '</button></div>';
    document.body.appendChild(bar);
  }
  function hideBar() { if (bar) bar.hidden = true; }

  function accept() { set('yes'); hideBar(); clearPlaceholders(); loadGyg(); }
  function reject() {
    var was = get();
    set('no'); hideBar();
    if (was === 'yes') location.reload(); // drop the already-loaded script
  }

  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-consent-accept]')) { accept(); return; }
    if (e.target.closest('[data-consent-reject]')) { reject(); return; }
    if (e.target.closest('[data-consent-open]')) { e.preventDefault(); showBar(); }
  });

  if (get() === 'yes') loadGyg();

  function start() {
    var c = get();
    if (c !== 'yes') {
      decorateAll();
      if (!c) showBar();
      // widgets added later (e.g. "Arma tu día") also get the placeholder
      if ('MutationObserver' in window) {
        new MutationObserver(function (ms) {
          if (get() === 'yes') return;
          ms.forEach(function (m) { [].forEach.call(m.addedNodes, function (n) {
            if (n.nodeType !== 1) return;
            if (n.matches && n.matches('[data-gyg-widget]')) decorate(n); else if (n.querySelectorAll) decorateAll(n);
          }); });
        }).observe(document.body, { childList: true, subtree: true });
      }
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
