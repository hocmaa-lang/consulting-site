#!/usr/bin/env node
/* Static site builder for the business-consulting site.
   src/pages/*.html  -> page bodies, first line <!--{json meta}-->
   content/posts/*.md -> blog posts (JSON front matter between --- lines, markdown subset)
   Output: docs/ (GitHub Pages serves main:/docs). No dependencies. */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const OUT = path.join(ROOT, 'docs');
const SITE = JSON.parse(fs.readFileSync(path.join(ROOT, 'site.json'), 'utf8'));
const BASE = SITE.url.replace(/\/$/, '');

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const rmrf = p => fs.rmSync(p, { recursive: true, force: true });
const mkdirp = p => fs.mkdirSync(p, { recursive: true });
const write = (rel, data) => { const f = path.join(OUT, rel); mkdirp(path.dirname(f)); fs.writeFileSync(f, data); };
const copyDir = (src, dst) => { mkdirp(dst); for (const e of fs.readdirSync(src, { withFileTypes: true })) { const s = path.join(src, e.name), d = path.join(dst, e.name); e.isDirectory() ? copyDir(s, d) : fs.copyFileSync(s, d); } };
const HEB_MONTHS = ['ינואר','פברואר','מרץ','אפריל','מאי','יוני','יולי','אוגוסט','ספטמבר','אוקטובר','נובמבר','דצמבר'];
const hebDate = iso => { const [y, m, d] = iso.split('-').map(Number); return `${d} ב${HEB_MONTHS[m - 1]} ${y}`; };

