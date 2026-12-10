// Site A node systems: our builds drawn as live flows, the way reel 23 draws "Refunds over 5000" (0 to 5 s).
// Markup: <div class="flow" data-routes="a b c | a d"> with <span class="fn" data-k="a" style="--c:1;--r:1">.
// This file draws the wires between the nodes, then sends a signal along one route at a time: the wire
// lights up behind it, each node it reaches lights up and stays lit, and the next route starts once the
// last one has settled. Routes separated by "|" take turns, so a flow with a branch shows both branches.
// Wires are measured from the laid-out nodes, so the same markup works across (desktop) and down (phone).
// Only flows on screen run. Reduced motion: every route is drawn lit and nothing moves.
(function () {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || /still/.test(location.search);
  const NS = 'http://www.w3.org/2000/svg';
  const flows = [...document.querySelectorAll('.flow[data-routes]')].map(setup);
  const live = new Set();
  const SPEED = 260; // px a second along a wire
  const PAUSE = 320; // ms a node holds the signal
  const HOLD = 1400; // ms the finished route stays lit

  function setup(el) {
    const hero = el.dataset.depth === 'true';
    const routes = el.dataset.routes.split('|').map((r) => r.trim().split(/\s+/));
    const nodes = {};
    el.querySelectorAll('.fn').forEach((n) => (nodes[n.dataset.k] = n));
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'fw');
    svg.setAttribute('aria-hidden', 'true');
    el.prepend(svg);
    const edges = {};
    routes.forEach((r) => r.forEach((k, i) => {
      if (!i) return;
      const id = r[i - 1] + '>' + k;
      if (edges[id] || !nodes[r[i - 1]] || !nodes[k]) return;
      const base = document.createElementNS(NS, 'path'), lit = document.createElementNS(NS, 'path');
      base.setAttribute('class', 'w'); lit.setAttribute('class', 'wl');
      svg.append(base, lit);
      edges[id] = { from: r[i - 1], to: k, base, lit, len: 1, pts: null, tag: el.querySelector('.ft[data-e="' + id + '"]') };
    }));
    const sig = document.createElement('span');
    sig.className = 'sig';
    sig.setAttribute('aria-hidden', 'true');
    el.append(sig);
    const tails = hero ? Array.from({ length: 6 }, (_, i) => {
      const tail = document.createElementNS(NS, 'path');
      tail.setAttribute('class', 'tail'); tail.style.opacity = (1 - i / 6) * .8;
      svg.append(tail); return tail;
    }) : [];
    const f = { hero, tails, ready: performance.now() + (hero && matchMedia('(min-width:881px)').matches ? 2050 : 0), el, svg, routes, nodes, edges, sig, ri: 0, step: 0, t: 0, phase: 'idle', wait: 0, w: 0, h: 0 };
    layout(f);
    if (hero) {
      // the pointer restyles the panel and its steps in one frame; redraw the wires once for both, in that same
      // frame, so they never trail the ports (decision 70)
      let queued = false;
      const redraw = () => { if (!queued) { queued = true; queueMicrotask(() => { queued = false; layout(f, true); }); } };
      new MutationObserver(redraw).observe(el.closest('.run'), { attributes: true, attributeFilter: ['style'] });
      new MutationObserver(redraw).observe(el, { attributes: true, attributeFilter: ['style'] });
      new MutationObserver(redraw).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
      document.fonts.ready.then(redraw);
      el.closest('.run').addEventListener('animationend', (e) => { if (e.animationName === 'hero-slab') redraw(); });
    }
    if (typeof ResizeObserver === 'function') new ResizeObserver(() => layout(f)).observe(el);
    // hover a step: its wires stand out, so you can see what feeds it and what it feeds
    Object.entries(nodes).forEach(([k, n]) => {
      n.addEventListener('pointerenter', () => { el.classList.add('focus'); Object.values(edges).forEach((e) => e.base.classList.toggle('near', e.from === k || e.to === k)); n.classList.add('near'); });
      n.addEventListener('pointerleave', () => { el.classList.remove('focus'); Object.values(edges).forEach((e) => e.base.classList.remove('near')); n.classList.remove('near'); });
    });
    if (still) { // reduced motion: every step and wire drawn lit, nothing moves
      Object.values(nodes).forEach((n) => n.classList.add('lit'));
      Object.values(edges).forEach((e) => { e.lit.style.strokeDashoffset = 0; e.base.classList.add('walked'); e.tag && e.tag.classList.add('lit'); });
    }
    return f;
  }

  // wires leave a node's right edge for a node to the right, its bottom edge for a node below
  // measured with offsets, not screen boxes, so a panel turned in 3D (the hero) still lines up
  // force: the hero panel's pose changed (its nodes' boxes do not move, the projection does)
  function layout(f, force) {
    const W = f.el.clientWidth, H = f.el.clientHeight;
    if (!W) return;
    // Decision 70: a flow coming back on screen with the same boxes keeps its wires. Rewriting every path and
    // re-measuring 41 points per wire made each flow entering the screen force the next one to lay the page out again.
    const r = {};
    Object.entries(f.nodes).forEach(([k, n]) => (r[k] = { l: n.offsetLeft, t: n.offsetTop, w: n.offsetWidth, h: n.offsetHeight }));
    const key = W + ' ' + H + ' ' + matchMedia('(min-width:881px)').matches + ' ' + Object.values(r).map((b) => b.l + ',' + b.t + ',' + b.w + ',' + b.h).join(' ');
    if (!force && key === f.key) return;
    f.key = key;
    f.w = W; f.h = H;
    f.svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    f.depth = f.hero && matchMedia('(min-width:881px)').matches;
    const flat = false; // paused, ?still and reduced motion keep the hero's resting 3D pose (site.css), so wires always project
    // Project anchors between parallel depth planes so wires still meet the raised ports.
    let project = (x, y) => ({ x, y });
    if (f.depth && !flat) {
      const run = f.el.closest('.run'), stage = run.parentElement;
      const style = getComputedStyle(run), origin = style.transformOrigin.split(' ').map(parseFloat);
      const ps = getComputedStyle(stage), po = ps.perspectiveOrigin.split(' ').map(parseFloat);
      const perspective = new DOMMatrix(); perspective.m34 = -1 / parseFloat(ps.perspective);
      const matrix = new DOMMatrix().translate(po[0], po[1]).multiply(perspective).translate(-po[0], -po[1])
        .translate(run.offsetLeft + origin[0], run.offsetTop + origin[1]).multiply(new DOMMatrix(style.transform))
        .translate(-origin[0], -origin[1]).translate(f.el.offsetLeft, f.el.offsetTop)
        .multiply(new DOMMatrix(getComputedStyle(f.el).transform === 'none' ? undefined : getComputedStyle(f.el).transform));
      project = (x, y, from, to) => {
        const q = matrix.transformPoint(new DOMPoint(x, y, from));
        const u = q.x / q.w, v = q.y / q.w, m = matrix;
        const a = m.m11 - u * m.m14, b = m.m21 - u * m.m24;
        const c = m.m12 - v * m.m14, d = m.m22 - v * m.m24;
        const ex = u * (m.m34 * to + m.m44) - (m.m31 * to + m.m41);
        const ey = v * (m.m34 * to + m.m44) - (m.m32 * to + m.m42);
        return { x: (ex * d - b * ey) / (a * d - b * c), y: (a * ey - ex * c) / (a * d - b * c) };
      };
    }
    Object.values(f.edges).forEach((e) => {
      const a = r[e.from], b = r[e.to];
      const ax = a.l + a.w / 2, ay = a.t + a.h / 2, bx = b.l + b.w / 2, by = b.t + b.h / 2;
      let d;
      if (f.depth) {
        const z = (n) => n._z === undefined ? (n._z = parseFloat(getComputedStyle(n).getPropertyValue('--z')) || 0) : n._z; // fixed in site.css
        const az = flat ? 0 : z(f.nodes[e.from]);
        const bz = flat ? 0 : z(f.nodes[e.to]);
        const aPort = project(a.l + a.w, ay, az, 14), bPort = project(b.l, by, bz, 14);
        const m = (bPort.x - aPort.x) / 2;
        d = `M${aPort.x},${aPort.y} C${aPort.x + m},${aPort.y} ${bPort.x - m},${bPort.y} ${bPort.x},${bPort.y}`;
      } else if (Math.abs(bx - ax) >= Math.abs(by - ay)) {
        const x1 = bx > ax ? a.l + a.w : a.l, x2 = bx > ax ? b.l : b.l + b.w, m = (x2 - x1) / 2;
        d = 'M' + x1 + ',' + ay + ' C' + (x1 + m) + ',' + ay + ' ' + (x2 - m) + ',' + by + ' ' + x2 + ',' + by;
      } else {
        const y1 = by > ay ? a.t + a.h : a.t, y2 = by > ay ? b.t : b.t + b.h, m = (y2 - y1) / 2;
        d = 'M' + ax + ',' + y1 + ' C' + ax + ',' + (y1 + m) + ' ' + bx + ',' + (y2 - m) + ' ' + bx + ',' + y2;
      }
      e.base.setAttribute('d', d); e.lit.setAttribute('d', d);
      e.len = Math.max(1, e.base.getTotalLength());
      e.pts = [];
      for (let i = 0; i <= 40; i++) { const p = e.base.getPointAtLength((e.len * i) / 40); e.pts.push(p.x, p.y); }
      e.lit.style.strokeDasharray = e.len + ' ' + e.len;
      if (e.tag) { let p = e.base.getPointAtLength(e.len * 0.5); if (f.depth && !flat) p = project(p.x, p.y, 14, 26); e.tag.style.left = p.x + 'px'; e.tag.style.top = p.y + 'px'; }
    });
  }

  // draw route ri as done up to `step` (nodes 0..step lit, wires before them lit)
  function paint(f, step) {
    const route = f.routes[f.ri];
    Object.values(f.nodes).forEach((n) => n.classList.remove('lit'));
    Object.values(f.edges).forEach((e) => { e.lit.style.strokeDashoffset = e.len; e.base.classList.remove('walked'); if (e.tag) e.tag.classList.remove('lit'); });
    for (let i = 0; i <= step && i < route.length; i++) {
      f.nodes[route[i]] && f.nodes[route[i]].classList.add('lit');
      if (i) { const e = f.edges[route[i - 1] + '>' + route[i]]; if (e) { e.lit.style.strokeDashoffset = 0; e.base.classList.add('walked'); e.tag && e.tag.classList.add('lit'); } }
    }
  }

  function arrive(f, k) {
    const n = f.nodes[k];
    if (!n) return;
    n.classList.add('lit', 'hit');
    if (f.hero) { if (f.hit) f.hit.node.classList.remove('hit'); n.classList.add('hit'); f.hit = { node: n, left: 600 }; }
    else setTimeout(() => n.classList.remove('hit'), 600);
    f.el.dispatchEvent(new CustomEvent('flow:node', { detail: { k, route: f.ri } }));
  }

  function start(f) {
    f.step = 0; f.t = 0;
    paint(f, -1);
    f.phase = 'node'; f.wait = PAUSE;
    arrive(f, f.routes[f.ri][0]);
  }

  function tick(f, dt) {
    if (f.hero) {
      if (performance.now() < f.ready) return;
      if (f.hit && (f.hit.left -= dt) <= 0) { f.hit.node.classList.remove('hit'); f.hit = null; }
    }
    const route = f.routes[f.ri];
    if (f.phase === 'idle') { start(f); return; }
    if (f.phase === 'node') {
      f.wait -= dt;
      if (f.wait > 0) return;
      if (f.step >= route.length - 1) { f.phase = 'hold'; f.wait = HOLD; f.sig.classList.remove('on'); return; }
      f.phase = 'wire'; f.t = 0; if (!f.depth) f.sig.classList.add('on');
      return;
    }
    if (f.phase === 'wire') {
      const e = f.edges[route[f.step] + '>' + route[f.step + 1]];
      if (!e) { f.step++; f.phase = 'node'; f.wait = 0; return; }
      f.t = Math.min(1, f.t + (f.depth ? dt / 650 : (dt / 1000) * SPEED / e.len * (e.len < 60 ? 0.6 : 1)));
      const k = f.depth ? f.t * f.t * (3 - 2 * f.t) : 1 - Math.pow(1 - f.t, 2); // fast start, soft stop
      e.lit.style.strokeDashoffset = (e.len * (1 - k)).toFixed(1);
      const i = Math.min(39, Math.floor(k * 40)), fr = k * 40 - i;
      const x = e.pts[i * 2] + (e.pts[i * 2 + 2] - e.pts[i * 2]) * fr, y = e.pts[i * 2 + 1] + (e.pts[i * 2 + 3] - e.pts[i * 2 + 1]) * fr;
      f.sig.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,' + (f.depth ? 14 : 0) + 'px)';
      if (f.depth) f.sig.classList.add('on');
      f.tails.forEach((tail, j) => {
        const end = k * e.len - j * 3, size = Math.max(0, Math.min(3, end));
        tail.setAttribute('d', e.base.getAttribute('d'));
        tail.style.display = f.depth && size > 0 ? '' : 'none';
        tail.style.strokeDasharray = size + ' ' + (e.len * 2);
        tail.style.strokeDashoffset = -(end - size);
      });
      if (f.t >= 1) {
        if (f.depth) { f.sig.classList.remove('on'); f.tails.forEach((t) => t.style.display = 'none'); }
        e.base.classList.add('walked'); e.tag && e.tag.classList.add('lit');
        f.step++; f.phase = 'node'; f.wait = PAUSE;
        arrive(f, route[f.step]);
      }
      return;
    }
    if (f.phase === 'hold') {
      f.wait -= dt;
      if (f.wait > 0) return;
      f.ri = (f.ri + 1) % f.routes.length;
      f.phase = 'idle';
    }
  }

  if (still) return;
  const root = document.documentElement, paused = () => root.classList.contains('paused');
  // paused: every route drawn lit and the signal hidden, as under reduced motion, never frozen mid-wire
  function done(f) {
    f.phase = 'idle'; f.sig.classList.remove('on'); f.tails.forEach((t) => t.style.display = 'none');
    Object.values(f.nodes).forEach((n) => n.classList.add('lit'));
    Object.values(f.edges).forEach((e) => { e.lit.style.strokeDashoffset = 0; e.base.classList.add('walked'); e.tag && e.tag.classList.add('lit'); });
  }
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    const f = flows.find((x) => x.el === e.target);
    if (!f) return;
    if (e.isIntersecting) { if (!live.has(f)) { layout(f); live.add(f); if (paused()) done(f); } }
    else { live.delete(f); f.phase = 'idle'; f.sig.classList.remove('on'); f.tails.forEach((t) => t.style.display = 'none'); }
  }), { threshold: 0.25 });
  flows.forEach((f) => io.observe(f.el));
  // one frame request at most, none while paused or hidden; the pause class and the tab coming back restart it
  let prev = 0, raf = 0;
  function loop(now) {
    raf = 0;
    if (document.hidden || paused()) return;
    raf = requestAnimationFrame(loop);
    const dt = prev ? Math.min(64, now - prev) : 16; prev = now;
    live.forEach((f) => tick(f, dt));
  }
  const wake = () => { if (!raf && !document.hidden && !paused()) { prev = 0; raf = requestAnimationFrame(loop); } };
  new MutationObserver(() => { if (paused()) { cancelAnimationFrame(raf); raf = 0; live.forEach(done); } else wake(); })
    .observe(root, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', wake);
  wake();
})();
