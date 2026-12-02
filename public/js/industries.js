/* Industries: the index follows the row you are reading */
(() => {
  'use strict';
  const { onScrollFrame } = window.NX;
  const links = [...document.querySelectorAll('.ind-index__link')];
  const rows = links.map(a => document.querySelector(a.getAttribute('href')));
  const list = document.querySelector('.ind-index__list');
  let current = -1;
  onScrollFrame(vh => {
    const line = vh * .38;
    let idx = 0;
    rows.forEach((r, i) => { if (r && r.getBoundingClientRect().top <= line) idx = i; });
    if (idx === current) return;
    current = idx;
    links.forEach((a, i) => { const on = i === idx; a.classList.toggle('is-active', on); if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    // On the horizontal (phone) index, keep the active chip in view
    if (list.scrollWidth > list.clientWidth + 4) {
      const a = links[idx];
      list.scrollTo({ left: a.offsetLeft - (list.clientWidth - a.offsetWidth) / 2, behavior: 'smooth' });
    }
  });
})();