/* ---------- markdown subset ---------- */
function inline(s) {
  s = esc(s);
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => {
    const ext = /^https?:/.test(u) && !u.startsWith(BASE);
    return `<a href="${u}"${ext ? ' target="_blank" rel="noopener"' : ''}>${t}</a>`;
  });
  return s;
}
function md(src) {
  const lines = src.replace(/\r/g, '').split('\n');
  const out = []; let i = 0; const toc = [];
  const slugId = t => 'h-' + (toc.length + 1);
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    let m;
    if ((m = l.match(/^(##|###)\s+(.*)$/))) {
      const lvl = m[1].length, t = m[2].trim();
      if (lvl === 2) { const id = slugId(t); toc.push({ id, t }); out.push(`<h2 id="${id}">${inline(t)}</h2>`); }
      else out.push(`<h3>${inline(t)}</h3>`);
      i++; continue;
    }
    if (/^>\s?/.test(l)) {
      const buf = []; while (i < lines.length && /^>\s?/.test(lines[i])) { buf.push(lines[i].replace(/^>\s?/, '')); i++; }
      out.push(`<aside class="answer"><p>${inline(buf.join(' '))}</p></aside>`); continue;
    }
    if (/^\|/.test(l)) {
      const rows = []; while (i < lines.length && /^\|/.test(lines[i])) { rows.push(lines[i]); i++; }
      const cells = r => r.replace(/^\||\|$/g, '').split('|').map(c => c.trim());
      const head = cells(rows[0]); const body = rows.slice(2).map(cells);
      out.push(`<div class="tbl"><table><thead><tr>${head.map(h => `<th>${inline(h)}</th>`).join('')}</tr></thead><tbody>${body.map(r => `<tr>${r.map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    if (/^-\s+/.test(l)) {
      const buf = []; while (i < lines.length && /^-\s+/.test(lines[i])) { buf.push(lines[i].replace(/^-\s+/, '')); i++; }
      out.push(`<ul>${buf.map(x => `<li>${inline(x)}</li>`).join('')}</ul>`); continue;
    }
    if (/^\d+\.\s+/.test(l)) {
      const buf = []; while (i < lines.length && /^\d+\.\s+/.test(lines[i])) { buf.push(lines[i].replace(/^\d+\.\s+/, '')); i++; }
      out.push(`<ol>${buf.map(x => `<li>${inline(x)}</li>`).join('')}</ol>`); continue;
    }
    const buf = []; while (i < lines.length && lines[i].trim() && !/^(##|>|\||-\s|\d+\.\s)/.test(lines[i])) { buf.push(lines[i]); i++; }
    out.push(`<p>${inline(buf.join(' '))}</p>`);
  }
  return { html: out.join('\n'), toc };
}

/* ---------- load content ---------- */
function loadPosts() {
  const dir = path.join(ROOT, 'content', 'posts');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(f => f.endsWith('.md')).map(f => {
    const raw = fs.readFileSync(path.join(dir, f), 'utf8').replace(/^\uFEFF/, '');
    const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
    if (!m) throw new Error(`${f}: missing front matter`);
    let meta; try { meta = JSON.parse(m[1]); } catch (e) { throw new Error(`${f}: front matter is not valid JSON: ${e.message}`); }
    meta.file = f; meta.body = m[2];
    meta.path = `/blog/${meta.slug}/`;
    const words = m[2].split(/\s+/).filter(Boolean).length; meta.words = words;
    meta.readMinutes = meta.readMinutes || Math.max(3, Math.round(words / 200));
    return meta;
  }).filter(p => !p.draft && p.date <= todayIL())
    .sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title, 'he'));
}
function todayIL() { return new Date(Date.now() + 2 * 3600e3).toISOString().slice(0, 10); }
function loadPages() {
  const dir = path.join(ROOT, 'src', 'pages');
  return fs.readdirSync(dir).filter(f => f.endsWith('.html')).map(f => {
    const raw = fs.readFileSync(path.join(dir, f), 'utf8').replace(/^\uFEFF/, '');
    const m = raw.match(/^<!--([\s\S]*?)-->\r?\n([\s\S]*)$/);
    if (!m) throw new Error(`${f}: missing meta comment`);
    const meta = JSON.parse(m[1]); meta.body = m[2]; meta.file = f; return meta;
  });
}

/* ---------- schema ---------- */
const PERSON = {
  '@type': 'Person', '@id': BASE + '/#dvir', name: SITE.person.name, alternateName: SITE.person.nameEn,
  jobTitle: SITE.person.jobTitle, image: BASE + '/assets/img/dvir.jpg', url: BASE + '/about/',
  worksFor: { '@type': 'Organization', name: 'EZ-Commerce', url: 'https://ez-commerce.net' },
  alumniOf: { '@type': 'CollegeOrUniversity', name: 'אוניברסיטת בן-גוריון בנגב' },
  knowsAbout: SITE.person.knowsAbout, knowsLanguage: ['he', 'en'], sameAs: SITE.person.sameAs
};
const ORG = {
  '@type': 'ProfessionalService', '@id': BASE + '/#service', name: SITE.name, url: BASE + '/',
  image: BASE + '/assets/img/og.jpg', logo: BASE + '/assets/img/logo.png', description: SITE.description,
  areaServed: { '@type': 'Country', name: 'ישראל' }, founder: { '@id': BASE + '/#dvir' }, email: SITE.email,
  knowsLanguage: ['he', 'en'], priceRange: '₪₪₪',
  hasOfferCatalog: { '@type': 'OfferCatalog', name: 'שירותי ייעוץ עסקי', itemListElement: SITE.services.map(s => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: s.name, url: BASE + s.path, description: s.short } })) }
};
const crumbs = list => ({ '@type': 'BreadcrumbList', itemListElement: list.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: BASE + c.path })) });
const faqSchema = faq => faq && faq.length ? { '@type': 'FAQPage', mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) } : null;
const ld = items => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': items.filter(Boolean) }).replace(/</g, '\\u003c')}</script>`;

