/* Vive Japón — "Arma tu día": city + who + interests -> day plan with bookable GetYourGuide experiences */
(function () {
  var D = window.VJ_DIA;
  var lang = document.documentElement.lang || 'es';
  var U = D.ui[lang];
  var PID = D.partner_id, CUR = D.currency;
  var LOCALE = { es: 'es-ES', ja: 'ja-JP', en: 'en-US' }[lang];
  var SLOTS = ['morning', 'afternoon', 'evening'];
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var img = function (key, w) { return 'https://images.unsplash.com/photo-' + (D.photos[key] || key) + '?auto=format&fit=crop&w=' + (w || 800) + '&q=70'; };
  var KIDS = 3; // index of "family with children" in U.who

  /* ---------- state (kept in the URL so a plan can be shared) ---------- */
  var q = new URLSearchParams(location.search);
  var S = {
    city: q.get('c') || '',
    who: q.has('w') ? +q.get('w') : -1,
    interests: (q.get('i') || '').split(',').filter(Boolean),
    removed: (q.get('x') || '').split(',').filter(Boolean).map(Number),
    shown: q.get('p') === '1'
  };
  function syncUrl() {
    var p = new URLSearchParams();
    if (S.city) p.set('c', S.city);
    if (S.who > -1) p.set('w', S.who);
    if (S.interests.length) p.set('i', S.interests.join(','));
    if (S.removed.length) p.set('x', S.removed.join(','));
    if (S.shown) p.set('p', '1');
    try { history.replaceState(null, '', location.pathname + (p.toString() ? '?' + p : '')); } catch (e) {}
  }

  /* ---------- step 1: city ---------- */
  function renderCity() {
    $('#q-city').innerHTML = ['tokyo', 'osaka'].map(function (c) {
      return '<label class="path"><input type="radio" name="city" value="' + c + '"' + (S.city === c ? ' checked' : '') + '>' +
        '<span class="card"><img src="' + img(c, 900) + '" alt=""><b>' + esc(U[c]) + '</b></span></label>';
    }).join('');
    $('#q-city').onchange = function (e) { S.city = e.target.value; renderWhat(); update(); };
  }
  /* ---------- step 2: who ---------- */
  function renderWho() {
    $('#q-who').innerHTML = U.who.map(function (w, i) {
      return '<label class="chip"><input type="radio" name="who" value="' + i + '"' + (S.who === i ? ' checked' : '') + '><span>' + esc(w) + '</span></label>';
    }).join('');
    $('#q-who').onchange = function (e) { S.who = +e.target.value; update(); };
  }
  /* ---------- step 3: what (only interests that have something in the chosen city) ---------- */
  function available(id) {
    if (!S.city) return true;
    var hasTour = D.tours.some(function (t) { return t.city === S.city && t.interests.indexOf(id) > -1; });
    var tips = D.tips[S.city] || {};
    var hasTip = Object.keys(tips).some(function (k) { return tips[k].interest === id; });
    return hasTour || hasTip;
  }
  function renderWhat() {
    var list = D.interests.filter(function (it) { return available(it.id); });
    S.interests = S.interests.filter(function (id) { return list.some(function (it) { return it.id === id; }); });
    $('#q-what').innerHTML = list.map(function (it) {
      var on = S.interests.indexOf(it.id) > -1;
      return '<label class="tile"><input type="checkbox" value="' + it.id + '"' + (on ? ' checked' : '') + '>' +
        '<span class="tile-card"><img src="' + img(it.photo, 600) + '" alt="" loading="lazy"><b>' + esc(it.label[lang]) + '</b></span></label>';
    }).join('');
    $('#q-what').onchange = function () {
      S.interests = [].map.call($('#q-what').querySelectorAll('input:checked'), function (i) { return i.value; });
      update();
    };
  }

  /* ---------- the plan ---------- */
  function build() {
    var kidsOut = false;
    var picks = D.tours.filter(function (t) {
      if (t.city !== S.city || S.removed.indexOf(t.gyg_id) > -1) return false;
      if (!t.interests.some(function (i) { return S.interests.indexOf(i) > -1; })) return false;
      if (S.who === KIDS && (t.not_for || []).indexOf('kids') > -1) { kidsOut = true; return false; }
      return true;
    });
    // order by the order the visitor ranked interests
    picks.sort(function (a, b) { return rank(a) - rank(b); });
    function rank(t) { return Math.min.apply(null, t.interests.map(function (i) { var k = S.interests.indexOf(i); return k < 0 ? 99 : k; })); }

    var days = [];
    picks.filter(function (t) { return t.slots[0] !== 'fullday'; }).forEach(function (t) {
      var placed = false;
      for (var d = 0; d < days.length && !placed; d++) {
        for (var s = 0; s < t.slots.length; s++) { if (!days[d][t.slots[s]]) { days[d][t.slots[s]] = { tour: t }; placed = true; break; } }
      }
      if (!placed) { var nd = {}; nd[t.slots[0]] = { tour: t }; days.push(nd); }
    });
    var tips = D.tips[S.city] || {};
    if (!days.length && !picks.some(function (t) { return t.slots[0] === 'fullday'; })) days.push({}); // tips-only day
    var used = {}; // each free tip appears once in the whole plan
    days.forEach(function (d) { SLOTS.forEach(function (s) { if (!d[s] && tips[s] && !used[s]) { d[s] = { tip: tips[s] }; used[s] = 1; } }); });
    picks.filter(function (t) { return t.slots[0] === 'fullday'; }).forEach(function (t) {
      var tip = tips.after_daytrip && !used.after ? { tip: tips.after_daytrip } : null;
      used.after = 1;
      days.push({ fullday: { tour: t }, evening: tip });
    });
    return { days: days, kidsOut: kidsOut };
  }

  function card(item, slot) {
    if (item.tip) {
      var t = item.tip;
      return '<article class="stop is-tip"><img src="' + img(t.photo, 500) + '" alt="" loading="lazy">' +
        '<div class="stop-body"><span class="stop-badge free">' + esc(U.free) + '</span><h4>' + esc(t.title[lang]) + '</h4><p>' + esc(t.text[lang]) + '</p></div></article>';
    }
    var tour = item.tour;
    var es = tour.spanish ? ' <span class="es-badge">' + esc({ es: 'En español', ja: 'スペイン語対応', en: 'In Spanish' }[lang]) + '</span>' : '';
    return '<article class="stop" data-id="' + tour.gyg_id + '"><img src="' + img(D.interests.filter(function (i) { return i.id === tour.interests[0]; })[0].photo, 500) + '" alt="" loading="lazy">' +
      '<div class="stop-body"><span class="stop-badge">GetYourGuide</span>' + es + '<h4>' + esc(tour.title[lang]) + '</h4><p>' + esc(tour.why[lang]) + '</p>' +
      '<div class="stop-actions"><button type="button" class="btn btn-shu btn-sm" data-book>' + esc(U.book) + '</button>' +
      '<a class="tour-link" href="' + tour.link + '" target="_blank" rel="sponsored noopener">' + esc(U.gyg) + '</a>' +
      '<button type="button" class="stop-remove" data-remove>' + esc(U.remove) + '</button></div>' +
      '<div class="stop-widget" hidden></div></div></article>';
  }

  function summary(plan) {
    var city = U[S.city];
    var lines = [U.plan_h.replace('{city}', city) + (S.who > -1 ? ' — ' + U.who[S.who] : '')];
    plan.days.forEach(function (d, i) {
      var parts = [];
      ['fullday'].concat(SLOTS).forEach(function (s) {
        if (!d[s]) return;
        var name = d[s].tour ? d[s].tour.title[lang] + ' (GetYourGuide)' : d[s].tip.title[lang];
        parts.push(U[s] + ': ' + name);
      });
      lines.push(U.day + ' ' + (i + 1) + ' — ' + parts.join(' / '));
    });
    return lines.join('\n');
  }

  function renderPlan() {
    var out = $('#result');
    if (!S.shown) { out.hidden = true; return; }
    out.hidden = false;
    if (!S.city || !S.interests.length) { $('#plan').innerHTML = '<p class="plan-empty">' + esc(U.empty) + '</p>'; $('#after').hidden = true; return; }
    var plan = build();
    $('#plan-h').textContent = U.plan_h.replace('{city}', U[S.city]);
    var html = plan.kidsOut ? '<p class="tour-note">' + esc(U.kids) + '</p>' : '';
    plan.days.forEach(function (d, i) {
      html += '<section class="day fade is-in"><h3><span>' + esc(U.day) + ' ' + (i + 1) + '</span></h3><ol class="slots">';
      ['fullday'].concat(SLOTS).forEach(function (s) {
        if (!d[s]) return;
        html += '<li class="slot slot-' + s + '"><span class="slot-label">' + esc(U[s]) + '</span>' + card(d[s], s) + '</li>';
      });
      html += '</ol></section>';
    });
    $('#plan').innerHTML = html;
    $('#after').hidden = false;
    var sum = summary(plan);
    var base = '../plan/?from=dia&c=' + S.city + '&w=' + S.who + '&i=' + S.interests.join(',') + '&dia=' + encodeURIComponent(sum);
    $('#send').href = base + '&goto=travel';
    [].forEach.call(document.querySelectorAll('[data-upsell]'), function (a) { a.href = base + '&goto=' + a.getAttribute('data-upsell'); });
  }

  /* booking widget opens inline, on demand */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-book]');
    if (b) {
      var stop = b.closest('.stop'), box = $('.stop-widget', stop);
      if (!box.firstChild) {
        box.innerHTML = '<div data-gyg-href="https://widget.getyourguide.com/default/availability.frame" data-gyg-tour-id="' + stop.getAttribute('data-id') +
          '" data-gyg-locale-code="' + LOCALE + '" data-gyg-currency="' + CUR + '" data-gyg-widget="availability" data-gyg-partner-id="' + PID + '" data-gyg-cmp="arma-tu-dia" data-vj-link="' + stop.querySelector('.tour-link').href + '"></div>';
      }
      box.hidden = !box.hidden;
      b.textContent = box.hidden ? U.book : U.hide;
      return;
    }
    var r = e.target.closest('[data-remove]');
    if (r) { S.removed.push(+r.closest('.stop').getAttribute('data-id')); update(); }
  });

  function update() {
    var ready = S.city && S.interests.length;
    $('#build').disabled = !ready;
    syncUrl();
    if (S.shown) renderPlan();
  }

  $('#build').addEventListener('click', function () {
    S.shown = true; S.removed = []; update(); renderPlan();
    $('#result').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
  $('#copy').addEventListener('click', function () {
    var btn = this;
    (navigator.clipboard ? navigator.clipboard.writeText(location.href) : Promise.reject()).then(function () {
      btn.textContent = U.copied; setTimeout(function () { btn.textContent = U.copy; }, 2000);
    }).catch(function () { prompt('', location.href); });
  });

  renderCity(); renderWho(); renderWhat(); update(); renderPlan();
})();
