/* Blogs & events: event dates, and filtering articles by topic */
(() => {
  'use strict';
  const { motionOK } = window.NX;

  // Which event is "next" was decided when the site was built. Re-check against today's date in
  // India so a finished event moves to "Past events" on time even if nothing was published since.
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  document.querySelectorAll('[data-hide-after], [data-show-after]').forEach(el => {
    const hideAfter = el.dataset.hideAfter, showAfter = el.dataset.showAfter;
    if (hideAfter && today > hideAfter) el.hidden = true;
    else if (showAfter && today > showAfter) el.hidden = false;
  });
  const past = document.querySelector('.past-events');
  if (past && past.querySelector('.event-row:not([hidden])')) past.hidden = false;

  const filter = document.querySelector('.post-filter');
  const cards = [...document.querySelectorAll('.post-card')];
  if (!filter) return;
  filter.addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const topic = btn.dataset.topic;
    filter.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    let n = 0;
    cards.forEach(card => {
      const show = topic === 'all' || card.dataset.topic === topic;
      card.hidden = !show;
      card.classList.remove('is-entering');
      if (show && motionOK) { void card.offsetWidth; card.style.animationDelay = `${Math.min(n++ * 50, 250)}ms`; card.classList.add('is-entering'); }
    });
  });
})();