/* ---------- layout ---------- */
const NAV = [
  { name: 'ייעוץ עסקי', path: '/' },
  { name: 'שירותים', path: '/services/', children: SITE.services.map(s => ({ name: s.nav, path: s.path })) },
  { name: 'לקוחות', path: '/clients/' },
  { name: 'אודות', path: '/about/' },
  { name: 'בלוג', path: '/blog/' },
];
function header(cur) {
  const item = n => n.children
    ? `<li class="has-sub"><a href="${n.path}"${cur.startsWith(n.path) ? ' aria-current="page"' : ''}>${n.name}</a><ul class="sub">${n.children.map(c => `<li><a href="${c.path}">${c.name}</a></li>`).join('')}</ul></li>`
    : `<li><a href="${n.path}"${(n.path === '/' ? cur === '/' : cur.startsWith(n.path)) ? ' aria-current="page"' : ''}>${n.name}</a></li>`;
  return `<a class="skip" href="#main">דילוג לתוכן</a>
<header class="hdr" id="top"><div class="wrap hdr-in">
  <a class="brand" href="/" aria-label="${esc(SITE.person.name)} — ייעוץ עסקי, לעמוד הבית"><span class="mono">DC</span><span class="bn"><b>${esc(SITE.person.name)}</b><small>ייעוץ עסקי · איקומרס · יזמות</small></span></a>
  <button class="burger" aria-expanded="false" aria-controls="nav" aria-label="תפריט"><i></i><i></i><i></i></button>
  <nav id="nav" aria-label="ראשי"><ul>${NAV.map(item).join('')}</ul><a class="btn btn-gold sm" href="/contact/">לפגישת מיפוי</a></nav>
</div></header>`;
}
function footer() {
  return `<footer class="ftr"><div class="wrap">
  <div class="ftr-grid">
    <div><a class="brand" href="/"><span class="mono">DC</span><span class="bn"><b>${esc(SITE.person.name)}</b><small>ייעוץ עסקי · איקומרס · יזמות</small></span></a>
      <p class="muted">${esc(SITE.footerBlurb)}</p></div>
    <div><h3>שירותים</h3><ul>${SITE.services.map(s => `<li><a href="${s.path}">${s.name}</a></li>`).join('')}</ul></div>
    <div><h3>האתר</h3><ul><li><a href="/">ייעוץ עסקי</a></li><li><a href="/about/">אודות דביר כהן</a></li><li><a href="/clients/">לקוחות</a></li><li><a href="/blog/">בלוג</a></li><li><a href="/contact/">יצירת קשר</a></li><li><a href="/accessibility/">הצהרת נגישות</a></li></ul></div>
    <div><h3>יצירת קשר</h3><ul><li><a href="mailto:${SITE.email}">${SITE.email}</a></li>${SITE.whatsapp ? `<li><a href="https://wa.me/${SITE.whatsapp}" target="_blank" rel="noopener">וואטסאפ</a></li>` : ''}<li><a href="https://ez-commerce.net" target="_blank" rel="noopener">EZ-Commerce</a></li></ul></div>
  </div>
  <p class="copy">© ${new Date().getFullYear()} ${esc(SITE.person.name)} · EZ-Commerce. כל הזכויות שמורות.</p>
</div></footer>
${SITE.whatsapp ? `<a class="wa-fab" href="https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent('היי דביר, הגעתי מהאתר ואשמח לפגישת מיפוי')}" target="_blank" rel="noopener" aria-label="שיחה בוואטסאפ"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.5-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.2.1.7-.1 1.3z"/></svg></a>` : ''}`;
}
function layout({ title, description, path: p, body, schema = [], ogType = 'website', image, extraHead = '', noindex = false }) {
  const canonical = BASE + p;
  const og = image ? BASE + image : BASE + '/assets/img/og.jpg';
  return `<!DOCTYPE html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${canonical}">
<meta name="robots" content="${noindex ? 'noindex,follow' : 'index,follow,max-image-preview:large'}">
<meta property="og:type" content="${ogType}">
<meta property="og:locale" content="he_IL">
<meta property="og:site_name" content="${esc(SITE.name)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${og}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0c0d10">
<link rel="icon" href="/assets/img/favicon.png">
<link rel="alternate" type="application/rss+xml" title="${esc(SITE.name)} — בלוג" href="${BASE}/rss.xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Rubik:wght@400;500;600;700&family=Heebo:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/css/site.css?v=${BUILD_ID}">
${extraHead}${ld(schema)}
</head>
<body>
${header(p)}
<main id="main">
${body}
</main>
${footer()}
<script>window.SITE=${JSON.stringify({ email: SITE.email, whatsapp: SITE.whatsapp, form: SITE.formEndpoint })};</script>
<script src="/assets/js/site.js?v=${BUILD_ID}" defer></script>
</body>
</html>
`;
}
const BUILD_ID = Date.now().toString(36);

