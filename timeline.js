// What we have delivered (decisions 77, 78). Wide screens (1025 px and up): the trunk runs left to right from our mark,
// the nine results branch above and below in turn, and the run plays once as the section arrives (reel 42: the trunk
// reaches a node, the node lights, its branch draws, its card arrives); then a spotlight moves to the next card every
// 4 s, a signal running the trunk to it (reel 23's lit step). 1024 and under: the depth carousel (reel 1196), one
// result in front, the side cards smaller, tilted back and veiled; it steps on every 4 s, holds while touched and
// resumes 3 s after the finger lifts; arrows, dots, swipe and the arrow keys work by hand. Every clock holds while the
// pointer or keyboard focus is on the timeline, the page is paused, the tab is hidden or the section is off screen.
// Reduced motion and ?still: the wide trunk drawn whole with no spotlight, the carousel without autoplay or glide.
(function () {
  const root = document.getElementById('delivered');
  if (!root) return;
  const html = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || /still/.test(location.search);
  const wideQ = matchMedia('(min-width: 1025px)');
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  const stage = root.querySelector('.tl-stage'), list = root.querySelector('.tl-list'), mark = root.querySelector('.tl-mark');
  const rail = root.querySelector('.tl-rail'), n = root.querySelector('.tl-ctl .n');
  const items = [...list.children], N = items.length;

  // the clock: wait(ms) resolves after ms in which motion was allowed; it polls on timers, so it asks for no frames
  const s = { held: false, seen: false, touchUntil: 0 };
  const ok = () => !s.held && s.seen && !document.hidden && !html.classList.contains('paused') && performance.now() > s.touchUntil;
  const wait = (ms) => new Promise((res) => { let left = ms, t0 = performance.now(); const tick = () => { const t = performance.now(); if (ok()) left -= Math.min(250, t - t0); t0 = t; left <= 0 ? res() : setTimeout(tick, Math.min(100, left)); }; setTimeout(tick, Math.min(100, ms)); });
  root.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') s.held = true; });
  root.addEventListener('pointerleave', () => (s.held = false));
  // keyboard focus holds; a tap on an arrow also focuses it, and that must not stop the autoplay for good
  root.addEventListener('focusin', (e) => (s.held = e.target.matches(':focus-visible')));
  root.addEventListener('focusout', (e) => { if (!root.contains(e.relatedTarget)) s.held = false; });
  let seenOnce;
  const firstSeen = new Promise((r) => (seenOnce = r));
  new IntersectionObserver((es) => { s.seen = es[0].isIntersecting; if (es[0].intersectionRatio >= 0.3) seenOnce(); }, { threshold: [0, 0.3] }).observe(root);
  const draw = (p, ms) => { const L = p.getTotalLength(); p.style.strokeDasharray = `${L} ${L}`; return p.animate([{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: ms, easing: 'cubic-bezier(.3,.6,.3,1)', fill: 'forwards' }).finished.catch(() => {}); };
  const pulse = (ring) => ring.animate([{ r: 6, opacity: 0.9 }, { r: 15.6, opacity: 0 }], { duration: 700, easing: 'ease-out' });

  // the first run (wide trunk, phone sweep) lasts RUN_MS from the section arriving, however many results there are;
  // each result gets an equal share of it, so adding a result does not push the last one past five seconds (AUG-216)
  const RUN_MS = 4600;
  let mode = '', g = {}, cur = 0, ran = still, gen = 0;

  // ---------------- wide: the trunk
  const wideLayout = () => {
    const svg = el('svg', { class: 'wires', 'aria-hidden': 'true', focusable: 'false' });
    stage.prepend(svg);
    const sb = stage.getBoundingClientRect();
    const rs = items.map((li) => { const r = li.getBoundingClientRect(); return { l: r.left - sb.left, r: r.right - sb.left, t: r.top - sb.top, b: r.bottom - sb.top }; });
    const upB = Math.max(...rs.filter((_, i) => i % 2 === 0).map((r) => r.b)), dnT = Math.min(...rs.filter((_, i) => i % 2).map((r) => r.t));
    const ty = (upB + dnT) / 2; root.style.setProperty('--ty', ty + 'px');
    g = { svg, ty, x0: 48, xs: rs.map((r) => r.l + 18), br: [], nodes: [], rings: [] };
    g.x1 = Math.max(...rs.map((r) => r.r));
    el('path', { class: 'trunk', d: `M${g.x0},${ty} L${g.x1},${ty}` }, svg);
    items.forEach((_, i) => g.br.push(el('path', { class: 'br', d: `M${g.xs[i]},${ty} L${g.xs[i]},${i % 2 ? rs[i].t : rs[i].b}` }, svg)));
    g.fill = el('path', { class: 'fill', d: `M${g.x0},${ty} L${g.x1},${ty}` }, svg);
    g.L = g.fill.getTotalLength(); g.fill.style.strokeDasharray = `${g.L} ${g.L}`;
    items.forEach((_, i) => { g.rings.push(el('circle', { class: 'ring', cx: g.xs[i], cy: ty, r: 6 }, svg)); g.nodes.push(el('circle', { class: 'nd', cx: g.xs[i], cy: ty, r: 5 }, svg)); });
    g.sig = el('circle', { class: 'sig', r: 4, cx: 0, cy: ty, opacity: 0 }, svg);
  };
  const fillTo = (x, ms) => { const off = g.L - Math.max(0, x - g.x0); if (!ms) { g.fill.style.strokeDashoffset = off; return Promise.resolve(); } const a = g.fill.animate([{ strokeDashoffset: getComputedStyle(g.fill).strokeDashoffset }, { strokeDashoffset: off }], { duration: ms, easing: 'cubic-bezier(.3,.6,.3,1)', fill: 'forwards' }); return a.finished.then(() => { g.fill.style.strokeDashoffset = off; a.cancel(); }).catch(() => {}); };
  const wholeTrunk = () => { fillTo(g.x1, 0); g.nodes.forEach((c) => c.classList.add('done')); g.br.forEach((p) => p.classList.add('on')); items.forEach((li) => li.classList.add('in')); };
  const spot = (k) => { items.forEach((li, i) => li.classList.toggle('lit', i === k)); g.nodes.forEach((c, i) => c.classList.toggle('act', i === k)); };
  const wideRun = async (my) => {
    if (!ran) {
      root.classList.add('arm');
      await firstSeen;
      const step = RUN_MS / N;
      for (let i = 0; i < N && my === gen; i++) {
        await fillTo(g.xs[i], step * 0.34);
        if (my !== gen) break;
        g.nodes[i].classList.add('act'); pulse(g.rings[i]);
        await draw(g.br[i], step * 0.3); g.br[i].classList.add('on');
        items[i].classList.add('in');
        await wait(step * 0.3);
        g.nodes[i].classList.remove('act'); g.nodes[i].classList.add('done');
      }
      root.classList.remove('arm');
      if (my !== gen) return;
      ran = true;
      await fillTo(g.x1, 260);
    } else wholeTrunk();
    if (still) return;
    // the spotlight: every 4 s to the next card, a signal running the trunk to it
    spot(cur); pulse(g.rings[cur]);
    for (;;) {
      await wait(4000);
      if (my !== gen) return;
      const from = g.xs[cur], k = (cur + 1) % N, to = g.xs[k];
      if (k > cur) {
        g.sig.setAttribute('opacity', 1);
        await g.sig.animate([{ transform: `translateX(${from}px)` }, { transform: `translateX(${to}px)` }], { duration: 520, easing: 'cubic-bezier(.3,.6,.3,1)', fill: 'forwards' }).finished.catch(() => {});
      }
      g.sig.setAttribute('opacity', 0);
      if (my !== gen) return;
      cur = k; spot(cur); pulse(g.rings[cur]);
    }
  };

  // ---------------- 1024 and under: the depth carousel
  let dims = {};
  const deckLayout = () => {
    const W = stage.clientWidth;
    const cw = W >= 700 ? 420 : Math.min(W * 0.8, 340);
    dims = { dx: W >= 700 ? 300 : cw * 0.6, z: W >= 700 ? 160 : 120, rot: 30 };
    root.style.setProperty('--cw', cw + 'px'); root.style.setProperty('--ch', '0px');
    const ch = Math.max(...items.map((li) => li.querySelector('.tc').offsetHeight));
    root.style.setProperty('--ch', ch + 'px'); root.style.setProperty('--sh', ch + 16 + 'px');
    const svg = el('svg', { class: 'wires', 'aria-hidden': 'true', focusable: 'false' }, rail);
    const RW = rail.clientWidth, span = Math.min(RW - 24, 560), x0 = (RW - span) / 2, y = 20;
    g = { svg, xs: items.map((_, i) => x0 + (i * span) / (N - 1)), x0, y };
    el('path', { class: 'trunk', d: `M${x0},${y} L${x0 + span},${y}` }, svg);
    g.fill = el('path', { class: 'fill', d: `M${x0},${y} L${x0 + span},${y}` }, svg);
    g.L = g.fill.getTotalLength(); g.fill.style.strokeDasharray = `${g.L} ${g.L}`;
    g.rings = g.xs.map((x) => el('circle', { class: 'ring', cx: x, cy: y, r: 6 }, svg));
    g.nodes = g.xs.map((x) => el('circle', { class: 'nd', cx: x, cy: y, r: 5 }, svg));
    g.xs.forEach((x, i) => { const hit = el('circle', { cx: x, cy: y, r: 16, fill: 'transparent' }, svg); hit.style.pointerEvents = 'auto'; hit.style.cursor = 'pointer'; hit.addEventListener('click', () => { touch(); go(i); }); });
    place(false);
  };
  const place = (anim) => {
    items.forEach((li, i) => {
      let d = i - cur; if (d > N / 2) d -= N; if (d < -N / 2) d += N;
      const a = Math.abs(d), sg = Math.sign(d);
      li.style.transform = `translateX(${d * dims.dx}px) translateZ(${-a * dims.z}px) rotateY(${(-sg * Math.min(a, 2) * dims.rot) / (a > 1 ? 1.4 : 1)}deg)`;
      li.style.opacity = a >= 3 ? 0 : 1; li.style.setProperty('--dim', a === 0 ? 0 : a === 1 ? 0.5 : 0.8);
      li.style.zIndex = 10 - a;
      li.style.pointerEvents = a <= 1 ? 'auto' : 'none';
      li.classList.toggle('cur', a === 0);
      li.querySelector('a').tabIndex = a === 0 ? 0 : -1; // one stop: the front card; arrows or dots reach the rest
    });
    g.nodes.forEach((c, i) => { c.classList.toggle('done', i < cur); c.classList.toggle('act', i === cur); });
    const off = g.L - (g.xs[cur] - g.x0);
    if (anim) g.fill.animate([{ strokeDashoffset: getComputedStyle(g.fill).strokeDashoffset }, { strokeDashoffset: off }], { duration: 520, easing: 'cubic-bezier(.2,.85,.25,1)' });
    g.fill.style.strokeDashoffset = off;
    if (anim) pulse(g.rings[cur]);
    n.textContent = `${cur + 1} / ${N}`;
  };
  const go = (i) => { cur = (i + N) % N; if (mode === 'deck') place(!still); };
  const touch = () => (s.touchUntil = performance.now() + 3000);
  root.querySelector('[data-go=prev]').addEventListener('click', () => { touch(); go(cur - 1); });
  root.querySelector('[data-go=next]').addEventListener('click', () => { touch(); go(cur + 1); });
  root.addEventListener('keydown', (e) => { if (mode === 'deck' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { e.preventDefault(); touch(); go(cur + (e.key === 'ArrowRight' ? 1 : -1)); } });
  let px = null, moved = false;
  stage.addEventListener('pointerdown', (e) => { if (mode !== 'deck') return; px = e.clientX; moved = false; s.touchUntil = Infinity; });
  const lift = (e) => { if (px === null) return; const dx = e.clientX - px; px = null; touch(); if (Math.abs(dx) > 36) { moved = true; go(cur + (dx < 0 ? 1 : -1)); } };
  // listened for on the window, not the stage: a press that starts on the stage and is released outside it must still end the hold (Codex round 2)
  addEventListener('pointerup', lift); addEventListener('pointercancel', () => { if (px === null) return; px = null; touch(); });
  stage.addEventListener('click', (e) => { if (mode !== 'deck') return; if (moved) { e.preventDefault(); moved = false; return; } const li = e.target.closest('li'); if (li && !li.classList.contains('cur')) { e.preventDefault(); touch(); go(+li.dataset.i); } }, true);
  const deckRun = async (my) => {
    if (!ran && !still) {
      root.classList.add('arm');
      await firstSeen;
      root.classList.remove('arm');
      ran = true;
      draw(root.querySelector('.tl-rail .trunk'), 700);
      pulse(g.rings[cur]);
      // the sweep: the carousel steps through every result once, so all of them have come to the front by RUN_MS
      // (each step takes the card transition, .56 s, to land); after it the 4 s autoplay below carries on from the last
      for (let k = 1; k < N; k++) { await wait((RUN_MS - 560) / (N - 1)); if (my !== gen) return; go(cur + 1); }
    }
    if (still) return;
    for (;;) { await wait(4000); if (my !== gen) return; go(cur + 1); }
  };

  // ---------------- switch between the two at the breakpoint, and on any width change
  const reset = () => {
    gen++;
    stage.querySelectorAll('svg.wires').forEach((x) => x.remove()); rail.innerHTML = '';
    items.forEach((li) => { li.style.cssText = `--i:${li.dataset.i}`; li.classList.remove('lit', 'cur', 'in'); li.querySelector('a').removeAttribute('tabindex'); });
    root.classList.remove('arm', 'wide', 'deck');
    mode = wideQ.matches ? 'wide' : 'deck';
    root.classList.add(mode);
    if (mode === 'wide') { wideLayout(); if (ran) wholeTrunk(); else fillTo(g.x0, 0); wideRun(gen); }
    else { deckLayout(); deckRun(gen); }
  };
  reset();
  let rw = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== rw) { rw = innerWidth; reset(); } });
  document.fonts && document.fonts.ready.then(() => { if (mode === 'deck' || ran) reset(); });
})();
