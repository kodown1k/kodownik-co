/* Przełącznik motywu wszystkich stron (ten sam klucz localStorage „motyw”, więc wybór obowiązuje na całej stronie);
   napisy idą za <html lang> (pl albo en). Przejście „Eclipse” z claude-telemetry (apps/frontend/src/composables/useTheme.ts @ db76736):
   View Transitions + clip-path w kształcie plamy oleju. Bez View Transitions albo przy prefers-reduced-motion zmiana jest
   natychmiastowa. Na stronie z szyną spisu (.szyna) podświetla też bieżącą pozycję. */
(function () {
  var root = document.documentElement;
  var przycisk = document.querySelector('.motyw');
  var system = window.matchMedia('(prefers-color-scheme: dark)');
  var malyRuch = window.matchMedia('(prefers-reduced-motion: reduce)');
  var en = root.lang === 'en';

  function biezacy() {
    var v = root.dataset.theme;
    if (v === 'light' || v === 'dark') return v;
    return system.matches ? 'dark' : 'light';
  }

  function odswiezPrzycisk() {
    var ciemny = biezacy() === 'dark';
    przycisk.querySelector('.napis').textContent = en ? (ciemny ? 'Light' : 'Dark') : (ciemny ? 'Jasny' : 'Ciemny');
    przycisk.setAttribute('aria-label', en ? (ciemny ? 'Switch to light theme' : 'Switch to dark theme')
      : (ciemny ? 'Przełącz na jasny motyw' : 'Przełącz na ciemny motyw'));
    przycisk.setAttribute('aria-pressed', String(ciemny));
    document.querySelectorAll('meta[name="theme-color"]').forEach(function (m) {
      m.setAttribute('content', ciemny ? '#1F1E1D' : '#EEF0F4');
    });
  }

  function zastosuj(cel) {
    root.dataset.theme = cel;
    try { localStorage.setItem('motyw', cel); } catch (e) { /* bez zapisu wybór trwa do odświeżenia */ }
    odswiezPrzycisk();
  }

  /* Plama oleju to nie koło: obwód to suma niskich harmonicznych (3, 5, 7 i 13 płatów), 72 kąty, seed obraca fazę. */
  function plama(cx, cy, promien, seed) {
    var PUNKTY = 72, amp = 0.28, czesci = [];
    for (var i = 0; i < PUNKTY; i++) {
      var t = (i / PUNKTY) * Math.PI * 2;
      var szum = Math.sin(3 * t + seed * 1.3) * 0.45 + Math.sin(5 * t + seed * 0.7) * 0.28
        + Math.sin(7 * t + seed * 2.1) * 0.16 + Math.sin(13 * t + seed * 0.4) * 0.08;
      var r = promien * (1 + amp * szum);
      czesci.push((cx + r * Math.cos(t)).toFixed(1) + 'px ' + (cy + r * Math.sin(t)).toFixed(1) + 'px');
    }
    return 'polygon(' + czesci.join(',') + ')';
  }

  function przelacz(zdarzenie) {
    var cel = biezacy() === 'dark' ? 'light' : 'dark';
    if (!document.startViewTransition || malyRuch.matches) { zastosuj(cel); return; }
    var x, y;
    if (zdarzenie && zdarzenie.detail > 0) { x = zdarzenie.clientX; y = zdarzenie.clientY; }
    else { var p = przycisk.getBoundingClientRect(); x = p.left + p.width / 2; y = p.top + p.height / 2; }
    var koniec = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.classList.add('zmiana-motywu');
    var przejscie = document.startViewTransition(function () { zastosuj(cel); });
    przejscie.ready.then(function () {
      var seed = Math.random() * Math.PI * 2;
      root.animate(
        { clipPath: [plama(x, y, 0, seed), plama(x, y, koniec * 0.45, seed + 0.4), plama(x, y, koniec * 1.08, seed + 0.8)],
          offset: [0, 0.45, 1] },
        { duration: 780, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' }
      );
    }).catch(function () { /* przejście przerwane: motyw i tak jest już zmieniony */ });
    przejscie.finished.finally(function () { root.classList.remove('zmiana-motywu'); });
  }

  /* Przełącznik języka (a[data-jezyk]) zapisuje wybór w ciasteczku „jezyk”: nginx przekierowuje / na /en/ według
     Accept-Language tylko wtedy, gdy nikt nie wybrał (deploy/nginx-jezyk.conf). /?pl zapisuje polski także po wejściu z linku. */
  function zapiszJezyk(j) { document.cookie = 'jezyk=' + j + '; path=/; max-age=31536000; samesite=lax; secure'; }
  Array.prototype.forEach.call(document.querySelectorAll('a[data-jezyk]'), function (a) {
    a.addEventListener('click', function () { zapiszJezyk(a.dataset.jezyk); });
  });
  if (location.search === '?pl') zapiszJezyk('pl');

  if (przycisk) {
    przycisk.addEventListener('click', przelacz);
    system.addEventListener('change', odswiezPrzycisk);
    odswiezPrzycisk();
    przycisk.hidden = false;
  }

  /* Szyna spisu: podświetlenie paragrafu, który właśnie jest u góry ekranu. */
  if (!document.querySelector('.szyna') || !('IntersectionObserver' in window)) return;
  var linki = {};
  Array.prototype.forEach.call(document.querySelectorAll(".szyna a[href^='#']"), function (a) { linki[a.getAttribute('href').slice(1)] = a; });
  var biezacyLink = null;
  var io = new IntersectionObserver(function (wpisy) {
    wpisy.forEach(function (w) {
      if (!w.isIntersecting) return;
      if (biezacyLink) biezacyLink.classList.remove('tu');
      biezacyLink = linki[w.target.id];
      if (biezacyLink) biezacyLink.classList.add('tu');
    });
  }, { rootMargin: '0px 0px -70% 0px' });
  Object.keys(linki).map(function (id) { return document.getElementById(id); }).filter(Boolean).forEach(function (c) { io.observe(c); });
})();
