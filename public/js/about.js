(() => {
  'use strict';
  const { motionOK, mk, clamp, onEnter, onScrollFrame } = window.NX;

  /* ---------- Better control: lubricant at one bearing over a week (illustration) ---------- */
  (() => {
    const fig = document.getElementById('film'), svg = document.getElementById('film-chart');
    if (!fig || !svg) return;
    const desc = svg.querySelector('desc');
    const narrowMQ = window.matchMedia('(max-width: 767px)');
    const DAYS = 7, LO = .36, HI = .7;
    const ROUNDS = [0, 2.4, 4.8], STEP = .25;
    // Manual: a greasing round over-fills, then the film thins below the right amount before the next round
    const manualAt = t => { let t0 = 0; ROUNDS.forEach(r => { if (t >= r) t0 = r; }); return .94 * Math.exp(-.78 * (t - t0)); };
    // Centralized: a small metered dose every few hours keeps it inside the band
    const autoAt = t => { const d = t - Math.floor(t / STEP) * STEP; return .47 + .13 * Math.exp(-5.5 * d); };
    const doses = []; for (let t = 0; t < DAYS; t += STEP) doses.push(t);
    let manual, auto, drawn = false;
    const draw = () => {
      const narrow = narrowMQ.matches;
      // Phones get their own geometry so every label stays at least 12px on screen
      const G = narrow ? { W: 600, H: 420, X0: 8, X1: 592, Y0: 10, Y1: 352, dayY: 392 } : { W: 1200, H: 340, X0: 112, X1: 1190, Y0: 20, Y1: 290, dayY: 316 };
      const x = t => G.X0 + (t / DAYS) * (G.X1 - G.X0);
      const y = a => G.Y1 - a * (G.Y1 - G.Y0);
      svg.setAttribute('viewBox', `0 0 ${G.W} ${G.H}`);
      [...svg.childNodes].forEach(n => { if (n !== desc) n.remove(); });
      fig.classList.toggle('film--narrow', narrow);
      mk('rect', { class: 'zone', x: G.X0, y: G.Y0, width: G.X1 - G.X0, height: y(HI) - G.Y0 }, svg);
      mk('rect', { class: 'zone zone--ok', x: G.X0, y: y(HI), width: G.X1 - G.X0, height: y(LO) - y(HI) }, svg);
      mk('rect', { class: 'zone', x: G.X0, y: y(LO), width: G.X1 - G.X0, height: G.Y1 - y(LO) }, svg);
      for (let d = 1; d < DAYS; d++) mk('line', { class: 'grid', x1: x(d), x2: x(d), y1: G.Y0, y2: G.Y1 }, svg);
      mk('line', { class: 'edge', x1: G.X0, x2: G.X1, y1: y(HI), y2: y(HI) }, svg);
      mk('line', { class: 'edge', x1: G.X0, x2: G.X1, y1: y(LO), y2: y(LO) }, svg);
      if (!narrow) {
        const label = (txt, a, cls) => { const t = mk('text', { class: 'zlabel' + (cls ? ' ' + cls : ''), x: G.X0 - 12, y: y(a) + 4, 'text-anchor': 'end' }, svg); t.textContent = txt; };
        label('Too much', (1 + HI) / 2); label('Right amount', (LO + HI) / 2, 'zlabel--ok'); label('Too little', LO / 2);
      }
      ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].forEach((d, i) => { mk('text', { class: 'day', x: x(i + .5), y: G.dayY }, svg).textContent = d; });
      const path = (fn, jumps) => {
        let d = '';
        for (let t = 0; t <= DAYS + 1e-9; t += .01) {
          const tt = Math.min(t, DAYS);
          const jump = jumps.find(j => j > 0 && Math.abs(tt - j) < .005);
          if (jump !== undefined) d += `L${x(jump).toFixed(1)} ${y(fn(jump - .001)).toFixed(1)}`;
          d += (d ? 'L' : 'M') + x(tt).toFixed(1) + ' ' + y(fn(tt)).toFixed(1);
        }
        return d;
      };
      manual = mk('path', { class: 'line line--manual', d: path(manualAt, ROUNDS) }, svg);
      auto = mk('path', { class: 'line line--auto', d: path(autoAt, doses) }, svg);
      ROUNDS.forEach(r => mk('path', { class: 'mark mark--manual', d: `M${x(r)} ${G.Y1 + 2} l-6 10 h12 z` }, svg));
      doses.forEach(t => mk('line', { class: 'mark mark--auto', x1: x(t), x2: x(t), y1: G.Y1 - 7, y2: G.Y1 }, svg));
      if (motionOK && !drawn) { [manual, auto].forEach(el => { const L = el.getTotalLength(); el.style.strokeDasharray = L; el.style.strokeDashoffset = L; }); }
    };
    draw();
    narrowMQ.addEventListener('change', draw);
    const btns = [...fig.querySelectorAll('.film__btn')];
    const show = which => { fig.dataset.show = which; btns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.show === which))); };
    btns.forEach(b => b.addEventListener('click', () => show(b.dataset.show)));
    if (!motionOK) { show('auto'); return; }
    // Draw manual first, then the metered line over it
    show('manual');
    onEnter([fig], () => {
      drawn = true;
      manual.style.transition = 'stroke-dashoffset 1.6s cubic-bezier(.16, 1, .3, 1)'; manual.style.strokeDashoffset = 0;
      setTimeout(() => { auto.style.transition = 'stroke-dashoffset 1.8s cubic-bezier(.16, 1, .3, 1)'; auto.style.strokeDashoffset = 0; show('auto'); }, 1500);
    }, { threshold: .45 });
  })();

  /* ---------- The strip: a scan walks from drawing to installed unit as you scroll ---------- */
  (() => {
    const sec = document.getElementById('ab-cap');
    if (!sec) return;
    const frame = sec.querySelector('.strip__frame');
    const stages = [...sec.querySelectorAll('.stage')];
    const spans = stages.map(s => [parseFloat(s.style.getPropertyValue('--from')), parseFloat(s.style.getPropertyValue('--to'))]);
    let cur = 0, target = 0, raf = 0;
    const paint = () => {
      cur += (target - cur) * .12;
      const p = cur;
      let active = 0; spans.forEach(([a], i) => { if (p >= a - .001) active = i; });
      const [a, b] = spans[active];
      frame.style.setProperty('--p', p.toFixed(4));
      frame.style.setProperty('--a', a); frame.style.setProperty('--b', b);
      stages.forEach((s, i) => { s.classList.toggle('is-active', i === active); s.classList.toggle('is-done', i < active); s.style.setProperty('--f', clamp((p - spans[i][0]) / (spans[i][1] - spans[i][0]), 0, 1).toFixed(3)); });
      raf = Math.abs(target - cur) > .0005 ? requestAnimationFrame(paint) : 0;
    };
    onScrollFrame(vh => {
      const pinned = getComputedStyle(sec.querySelector('.ab-cap__pin')).position === 'sticky';
      sec.classList.toggle('is-live', pinned);
      if (!pinned) { stages.forEach(s => { s.classList.add('is-active'); s.style.setProperty('--f', 1); }); return; }
      const r = sec.getBoundingClientRect();
      target = clamp(-r.top / (r.height - vh), 0, 1) * 1.02;
      target = Math.min(target, 1);
      if (!raf) raf = requestAnimationFrame(paint);
    });
  })();
})();
