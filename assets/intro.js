/* Müller intro v1.1 (11.12.2026): "The line that opens the city".
   A hairline is drawn across a black field, the letters of Müller rise out of it, the umlaut dots land last,
   an italic line settles beneath, then the field splits along the hairline and the film is already running.
   The wordmark is built on the hero wordmark's exact place, so the hand-over is invisible.
   Needs: intro.css, the head decision script (sets html.ix-run), <div class="ix" id="ix"> after <body>.
   ?intro=1 forces, ?intro=0 disables, ?ixt=<ms> freezes the timeline at one point (review frames). Timings: MOTION-SPEC.md. */
(function () {
  'use strict';
  var d = document.documentElement, q = new URLSearchParams(location.search);
  var FREEZE = q.has('ixt') ? Math.max(0, parseFloat(q.get('ixt')) || 0) : null;
  var E = { draw:'cubic-bezier(.77,0,.175,1)', out:'cubic-bezier(.16,1,.3,1)', settle:'cubic-bezier(.22,1,.36,1)',
            inn:'cubic-bezier(.7,0,.84,0)', split:'cubic-bezier(.87,0,.13,1)', soft:'cubic-bezier(.4,0,.2,1)' };
  var OPEN = 2900, OPEN_LEN = 1150, GATE = 700, FONT_CAP = 1200, VBW = 1208, VBH = 345;
  // Letter masks in wordmark units [x0, y0, x1, y1]; p = subpaths of the wordmark path (M, ü, dot, dot, l, l, e, e-counter, r)
  var LETTERS = [
    { p:[0], b:[-3, -6, 321, 345] },
    { p:[1], b:[349, 70, 580, 345], dots:[{ p:[2], b:[389, -6, 457, 64] }, { p:[3], b:[473, -6, 540, 64] }] },
    { p:[4], b:[608, -6, 675, 345] },
    { p:[5], b:[703, -6, 770, 345] },
    { p:[6, 7], b:[785, 60, 1054, 345] },
    { p:[8], b:[1068, 60, 1211, 345] }
  ];
  var st = 'idle', ix = null, A = [], P = [], timers = [], held = false, onSkip = null, w0 = 0;
  var hero = document.getElementById('hero'), h1 = hero && hero.querySelector('.wordmark'), tag = hero && hero.querySelector('.tagline');
  var v = document.getElementById('bg');

  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function px(n) { return n + 'px'; }
  function later(fn, ms) { var t = setTimeout(fn, ms); timers.push(t); return t; }
  function an(list, e, kf, o) { if (!o.fill) o.fill = 'both'; var a = e.animate(kf, o); list.push(a); return a; }

  /* Film: held on its first frame under the black field, started as the field opens */
  function guard() { if (held) v.pause(); }
  function holdVideo() { if (!v || q.has('t') || FREEZE !== null) return; held = true; v.pause(); v.addEventListener('play', guard); }
  function releaseVideo() {
    if (!v || !held) return; held = false; v.removeEventListener('play', guard);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    try { if (v.currentTime > 0.05) v.currentTime = 0; } catch (e) {}
    var p = v.play(); if (p && p.catch) p.catch(function () {});
  }

  function grainTile() {
    try {
      var c = document.createElement('canvas'), n = 160; c.width = c.height = n;
      var x = c.getContext('2d'), img = x.createImageData(n, n), a = img.data;
      for (var i = 0; i < a.length; i += 4) { var g = Math.random() * 255 | 0; a[i] = a[i + 1] = a[i + 2] = g; a[i + 3] = Math.random() < .5 ? 255 : 0; }
      x.putImageData(img, 0, 0); return 'url(' + c.toDataURL('image/png') + ')';
    } catch (e) { return 'none'; }
  }

  function mask(sub, b, down) {
    var w = b[2] - b[0], h = b[3] - b[1], m = el('div', 'ix-m'), i = el('div', down ? 'ix-i ix-dn' : 'ix-i');
    m.style.left = (b[0] / VBW * 100) + '%'; m.style.top = (b[1] / VBH * 100) + '%';
    m.style.width = (w / VBW * 100) + '%'; m.style.height = (h / VBH * 100) + '%';
    i.innerHTML = '<svg viewBox="' + b[0] + ' ' + b[1] + ' ' + w + ' ' + h + '" preserveAspectRatio="none" focusable="false"><path fill-rule="evenodd" d="' + sub + '"/></svg>';
    m.appendChild(i); return { m:m, i:i };
  }

  /* Build every piece on the hero's own measurements */
  function build() {
    var r = h1.getBoundingClientRect(), s = r.width / VBW, vw = window.innerWidth;
    var lineY = Math.round(r.bottom);
    var d0 = (h1.querySelector('path') || {}).getAttribute ? h1.querySelector('path').getAttribute('d') : '';
    var sub = d0.split(/(?=M)/), letters = sub.length === 9 ? LETTERS : [{ p:sub.map(function (_, k) { return k; }), b:[-3, -6, 1211, 349] }];
    ix.textContent = '';
    var g = {
      veil: el('div', 'ix-veil'), top: el('div', 'ix-p ix-top'), bot: el('div', 'ix-p ix-bot'),
      grain: el('div', 'ix-grain'), line: el('div', 'ix-line'), word: el('div', 'ix-word'), groups: [], rises: [], dots: [], caps: [], words: []
    };
    g.top.style.height = px(lineY + 1); g.bot.style.top = px(lineY);
    g.grain.style.backgroundImage = grainTile();
    g.line.style.top = px(lineY);
    g.word.style.left = px(r.left); g.word.style.top = px(r.top); g.word.style.width = px(r.width); g.word.style.height = px(r.height);
    letters.forEach(function (L) {
      var grp = el('div', 'ix-g'), m = mask(L.p.map(function (k) { return sub[k]; }).join(''), L.b, false);
      grp.appendChild(m.m); g.rises.push(m.i);
      (L.dots || []).forEach(function (D) { var dm = mask(sub[D.p[0]], D.b, true); grp.appendChild(dm.m); g.dots.push(dm.i); });
      grp._off = ((L.b[0] + L.b[2]) / 2 - VBW / 2) * 0.11 * s;
      g.word.appendChild(grp); g.groups.push(grp);
    });
    // Captions above the wordmark's left and right edges
    var capB = window.innerHeight - r.top + Math.max(10, r.height * 0.16);
    [['New York', 'left'], ['515 Madison Avenue', 'right']].forEach(function (c) {
      var cap = el('div', 'ix-cap'), mk = el('span', 'ix-mk'), t = el('span', null); t.textContent = c[0];
      mk.appendChild(t); cap.appendChild(mk); cap.style.bottom = px(capB);
      if (c[1] === 'left') cap.style.left = px(r.left); else cap.style.right = px(vw - r.right);
      g.caps.push(t); ix.appendChild(cap);
    });
    // Italic line on the tagline's exact place, same size and line breaks
    if (tag) {
      var cs = getComputedStyle(tag), tr = tag.getBoundingClientRect(), sp = tag.querySelectorAll('span');
      var two = sp.length > 1 && sp[1].getBoundingClientRect().top > sp[0].getBoundingClientRect().top + 2;
      var it = el('p', 'ix-it'); it.style.left = px(tr.left); it.style.top = px(tr.top);
      it.style.fontSize = cs.fontSize; it.style.lineHeight = cs.lineHeight;
      var lines = sp.length ? Array.prototype.map.call(sp, function (x) { return x.textContent; }) : [tag.textContent];
      if (!two) lines = [lines.join(' ')];
      lines.forEach(function (ln) {
        var row = el('span', 'ix-ln');
        ln.trim().split(/\s+/).forEach(function (wd, k) {
          if (k) row.appendChild(document.createTextNode(' '));
          var mk = el('span', 'ix-mk'), t = el('span', null); t.textContent = wd; mk.appendChild(t); row.appendChild(mk); g.words.push(t);
        });
        it.appendChild(row);
      });
      g.it = it;
    }
    [g.veil, g.top, g.bot, g.grain, g.line].forEach(function (e) { ix.insertBefore(e, ix.firstChild && ix.querySelector('.ix-cap')); });
    ix.appendChild(g.word); if (g.it) ix.appendChild(g.it);
    ix.classList.add('ix-built');
    return g;
  }

  /* Acts I to III: field, line, name, accent, line two */
  function actsOneToThree(g) {
    an(A, g.grain, [{ opacity:0 }, { opacity:.065 }], { duration:600, easing:'linear' });
    var jit = [], k; for (k = 0; k < 9; k++) jit.push({ transform:'translate(' + ((Math.random() * 120 - 60) | 0) + 'px,' + ((Math.random() * 120 - 60) | 0) + 'px)', easing:'steps(1, end)' });
    an(A, g.grain, jit, { duration:1000, iterations:Infinity, easing:'linear' });
    an(A, g.line, [{ transform:'scaleX(0)' }, { transform:'scaleX(1)' }], { delay:150, duration:900, easing:E.draw });
    an(A, g.line, [{ opacity:1 }, { opacity:.45 }], { delay:1700, duration:800, easing:E.soft, fill:'forwards' });
    g.caps.forEach(function (c, k) {
      an(A, c, [{ transform:'translateY(145%)' }, { transform:'translateY(0)' }], { delay:700 + k * 80, duration:900, easing:E.out });
      an(A, c, [{ transform:'translateY(0)' }, { transform:'translateY(-145%)' }], { delay:2150 + k * 40, duration:600, easing:E.inn, fill:'forwards' });
    });
    an(A, g.word, [{ transform:'scale(1.035)' }, { transform:'scale(1)' }], { duration:OPEN, easing:E.settle });
    g.groups.forEach(function (grp) {
      an(A, grp, [{ transform:'translateX(' + grp._off.toFixed(2) + 'px)' }, { transform:'translateX(0)' }], { delay:600, duration:1800, easing:E.settle });
    });
    g.rises.forEach(function (i, k) { an(A, i, [{ transform:'translateY(101%)' }, { transform:'translateY(0)' }], { delay:600 + k * 75, duration:1150, easing:E.out }); });
    g.dots.forEach(function (i, k) { an(A, i, [{ transform:'translateY(-101%)' }, { transform:'translateY(0)' }], { delay:1880 + k * 90, duration:640, easing:E.out }); });
    g.words.forEach(function (w, k) { an(A, w, [{ transform:'translateY(105%)' }, { transform:'translateY(0)' }], { delay:2250 + k * 55, duration:950, easing:E.out }); });
  }

  /* Act IV: the field opens along the hairline; the page takes over underneath */
  function actFour(g) {
    an(P, g.top, [{ transform:'translateY(0)' }, { transform:'translateY(-100%)' }], { duration:1100, easing:E.split, fill:'forwards' });
    an(P, g.bot, [{ transform:'translateY(0)' }, { transform:'translateY(100%)' }], { delay:40, duration:1100, easing:E.split, fill:'forwards' });
    an(P, g.line, [{ opacity:.45 }, { opacity:0 }], { duration:250, easing:'linear', fill:'forwards' });
    an(P, g.grain, [{ opacity:.065 }, { opacity:0 }], { duration:400, easing:'linear', fill:'forwards' });
    an(P, g.veil, [{ opacity:.55 }, { opacity:0 }], { duration:1400, easing:E.soft, fill:'forwards' });
    g.words.forEach(function (w, k) { an(P, w, [{ transform:'translateY(0)' }, { transform:'translateY(-105%)' }], { delay:k * 25, duration:420, easing:E.inn, fill:'forwards' }); });
    // Page elements: clipped in first, then the hold class comes off in the same frame (no flash)
    if (tag) an(P, tag, [{ clipPath:'inset(calc(100% + 2.2em) -3em -2em -3em)', transform:'translateY(.35em)' },
                         { clipPath:'inset(-2em -3em -2em -3em)', transform:'translateY(0)' }], { delay:520, duration:900, easing:E.out, fill:'backwards' });
    d.classList.remove('ix-run');
    hero.querySelectorAll('.addr, .seen').forEach(function (e) {
      var o = parseFloat(getComputedStyle(e).opacity); if (!(o >= 0)) o = 1;
      an(P, e, [{ opacity:0, transform:'translateY(8px)' }, { opacity:o, transform:'translateY(0)' }], { delay:750, duration:900, easing:E.out, fill:'backwards' });
    });
  }

  function cleanup() {
    timers.forEach(clearTimeout); timers = [];
    A.forEach(function (a) { try { a.cancel(); } catch (e) {} }); A = [];
    if (onSkip) { ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (t) { window.removeEventListener(t, onSkip, true); });
      window.removeEventListener('scroll', onScroll, true); window.removeEventListener('resize', onResize); onSkip = null; }
    d.classList.remove('ix-run', 'ix-rm');
    if (ix && ix.parentNode) ix.parentNode.removeChild(ix);
    ix = null; releaseVideo();
    if (h1 && (!document.activeElement || document.activeElement === document.body)) {
      if (!h1.hasAttribute('tabindex')) h1.setAttribute('tabindex', '-1');
      try { h1.focus({ preventScroll:true }); } catch (e) {}
    }
    st = 'done'; api.running = false;
    try { document.dispatchEvent(new CustomEvent('mb-intro-done')); } catch (e) {}
  }

  function openNow(g) {
    if (st !== 'play') return;
    st = 'open'; releaseVideo(); actFour(g);
    later(cleanup, OPEN_LEN);
  }

  function skip() {
    if (st === 'done' || st === 'fading' || !ix) return;
    st = 'fading'; timers.forEach(clearTimeout); timers = [];
    // Page complete underneath: page animations jump to their end, the hold comes off, the film starts
    P.forEach(function (a) { var t = a.effect && a.effect.target; if (t && !ix.contains(t)) { try { a.finish(); } catch (e) {} } });
    d.classList.remove('ix-run'); releaseVideo();
    ix.style.pointerEvents = 'none';
    var o = parseFloat(getComputedStyle(ix).opacity) || 1;
    var f = ix.animate([{ opacity:o }, { opacity:0 }], { duration:300, easing:E.soft, fill:'forwards' });
    f.onfinish = cleanup; later(cleanup, 600);
  }
  function onScroll() { if ((window.scrollY || 0) > 2) skip(); }
  function onResize() { if (Math.abs(window.innerWidth - w0) > 1) skip(); }

  function start() {
    if (st !== 'wait') return;
    if (!h1 || !hero || typeof h1.animate !== 'function') return cleanup();
    var g; try { g = build(); } catch (e) { return cleanup(); }
    st = 'play'; w0 = window.innerWidth; actsOneToThree(g);
    if (FREEZE !== null) {
      A.forEach(function (a) { a.pause(); a.currentTime = FREEZE; });
      if (FREEZE >= OPEN) { st = 'play'; actFour(g); P.forEach(function (a) { a.pause(); a.currentTime = FREEZE - OPEN; }); }
      if (FREEZE >= OPEN + OPEN_LEN) cleanup();
      return;
    }
    later(function gate() {
      if (st !== 'play') return;
      if (!v || v.readyState >= 3) return openNow(g);
      var go = function () { v.removeEventListener('canplay', go); openNow(g); };
      v.addEventListener('canplay', go); later(go, GATE);
    }, OPEN);
    later(skip, OPEN + GATE + OPEN_LEN + 3000); // watchdog
  }

  function boot() {
    if (!d.classList.contains('ix-run')) return;
    ix = document.getElementById('ix');
    if (!ix) { ix = el('div', 'ix'); ix.id = 'ix'; ix.setAttribute('aria-hidden', 'true'); document.body.insertBefore(ix, document.body.firstChild); }
    ix.classList.add('ix-on'); A = []; P = []; timers = [];
    api.running = true; st = 'wait';
    if (window.scrollY) window.scrollTo(0, 0);
    if (d.classList.contains('ix-rm') || (window.matchMedia('(prefers-reduced-motion: reduce)').matches && FREEZE === null)) {
      // Reduced motion: no movement, only a 400 ms fade from black to the finished page
      d.classList.remove('ix-run'); st = 'fading';
      var f = ix.animate([{ opacity:1 }, { opacity:0 }], { duration:400, easing:'linear', fill:'forwards' });
      f.onfinish = cleanup; later(cleanup, 700); return;
    }
    holdVideo();
    if (FREEZE === null) {
      onSkip = function () { skip(); };
      requestAnimationFrame(function () {
        if (!onSkip) return;
        ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (t) { window.addEventListener(t, onSkip, { capture:true, passive:true }); });
        window.addEventListener('scroll', onScroll, true); window.addEventListener('resize', onResize);
      });
    }
    var go = function () {
      var fonts = document.fonts && document.fonts.load ? Promise.all([
        document.fonts.load('italic 400 1em "Söhne Buch Kursiv"', 'Boutique agency for client acquisition'),
        document.fonts.load('400 1em "Söhne Mono Buch"', 'NEW YORK 515 MADISON AVENUE'),
        document.fonts.load('400 1em "Söhne Buch"', 'Boutique agency'),
        document.fonts.load('400 1em "Söhne"', 'Index')
      ]) : Promise.resolve();
      var cap = new Promise(function (res) { setTimeout(res, FREEZE !== null ? 4000 : FONT_CAP); });
      Promise.race([fonts.catch(function () {}), cap]).then(function () { requestAnimationFrame(start); });
    };
    if (document.hidden && FREEZE === null) {
      var vis = function () { if (!document.hidden) { document.removeEventListener('visibilitychange', vis); go(); } };
      document.addEventListener('visibilitychange', vis);
    } else go();
  }

  function replay() {
    if (st === 'wait' || st === 'play' || st === 'open' || st === 'fading') return;
    try { sessionStorage.setItem('mb-intro-seen', '1'); } catch (e) {}
    d.classList.add('ix-run'); boot();
  }

  var api = window.MBIntro = { running:false, skip:skip, replay:replay, version:'1.1' };
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('[data-intro-replay]'); if (b) { e.preventDefault(); replay(); }
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
