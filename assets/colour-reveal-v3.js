/*!
 * colour-reveal-v3.js v3.0 (11.12.2026) · Müller hero, local preview
 * The hero plays in black and white, exactly as v1.8. One round window at the cursor (or finger)
 * shows the original colour footage. The window sits exactly where the pointer is in every frame:
 * no trail, no residue, no easing, no fade in and no fade out. It appears on the first real move
 * inside the hero and is gone in the same frame the pointer leaves the hero, the window loses focus
 * or the finger lifts. A resting mouse inside the hero keeps its window (like a torch).
 *
 * Rules this file keeps:
 *  - Only real pixels of the frame-aligned colour video are drawn. The window decides only where
 *    (a solid core to 86 % of the radius, then a slim soft rim, alpha 1..0); it never adds a colour
 *    of its own: no dye, no tint, no blend mode, no filter on the picture.
 *  - If the colour video is not ready, seeking, or more than about one frame away from the
 *    black-and-white video, nothing is drawn (plain black and white, never a tint).
 *  - Starts fully black and white: the browser's own move events at load, pointer-enter,
 *    untrusted events and 0,0 positions never switch the window on; a tap or press counts as real.
 *
 * Reveal size (radius as a share of the hero width): S 12 %, M 18 % (default), L 26 % on desktop;
 * on phones (hero narrower than 700 px) 5/3 x that: S 20 %, M 30 %, L 43 %.
 * Pick it with ?reveal=s|m|l or the "Reveal size" buttons the review bar gets.
 *
 * Colour file names: the black-and-white file name with "-colour" before the extension
 * (hero-24s.mp4 -> hero-24s-colour.mp4).
 *
 * Drop-in (just before </body>, page needs <section class="hero" id="hero"> and <video id="bg">):
 *   <!--colour-reveal--><link rel="stylesheet" href="assets/colour-reveal-v3.css?v=3.0"><script src="assets/colour-reveal-v3.js?v=3.0"></script><script>ColourReveal.mount();</script><!--/colour-reveal-->
 * ?colour=cursor|bw|full picks the mode (default cursor). If the page has a review bar
 * (.ui .controls), mount() adds "Colour: Cursor / B&W / Full colour · Reveal size: S / M / L".
 *
 * Changelog
 *  v3.0 (11.12.2026): instant window (Raoul on v2.2: "too long residues… blending out too slow…
 *   it's more of an immediate following the cursor"). Trail, hold and fade removed; one circle drawn
 *   at the live pointer position every frame; hidden at once on leaving the hero, window blur, tab
 *   hidden, finger lift; slimmer rim (soft only in the outer 14 % of the radius, a shape, not a
 *   fade over time); no quarter-size mask any more, the circle is drawn straight at screen sharpness.
 *  v2.2 (11.12.2026): black and white at load, real-move guard, cursor-sized window with trail.
 *  v2.1 / v2.0 (11.12.2026): bigger reveal with trail; replaced the WebGL fluid trail of v1.0.
 */
