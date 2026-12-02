(() => {
  'use strict';
  const { motionOK, NS, mk, clamp, onEnter, watchVisible, onScrollFrame } = window.NX;

  /* ---------- Hero footage: plays when motion is welcome, with a pause control ---------- */
  (() => {
    const hero = document.getElementById('hero');
    const video = hero.querySelector('.hero__video'), btn = hero.querySelector('.hero__toggle');
    let userPaused = !motionOK;
    const sync = () => { btn.setAttribute('aria-pressed', String(userPaused)); btn.setAttribute('aria-label', userPaused ? 'Play background video' : 'Pause background video'); };
    const play = () => { const p = video.play(); if (p && p.catch) p.catch(() => {}); };
    btn.addEventListener('click', () => { userPaused = !userPaused; if (userPaused) video.pause(); else play(); sync(); });
    watchVisible(hero, v => { if (v && !userPaused) play(); else video.pause(); });
    sync();
    // The footage trails the scroll a little, easing behind the page
    if (motionOK) {
      const media = hero.querySelector('.hero__media');
      let cur = 0, raf = 0;
      const tick = () => {
        const t = Math.min(window.scrollY, hero.offsetHeight) * .3;
        cur += (t - cur) * .08;
        media.style.transform = `translate3d(0, ${cur.toFixed(1)}px, 0) scale(1.06)`;
        raf = Math.abs(t - cur) > .2 ? requestAnimationFrame(tick) : 0;
      };
      media.style.transform = 'scale(1.06)';
      window.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(tick); }, { passive: true });
    }
  })();

  /* ---------- Partners: the strip on the banner comes down into its section as you scroll ---------- */
  (() => {
    const hero = document.getElementById('hero'), sec = document.getElementById('partners'), pp = document.getElementById('pp');
    if (!hero || !sec || !pp) return;
    const card = pp.querySelector('.pp__card'), title = sec.querySelector('.partners__title'), bg = sec.querySelector('.partners__bg');
    const mores = [...pp.querySelectorAll('.pp__more')];
    const lights = [...pp.querySelectorAll('.pp__on-light')], darks = [...pp.querySelectorAll('.pp__on-dark')];
    const wide = window.matchMedia('(min-width: 1024px)');
    const BAND = 88, root = document.documentElement;
    let fullH = 0, dy0 = 0, endScroll = 1, k = 0, target = 0, raf = 0, active = false;
    const lerp = (a, b, t) => a + (b - a) * t;
    const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
    const clear = () => {
      [card, title, bg].forEach(el => el.removeAttribute('style'));
      pp.removeAttribute('style');
      mores.concat(lights, darks).forEach(el => el.removeAttribute('style'));
    };
    const apply = t => {
      const s = t * t * (3 - 2 * t);
      card.style.transform = `translate3d(0, ${(dy0 * (1 - s)).toFixed(1)}px, 0)`;
      card.style.height = lerp(BAND, fullH, s).toFixed(1) + 'px';
      const padY = lerp(16, 80, s).toFixed(1);
      card.style.padding = `${padY}px ${lerp(28, 48, s).toFixed(1)}px ${padY}px`;
      // the colour flips in a short window so the strip never sits in a muddy grey
      const c = seg(s, .3, .6), cs = c * c * (3 - 2 * c);
      card.style.backgroundColor = `rgba(${lerp(255, 26, cs) | 0}, ${lerp(255, 34, cs) | 0}, ${lerp(255, 43, cs) | 0}, ${lerp(.86, 1, cs).toFixed(3)})`;
      card.style.borderRadius = lerp(14, 0, s).toFixed(1) + 'px';
      card.style.boxShadow = `0 24px 60px rgba(0, 0, 0, ${(.28 * (1 - cs)).toFixed(3)})`;
      const blur = (16 * (1 - cs)).toFixed(1);
      card.style.backdropFilter = card.style.webkitBackdropFilter = `blur(${blur}px) saturate(1.3)`;
      card.style.setProperty('--div', `rgba(${lerp(32, 196, cs) | 0}, ${lerp(44, 196, cs) | 0}, ${lerp(50, 196, cs) | 0}, ${lerp(.12, .9, cs).toFixed(3)})`);
      card.style.setProperty('--rad', s.toFixed(3));
      const swap = cs;
      lights.forEach(el => { el.style.opacity = (1 - swap).toFixed(3); });
      darks.forEach(el => { el.style.opacity = swap.toFixed(3); });
      const more = seg(s, .55, .95);
      mores.forEach(el => { el.style.opacity = more.toFixed(3); el.style.transform = `translateY(${lerp(14, 0, more).toFixed(1)}px)`; });
      const head = seg(s, .82, 1);
      title.style.opacity = head.toFixed(3); title.style.transform = `translateY(${lerp(20, 0, head).toFixed(1)}px)`;
      bg.style.opacity = s.toFixed(3);
      card.classList.toggle('is-open', s > .9);
    };
    const measure = () => {
      root.classList.remove('has-pp-morph'); clear();
      fullH = card.offsetHeight;
      root.classList.add('has-pp-morph');
      pp.style.height = fullH + 'px';
      const top = window.scrollY;
      const ppTop = pp.getBoundingClientRect().top + top;
      const hr = hero.getBoundingClientRect();
      const bandTop = hr.top + top + hr.height - 24 - BAND;
      dy0 = bandTop - ppTop;
      endScroll = Math.max(1, ppTop - window.innerHeight * .28);
    };
    const frame = () => {
      k += (target - k) * .12;
      apply(k);
      raf = Math.abs(target - k) > .0005 ? requestAnimationFrame(frame) : 0;
    };
    const onScroll = () => { if (!active) return; target = clamp(window.scrollY / endScroll, 0, 1); if (!raf) raf = requestAnimationFrame(frame); };
    const sync = () => {
      if (wide.matches && motionOK) {
        active = true; measure(); target = clamp(window.scrollY / endScroll, 0, 1); k = target; apply(k);
      } else {
        active = false; root.classList.remove('has-pp-morph'); clear();
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', sync);
    window.addEventListener('load', sync);
    wide.addEventListener('change', sync);
    sync();
  })();

  /* ---------- Phones: the active step carries its own photo, right under its heading ---------- */
  const phone = window.matchMedia('(max-width: 767px)');
  const inStep = (visual, items) => {
    const home = visual.parentNode, next = visual.nextElementSibling;
    let cur = 0;
    const place = () => {
      if (phone.matches) { const btn = items[cur] && items[cur].querySelector('button'); if (btn && btn.nextElementSibling !== visual) btn.after(visual); }
      else if (visual.parentNode !== home) home.insertBefore(visual, next);
    };
    phone.addEventListener('change', place);
    return i => { cur = i; place(); };
  };

  /* ---------- Autoplay steps: shared by the engineering stage and the industries list ---------- */
  // A hairline under the active item fills over --dur; when it ends the next item opens.
  // Hover or focus pauses it; a click hands control to the visitor.
  const autoSteps = ({ scope, items, onSelect }) => {
    let idx = 0, visible = false, manual = false;
    const set = (i, fromUser) => {
      idx = i;
      items.forEach((it, j) => {
        const on = j === i;
        it.classList.toggle('is-active', on);
        const b = it.querySelector('button'); if (b) b.setAttribute('aria-expanded', String(on));
      });
      onSelect(i, fromUser);
    };
    items.forEach((it, i) => {
      it.querySelector('button').addEventListener('click', () => { manual = true; scope.classList.add('is-static'); if (i !== idx) set(i, true); });
      const bar = it.querySelector('.wwd__bar i, .plat__bar i');
      if (bar) bar.addEventListener('animationend', () => { if (!manual && visible) set((idx + 1) % items.length); });
    });
    if (!motionOK) { scope.classList.add('is-static'); set(0); return; }
    scope.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') scope.classList.add('is-paused'); });
    scope.addEventListener('pointerleave', () => scope.classList.remove('is-paused'));
    scope.addEventListener('focusin', () => scope.classList.add('is-paused'));
    scope.addEventListener('focusout', e => { if (!scope.contains(e.relatedTarget)) scope.classList.remove('is-paused'); });
    scope.classList.add('is-paused');
    watchVisible(scope, v => { visible = v; scope.classList.toggle('is-paused', !v); });
    set(0);
  };

  /* ---------- Engineering stage ---------- */
  (() => {
    const stage = document.getElementById('wwd');
    const steps = [...stage.querySelectorAll('.wwd__step')];
    const imgs = [...stage.querySelectorAll('.wwd__media img')];
    const title = stage.querySelector('.wwd__title'), titleText = title.querySelector('span');
    const now = stage.querySelector('.wwd__now');
    const placeW = inStep(stage.querySelector('.wwd__visual'), steps);
    let first = true;
    autoSteps({
      scope: stage, items: steps,
      onSelect: i => {
        placeW(i);
        imgs.forEach((im, j) => im.classList.toggle('is-on', j === i));
        now.textContent = String(i + 1).padStart(2, '0');
        if (first || !motionOK) { titleText.textContent = steps[i].dataset.title; first = false; return; }
        title.classList.add('is-swapping');
        setTimeout(() => { titleText.textContent = steps[i].dataset.title; title.classList.remove('is-swapping'); }, 260);
      },
    });
  })();

  /* ---------- Industries: list and photo ---------- */
  (() => {
    const IND = [
      { name: 'Cement industry', img: 'industry-cement.jpg', id: 'ind-cement', desc: 'Lubrication solutions for bearings, gears and conveyors, selected around the operating demands of cement production.', uses: ['Kilns', 'Mills', 'Material handling'], partners: 'Woerner' },
      { name: 'Automotive industry', img: 'industry-automotive.jpg', id: 'ind-automotive', desc: 'Customised lubrication systems for manufacturing equipment and moving components across automotive production.', uses: ['Presses', 'Assembly lines', 'Conveyors'], partners: 'Intza, Woerner' },
      { name: 'Steel mills', img: 'ind-steel-in.jpg', id: 'ind-steel', desc: 'Distribution systems for rolling mills and steel plant machinery, including combined dual-line and progressive configurations.', uses: ['Stamping', 'Forming', 'Forging'], partners: 'Intza' },
      { name: 'Paper machines', img: 'industry-paper.jpg', id: 'ind-paper', desc: 'Oil and grease lubrication systems tailored to paper-machine components and continuous production requirements.', uses: ['Wet sections', 'Dryers', 'Gearboxes'], partners: 'Woerner' },
      { name: 'Wind – Power & Railways', img: 'industry-wind-railways.jpg', id: 'ind-wind', desc: 'Lubrication solutions for wind turbines and railway systems, helping reduce friction, minimise wear and support reliable operation.', uses: ['Wind energy', 'Power generation', 'Rotating equipment'], partners: 'Woerner' },
      { name: 'Mining industry', img: 'industry-mining.jpg', id: 'ind-mining', desc: 'Specific lubrication for mining equipment, with systems selected around demanding operating conditions.', uses: ['Heavy equipment', 'Bearings', 'Conveyors'], partners: 'Intza' },
      { name: 'Material handling', img: 'ind-material-handling-racks.jpg', id: 'ind-material-handling', desc: 'Single-line and oil-air lubrication solutions for machine components, including high-speed spindle bearings.', uses: ['CNC machines', 'Guides', 'Cutting tools'], partners: 'Intza, Woerner' },
      { name: 'Hydraulic presses', img: 'industry-hydraulic-presses.jpg', id: 'ind-hydraulic-presses', desc: 'Lubrication solutions for hydraulic presses, helping reduce friction and wear for smooth, reliable operation.', uses: ['Metal forming', 'Stamping', 'Deep drawing', 'Forging'], partners: 'Intza' },
    ];
    const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const list = document.getElementById('plat-list');
    list.innerHTML = IND.map((d, i) => `<li class="plat__item"><button class="plat__btn" type="button" aria-expanded="false" aria-controls="plat-media">${esc(d.name)}</button><span class="plat__bar" aria-hidden="true"><i></i></span></li>`).join('');
    const media = document.getElementById('plat-media');
    const placeP = inStep(media, [...list.children]);
    const imgs = [...media.querySelectorAll('.plat__img')];
    const cap = media.querySelector('.plat__caption');
    IND.forEach(d => { const im = new Image(); im.src = '/assets/img/' + d.img; });
    let front = 0, first = true;
    const fill = d => {
      media.href = '/industries#' + d.id;
      media.setAttribute('aria-label', `${d.name}. ${d.desc} See it on the Industries page.`);
      cap.textContent = d.desc;
    };
    autoSteps({
      scope: document.querySelector('.plat__body'), items: [...list.children],
      onSelect: i => {
        placeP(i);
        const d = IND[i];
        if (first) { fill(d); first = false; return; }
        const back = 1 - front;
        imgs[back].src = '/assets/img/' + d.img;
        const swap = () => { imgs[back].classList.add('is-on'); imgs[front].classList.remove('is-on'); front = back; };
        if (imgs[back].complete) swap(); else imgs[back].onload = swap;
        if (!motionOK) { fill(d); return; }
        cap.classList.add('is-swapping');
        setTimeout(() => { fill(d); cap.classList.remove('is-swapping'); }, 260);
      },
    });
  })();

  /* ---------- Clients: two rows drifting in opposite directions ---------- */
  (() => {
    const clients = [
      ['client-01.png', 'UltraTech Cement', 0, 0, 100, 100, 'cover'], ['client-02.png', 'JSW', 0, 0, 100, 100, 'cover'],
      ['client-03.png', 'Jindal Steel', 0, 0, 100, 100, 'cover'], ['client-04.png', 'ACC', 9, 13, 82, 74.5, 'fill'],
      ['client-05.png', 'Mahindra', 6.7, -8.6, 87, 117.2, 'cover'], ['client-06.png', 'Magna', .2, 22.3, 99.7, 55.8, 'cover'],
      ['client-07.png', 'Tata', 15, -.5, 74.3, 100.5, 'cover'], ['client-08.jpg', 'Shree Cement Limited', 15.5, 14.6, 68.5, 71.4, 'fill'],
      ['client-09.png', 'West Coast Paper Mills Ltd.', 0, 34.3, 99.7, 32.1, 'cover'], ['client-10.jpg', 'Century', -68.1, -80.8, 176.7, 261.8, 'cover'],
      ['client-11.png', 'SAIL', 0, 0, 100, 100, 'cover'], ['client-12.jpg', 'ISGEC', 18.1, 9.5, 64.7, 82.2, 'cover'],
      ['client-13.jpg', 'Hindalco', 0, 0, 100, 100, 'cover'], ['client-14.png', 'Jaypee Group', 14.6, -.2, 70.3, 96.3, 'cover'],
      ['client-15.png', 'TNPL', 9.4, 13.3, 78.1, 72.6, 'cover'], ['client-16.jpg', 'Larsen & Toubro', 0, 0, 100, 100, 'cover'],
      ['client-17.jpg', 'MHPS', .2, 15.7, 99.8, 68.5, 'cover'], ['client-18.png', 'Essar', 8.1, -.2, 83.3, 73.7, 'fill'],
      ['client-19.jpg', 'Chettinad Cement', 0, 0, 100, 100, 'cover'], ['client-20.jpg', 'KHD Humboldt Wedag', 0, 0, 100, 100, 'cover'],
      ['client-21.jpg', 'Client logo', 29.1, 0, 41.7, 100, 'cover'],
    ];
    const tile = ([f, alt, x, y, w, h, fit], dup) => `<div class="client"${dup ? ' aria-hidden="true"' : ''}><img src="/assets/img/${f}" alt="${dup ? '' : alt.replace(/&/g, '&amp;')}" loading="lazy" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%;object-fit:${fit}"></div>`;
    const rows = [clients.slice(0, 11), clients.slice(11)];
    document.getElementById('clients-marquee').innerHTML = rows.map((r, i) =>
      `<div class="marquee__row${i ? ' marquee__row--rev' : ''}" style="--t:${i ? 62 : 70}s">${r.map(c => tile(c)).join('')}${r.map(c => tile(c, true)).join('')}</div>`).join('');
  })();

  /* ---------- Banner carousel ---------- */
  document.querySelectorAll('[data-carousel]').forEach(car => {
    const track = car.querySelector('.banner__track');
    // Events that have ended since the last build drop out; with none left, the carousel goes.
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    [...track.children].forEach(s => { if (s.dataset.hideAfter && today > s.dataset.hideAfter) s.remove(); });
    const slides = [...track.children];
    const note0 = car.nextElementSibling;
    if (!slides.length) { if (note0 && note0.classList.contains('banner__note')) note0.remove(); car.remove(); return; }
    slides.forEach((s, j) => s.setAttribute('aria-label', `${j + 1} of ${slides.length}`));
    const prev = car.querySelector('[data-prev]'), next = car.querySelector('[data-next]');
    prev.hidden = next.hidden = slides.length < 2;
    let i = 0, timer = 0;
    const go = n => {
      i = (n + slides.length) % slides.length;
      track.style.transform = `translateX(${-i * 100}%)`;
      slides.forEach((s, j) => s.setAttribute('aria-hidden', String(j !== i)));
      const note = car.nextElementSibling; if (note && note.classList.contains('banner__note')) note.textContent = slides[i].dataset.note || '';
    };
    const auto = () => { clearInterval(timer); if (motionOK) timer = setInterval(() => go(i + 1), 9000); };
    prev.addEventListener('click', () => { go(i - 1); auto(); });
    next.addEventListener('click', () => { go(i + 1); auto(); });
    car.addEventListener('pointerenter', () => clearInterval(timer));
    car.addEventListener('pointerleave', auto);
    go(0); auto();
  });
})();
