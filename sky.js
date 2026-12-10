// Site A background: reel 23's light ribbons, live. One fixed canvas pair behind the whole page.
// What the reel does, and so what this does:
//  - a bundle of thin glowing strands, mostly lime, a few blue (reel 0 to 5 s)
//  - how it moves (the motion study, checks/motionmatch.py): the bundle is a flat band of strands slowly
//    twisting about its own middle line, so its strands cross, the band pinches and widens again, and the
//    crossings slide along it; the middle line itself barely moves and the bright head stays put. The reel's
//    ribbon is 3D; this is the same motion drawn in 2D, our own code.
//  - at load the light runs down the strands from their top ends to the head and on out (reel frames 2 to 15)
//  - the bundle changes shape as the page scrolls: a comet curve behind the hero, a vertical
//    curtain at the apps row (6 s), an out-of-focus aurora behind the middle sections (7 to 12 s),
//    horizontal waves behind the numbers and the close (14 to 17 s)
//  - (the reel's drifting dust was removed at launch, decision 45)
// The sharp strands draw on `fine`; a soft copy draws on `haze`, a canvas a fifth the size that CSS
// stretches back up, which is the blur. Mid-page the whole ribbon dims but its fine strands stay
// visible over a fainter haze, as the reel's do. Phone: fewer strands, 30 frames a second, no pointer.
(function () {
  const host = document.querySelector('.sky');
  const root = document.documentElement;
  if (!host || !document.createElement('canvas').getContext) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || /still/.test(location.search);
  const fine = document.createElement('canvas'), haze = document.createElement('canvas'), cloud = document.createElement('canvas');
  fine.className = 'sky-fine'; haze.className = 'sky-haze'; cloud.className = 'sky-haze sky-cloud';
  host.append(cloud, haze, fine);
  host.classList.add('live');
  const fx = fine.getContext('2d'), hx = haze.getContext('2d'), cx2 = cloud.getContext('2d');
  // The soft layer is drawn at a fifth of the size and stretched (decision 2). The middle sections' out-of-focus
  // bands go on a third canvas a twentieth of the size, blurred with the canvas shadow (cheap at that size) and
  // stretched, so each falls off smoothly to either side of a bright middle, as the reel's soft bands do.
  const HZ = 0.2, CZ = 0.05;
  const rnd = (() => { let s = 23; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
  const lerp = (a, b, k) => a + (b - a) * k;
  const clamp = (v) => Math.max(0, Math.min(1, v));

  // ---- shapes: each gives a strand's control points (x, y as fractions of the screen), a = 0..1 across the bundle.
  // Measured on reel 23's own frames (checks/ribbonmatch.py, review/8-reel23-bg): every shape runs top end first,
  // so a blend between two never folds the bundle into a knot.
  const SHAPES = {
    // hero (reel 0 to 5 s): a nested hairpin. Strands come down from the top right, meet in a tight, bright head at 36%
    // across and 71% down (the outermost strand turns furthest left); points traced from the ridge of the reel's
    // averaged hero frames: (0.35, 0.70) tip, upper limb through (0.45, 0.49) and (0.55, 0.33), lower through (0.51, 0.80) and leave along the bottom to the right.
    comet: (a) => [[0.75 + 0.4 * a, -0.05 + 0.25 * a], [0.52 + 0.16 * a, 0.41 + 0.06 * a], [0.355 + 0.012 * a, 0.703 - 0.006 * a], [0.47 + 0.05 * a, 0.88 - 0.12 * a], [0.7 + 0.4 * a, 1.1 - 0.12 * a]],
    // apps row (reel 6 s): the bundle has risen; strands run up the right half
    curtain: (a) => [[0.42 + 0.4 * a, -0.12], [0.47 + 0.36 * a, 0.2], [0.5 + 0.34 * a, 0.5], [0.56 + 0.32 * a, 0.8], [0.64 + 0.36 * a, 1.12]],
    // middle sections (reel 7 to 13 s): a soft band arcing up one side of the screen, the middle left dark.
    // Both sides keep strand order left to right, so halfway between them the bundle stays spread (decision 25).
    auroraL: (a) => [[0.26 + 0.38 * a, -0.15], [0.12 + 0.36 * a, 0.12], [0.34 * a, 0.42], [-0.08 + 0.34 * a, 0.72], [-0.14 + 0.34 * a, 1.12]],
    auroraR: (a) => [[0.36 + 0.38 * a, -0.15], [0.52 + 0.36 * a, 0.12], [0.66 + 0.34 * a, 0.42], [0.74 + 0.34 * a, 0.72], [0.8 + 0.34 * a, 1.12]],
    // numbers (reel 14 to 15 s): fine waves across the lower middle
    waves: (a) => [[-0.15, 0.66 + 0.16 * a], [0.2, 0.58 + 0.14 * a], [0.5, 0.68 + 0.13 * a], [0.8, 0.54 + 0.15 * a], [1.15, 0.62 + 0.14 * a]],
    // pricing and close (reel 16 to 17 s): the same waves risen to the middle
    wavesHigh: (a) => [[-0.15, 0.46 + 0.14 * a], [0.22, 0.39 + 0.12 * a], [0.52, 0.48 + 0.12 * a], [0.82, 0.38 + 0.13 * a], [1.15, 0.44 + 0.13 * a]],
  };
  // Phone (decision 69): the hero's hairpin, laid out for a tall screen. The desktop head sits at 71% down, which on a
  // phone is under the outcomes card; here the head turns in the open band between the buttons and that card, and
  // the limbs leave to the right, so the reel's bright head is on the first screen, as it is on a laptop.
  const PHONE_SHAPES = {
    comet: (a) => [[0.97 + 0.3 * a, -0.04 + 0.1 * a], [0.82 + 0.1 * a, 0.28 + 0.03 * a], [0.27 + 0.012 * a, 0.435 - 0.004 * a], [0.42 + 0.06 * a, 0.56 - 0.05 * a], [0.76 + 0.4 * a, 0.74 - 0.08 * a]],
  };
  const shape = (n) => (phone && PHONE_SHAPES[n]) || SHAPES[n];
  // How much of the sharp layer shows on a phone, where text sits over the ribbon
  const PHONE_FINE = 0.6;
  // How much light each shape carries. The reel is bright only at the hero; after it the ribbon is dim, sharp or soft.
  const LIGHT = { comet: 1, curtain: 0.24, auroraL: 0.28, auroraR: 0.28, waves: 0.5, wavesHigh: 0.5 };
  const NAMES = Object.keys(SHAPES);

  let W = 0, H = 0, dpr = 1, phone = false, N = 0, strands = [], stops = [], edges = [];
  const SAMPLES = 44;
  const CLOUD = 3.4, OFF = 4000; // light of the soft bands; how far off the canvas their strokes are drawn

  // lite (decision 70): set once when this machine cannot keep up (see the loop); the canvas drops to 1x
  let lite = false;
  function build() {
    phone = innerWidth <= 880;
    // phone (decision 69): 2x, not 1x, so the thin strands stay as crisp on a phone's dense screen as on a laptop's
    dpr = lite ? 1 : Math.min(devicePixelRatio || 1, phone ? 2 : 1.5);
    W = innerWidth; H = innerHeight;
    fine.width = Math.round(W * dpr); fine.height = Math.round(H * dpr);
    haze.width = Math.round(W * HZ); haze.height = Math.round(H * HZ);
    cloud.width = Math.max(1, Math.round(W * CZ)); cloud.height = Math.max(1, Math.round(H * CZ));
    N = phone ? 40 : 96;
    strands = [];
    for (let i = 0; i < N; i++) {
      const a = N === 1 ? 0.5 : i / (N - 1);
      // Many faint strands, not a few bright ones: the reel's light builds up where they meet (the hairpin's tip)
      // and stays lime elsewhere, never white. The pale-blue strands ride the bundle's outer edge.
      const blue = a > 0.86 && rnd() < 0.7;
      const base = 0.15 + 0.32 * rnd() * (1 - 0.5 * a) + (rnd() < 0.06 ? 0.3 : 0);
      strands.push({
        a, blue, pale: base > 0.44,
        alpha: base,
        width: 0.5 + rnd() * (rnd() < 0.1 ? 1.6 : 0.8),
        ph: a * 0.9 + rnd() * 0.15, sp: 0.5 + rnd() * 0.3, amp: 0.001 + rnd() * 0.003,
        // where the strand sits through the band's thickness (the band is thin, not flat: edge on, it is still
        // about an eighth as wide as face on) and a small twist lag, so a pinch is a narrow waist, not a point.
        // Set so the band's width swings as much as the reel's (0.63 of its mean against 0.66, the motion study)
        d: (rnd() - 0.5) * 0.25, tj: (rnd() - 0.5) * 0.6,
        // the light reaches each strand's top end a little apart (reel frames 2 to 5)
        lag: rnd() * 0.06,
        ctrl: NAMES.map((n) => shape(n)(a)),
      });
      const st = strands[i];
      st.ink = 'rgba(' + (st.blue ? '116,182,216' : (st.pale ? '232,252,190' : '190,235,140')) + ',' + st.alpha.toFixed(3) + ')';
    }
    // the band's two edges and its middle line, traced once a frame; each strand twists about the middle line
    edges = [0, 0.5, 1].map((a) => NAMES.map((n) => shape(n)(a)));
    readStops();
  }

  // which shape sits behind which part of the page: data-sky="shape [focus]" on a marker element
  function readStops() {
    if (still) { stops = [{ top: 0, s: 0, f: 1 }]; return; }
    stops =[...document.querySelectorAll('[data-sky]')].map((el) => {
      const [shape, focus] = el.dataset.sky.split(' ');
      return { top: Math.max(0, el.getBoundingClientRect().top + scrollY - H * 0.5), s: NAMES.indexOf(shape), f: focus === undefined ? 1 : +focus };
    }).filter((s) => s.s >= 0).sort((p, q) => p.top - q.top)
      .filter((s, i, all) => !i || s.top > all[i - 1].top);
    if (!stops.length) stops = [{ top: 0, s: 0, f: 1 }];
  }

  // The reel exposes successive bends of one ribbon, not a dissolve between poses.
  // Cubic tangents continue through every scroll stop, including the focus stops.
  function sceneAt(y) {
    let i = 0;
    while (i < stops.length - 2 && stops[i + 1].top <= y) i++;
    const a = stops[Math.max(0, i - 1)], b = stops[i];
    const c = stops[Math.min(stops.length - 1, i + 1)], d = stops[Math.min(stops.length - 1, i + 2)];
    const span = Math.max(1, c.top - b.top), u = clamp((y - b.top) / span);
    const u2 = u * u, u3 = u2 * u;
    const m = (u3 - 2 * u2 + u) * span / Math.max(1, c.top - a.top);
    const n = (u3 - u2) * span / Math.max(1, d.top - b.top);
    return { stops: [a, b, c, d], weights: [-m, 2 * u3 - 3 * u2 + 1 - n, -2 * u3 + 3 * u2 + m, n] };
  }

  // Catmull-Rom along the strand; the scroll spline supplies its five control points. Pixels, before any motion.
  const cx = new Float32Array(5), cy = new Float32Array(5);
  function curve(ctrl, sc, out) {
    const n = 5;
    for (let j = 0; j < n; j++) {
      cx[j] = cy[j] = 0;
      for (let k = 0; k < 4; k++) {
        const p = ctrl[sc.stops[k].s][j], w = sc.weights[k];
        cx[j] += p[0] * w; cy[j] += p[1] * w;
      }
    }
    for (let k = 0; k < SAMPLES; k++) {
      const u = (k / (SAMPLES - 1)) * (n - 1), seg = Math.min(n - 2, Math.floor(u)), f = u - seg;
      const i0 = Math.max(0, seg - 1), i1 = seg, i2 = seg + 1, i3 = Math.min(n - 1, seg + 2);
      const f2 = f * f, f3 = f2 * f;
      // Catmull-Rom weights once per sample, shared by x and y (no function made per sample: decision 70)
      const w0 = 0.5 * (-f + 2 * f2 - f3), w1 = 0.5 * (2 - 5 * f2 + 3 * f3), w2 = 0.5 * (f + 4 * f2 - 3 * f3), w3 = 0.5 * (-f2 + f3);
      out[k * 2] = (cx[i0] * w0 + cx[i1] * w1 + cx[i2] * w2 + cx[i3] * w3) * W;
      out[k * 2 + 1] = (cy[i0] * w0 + cy[i1] * w1 + cy[i2] * w2 + cy[i3] * w3) * H;
    }
  }

  // The twist (the motion study, 14 Oct). The reel's band turns about its middle line: a strand's place across the
  // band goes as cos of the turn, its place through the band's thickness as sin, so face on the band is full width,
  // edge on it is a narrow waist where the strands cross and swap sides. In reel 23's cross-sections through time
  // (checks/motionmatch.py --kymo) the band goes wide, waist, wide in about 4.4 s, nearly in step along its length,
  // and its strands cross at different moments: a fast turn (half a turn every 4.5 s), little change of turn along
  // the band, and each strand a little behind or ahead of its neighbours. The middle line only sways a little; the
  // head, where the strands already meet, stays put.
  const TWIST_K = 0.5, TWIST_W = 0.7, TWIST_0 = -0.9;
  // Turning, the band is narrower on average than face on; face on it opens a little wider than the traced shape,
  // so on average it covers what the reel's does (hero lit share, checks/ribbonmatch.py).
  const OPEN = 1.3;
  const pts = new Float32Array(SAMPLES * 2), mid = new Float32Array(SAMPLES * 2), lo = new Float32Array(SAMPLES * 2),
    hi = new Float32Array(SAMPLES * 2), nx = new Float32Array(SAMPLES), ny = new Float32Array(SAMPLES), wide = new Float32Array(SAMPLES);
  function band(sc) {
    curve(edges[0], sc, lo); curve(edges[1], sc, mid); curve(edges[2], sc, hi);
    for (let k = 0; k < SAMPLES; k++) {
      const a = Math.max(0, k - 1), b = Math.min(SAMPLES - 1, k + 1);
      let tx = mid[b * 2] - mid[a * 2], ty = mid[b * 2 + 1] - mid[a * 2 + 1];
      const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      nx[k] = -ty; ny[k] = tx;
      // the band's full width here, across the middle line
      wide[k] = Math.abs((hi[k * 2] - lo[k * 2]) * nx[k] + (hi[k * 2 + 1] - lo[k * 2 + 1]) * ny[k]);
    }
  }
  function trace(st, sc, t, ox, oy) {
    curve(st.ctrl, sc, pts);
    for (let k = 0; k < SAMPLES; k++) {
      const s = k / (SAMPLES - 1);
      const dx = pts[k * 2] - mid[k * 2], dy = pts[k * 2 + 1] - mid[k * 2 + 1];
      const across = dx * nx[k] + dy * ny[k];
      const th = TWIST_0 + TWIST_K * s - TWIST_W * t + st.tj;
      const turned = (across * Math.cos(th) + st.d * wide[k] * Math.sin(th)) * OPEN;
      // a slow sway of the whole band (head included, decision 30) and a faint drift of each strand of its own
      const sway = Math.sin(s * 2.3 - t * 0.5) * 0.0085 + Math.sin(s * 3.1 - t * st.sp + st.ph) * st.amp;
      const mx = pts[k * 2] + (turned - across) * nx[k], my = pts[k * 2 + 1] + (turned - across) * ny[k];
      pts[k * 2] = mx + (sway + ox) * W; pts[k * 2 + 1] = my + (sway * 0.6 + oy) * H;
    }
  }
  function path(ctx, scale, from, to) {
    // Fractional ends keep the light's front moving between samples at load, also at 30 fps.
    ctx.beginPath();
    let i = Math.floor(from), j = Math.min(SAMPLES - 1, i + 1), f = from - i;
    ctx.moveTo(lerp(pts[i * 2], pts[j * 2], f) * scale, lerp(pts[i * 2 + 1], pts[j * 2 + 1], f) * scale);
    for (let k = i + 1; k < to; k++) ctx.lineTo(pts[k * 2] * scale, pts[k * 2 + 1] * scale);
    i = Math.floor(to); j = Math.min(SAMPLES - 1, i + 1); f = to - i;
    ctx.lineTo(lerp(pts[i * 2], pts[j * 2], f) * scale, lerp(pts[i * 2 + 1], pts[j * 2 + 1], f) * scale);
  }

  let ptrX = 0, ptrY = 0, offX = 0, offY = 0, skyY = scrollY, skyV = 0;
  if (!still) addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { ptrX = e.clientX / W - 0.5; ptrY = e.clientY / H - 0.5; } }, { passive: true });

  // At load the reel's light runs down its strands: it shows at their top ends (frame 2), reaches the head at
  // about 0.3 s (frame 9) and the far ends by 0.5 s (frame 15), brightest at its front, while the whole ribbon
  // comes up from dim. Ours does the same on the sky's own clock. Reduced motion and a pause that holds the first
  // frame show it whole at once.
  let full = still;
  const DRAW_AT = 0.06, DRAW_FOR = 0.45;
  const appearAt = (t) => { if (full) return 1; const x = clamp(t / 0.3); return x * x * (3 - 2 * x); };
  const reachAt = (t, st) => { if (full) return 1; return clamp((t - DRAW_AT - st.lag) / DRAW_FOR); };

  function draw(t, dt = 0) {
    // A fast jump takes about 0.9 s to reach 95%, the reel's 27-frame change.
    // Exact critical damping keeps position and velocity continuous when scrolling reverses.
    const delta = skyY - scrollY, w = 5.3, e = Math.exp(-w * dt), v = skyV + w * delta;
    skyY = scrollY + (delta + v * dt) * e;
    skyV = (skyV - w * v * dt) * e;
    const sc = sceneAt(skyY);
    band(sc);
    const focus = clamp(sc.stops.reduce((sum, s, i) => sum + s.f * sc.weights[i], 0));
    const light = clamp(sc.stops.reduce((sum, s, i) => sum + LIGHT[NAMES[s.s]] * sc.weights[i], 0));
    // Pointer depth settles without depending on the screen's refresh rate.
    const follow = 1 - Math.exp(-dt / 0.32);
    offX += ((phone ? 0 : -ptrX * 0.018) - offX) * follow;
    offY += ((phone ? 0 : -ptrY * 0.014) - offY) * follow;

    fx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fx.clearRect(0, 0, W, H);
    hx.setTransform(1, 0, 0, 1, 0, 0);
    hx.clearRect(0, 0, haze.width, haze.height);
    cx2.setTransform(1, 0, 0, 1, 0, 0);
    cx2.clearRect(0, 0, cloud.width, cloud.height);
    fx.globalCompositeOperation = hx.globalCompositeOperation = cx2.globalCompositeOperation = 'lighter';
    fx.lineCap = hx.lineCap = cx2.lineCap = 'round';
    // The reel's sharp strands stay sharp wherever they are, but carry less light after the hero; out of focus
    // (the middle sections) the soft copy takes over and the sharp layer all but goes. Phone: the text sits over
    // the ribbon, so it is dimmer.
    const appear = appearAt(t);
    if (!full && t > DRAW_AT + 0.06 + DRAW_FOR) full = true;
    const fineOp = appear * light * (0.04 + 0.96 * focus * focus) * (phone ? PHONE_FINE : 1);
    fine.style.opacity = fineOp.toFixed(3);
    haze.style.opacity = (appear * 0.9 * light * (1 - 0.25 * focus)).toFixed(3);
    const soft = 1 - focus;
    cloud.style.opacity = Math.min(1, appear * light * soft * CLOUD).toFixed(3);
    // Behind the middle sections the sharp layer shows at about 1% (focus low): its strands are not drawn there,
    // a frame's biggest single cost (decision 70). The layer was cleared above, so nothing stale shows.
    const drawFine = fineOp >= 0.012;

    for (let i = 0; i < strands.length; i++) {
      const st = strands[i];
      trace(st, sc, t, offX, offY);
      const reach = reachAt(t, st) * (SAMPLES - 1);
      if (reach < 0.5) continue;
      if (drawFine) {
        fx.strokeStyle = st.ink;
        fx.lineWidth = st.width;
        path(fx, 1, 0, reach); fx.stroke();
      }
      if (i % 2 === 0) {
        // the glow round the strands: saturated and faint, so even the whole bundle on top of itself stays green;
        // out of focus it gives way to the soft bands below
        hx.strokeStyle = 'rgba(' + (st.blue ? '70,130,180' : '110,145,80') + ',' + ((0.03 + st.alpha * 0.08) * (0.25 + 0.75 * focus)).toFixed(3) + ')';
        hx.lineWidth = (5 + st.width * 3) * (1 + 4 * (1 - focus)); // out of focus the glow spreads
        path(hx, HZ, 0, reach); hx.stroke();
      }
      if (soft > 0.02 && i % (phone ? 10 : 24) === 0) {
        // out of focus, a few soft bands (four on desktop, the reel's two to four) with dark between
        // Only the stroke's shadow lands on the canvas (the stroke itself is drawn far off to the left), so each band
        // is a true blur: brightest along its middle, fading smoothly to either side.
        const c = (st.blue ? '100,150,190' : '145,182,112'); // the reel's mid-page light is a greyish lime, r : g : b about 1 : 1.24 : 0.78
        cx2.setTransform(1, 0, 0, 1, -OFF, 0);
        cx2.shadowOffsetX = OFF; cx2.shadowBlur = W * CZ * 0.07; cx2.shadowColor = 'rgba(' + c + ',0.9)';
        cx2.strokeStyle = 'rgba(' + c + ',1)';
        cx2.lineWidth = W * CZ * 0.025;
        path(cx2, CZ, 0, reach); cx2.stroke();
        cx2.setTransform(1, 0, 0, 1, 0, 0); cx2.shadowColor = 'transparent';
      }
      if (drawFine && reach < SAMPLES - 1) {
        // the front of the light at load, brighter than the strand behind it
        fx.strokeStyle = 'rgba(240,255,200,' + (0.3 + st.alpha * 0.7).toFixed(3) + ')'; fx.lineWidth = st.width + 0.8;
        path(fx, 1, Math.max(0, reach - 2.5), reach); fx.stroke();
      }
    }
  }

  build();
  addEventListener('load', readStops);
  document.fonts && document.fonts.ready.then(readStops);
  let rt, rebuild = false;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => {
    if (!still && root.classList.contains('paused')) { rebuild = true; return; }
    build(); if (still) draw(0);
  }, 150); });
  if (typeof ResizeObserver === 'function') new ResizeObserver(() => readStops()).observe(document.body);

  if (still) {
    // reduced motion: one still frame of the hero's comet, nothing moves
    draw(0);
    return;
  }
  draw(0); // a saved pause still has a first frame to hold
  // exactly one frame request is ever pending: cancelled when the tab hides, asked again when it shows
  let last = 0, raf = 0, time = 0, prev = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; last = prev = 0; rewatch(); } // the loop's own hidden branch never runs once the frame is cancelled here
    else if (!raf) raf = requestAnimationFrame(loop);
  });
  // Decision 70. A slow, smooth ribbon needs no more than 60 frames a second, so a 120 Hz screen no longer draws it
  // twice as often. And the page watches its own frames once: from 3 s to 5 s after the sky starts (after the hero's
  // entrance, which a slower phone is still playing at 2 s), it takes the
  // median gap between the browser's frames (a median, so a one-off hitch while the page loads cannot decide it).
  // Over 25 ms (under 40 frames a second: no GPU help, a weak one, or a big screen) it goes lite: no glass blur
  // anywhere (site.css), the ribbon at 1x and 30 frames a second. Once lite, it stays lite for the visit.
  const watch = { from: 0, gaps: [], done: false };
  function judge(now, gap) {
    if (lite || watch.done) return;
    if (!watch.from) { watch.from = now + 3000; return; }
    if (now < watch.from) return;
    watch.gaps.push(gap);
    if (now - watch.from < 2000) return;
    watch.done = true;
    const g = watch.gaps.sort((a, b) => a - b), median = g[g.length >> 1];
    if (median > 25) { lite = true; root.classList.add('lite'); rebuild = true; }
  }
  // the clock restarts after the tab was hidden or the page paused, so their gaps never count
  const rewatch = () => { if (!watch.done) { watch.from = 0; watch.gaps = []; } };
  function loop(now) {
    raf = 0;
    if (document.hidden) { last = prev = 0; rewatch(); return; }
    if (root.classList.contains('paused')) { last = prev = 0; rewatch(); if (!full) { full = true; draw(time); } return; } // keep the last frame, including its clock; no more frames until play
    raf = requestAnimationFrame(loop);
    if (prev) judge(now, now - prev); // the gap between the browser's own frames, drawn or skipped
    prev = now;
    if (last && now - last < ((phone || lite) ? 32 : 15.5)) return; // phone and lite: about 30 frames a second; otherwise at most 60
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    if (rebuild) { build(); rebuild = false; }
    time += dt;
    draw(time, dt);
  }
  // play pressed again: the pause class goes, one frame request restarts the loop
  new MutationObserver(() => { if (!raf && !document.hidden && !root.classList.contains('paused')) raf = requestAnimationFrame(loop); })
    .observe(root, { attributes: true, attributeFilter: ['class'] });
  if (!document.hidden) raf = requestAnimationFrame(loop);
})();
