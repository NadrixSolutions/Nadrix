(() => {
  'use strict';
  const root = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const motionOK = !reduce.matches && 'IntersectionObserver' in window;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (motionOK) root.classList.add('anim-ready');
  const NS = 'http://www.w3.org/2000/svg';
  const mk = (tag, attrs, parent) => { const el = document.createElementNS(NS, tag); for (const k in attrs) el.setAttribute(k, attrs[k]); if (parent) parent.appendChild(el); return el; };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // Run cb once an element enters the viewport (or immediately without IO support)
  const onEnter = (els, cb, opts) => {
    if (!('IntersectionObserver' in window)) { els.forEach(cb); return; }
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting || e.boundingClientRect.bottom < 0) { cb(e.target); io.unobserve(e.target); }
    }), opts || { rootMargin: '0px 0px -10% 0px', threshold: .12 });
    els.forEach(el => io.observe(el));
  };
  // Track visibility so looping visuals pause off-screen
  const watchVisible = (el, cb) => {
    if (!('IntersectionObserver' in window)) { cb(true); return; }
    new IntersectionObserver(([e]) => cb(e.isIntersecting), { threshold: .05 }).observe(el);
  };

  // Scroll work shared by every page, batched into one animation frame
  const scrollFns = [];
  let ticking = false;
  const runScroll = () => { ticking = false; const vh = window.innerHeight; scrollFns.forEach(fn => fn(vh)); };
  const onScrollFrame = fn => { scrollFns.push(fn); };
  const queue = () => { if (!ticking) { ticking = true; requestAnimationFrame(runScroll); } };
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);

  /* ---------- Smooth scrolling: wheel input glides instead of stepping ---------- */
  // The page keeps its native scroll position (sticky, observers and scroll handlers all still work);
  // only mouse-wheel and trackpad input is eased. Touch, keys and the scrollbar stay native.
  // smooth.to(y) runs an eased scroll (used by anchor links and the home page snap).
  const smooth = { active: false, intercept: null, to: null, busy: () => false };
  (() => {
    const easeIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    const maxY = () => Math.max(0, root.scrollHeight - window.innerHeight);
    let cur = window.scrollY, target = cur, raf = 0, anim = null, setY = -9, lastT = 0, lastWheel = 0, idleLock = false;
    const write = y => { setY = y; window.scrollTo(0, y); };
    const frame = now => {
      raf = 0;
      const dt = Math.min(64, now - (lastT || now)); lastT = now;
      if (anim) {
        const t = Math.min(1, (now - anim.t0) / anim.dur);
        cur = anim.from + (anim.to - anim.from) * easeIO(t);
        write(cur);
        if (t < 1) { raf = requestAnimationFrame(frame); return; }
        const done = anim.done; target = cur = anim.to; anim = null; idleLock = true;
        if (done) done();
        return;
      }
      cur += (target - cur) * (1 - Math.pow(.885, dt / 16.67));
      if (Math.abs(target - cur) < .5) cur = target;
      write(cur);
      if (cur !== target) raf = requestAnimationFrame(frame);
    };
    const kick = () => { if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(frame); } };
    smooth.busy = () => !!anim;
    smooth.to = (y, o) => {
      o = o || {};
      if (!raf) cur = window.scrollY;
      const to = clamp(y, 0, maxY());
      if (!motionOK) { write(to); cur = target = to; if (o.done) o.done(); return; }
      anim = { from: cur, to, t0: performance.now(), dur: o.duration || Math.min(1400, Math.max(650, Math.abs(to - cur) * .6)), done: o.done };
      kick();
    };
    // Anything else that moves the page (keys, scrollbar, find-in-page, scrollIntoView) takes over
    window.addEventListener('scroll', () => {
      const y = window.scrollY;
      if (Math.abs(y - setY) > 2.5) {
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
        anim = null; cur = target = y; setY = y;
      }
    }, { passive: true });
    window.addEventListener('resize', () => { target = clamp(target, 0, maxY()); });
    if (!motionOK || !finePointer) return;
    smooth.active = true;
    root.classList.add('has-smooth');
    // let inner scrollers (menus, text areas, lists) take the wheel while they still can move
    const scrollsInside = (el, dy) => {
      for (let n = el; n && n.nodeType === 1 && n !== document.body && n !== root; n = n.parentElement) {
        const oy = getComputedStyle(n).overflowY;
        if ((oy === 'auto' || oy === 'scroll') && n.scrollHeight > n.clientHeight + 1) {
          if (dy > 0 ? n.scrollTop + n.clientHeight < n.scrollHeight - 1 : n.scrollTop > 0) return true;
        }
      }
      return false;
    };
    window.addEventListener('wheel', e => {
      if (e.ctrlKey || e.metaKey || e.defaultPrevented) return;
      const dy = e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? window.innerHeight : 1);
      if (Math.abs(e.deltaX) > Math.abs(dy) || scrollsInside(e.target, dy)) return;
      e.preventDefault();
      const now = performance.now(), gap = now - lastWheel; lastWheel = now;
      if (anim) return;
      // after an eased jump, swallow the trackpad's leftover momentum until the gesture pauses
      if (idleLock) { if (gap < 180) return; idleLock = false; }
      if (!raf) cur = target = window.scrollY;
      const hold = smooth.intercept && smooth.intercept(dy, target);
      if (hold === true) return;
      if (typeof hold === 'number') { target = clamp(hold, 0, maxY()); kick(); return; }
      target = clamp(target + dy, 0, maxY());
      kick();
    }, { passive: false });
    // In-page links glide too (CSS smooth scrolling is off while this runs)
    document.addEventListener('click', e => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const a = e.target.closest && e.target.closest('a[href*="#"]');
      if (!a || a.origin !== location.origin || a.pathname !== location.pathname) return;
      const id = decodeURIComponent(a.hash.slice(1));
      const el = id && document.getElementById(id);
      if (!el) return;
      e.preventDefault();
      const pad = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
      smooth.to(id === 'top' ? 0 : el.getBoundingClientRect().top + window.scrollY - pad);
      history.pushState(null, '', a.hash);
      if (!el.hasAttribute('tabindex') && !/^(A|BUTTON|INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) el.setAttribute('tabindex', '-1');
      el.focus({ preventScroll: true });
    });
  })();

  /* ---------- Floating nav: glass that reads the section beneath it ---------- */
  const header = document.querySelector('.site-header');
  const bar = header.querySelector('.site-header__bar');
  const darkZones = () => [...document.querySelectorAll('[data-nav="dark"]')];
  let zones = darkZones();
  onScrollFrame(() => {
    const r = bar.getBoundingClientRect(), line = r.top + r.height / 2;
    const dark = zones.some(z => { const b = z.getBoundingClientRect(); return b.top <= line && b.bottom >= line; });
    header.classList.toggle('is-dark', dark);
    header.classList.toggle('is-scrolled', window.scrollY > 8);
  });
  const toggle = header.querySelector('.nav-toggle'), nav = document.getElementById('site-nav');
  const setOpen = open => { toggle.setAttribute('aria-expanded', String(open)); nav.classList.toggle('is-open', open); };
  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', e => { if (e.target.closest('a')) setOpen(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('is-open')) { setOpen(false); toggle.focus(); } });
  document.addEventListener('click', e => { if (nav.classList.contains('is-open') && !header.contains(e.target)) setOpen(false); });
  // Phones: past half of the first section, scrolling down tucks the bar away; scrolling up brings it back
  const phoneNav = window.matchMedia('(max-width: 767px)');
  const firstSection = document.querySelector('main > section');
  let lastY = window.scrollY;
  onScrollFrame(() => {
    const y = window.scrollY, dy = y - lastY; lastY = y;
    if (!phoneNav.matches || nav.classList.contains('is-open')) { header.classList.remove('is-hidden'); return; }
    const limit = firstSection ? firstSection.offsetTop + firstSection.offsetHeight / 2 : 300;
    if (y <= limit || dy < -2) header.classList.remove('is-hidden');
    else if (dy > 2) header.classList.add('is-hidden');
  });

  /* ---------- Cursor chips: "View" over link cards, "Visit site" over partner logos ---------- */
  const chips = { view: document.querySelector('.cursor-chip--view'), visit: document.querySelector('.cursor-chip--visit') };
  if (finePointer && chips.view && chips.visit) {
    root.classList.add('has-cursor');
    const viewLabel = chips.view.querySelector('.cursor-chip__in');
    let current = null;
    const place = (x, y) => { const t = `translate3d(${x}px, ${y}px, 0)`; chips.view.style.transform = t; chips.visit.style.transform = t; };
    const show = (kind, el) => {
      if (current === kind) return;
      Object.entries(chips).forEach(([k, c]) => c.classList.toggle('is-on', k === kind));
      if (kind === 'view') viewLabel.textContent = el.dataset.cursorLabel || 'View';
      current = kind;
    };
    const hide = () => { if (!current) return; chips.view.classList.remove('is-on'); chips.visit.classList.remove('is-on'); current = null; };
    document.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      place(e.clientX, e.clientY);
      const el = e.target.closest && e.target.closest('[data-cursor]');
      if (el) show(el.dataset.cursor, el); else hide();
    }, { passive: true });
    document.addEventListener('pointerleave', hide);
    // A still pointer over scrolling content would leave the chip behind: hide until the next move
    window.addEventListener('scroll', hide, { passive: true });
  }

  /* ---------- Cube cursor (home page only): a small orange wireframe cube replaces the arrow ---------- */
  // It sits exactly on the pointer, with no trailing; only its spin reacts to how fast the pointer moves.
  if (finePointer && motionOK && document.getElementById('hero')) {
    const cube = document.createElement('div');
    cube.className = 'cube-cursor'; cube.setAttribute('aria-hidden', 'true');
    cube.innerHTML = '<div class="cube-cursor__scale"><div class="cube-cursor__spin"><i></i><i></i><i></i><i></i><i></i><i></i></div></div>';
    document.body.appendChild(cube);
    root.classList.add('has-cube');
    const spin = cube.querySelector('.cube-cursor__spin');
    const TEXT = 'input:not([type="checkbox"]):not([type="radio"]):not([type="submit"]):not([type="button"]), textarea, select, [contenteditable="true"]';
    const ACT = 'a, button, [role="button"], label, summary';
    let x = -100, y = -100, px = -100, py = -100, vx = 0, vy = 0, rx = -24, ry = 38, seen = false, last = performance.now();
    const tick = now => {
      const dt = Math.min(64, now - last); last = now;
      vx = vx * .7 + (x - px) * .3; vy = vy * .7 + (y - py) * .3; px = x; py = y;
      // a slow idle spin, plus a tumble in the direction of travel
      rx += dt * .04 - vy * .9; ry += dt * .055 + vx * .9;
      spin.style.transform = `rotateX(${rx.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg)`;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    document.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      x = e.clientX; y = e.clientY;
      if (!seen) { px = x; py = y; seen = true; }
      cube.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      cube.classList.add('is-on');
      const t = e.target.closest ? e.target : document.body;
      const off = !!(t.closest('[data-cursor]') || t.closest(TEXT));
      const act = !off && !!t.closest(ACT);
      cube.classList.toggle('is-off', off);
      cube.classList.toggle('is-big', act);
      cube.classList.toggle('is-ink', act && !!t.closest('.btn--primary'));
    }, { passive: true });
    window.addEventListener('mouseout', e => { if (!e.relatedTarget) cube.classList.remove('is-on'); });
    document.addEventListener('pointerdown', () => cube.classList.add('is-press'));
    document.addEventListener('pointerup', () => cube.classList.remove('is-press'));
  }

  /* ---------- Delayed drift: photos that trail the pointer and the scroll ---------- */
  const drifters = [...document.querySelectorAll('[data-drift]')];
  if (motionOK && drifters.length) {
    drifters.forEach(img => {
      const box = img.closest('[data-drift-box]') || img.parentElement;
      const amt = +img.dataset.drift || 18;
      let px = 0, py = 0, sx = 0, sy = 0, cx = 0, cy = 0, raf = 0, live = true;
      const step = () => {
        const r = box.getBoundingClientRect(), vh = window.innerHeight;
        sy = clamp((r.top + r.height / 2 - vh / 2) / vh, -1, 1) * -amt * 1.6;
        cx += (px - cx) * .06; cy += (py + sy - cy) * .06;
        img.style.transform = `translate3d(${cx.toFixed(2)}px, ${cy.toFixed(2)}px, 0) scale(1.06)`;
        raf = live ? requestAnimationFrame(step) : 0;
      };
      watchVisible(box, v => { live = v; if (v && !raf) raf = requestAnimationFrame(step); });
      if (finePointer) {
        box.addEventListener('pointermove', e => { const r = box.getBoundingClientRect(); px = -((e.clientX - r.left) / r.width - .5) * amt * 2; py = -((e.clientY - r.top) / r.height - .5) * amt * 1.4; });
        box.addEventListener('pointerleave', () => { px = 0; py = 0; });
      }
    });
  }

  /* ---------- Photo bands drift slower than the page (CTA) ---------- */
  if (motionOK) {
    const bands = [...document.querySelectorAll('.cta__bg img')];
    onScrollFrame(vh => bands.forEach(img => {
      const r = img.parentElement.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
      const p = (r.top + r.height / 2 - vh / 2) / vh;
      img.style.transform = `translate3d(0, ${clamp(p * -60, -50, 50).toFixed(1)}px, 0)`;
    }));
  }

  // Page scripts run between this file and start(), so content they build is revealed too
  const start = () => {
    zones = darkZones();
    /* ---------- Split headings into words ---------- */
    document.querySelectorAll('[data-split]').forEach(h => {
      let i = 0;
      const walk = node => {
        [...node.childNodes].forEach(n => {
          if (n.nodeType === 3) {
            const frag = document.createDocumentFragment();
            n.textContent.split(/(\s+)/).forEach(part => {
              if (!part) return;
              if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
              const w = document.createElement('span'); w.className = 'w';
              const inner = document.createElement('span'); inner.textContent = part; inner.style.setProperty('--i', i++);
              w.appendChild(inner); frag.appendChild(w);
            });
            n.replaceWith(frag);
          } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
        });
      };
      walk(h);
    });

    /* ---------- Reveals + count-ups ---------- */
    if (motionOK) {
      document.querySelectorAll('[data-reveal-group]').forEach(g =>
        [...g.querySelectorAll('[data-reveal]')].forEach((el, i) => el.style.setProperty('--d', Math.min(i * 80, 640) + 'ms')));
      const revealEls = [...document.querySelectorAll('[data-reveal], [data-split]')];
      onEnter(revealEls, el => el.classList.add('is-in'));
      // Safety net: if an observer callback never arrives (embedded frames, throttled tabs), reveal on scroll position
      let scanQueued = false;
      const scan = () => {
        scanQueued = false;
        const vh = window.innerHeight;
        revealEls.forEach(el => { if (!el.classList.contains('is-in') && el.getBoundingClientRect().top < vh * .92) el.classList.add('is-in'); });
      };
      window.addEventListener('scroll', () => { if (!scanQueued) { scanQueued = true; setTimeout(scan, 160); } }, { passive: true });
      window.addEventListener('load', () => setTimeout(scan, 400));
      setTimeout(scan, 900);
      // Figures ([data-count]) stay at their real value: no count-up that shows a wrong number mid-motion
    }
    runScroll();
  };

  window.NX = { motionOK, finePointer, NS, mk, clamp, onEnter, watchVisible, onScrollFrame, smooth, start };
})();
