/* mobile-tiles-v251.js · v1.0 (12.12.2026)
   Phones only (max-width 781 px). Draws each tile's curve in step with the page's own count-up:
   the page adds .is-on to a .rc and counts up over 1800 ms with ease-out cubic; this script starts in the same frame,
   uses the same timing, wipes the line and fill in from the left and moves the yellow dot along the line tip.
   Reduced motion: curves shown complete at once. Desktop: does nothing, clears anything it set.
   Load after the page's sections script (before </body>). Changelog: v1.0 first version. */
(function () {
  var mq = window.matchMedia('(max-width: 781px)'), rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var D = 1800, root = document.documentElement, mo = null;
  function ease(k) { return 1 - Math.pow(1 - k, 3); }
  function defs() {
    if (document.getElementById('mtFill')) return;
    var ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg');
    s.setAttribute('width', '0'); s.setAttribute('height', '0'); s.setAttribute('aria-hidden', 'true'); s.style.position = 'absolute';
    s.innerHTML = '<defs><linearGradient id="mtFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".55" stop-color="#fff" stop-opacity=".18"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>';
    document.body.appendChild(s);
  }
  function set(rc, e) {
    var cv = rc.querySelector('.cv'); if (!cv) return;
    var svg = cv.querySelector('svg'), ln = cv.querySelector('.ln'), dot = cv.querySelector('.dot'); if (!svg || !ln) return;
    var L = ln.getTotalLength(), p = ln.getPointAtLength(L * e), vb = svg.viewBox.baseVal;
    var fx = (p.x - vb.x) / vb.width, fy = (p.y - vb.y) / vb.height;
    svg.style.clipPath = 'inset(-12px ' + ((1 - fx) * 100).toFixed(3) + '% -12px -12px)';
    if (dot) { dot.style.left = (fx * 100).toFixed(3) + '%'; dot.style.top = (fy * 100).toFixed(3) + '%'; }
  }
  function draw(rc) {
    if (rc.dataset.mt) return; rc.dataset.mt = '1'; rc.classList.add('mt-go');
    if (rm) { set(rc, 1); return; }
    var t0 = null;
    function f(t) { if (!mq.matches) return; if (!t0) t0 = t; var k = Math.min(1, (t - t0) / D); set(rc, ease(k)); if (k < 1) requestAnimationFrame(f); }
    requestAnimationFrame(f);
  }
  function on() {
    root.classList.add('mt-on'); defs();
    var tiles = document.querySelectorAll('.ms .cs-res .rc');
    tiles.forEach(function (rc) { if (rc.classList.contains('is-on')) draw(rc); });
    if (!mo && 'MutationObserver' in window) {
      mo = new MutationObserver(function (m) { m.forEach(function (x) { var rc = x.target; if (rc.classList.contains('is-on')) draw(rc); }); });
      tiles.forEach(function (rc) { mo.observe(rc, { attributes: true, attributeFilter: ['class'] }); });
    }
    // No IntersectionObserver in the page (very old browsers): show everything complete
    if (!('IntersectionObserver' in window)) tiles.forEach(function (rc) { rc.classList.add('is-on'); draw(rc); });
  }
  function off() {
    root.classList.remove('mt-on'); if (mo) { mo.disconnect(); mo = null; }
    document.querySelectorAll('.ms .cs-res .rc').forEach(function (rc) {
      rc.classList.remove('mt-go'); delete rc.dataset.mt;
      var svg = rc.querySelector('.cv svg'), dot = rc.querySelector('.cv .dot');
      if (svg) svg.style.clipPath = ''; if (dot) { dot.style.left = ''; dot.style.top = ''; }
    });
  }
  function apply() { if (mq.matches) on(); else off(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply); else apply();
  if (mq.addEventListener) mq.addEventListener('change', apply); else if (mq.addListener) mq.addListener(apply);
})();