/* ---------- partials used inside page bodies ---------- */
function postCard(p) {
  return `<article class="card post-card rv"><a href="${p.path}"><span class="cat">${esc(p.category)}</span><h3>${esc(p.title)}</h3><p>${esc(p.description)}</p><span class="meta"><time datetime="${p.date}">${hebDate(p.date)}</time> · ${p.readMinutes} דק׳ קריאה</span></a></article>`;
}
function contactBlock(topic = '') {
  return `<section class="contact-band" id="contact"><div class="wrap contact-in">
  <div class="contact-copy rv"><span class="eyebrow">פגישת מיפוי · 30 דקות · ללא עלות</span>
    <h2>בואו נבדוק אם ייעוץ עסקי יזיז אצלכם את המספרים</h2>
    <p>ספרו לי בשתי שורות איפה העסק נמצא היום ולאן אתם רוצים להגיע. אחזור אליכם אישית, בדרך כלל באותו יום עבודה.</p>
    <ul class="ticks"><li>מיפוי של העסק, המוצר או הרעיון: השלב הראשון בשיטת 4M</li><li>"מפת 3 הצעדים" כתובה במייל, עד יום עבודה אחרי הפגישה</li><li>בלי התחייבות ובלי מצגות מכירה</li></ul></div>
  <form class="lead rv" novalidate data-topic="${esc(topic)}">
    <div class="row2"><label>שם מלא<input name="name" autocomplete="name" required></label><label>טלפון<input name="phone" type="tel" autocomplete="tel" inputmode="tel" required></label></div>
    <label>אימייל (לא חובה)<input name="email" type="email" autocomplete="email"></label>
    <label>מה הכי רלוונטי?<select name="need">
      <option>ייעוץ עסקי לעסק קיים</option><option>ליווי עסקי שוטף</option><option>איקומרס / מכירה באמזון או בשופיפיי</option><option>יזמות: פיתוח והשקת מוצר</option><option>אסטרטגיה ותוכנית עסקית</option><option>ייעוץ פרטי / אחר</option></select></label>
    <label>כמה מילים על העסק (לא חובה)<textarea name="msg" rows="3"></textarea></label>
    <input class="hp" name="_honey" tabindex="-1" autocomplete="off" aria-hidden="true">
    <button class="btn btn-gold" type="submit">שלחו ואחזור אליכם</button>
    <p class="form-msg" role="status" aria-live="polite"></p>
    <p class="fine">הפרטים נשלחים ישירות לדביר ומשמשים רק לחזרה אליכם.</p>
  </form>
</div></section>`;
}
function logosStrip() {
  return `<div class="logos" aria-label="חלק מהמותגים שליוויתי"><div class="mq">${[0, 1].map(k => `<div class="mq-row"${k ? ' aria-hidden="true"' : ''}>${SITE.logos.map(l => `<img src="/assets/img/logos/${l.file}" alt="${k ? '' : esc(l.name)}" loading="eager" width="140" height="56">`).join('')}</div>`).join('')}</div></div>`;
}

