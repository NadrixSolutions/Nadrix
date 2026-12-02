/* Contact: enquiry form. A valid enquiry is posted to /api/enquiry, which emails the chosen team
   through Resend (src/pages/api/enquiry.ts). If that fails, the visitor is offered the enquiry
   ready to send from their own email app, so it is never lost. */
(() => {
  'use strict';
  const form = document.getElementById('enquiry');
  if (!form) return;
  const teams = { sales: 'sales@nadrixsolutions.com', technical: 'pandurang.patole@nadrixsolutions.com' };
  const status = form.querySelector('.enquiry__status');
  const submit = form.querySelector('.enquiry__submit');
  const checks = [
    { el: form.elements.name, ok: v => v.length > 1 },
    { el: form.elements.email, ok: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) },
    { el: form.elements.message, ok: v => v.length > 4 },
  ];
  const setError = (check, show) => {
    const err = document.getElementById(check.el.id + '-error');
    check.el.setAttribute('aria-invalid', String(show));
    if (show) check.el.setAttribute('aria-describedby', err.id); else check.el.removeAttribute('aria-describedby');
    err.hidden = !show;
  };
  checks.forEach(c => c.el.addEventListener('input', () => { if (c.el.getAttribute('aria-invalid') === 'true' && c.ok(c.el.value.trim())) setError(c, false); }));

  const say = (text, ok) => { status.classList.toggle('enquiry__status--ok', !!ok); status.textContent = text; };
  const offerEmail = p => {
    const to = teams[p.team] || teams.sales;
    const body = [`Name: ${p.name}`, `Email: ${p.email}`, p.phone ? `Phone: ${p.phone}` : '', '', p.message].filter((l, i) => l !== '' || i === 3).join('\n');
    const link = document.createElement('a');
    link.href = `mailto:${to}?subject=${encodeURIComponent('Website enquiry from ' + p.name)}&body=${encodeURIComponent(body)}`;
    link.textContent = 'send it from your email app';
    say('Sorry, we couldn’t send your enquiry just now. Please try again, or ');
    status.append(link, ` (to ${to}).`);
  };

  let sending = false;
  const setSending = on => { sending = on; submit.setAttribute('aria-disabled', String(on)); };

  form.addEventListener('submit', async e => {
    e.preventDefault();
    let first = null;
    checks.forEach(c => { const bad = !c.ok(c.el.value.trim()); setError(c, bad); if (bad && !first) first = c.el; });
    if (first) { say(''); first.focus(); return; }
    if (sending) return;

    const f = form.elements;
    const payload = {
      name: f.name.value.trim(), email: f.email.value.trim(), phone: f.phone.value.trim(),
      team: f.team.value, message: f.message.value.trim(), website: f.website ? f.website.value : '',
    };
    setSending(true);
    say('Sending…');
    try {
      const res = await fetch('/api/enquiry', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        form.reset();
        say('Thank you. Your enquiry has been sent, and our team will get back to you shortly.', true);
      } else if (res.status === 422 && Array.isArray(data.fields)) {
        // The server disagreed with a field: highlight it like the checks above do
        let bad1 = null;
        checks.forEach(c => { const bad = data.fields.includes(c.el.name); setError(c, bad); if (bad && !bad1) bad1 = c.el; });
        say(data.error || 'Please check the highlighted fields.');
        if (bad1) bad1.focus();
      } else {
        offerEmail(payload);
      }
    } catch {
      offerEmail(payload);
    } finally {
      setSending(false);
    }
  });

  // "Contact us" card: scroll to the form and put the cursor in the first field
  document.querySelectorAll('[data-focus]').forEach(link => link.addEventListener('click', e => {
    const field = document.getElementById(link.dataset.focus);
    if (!field) return;
    e.preventDefault();
    field.closest('form').scrollIntoView({ behavior: window.NX.motionOK ? 'smooth' : 'auto', block: 'center' });
    field.focus({ preventScroll: true });
  }));
})();
