/* site behaviour: nav, reveal, blog filter, lead form */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* mobile nav */
  const burger = $('.burger'), nav = $('#nav');
  if (burger) burger.addEventListener('click', () => {
    const open = burger.getAttribute('aria-expanded') !== 'true';
    burger.setAttribute('aria-expanded', open); nav.classList.toggle('open', open);
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && nav && nav.classList.contains('open')) { nav.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); burger.focus(); } });

  /* reveal on scroll */
  const rv = $$('.rv');
  if (RM || !('IntersectionObserver' in window)) rv.forEach(el => el.classList.add('in'));
  else {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    rv.forEach((el, i) => { el.style.transitionDelay = (i % 4) * 70 + 'ms'; io.observe(el); });
  }

  /* blog filter */
  $$('.filters .chip').forEach(b => b.addEventListener('click', () => {
    $$('.filters .chip').forEach(x => x.classList.toggle('on', x === b));
    const c = b.dataset.cat;
    $$('#posts .post-card').forEach(p => { p.hidden = !!c && p.dataset.cat !== c; });
  }));

  /* lead form -> e-mail via FormSubmit */
  $$('form.lead').forEach(f => f.addEventListener('submit', async e => {
    e.preventDefault();
    const S = window.SITE || {}, msg = $('.form-msg', f), btn = $('button[type=submit]', f);
    const v = n => (f.elements[n] && f.elements[n].value || '').trim();
    const name = v('name'), phone = v('phone');
    f.elements.name.setAttribute('aria-invalid', !name); f.elements.phone.setAttribute('aria-invalid', !phone);
    if (!name || !phone) { msg.textContent = 'נא למלא שם וטלפון כדי שאוכל לחזור אליכם.'; (!name ? f.elements.name : f.elements.phone).focus(); return; }
    if (v('_honey')) return;
    btn.disabled = true; btn.textContent = 'שולח…'; msg.textContent = '';
    const data = { 'שם': name, 'טלפון': phone, 'אימייל': v('email') || '—', 'נושא': v('need'), 'הודעה': v('msg') || '—', 'עמוד': location.href, 'הקשר': f.dataset.topic || '',
      _subject: 'ליד חדש מאתר הייעוץ העסקי — ' + v('need') + ' — ' + name, _template: 'table', _captcha: 'false' };
    if (v('email')) data._replyto = v('email');
    let ok = false;
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 15000);
    try {
      const r = await fetch(S.form, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data), signal: ctl.signal });
      const j = await r.json().catch(() => ({}));
      ok = r.ok && String(j.success) === 'true';
    } catch (err) { ok = false; }
    clearTimeout(to);
    if (ok) {
      msg.innerHTML = '<b>תודה, ' + esc(name) + '!</b> הפרטים הגיעו אליי ואחזור אליכם בהקדם.';
      f.reset();
      try { window.gtag && gtag('event', 'generate_lead'); window.fbq && fbq('track', 'Lead'); } catch (_) {}
    } else {
      msg.innerHTML = 'השליחה לא הושלמה. כדי שהפנייה לא תלך לאיבוד, אפשר לפנות ישירות ' + (S.whatsapp ? '<a href="https://wa.me/' + S.whatsapp + '" target="_blank" rel="noopener">בוואטסאפ</a> או ' : '') + '<a href="mailto:' + esc(S.email) + '">באימייל</a>.';
    }
    btn.disabled = false; btn.textContent = 'שלחו ואחזור אליכם';
  }));
})();
