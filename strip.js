// The tools row scrolls itself (decision 79): a steady drift in a seamless loop, edges fading, and every few seconds a
// hop wave crosses the icons left to right (reel 77, 6.55 to 6.84 s). The mouse over the row holds it (touch: it just
// keeps drifting); a keyboard visitor stops it with the page's Pause button, as the row has no tab stop of its own (decision 83);
// Pause, a hidden tab or the row off screen stop it and it asks for no frames. Reduced motion and ?still keep the plain
// wrapped row the markup already is. Screen readers hear each tool once: the copies that fill the loop are hidden.
(function () {
  const root = document.getElementById('tools-row');
  if (!root) return;
  const html = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || /still/.test(location.search);
  if (still) { root.classList.add('mq-still'); return; }
  const view = root.querySelector('.mq-view'), track = root.querySelector('.mq-track');
  const set = [...track.children];
  const speed = 26; // px a second
  let setW = 0, x = 0, last = 0, raf = 0, held = false, seen = false, hopAt = 900;
  const build = () => {
    track.querySelectorAll('[data-copy]').forEach((c) => c.remove());
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    setW = set.reduce((w, li) => w + li.getBoundingClientRect().width + gap, 0);
    const copies = Math.max(1, Math.ceil((view.clientWidth + setW) / setW));
    for (let k = 0; k < copies; k++) set.forEach((li) => { const c = li.cloneNode(true); c.setAttribute('aria-hidden', 'true'); c.dataset.copy = ''; track.appendChild(c); });
    x = setW ? x % setW : 0;
  };
  const live = () => !held && seen && !document.hidden && !html.classList.contains('paused');
  const frame = (t) => {
    raf = 0;
    if (!live()) { last = 0; return; }
    const dt = last ? Math.min(64, t - last) : 16; last = t;
    x -= (speed * dt) / 1000; if (-x >= setW) x += setW;
    track.style.transform = `translateX(${x.toFixed(2)}px)`;
    hopAt -= dt;
    if (hopAt <= 0) {
      hopAt = 3600;
      const vr = view.getBoundingClientRect();
      for (const li of track.children) {
        const r = li.getBoundingClientRect();
        if (r.right < vr.left || r.left > vr.right) continue;
        const delay = ((r.left - vr.left) / vr.width) * 620; // the wave crosses the row in about 0.6 s
        li.querySelector('i').animate(
          [{ transform: 'translateY(0)' }, { transform: 'translateY(-12px)', offset: 0.38 }, { transform: 'translateY(2px)', offset: 0.72 }, { transform: 'translateY(0)' }],
          { duration: 440, delay, easing: 'cubic-bezier(.3,.7,.4,1)' });
        setTimeout(() => { li.classList.add('on'); setTimeout(() => li.classList.remove('on'), 520); }, delay + 120);
      }
    }
    raf = requestAnimationFrame(frame);
  };
  const kick = () => { if (!raf && live()) raf = requestAnimationFrame(frame); };
  root.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') held = true; });
  root.addEventListener('pointerleave', () => { held = false; kick(); });
  new IntersectionObserver((es) => { seen = es[0].isIntersecting; kick(); }).observe(root);
  document.addEventListener('visibilitychange', kick);
  new MutationObserver(kick).observe(html, { attributes: true, attributeFilter: ['class'] });
  let rw = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== rw) { rw = innerWidth; build(); } });
  build();
  document.fonts && document.fonts.ready.then(build);
})();