/* ---------- build ---------- */
function build() {
  rmrf(OUT); mkdirp(OUT);
  copyDir(path.join(ROOT, 'assets'), path.join(OUT, 'assets'));
  const posts = loadPosts();
  const pages = loadPages();
  const urls = [];

  for (const pg of pages) {
    let body = pg.body
      .replace(/\{\{LATEST_POSTS(?::(\d+))?\}\}/g, (m, n) => posts.slice(0, +(n || 3)).map(postCard).join('\n'))
      .replace(/\{\{CONTACT(?::([^}]*))?\}\}/g, (m, t) => contactBlock(t || ''))
      .replace(/\{\{LOGOS\}\}/g, logosStrip())
      .replace(/\{\{POST_COUNT\}\}/g, String(posts.length))
      .replace(/\{\{YEAR\}\}/g, String(new Date().getFullYear()));
    if (pg.path === '/blog/') {
      const cats = [...new Set(posts.map(p => p.category))];
      body = body.replace('{{BLOG_FILTERS}}', `<div class="filters" role="group" aria-label="סינון לפי נושא"><button class="chip on" data-cat="">הכול</button>${cats.map(c => `<button class="chip" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}</div>`)
        .replace('{{ALL_POSTS}}', posts.map(p => postCard(p).replace('<article class="card post-card rv">', `<article class="card post-card rv" data-cat="${esc(p.category)}">`)).join('\n'));
    }
    const schema = [];
    if (pg.path === '/') schema.push(ORG, PERSON, { '@type': 'WebSite', '@id': BASE + '/#site', url: BASE + '/', name: SITE.name, inLanguage: 'he-IL', publisher: { '@id': BASE + '/#dvir' } });
    else schema.push(crumbs([{ name: 'ייעוץ עסקי', path: '/' }, ...(pg.parent ? [pg.parent] : []), { name: pg.crumb || pg.title, path: pg.path }]));
    if (pg.service) schema.push({ '@type': 'Service', name: pg.service, serviceType: pg.service, provider: { '@id': BASE + '/#dvir' }, areaServed: { '@type': 'Country', name: 'ישראל' }, url: BASE + pg.path, description: pg.description });
    if (pg.path === '/about/') schema.push({ ...PERSON, '@type': 'Person' }, { '@type': 'ProfilePage', mainEntity: { '@id': BASE + '/#dvir' } });
    if (pg.faq) schema.push(faqSchema(pg.faq));
    if (pg.faq && body.includes('{{FAQ}}')) body = body.replace('{{FAQ}}', faqHtml(pg.faq));
    const out = pg.path === '/404/' ? '404.html' : (pg.path.replace(/^\//, '') + 'index.html');
    write(out, layout({ title: pg.title, description: pg.description, path: pg.path, body, schema, image: pg.image, noindex: !!pg.noindex }));
    if (!pg.noindex) urls.push({ loc: pg.path, pri: pg.path === '/' ? '1.0' : pg.priority || '0.8', lastmod: pg.updated || todayIL() });
  }

  for (const p of posts) {
    const { html, toc } = md(p.body);
    const related = posts.filter(x => x !== p).sort((a, b) => (b.category === p.category) - (a.category === p.category)).slice(0, 3);
    const body = `<article class="post">
<header class="post-hero"><div class="wrap narrow">
  <nav class="crumbs" aria-label="פירורי לחם"><a href="/">ייעוץ עסקי</a><span>›</span><a href="/blog/">בלוג</a><span>›</span><span>${esc(p.category)}</span></nav>
  <span class="cat">${esc(p.category)}</span>
  <h1>${esc(p.title)}</h1>
  <p class="lede">${esc(p.description)}</p>
  <div class="byline"><img src="/assets/img/dvir-sm.jpg" alt="" width="44" height="44"><span><b>${esc(SITE.person.name)}</b> · יועץ עסקי ומייסד EZ-Commerce<br><time datetime="${p.date}">${hebDate(p.date)}</time> · ${p.readMinutes} דקות קריאה</span></div>
</div></header>
<div class="wrap post-grid">
  <aside class="toc" aria-label="תוכן העניינים"><b>בכתבה הזו</b><ol>${toc.map(t => `<li><a href="#${t.id}">${esc(t.t)}</a></li>`).join('')}</ol></aside>
  <div class="prose">${html}
  ${p.faq && p.faq.length ? `<section class="post-faq"><h2 id="faq">שאלות נפוצות</h2>${faqHtml(p.faq)}</section>` : ''}
  <div class="author-box"><img src="/assets/img/dvir-sm.jpg" alt="דביר כהן" width="88" height="88" loading="lazy"><div><b>על הכותב: ${esc(SITE.person.name)}</b><p>${esc(SITE.authorBio)}</p><a href="/about/">עוד על דביר ←</a></div></div>
  </div>
</div>
</article>
<section class="related"><div class="wrap"><h2 class="sec-t">כדאי לקרוא גם</h2><div class="cards3">${related.map(postCard).join('')}</div></div></section>
${contactBlock(p.keyword)}`;
    const schema = [
      crumbs([{ name: 'ייעוץ עסקי', path: '/' }, { name: 'בלוג', path: '/blog/' }, { name: p.title, path: p.path }]),
      { '@type': 'BlogPosting', headline: p.title, description: p.description, datePublished: p.date, dateModified: p.updated || p.date, inLanguage: 'he-IL',
        mainEntityOfPage: BASE + p.path, image: BASE + '/assets/img/og.jpg', keywords: p.keyword, articleSection: p.category, wordCount: p.words,
        author: { '@id': BASE + '/#dvir', '@type': 'Person', name: SITE.person.name, url: BASE + '/about/' }, publisher: { '@id': BASE + '/#service' } },
      PERSON, faqSchema(p.faq)
    ];
    write(p.path.slice(1) + 'index.html', layout({ title: `${p.title} | ${SITE.person.name}`, description: p.description, path: p.path, body, schema, ogType: 'article' }));
    urls.push({ loc: p.path, pri: '0.7', lastmod: p.updated || p.date });
  }

  /* sitemap, robots, rss, llms.txt, CNAME */
  write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `<url><loc>${BASE}${u.loc}</loc><lastmod>${u.lastmod}</lastmod><priority>${u.pri}</priority></url>`).join('\n')}\n</urlset>\n`);
  write('robots.txt', `User-agent: *\nAllow: /\n\n# AI search & answer engines are welcome (GEO)\nUser-agent: GPTBot\nAllow: /\nUser-agent: OAI-SearchBot\nAllow: /\nUser-agent: ChatGPT-User\nAllow: /\nUser-agent: ClaudeBot\nAllow: /\nUser-agent: Claude-SearchBot\nAllow: /\nUser-agent: PerplexityBot\nAllow: /\nUser-agent: Google-Extended\nAllow: /\n\nSitemap: ${BASE}/sitemap.xml\n`);
  write('rss.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>${esc(SITE.name)} — בלוג</title><link>${BASE}/blog/</link><atom:link href="${BASE}/rss.xml" rel="self" type="application/rss+xml"/><description>${esc(SITE.description)}</description><language>he</language>\n${posts.slice(0, 30).map(p => `<item><title>${esc(p.title)}</title><link>${BASE}${p.path}</link><guid>${BASE}${p.path}</guid><pubDate>${new Date(p.date + 'T06:00:00+02:00').toUTCString()}</pubDate><description>${esc(p.description)}</description></item>`).join('\n')}\n</channel></rss>\n`);
  write('llms.txt', `# ${SITE.name}\n\n> ${SITE.llmsSummary}\n\n## מי\n${SITE.llmsAbout}\n\n## עמודים עיקריים\n${pages.filter(p => !p.noindex).map(p => `- [${p.crumb || p.title}](${BASE}${p.path}): ${p.description}`).join('\n')}\n\n## מאמרים\n${posts.map(p => `- [${p.title}](${BASE}${p.path}): ${p.description}`).join('\n')}\n\n## יצירת קשר\n- ${SITE.email}\n- ${BASE}/contact/\n`);
  if (SITE.cname) write('CNAME', SITE.cname + '\n');
  write('.nojekyll', '');
  console.log(`built ${pages.length} pages + ${posts.length} posts -> docs/  (${BASE})`);
}
function faqHtml(faq) {
  return `<div class="faq">${faq.map(f => `<details class="rv"><summary>${esc(f.q)}</summary><div><p>${esc(f.a)}</p></div></details>`).join('')}</div>`;
}

module.exports = { md, loadPosts, loadPages, SITE };
if (require.main === module) build();