(function (root) {
  'use strict';

  var SIZES = { s: 0.12, m: 0.18, l: 0.26 }, PHONE = 5 / 3;
  // Window shape: solid to 86 % of the radius, then a smoothstep rim to 0 at the edge.
  var PROFILE = [[0, 1], [0.86, 1], [0.895, 0.844], [0.93, 0.5], [0.965, 0.156], [1, 0]];

  function colourName(src) { return src ? src.replace(/(\.[a-z0-9]+)(\?.*)?$/i, '-colour$1$2') : ''; }

  function init(o) {
    var hero = o.hero, bw = o.video, mode = o.mode || 'cursor';
    var sizeKey = SIZES[o.size] ? o.size : 'm';

    var cv = document.createElement('video');
    cv.muted = true; cv.defaultMuted = true; cv.loop = true; cv.playsInline = true; cv.preload = 'auto';
    cv.setAttribute('muted', ''); cv.setAttribute('playsinline', ''); cv.setAttribute('aria-hidden', 'true');
    cv.className = 'cr-colour';
    bw.parentNode.insertBefore(cv, bw);

    var out = document.createElement('canvas'); out.className = 'cr-canvas'; out.setAttribute('aria-hidden', 'true');
    bw.parentNode.insertBefore(out, bw.nextSibling);
    var ctx = out.getContext('2d');
    hero.classList.add('cr-v3');

    var W = 2, H = 2, K = 1;
    function size() {
      var r = hero.getBoundingClientRect(), dpr = Math.min(root.devicePixelRatio || 1, 1.5);
      W = Math.max(2, Math.round(r.width)); H = Math.max(2, Math.round(r.height));
      out.width = Math.round(W * dpr); out.height = Math.round(H * dpr); K = out.width / W;
      drawn = false;
    }
    var drawn = false;
    size();
    root.addEventListener('resize', size);
    if (root.ResizeObserver) new ResizeObserver(size).observe(hero);

    function radiusPx() {
      if (o.radius) return o.radius * W;
      return W * SIZES[sizeKey] * (W < 700 ? PHONE : 1);
    }

    // ---- Keep the colour copy on the black-and-white video's file and clock ----
    function syncSrc() {
      var want = colourName(bw.currentSrc || bw.getAttribute('src') || '');
      if (want && cv.getAttribute('src') !== want) { cv.setAttribute('src', want); cv.load(); }
    }
    var mtB = -1, mtC = -1, atB = -1e9, atC = -1e9, rvfc = 'requestVideoFrameCallback' in HTMLVideoElement.prototype;
    if (rvfc) {
      var onB = function (n, m) { mtB = m.mediaTime; atB = performance.now(); bw.requestVideoFrameCallback(onB); };
      var onC = function (n, m) { mtC = m.mediaTime; atC = performance.now(); cv.requestVideoFrameCallback(onC); };
      bw.requestVideoFrameCallback(onB); cv.requestVideoFrameCallback(onC);
    }
    function wrap(d) { var D = bw.duration || 24; if (d > D / 2) d -= D; else if (d < -D / 2) d += D; return d; }
    function follow(hard) {
      if (mode === 'bw' || cv.readyState < 1) return;
      if (bw.paused) {
        if (!cv.paused) cv.pause();
        if (Math.abs(cv.currentTime - bw.currentTime) > 0.01 && !cv.seeking) cv.currentTime = bw.currentTime;
        return;
      }
      if (cv.paused) { var pr = cv.play(); if (pr && pr.catch) pr.catch(function () {}); }
      var d = wrap(bw.currentTime - cv.currentTime);
      if (hard || Math.abs(d) > 0.15) { if (!cv.seeking) cv.currentTime = bw.currentTime; cv.playbackRate = 1; }
      else if (Math.abs(d) > 0.008) cv.playbackRate = Math.max(0.9, Math.min(1.1, 1 + d * 1.5));
      else if (cv.playbackRate !== 1) cv.playbackRate = 1;
    }
    // True only when the colour frame on screen is the same moment as the black-and-white frame.
    var lastDrift = 0;
    function inSync() {
      if (cv.readyState < 2 || cv.seeking || bw.seeking || !cv.videoWidth) return false;
      if (bw.paused) { lastDrift = Math.abs(cv.currentTime - bw.currentTime); return cv.paused && lastDrift < 0.02; }
      // Frame times only when the browser reported both within the last 0.15 s; otherwise the clocks.
      var t = performance.now(), fresh = rvfc && t - atB < 150 && t - atC < 150;
      var d = fresh ? wrap(mtB - mtC) : wrap(bw.currentTime - cv.currentTime);
      lastDrift = Math.abs(d);
      return lastDrift < (fresh ? 0.045 : 0.06);
    }
    ['loadstart', 'loadedmetadata'].forEach(function (e) { bw.addEventListener(e, syncSrc); });
    ['play', 'pause', 'seeked', 'playing'].forEach(function (e) { bw.addEventListener(e, function () { follow(true); }); });
    cv.addEventListener('loadeddata', function () { follow(true); });
    syncSrc();

    // ---- Pointer and finger: the window lives exactly where the pointer is, nothing else ----
    // A move counts only once the pointer has really moved: the first position the browser reports
    // (also its own move events while the page loads under a resting mouse) is only remembered.
    var lastXY = null, active = false, finger = false, px = 0, py = 0, moveAt = 0;
    function realMove(e, x, y) {
      if (!e.isTrusted || (x === 0 && y === 0)) return false;
      var same = lastXY && lastXY[0] === x && lastXY[1] === y, first = !lastXY;
      lastXY = [x, y];
      return !first && !same;
    }
    function inHero(x, y) {
      var r = hero.getBoundingClientRect();
      return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    }
    function show(x, y, t) {
      if (!inHero(x, y)) { hide(); return; }
      px = x; py = y; moveAt = t || performance.now(); active = true;
    }
    // Hide at once: the canvas is wiped in the same event, not on a later frame.
    function hide() { active = false; if (mode === 'cursor') { clear(); drawn = false; } }
    root.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') { if (e.isTrusted && active) show(e.clientX, e.clientY, e.timeStamp); return; }
      if (realMove(e, e.clientX, e.clientY)) show(e.clientX, e.clientY, e.timeStamp);
      else if (active && e.isTrusted && !inHero(e.clientX, e.clientY)) hide();
    }, { passive: true });
    root.addEventListener('pointerdown', function (e) { if (e.isTrusted && (e.clientX || e.clientY)) { lastXY = [e.clientX, e.clientY]; show(e.clientX, e.clientY, e.timeStamp); } }, { passive: true });
    hero.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'touch') hide(); });
    root.addEventListener('pointerup', function (e) { if (e.pointerType === 'touch') hide(); });
    // A finger that starts scrolling the page gets a pointer cancel; the touch events below keep
    // the window under the finger until it lifts.
    root.addEventListener('pointercancel', function (e) { if (e.pointerType !== 'touch') hide(); });
    root.addEventListener('touchstart', function (e) { var p = e.touches[0]; if (p && e.isTrusted) { finger = true; lastXY = [p.clientX, p.clientY]; show(p.clientX, p.clientY, e.timeStamp); } }, { passive: true });
    root.addEventListener('touchmove', function (e) { var p = e.touches[0]; if (p && e.isTrusted && finger) show(p.clientX, p.clientY, e.timeStamp); }, { passive: true });
    root.addEventListener('touchend', function (e) { if (!e.touches.length) { finger = false; hide(); } }, { passive: true });
    root.addEventListener('touchcancel', function () { finger = false; hide(); }, { passive: true });
    document.addEventListener('mouseleave', hide);
    root.addEventListener('blur', hide);
    document.addEventListener('visibilitychange', function () { if (document.hidden) hide(); });

    function clear() { ctx.globalCompositeOperation = 'source-over'; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, out.width, out.height); }
    // Where the colour video lands on the canvas (cover fit, centred), in canvas pixels.
    function fit() {
      var vw = cv.videoWidth, vh = cv.videoHeight, s = Math.max(out.width / vw, out.height / vh);
      return { s: s, x: (out.width - vw * s) / 2, y: (out.height - vh * s) / 2, w: vw * s, h: vh * s };
    }
    var last = { x: -1, y: -1, at: 0, moveAt: 0, r: 0 };
    function drawWindow() {
      var r = hero.getBoundingClientRect();
      var cx = (px - r.left) * K, cy = (py - r.top) * K, R = radiusPx() * K;
      clear();
      // 1) the window shape as alpha (solid core, slim soft rim)
      var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
      for (var i = 0; i < PROFILE.length; i++) g.addColorStop(PROFILE[i][0], 'rgba(0,0,0,' + PROFILE[i][1] + ')');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
      // 2) the real colour pixels, only where the shape is (only the square around the window)
      ctx.globalCompositeOperation = 'source-in';
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      var f = fit();
      var bx = Math.max(0, Math.floor(cx - R)), by = Math.max(0, Math.floor(cy - R));
      var bx2 = Math.min(out.width, Math.ceil(cx + R)), by2 = Math.min(out.height, Math.ceil(cy + R));
      if (bx2 > bx && by2 > by) {
        ctx.drawImage(cv, (bx - f.x) / f.s, (by - f.y) / f.s, (bx2 - bx) / f.s, (by2 - by) / f.s, bx, by, bx2 - bx, by2 - by);
      }
      ctx.globalCompositeOperation = 'source-over';
      last.x = px - r.left; last.y = py - r.top; last.at = performance.now(); last.moveAt = moveAt; last.r = R / K;
      drawn = true;
    }
    function drawFull() {
      var f = fit();
      ctx.globalCompositeOperation = 'copy';
      ctx.drawImage(cv, f.x, f.y, f.w, f.h);
      ctx.globalCompositeOperation = 'source-over';
      drawn = true;
    }

    var visible = true;
    if (root.IntersectionObserver) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }).observe(hero);
    function step() {
      requestAnimationFrame(step);
      if (!visible || document.hidden || mode === 'bw') return;
      follow(false);
      if (mode === 'cursor' && !active) { if (drawn) { clear(); drawn = false; } return; }
      if (!inSync()) { if (drawn) { clear(); drawn = false; } return; }
      if (mode === 'full') drawFull(); else drawWindow();
    }
    requestAnimationFrame(step);

    function setMode(m) {
      mode = m; hero.setAttribute('data-colour', m);
      clear(); drawn = false;
      if (m === 'bw') cv.pause();
      else follow(true);
    }
    function setSize(k) { if (SIZES[k]) { sizeKey = k; hero.setAttribute('data-reveal', k); } }
    setMode(mode); setSize(sizeKey);

    return {
      setMode: setMode, setSize: setSize, colourVideo: cv, canvas: out, webgl: false,
      get mode() { return mode; }, get size() { return sizeKey; },
      state: function () {
        return { inSync: inSync(), drift: lastDrift, radiusPx: radiusPx(), size: sizeKey, drawn: drawn, active: active,
          pointer: { x: px, y: py, at: moveAt }, lastDraw: { x: last.x, y: last.y, at: last.at, moveAt: last.moveAt, r: last.r } };
      }
    };
  }

  function mount(opts) {
    opts = opts || {};
    var hero = document.querySelector(opts.hero || '#hero'), video = document.querySelector(opts.video || '#bg');
    if (!hero || !video) return null;
    var q = new URLSearchParams(location.search);
    var m = (q.get('colour') || q.get('color') || opts.mode || 'cursor').toLowerCase();
    if (['cursor', 'bw', 'full'].indexOf(m) < 0) m = 'cursor';
    var sz = (q.get('reveal') || opts.size || 'm').toLowerCase();
    if (!SIZES[sz]) sz = 'm';
    var reduce = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var cr = init({ hero: hero, video: video, mode: m, size: sz, reduce: reduce, radius: opts.radius });
    root.ColourReveal.active = cr;

    var host = opts.controls === false ? null : document.querySelector('.ui .controls');
    if (host) {
      var setQ = function (k, v) { try { var u = new URL(location.href); u.searchParams.set(k, v); history.replaceState(null, '', u); } catch (e) {} };
      var g = document.createElement('div');
      g.className = 'group'; g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Colour under the cursor');
      g.innerHTML = '<span>Colour</span><button type="button" data-colour="cursor">Cursor</button><button type="button" data-colour="bw">B&amp;W</button><button type="button" data-colour="full">Full colour</button>';
      var after = host.querySelector('[aria-label="Saved versions"]');
      if (after && after.parentNode === host) host.insertBefore(g, after.nextSibling); else host.appendChild(g);
      var g2 = document.createElement('div');
      g2.className = 'group'; g2.setAttribute('role', 'group'); g2.setAttribute('aria-label', 'Reveal size');
      g2.innerHTML = '<span>Reveal size</span><button type="button" data-reveal="s" aria-label="Small">S</button><button type="button" data-reveal="m" aria-label="Medium">M</button><button type="button" data-reveal="l" aria-label="Large">L</button>';
      host.insertBefore(g2, g.nextSibling);
      var cb = g.querySelectorAll('button'), sb = g2.querySelectorAll('button');
      var mark = function () {
        cb.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.colour === cr.mode ? 'true' : 'false'); });
        sb.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.reveal === cr.size ? 'true' : 'false'); });
      };
      cb.forEach(function (b) { b.addEventListener('click', function () { cr.setMode(b.dataset.colour); mark(); setQ('colour', b.dataset.colour); }); });
      sb.forEach(function (b) { b.addEventListener('click', function () { cr.setSize(b.dataset.reveal); mark(); setQ('reveal', b.dataset.reveal); }); });
      mark();
    }
    return cr;
  }

  root.ColourReveal = { init: init, mount: mount, version: '3.0' };
})(window);
