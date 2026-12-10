// Site A. The markup holds every screen in its final state, so the page reads without this file.
// This file: replays each product screen when it comes into view, slides each scene over the last (the covered part is cut away, so the live sky in sky.js shows
// through the see-through sheets), tips the hero panel towards the pointer, adds each house the hero flow
// prices to its list, and keeps the jump links in step. The node systems themselves run in flow.js.
(function () {
  const root = document.documentElement;
  root.classList.add('js');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || /still/.test(location.search);
  const toggles = [...document.querySelectorAll('[data-motion-t]')]; // menu bar icon and footer button, one state
  const calm = () => matchMedia('(max-width: 880px)').matches;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const clamp = (v) => Math.min(1, Math.max(0, v));

  // ---- scenes: one taller than the screen sticks by its bottom edge, so all of it is read first
  const scenes = [...document.querySelectorAll('.scene')];
  const panes = scenes.map((s) => s.querySelector('.sc'));
  const veils = scenes.map((s) => s.querySelector('.veil'));
  function fit() {
    const h = innerHeight;
    scenes.forEach((s, i) => {
      const top = Math.min(0, h - s.offsetHeight);
      s.style.top = top + 'px';
      // shrink towards the middle of what is on screen, not the middle of the whole scene
      panes[i].style.transformOrigin = '50% ' + Math.round(-top + h / 2) + 'px';
    });
  }
  fit();
  addEventListener('resize', fit);
  document.fonts && document.fonts.ready.then(fit);

  // ---- entrances: blur and fade in, as the reel's cards arrive
  const ins = [...document.querySelectorAll('.blur-in')];
  if (still || !('IntersectionObserver' in window)) ins.forEach((el) => el.classList.add('in'));
  else {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { threshold: 0.12 });
    ins.forEach((el) => io.observe(el));
  }

  // ---- product screens: reset to the first frame, then play step by step when seen
  const screens = [...document.querySelectorAll('[data-screen]')];
  const hooks = {
    'mini-tools'(s) {
      const n = s.querySelectorAll('.ticks span.on').length;
      s.querySelector('.ticks em').firstChild.textContent = n + ' of 5 done today ';
    },
  };
  const lastStep = (s) => {
    let m = 0;
    s.querySelectorAll('[data-step],[data-on],[data-off],[data-hide]').forEach((e) => {
      ['step', 'on', 'off', 'hide'].forEach((k) => { if (e.dataset[k]) m = Math.max(m, +e.dataset[k]); });
    });
    return m;
  };
  // the first step stays drawn while a screen waits to play, so no screen is ever an empty box
  function reset(s) {
    s.querySelectorAll('[data-step]:not([data-step="1"])').forEach((e) => e.classList.add('pre'));
    s.querySelectorAll('[data-on]').forEach((e) => e.classList.remove('on'));
    s.querySelectorAll('[data-hide]').forEach((e) => e.classList.remove('gone'));
    if (hooks[s.dataset.screen]) hooks[s.dataset.screen](s, 0);
  }
  const paused = () => root.classList.contains('paused');
  // every step applied at once: what a paused visitor sees
  function finish(s) {
    s._t = (s._t || 0) + 1;
    reset(s);
    for (let i = 1, max = lastStep(s); i <= max; i++) {
      s.querySelectorAll('[data-step="' + i + '"]').forEach((e) => e.classList.remove('pre'));
      s.querySelectorAll('[data-on="' + i + '"]').forEach((e) => e.classList.add('on'));
      s.querySelectorAll('[data-off="' + i + '"]').forEach((e) => e.classList.remove('on'));
      s.querySelectorAll('[data-hide="' + i + '"]').forEach((e) => e.classList.add('gone'));
      if (hooks[s.dataset.screen]) hooks[s.dataset.screen](s, i);
    }
    s.classList.remove('playing');
  }
  async function play(s) {
    if (paused()) { finish(s); return; }
    const tok = (s._t = (s._t || 0) + 1);
    reset(s);
    s.classList.add('playing');
    const gap = +(s.dataset.gap || 620);
    await wait(+(s.dataset.delay || 260));
    if (s._t !== tok) return;
    const max = lastStep(s);
    for (let i = 1; i <= max; i++) {
      if (s._t !== tok) return;
      s.querySelectorAll('[data-step="' + i + '"]').forEach((e) => e.classList.remove('pre'));
      s.querySelectorAll('[data-on="' + i + '"]').forEach((e) => e.classList.add('on'));
      s.querySelectorAll('[data-off="' + i + '"]').forEach((e) => e.classList.remove('on'));
      s.querySelectorAll('[data-hide="' + i + '"]').forEach((e) => e.classList.add('gone'));
      if (hooks[s.dataset.screen]) hooks[s.dataset.screen](s, i);
      await wait(gap);
    }
    if (s._t === tok) s.classList.remove('playing');
  }
  const gaps = { outs: 170, strip: 420, 'mini-ec': 700, 'mini-re': 380, 'mini-tools': 420, list: 380, house: 560, fashion: 820, phone: 900 };
  screens.forEach((s) => { if (!s.dataset.gap && gaps[s.dataset.screen]) s.dataset.gap = gaps[s.dataset.screen]; });

  if (still) {
    root.classList.add('still');
    document.querySelectorAll('.replay').forEach((b) => (b.hidden = true));
  } else {
    screens.forEach(reset);
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      const s = e.target;
      if (e.intersectionRatio >= 0.3) {
        if (!s._seen || s._away) { s._seen = true; s._away = false; play(s); }
      } else if (!e.isIntersecting) s._away = true; // left the screen: play again when it comes back
    }), { threshold: [0, 0.3] });
    screens.forEach((s) => io.observe(s));
    document.querySelectorAll('.replay').forEach((b) => b.addEventListener('click', () => play(b.closest('[data-screen]'))));
  }

  // ---- scroll-linked: covered scenes dim, shrink and are cut away
  const smooth = (p) => p * p * (3 - 2 * p);
  let sceneRaf = 0, sceneLast = 0;
  const cover = scenes.map(() => 0), cuts = scenes.map(() => 0);
  const ask = () => { if (!sceneRaf && !document.hidden) sceneRaf = requestAnimationFrame(frame); };
  function frame(now = performance.now()) {
    sceneRaf = 0;
    const dt = sceneLast ? Math.min(0.05, (now - sceneLast) / 1000) : 1 / 60;
    sceneLast = now;
    const vh = innerHeight, frozen = paused();
    let settling = false;
    // read every position first, then write, so the browser lays the page out once a frame
    const tops = scenes.map((s, i) => s.getBoundingClientRect().top - cuts[i]);
    const heights = scenes.map((s) => s.offsetHeight);
    for (let i = 0; i < scenes.length - 1; i++) {
      const next = tops[i + 1];
      const target = clamp(1 - next / vh);
      // The reel's final scroll tail has an 81 ms decay. Keep drawing its settling frames.
      // Only dim/scale lag: the cut and visibility follow the real edge for keyboard focus.
      if (!frozen) {
        cover[i] += (target - cover[i]) * (1 - Math.exp(-dt / 0.081));
        if (Math.abs(target - cover[i]) < 0.0001) cover[i] = target;
        else settling = true;
      } else cover[i] = target; // paused: dim and shrink follow the visitor's scroll at once, with no settling tail (decision 68)
      const c = smooth(cover[i]);
      // cut the covered scene off where the next sheet's top edge is, so the two never show through each other
      const cut = Math.min(0, next - (parseFloat(scenes[i].style.top || 0) + heights[i]));
      cuts[i] = cut ? +cut.toFixed(1) : 0;
      scenes[i].style.transform = cut ? 'translate3d(0,' + cut.toFixed(1) + 'px,0)' : '';
      scenes[i].style.visibility = -cut >= heights[i] - 1 ? 'hidden' : '';
      veils[i].style.opacity = (c * 0.72).toFixed(3);
      const k = c === 0 ? 1 : 1 - c * 0.06;
      panes[i].style.transform = cut || k !== 1 ? 'translate3d(0,' + (-cut).toFixed(1) + 'px,0) scale(' + k.toFixed(4) + ')' : '';
    }
    if (settling) ask(); else sceneLast = 0;
  }
  if (!still) {
    addEventListener('scroll', ask, { passive: true });
    addEventListener('resize', ask);
    document.fonts && document.fonts.ready.then(ask);
    toggles.forEach((b) => b.addEventListener('click', ask));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { cancelAnimationFrame(sceneRaf); sceneRaf = 0; sceneLast = 0; }
      else ask();
    });
    frame();
  }

  // ---- hero: the panel tips towards the pointer; each house the flow prices joins the top of its list
  const run = document.getElementById('hero-run');
  const runs = document.getElementById('runs');
  const HOUSES = [ // the 6 Oct engine run, streets hidden (same rows as the lead list scene)
    // the first three are not on screen at the start, so a house never shows twice at once
    ['Dallas, 7 years behind, tax suit', '$99,404'], ['Dallas, 5 years behind', '$100,250'],
    ['Dallas, 5 years behind, tax suit', '$55,266'], ['Grand Prairie, 10 years behind', '$104,936'],
    ['Grand Prairie, 3 years behind', '$121,158'], ['Carrollton, tax suit filed', '$243,981'],
  ];
  let hi = 0;
  if (!still) {
    run.querySelector('.flow').addEventListener('flow:node', (e) => {
      if (e.detail.k !== 'list') return;
      const [name, val] = HOUSES[hi++ % HOUSES.length];
      const li = document.createElement('li');
      li.className = 'f enter';
      li.innerHTML = '<span class="dot"></span><span></span><span></span>';
      li.children[1].textContent = name; li.children[2].textContent = val;
      runs.querySelectorAll('li.f').forEach((x) => x.classList.remove('f'));
      runs.prepend(li);
      requestAnimationFrame(() => requestAnimationFrame(() => li.classList.remove('enter')));
      while (runs.children.length > 3) runs.lastElementChild.remove();
    });
  }

  // ---- the pointer, as measured in the reel's hero frame by frame (0 to 5 s, 30 fps; review/2-hero):
  // the step cards drift towards the pointer and the glass behind them a little the other way, both about
  // 100 ms behind it, so the steps float above the panel; the panel also tips. Desktop mouse only; never when
  // paused or still. (The reel's trailing pointer ring was removed at launch, decision 45.)
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  if (!still) {
    const hero = run.closest('.hero');
    const flowEl = run.querySelector('.flow');
    const lim = (v, m) => Math.max(-m, Math.min(m, v));
    let mx = 0, my = 0, have = false, raf = 0, last = 0;
    const cur = { cx: 0, cy: 0, gx: 0, gy: 0, tx: 0, ty: 0 }; // step cards, glass, tilt
    const off = () => !fine.matches || calm() || root.classList.contains('paused');
    function tick(now) {
      raf = 0;
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60); last = now;
      const kLayer = 1 - Math.exp(-dt / 0.1);
      let tcx = 0, tcy = 0, tgx = 0, tgy = 0, ttx = 0, tty = 0;
      const r = hero.getBoundingClientRect();
      // the whole width of the screen counts, as in the reel, while the pointer is level with the hero
      if (have && !off() && my >= r.top && my <= r.bottom) {
        const dx = mx - (r.left + r.width / 2), dy = my - (r.top + r.height / 2);
        // gains tuned until checks/p2hero.mjs measures the reel's slopes on screen (pixels moved per pixel of
        // pointer travel, after the smoothing, the tilt and the cards' depth above the glass): cards +0.013 across,
        // +0.043 down; glass -0.013, -0.015. Retuned 13 Oct (round 3) when the cards gained real depth
        tcx = lim(dx * 0.016, 14); tcy = lim(dy * 0.057, 14); // capped so a card never reaches the header rule
        tgx = lim(-dx * 0.0137, 10); tgy = lim(-dy * 0.0155, 9);
        ttx = lim(dx / r.width * 6, 3); tty = lim(-dy / r.height * 4, 2);
      }
      const ease = (k, t) => { cur[k] += (t - cur[k]) * kLayer; return Math.abs(t - cur[k]) > 0.05; };
      const moving = [ease('cx', tcx), ease('cy', tcy), ease('gx', tgx), ease('gy', tgy), ease('tx', ttx), ease('ty', tty)].some(Boolean);
      run.style.setProperty('--gx', cur.gx.toFixed(2) + 'px'); run.style.setProperty('--gy', cur.gy.toFixed(2) + 'px');
      run.style.setProperty('--tx', cur.tx.toFixed(2) + 'deg'); run.style.setProperty('--ty', cur.ty.toFixed(2) + 'deg');
      // the cards ride on the glass, so their own shift is the difference
      flowEl.style.transform = 'translate3d(' + (cur.cx - cur.gx).toFixed(2) + 'px,' + (cur.cy - cur.gy).toFixed(2) + 'px,0)';
      if (moving) raf = requestAnimationFrame(tick); else last = 0;
    }
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      mx = e.clientX; my = e.clientY; have = true;
      kick();
    }, { passive: true });
    root.addEventListener('pointerleave', () => { have = false; kick(); });
    addEventListener('blur', () => { have = false; kick(); });
    addEventListener('scroll', kick, { passive: true }); // scrolling the hero away under a still pointer lets the panel settle
    toggles.forEach((b) => b.addEventListener('click', kick));
  }

  // ---- reduced motion switched on or off while the page is open: reload into the matching mode,
  // so every module starts from one consistent state rather than each stopping half-way
  if (!/still/.test(location.search)) {
    const rm = matchMedia('(prefers-reduced-motion: reduce)');
    const reload = () => location.reload();
    rm.addEventListener ? rm.addEventListener('change', reload) : rm.addListener(reload);
  }

  // ---- pause: two buttons (menu bar icon, footer) share one state that stops the sky, the flows and every
  // looping animation; remembered on this device
  if (!still) {
    const setPaused = (on) => {
      root.classList.toggle('paused', on);
      // pausing mid-sequence jumps every screen still playing to its end
      if (on) screens.forEach((sc) => { if (sc.classList.contains('playing')) finish(sc); });
      const label = on ? 'Play motion' : 'Pause motion';
      toggles.forEach((b) => {
        b.hidden = false;
        b.setAttribute('aria-pressed', String(on));
        if (b.matches('.motion-i')) { b.setAttribute('aria-label', label); b.title = label; } else b.textContent = label;
      });
      try { localStorage.setItem('al-motion-paused', on ? '1' : ''); } catch (e) {}
    };
    let saved = false;
    try { saved = localStorage.getItem('al-motion-paused') === '1'; } catch (e) {}
    setPaused(saved);
    toggles.forEach((b) => b.addEventListener('click', () => {
      const on = !root.classList.contains('paused');
      setPaused(on);
      // a glide already running when Pause is pressed stops where it is (decision 67)
      if (on) { scrollTo({ top: scrollY, left: scrollX, behavior: 'instant' }); chips.scrollTo({ left: chips.scrollLeft, behavior: 'instant' }); }
    }));
  }

  // ---- jump links: show where the visitor is; phone chips appear once past the hero
  const nav = document.getElementById('nav');
  const chips = document.getElementById('chips');
  const links = [...document.querySelectorAll('[data-spy]')];
  function mark(id) {
    links.forEach((a) => a.classList.toggle('on', a.dataset.spy === id));
    const chip = chips.querySelector('[data-spy="' + id + '"]');
    // a keyboard user tabbing along the chips keeps the one they are on in view: no recentring under them
    if (chip && calm() && !chips.contains(document.activeElement)) chips.scrollTo({ left: chip.offsetLeft - 16, behavior: still || root.classList.contains('paused') ? 'auto' : 'smooth' });
  }
  const spied = [...document.querySelectorAll('[data-scene]'), document.getElementById('more'), document.getElementById('businesses'), document.getElementById('delivered'), document.getElementById('book')];
  const spy = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    const id = e.target.dataset.scene || e.target.id;
    mark(id === 'businesses' || id === 'delivered' || id === 'book' ? null : id);
  }), { rootMargin: '-45% 0px -50% 0px' });
  spied.forEach((el) => spy.observe(el));
  // ---- keyboard focus always ends on screen. The browser scrolls a focused control into view from where it
  // sits at that moment, but a covered scene is moved by its cut, which changes once the page scrolls, and the
  // menu bar sits over the top; so after the browser's own scroll, check again and bring it fully into view.
  document.addEventListener('focusin', (e) => {
    const el = e.target;
    // the menu bar and the skip link are fixed: always on screen, never scrolled to
    if (!el.matches(':focus-visible') || el.closest('#nav') || getComputedStyle(el).position === 'fixed') return;
    let tries = 0;
    (function check() {
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (document.activeElement !== el) return;
        const r = el.getBoundingClientRect(), top = nav.getBoundingClientRect().bottom + 8;
        if (r.top >= top && r.bottom <= innerHeight - 8) return;
        el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
        if (++tries < 4) check();
      }));
    })();
  });
  const hero = document.querySelector('.hero');
  new IntersectionObserver(([e]) => nav.classList.toggle('past', !e.isIntersecting && e.boundingClientRect.top < 0)).observe(hero);
  // a lime card seen through the menu bar's glass turns the bar olive and its grey links fall to about 2 : 1 (frontend
  // review, 16 Oct): while a lime card is under the bar, the bar goes near solid (decision 75). The band watched is the
  // bar's own height at the top of the screen, rebuilt when the window changes size.
  const limes = [...document.querySelectorAll('.book')], under = new Set();
  let io, rz = 0;
  const watch = () => {
    if (io) io.disconnect();
    under.clear(); nav.classList.remove('on-lime');
    io = new IntersectionObserver((es) => {
      es.forEach((e) => (e.isIntersecting ? under.add(e.target) : under.delete(e.target)));
      nav.classList.toggle('on-lime', under.size > 0);
    }, { rootMargin: `0px 0px ${nav.offsetHeight - innerHeight}px 0px` });
    limes.forEach((el) => io.observe(el));
  };
  watch();
  addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(watch); });
  // ---- Our own tools: six tabs, one panel shown. Arrow keys, Home and End move between them; no animation, so Pause and reduced motion have nothing to stop.
  document.querySelectorAll('[data-tools]').forEach((box) => {
    const tabs = [...box.querySelectorAll('[role="tab"]')];
    const strip = box.querySelector('[data-tabs]'), reduce = matchMedia('(prefers-reduced-motion: reduce)');
    if (strip) {   // the edge fade: shown on a side only while there is more to scroll that way
      const fade = () => {
        const more = strip.scrollWidth - strip.clientWidth;
        strip.style.setProperty('--fl', strip.scrollLeft > 2 ? 1 : 0);
        strip.style.setProperty('--fr', more > 2 && strip.scrollLeft < more - 2 ? 1 : 0);
      };
      strip.addEventListener('scroll', fade, { passive: true }); addEventListener('resize', fade); fade();
    }
    // Pipeline Viewer picture: a tap opens it full screen in a native dialog, where the browser's own pinch and drag do the zooming
    const zb = box.querySelector('[data-zoom]'), zd = box.querySelector('[data-zdlg]');
    if (zb && zd && zd.showModal) {
      const zi = zd.querySelector('img'), page = document.documentElement;
      zb.classList.add('zok');
      zb.addEventListener('click', () => {
        zi.src = zb.querySelector('img').currentSrc;
        page.classList.add('zopen'); zd.showModal(); zd.querySelector('.zbox').scrollTo(0, 0);
      });
      zd.querySelector('[data-zclose]').addEventListener('click', () => zd.close());
      zd.addEventListener('close', () => page.classList.remove('zopen'));
    }
    const show = (t, focus) => {
      tabs.forEach((x) => {
        const on = x === t;
        x.setAttribute('aria-selected', on);
        x.tabIndex = on ? 0 : -1;
        document.getElementById(x.getAttribute('aria-controls')).classList.toggle('on', on);
      });
      if (focus) t.focus();
      if (strip && strip.scrollWidth > strip.clientWidth) {   // phones: one row that scrolls; bring the chosen tab to the middle
        const s = strip.getBoundingClientRect(), r = t.getBoundingClientRect();
        strip.scrollTo({ left: strip.scrollLeft + (r.left - s.left) - (strip.clientWidth - r.width) / 2, behavior: reduce.matches ? 'auto' : 'smooth' });
      }
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => show(t, false));
      t.addEventListener('keydown', (e) => {
        const k = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
        if (k === undefined) return;
        e.preventDefault();
        show(tabs[(k + tabs.length) % tabs.length], true);
      });
    });
  });
  // ---- lead engine stills: on a phone they are a row you swipe, so the row is a keyboard stop too
  document.querySelectorAll('[data-strip]').forEach((s) => {
    const mq = matchMedia('(max-width: 700px)');
    const sync = () => { if (mq.matches) { s.tabIndex = 0; s.setAttribute('role', 'region'); s.setAttribute('aria-label', 'Lead engine screens, scroll sideways'); } else { s.removeAttribute('tabindex'); s.removeAttribute('role'); s.removeAttribute('aria-label'); } };
    mq.addEventListener('change', sync); sync();
  });
  // ---- lead engine walkthrough: plays only while on screen, never under Pause, reduced motion or ?still (then it is the first still, with the browser's own controls)
  document.querySelectorAll('[data-lx] video').forEach((v) => {
    if (still) return;
    v.removeAttribute('controls');
    v.addEventListener('playing', () => v.removeAttribute('controls'));
    let seen = false;
    const sync = () => {
      // a browser that refuses to autoplay gets the browser's own controls back, so the visitor can start it
      if (seen && !root.classList.contains('paused') && !document.hidden) { v.preload = 'auto'; const r = v.play(); if (r && r.catch) r.catch(() => v.setAttribute('controls', '')); } else v.pause();
    };
    new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; sync(); }, { threshold: 0.25 }).observe(v);
    new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['class'] });
    document.addEventListener('visibilitychange', sync);
  });
})();
