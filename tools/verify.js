#!/usr/bin/env node
/* Requirements test over the WHOLE built site (docs/). Every user instruction is an assertion.
   Run after every build; never push when it fails. Exit 1 on any failure. */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'docs');
const SITE = JSON.parse(fs.readFileSync(path.join(ROOT, 'site.json'), 'utf8'));
const { loadPosts } = require('../build.js');

const fails = []; let checks = 0;
const ok = (cond, msg) => { checks++; if (!cond) fails.push(msg); };
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const files = walk(OUT);
const html = files.filter(f => f.endsWith('.html'));
const rel = f => '/' + path.relative(OUT, f).replace(/\\/g, '/');
const text = s => s.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/g, ' ');
const get = (s, re) => { const m = s.match(re); return m ? m[1] : null; };

/* 1. Keyword alignment — the user's core instruction: built around "ייעוץ עסקי" + "יועץ עסקי" */
const home = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8');
const homeTitle = get(home, /<title>([^<]*)<\/title>/), homeH1 = text(get(home, /<h1[^>]*>([\s\S]*?)<\/h1>/) || ''), homeDesc = get(home, /<meta name="description" content="([^"]*)"/);
for (const kw of ['ייעוץ עסקי', 'יועץ עסקי']) {
  ok(homeTitle.includes(kw), `home <title> must contain "${kw}"`);
  ok(homeH1.includes(kw), `home H1 must contain "${kw}"`);
  ok(homeDesc.includes(kw), `home meta description must contain "${kw}"`);
}
ok(homeTitle.startsWith('ייעוץ עסקי'), 'home title should START with the top keyword "ייעוץ עסקי" (880/mo)');
const homeText = text(home);
const cnt = (s, w) => s.split(w).length - 1;
ok(cnt(homeText, 'ייעוץ עסקי') >= 8, `home body uses "ייעוץ עסקי" ${cnt(homeText, 'ייעוץ עסקי')}x — need ≥8`);
ok(cnt(homeText, 'יועץ עסקי') >= 4, `home body uses "יועץ עסקי" ${cnt(homeText, 'יועץ עסקי')}x — need ≥4`);
ok(/<h2[^>]*>[^<]*ייעוץ עסקי/.test(home), 'home must have an H2 containing "ייעוץ עסקי"');
ok(/<h2[^>]*>[^<]*יועץ עסקי/.test(home), 'home must have an H2 containing "יועץ עסקי"');
/* secondary clusters each have their own page with the phrase in title + H1 */
const clusters = { '/services/small-business/': 'ייעוץ עסקי לעסקים קטנים', '/services/business-mentoring/': 'ליווי עסקי', '/services/strategy/': 'ייעוץ אסטרטגי', '/services/ecommerce/': 'ייעוץ עסקי לאיקומרס', '/clients/': 'יועץ עסקי מומלץ' };
for (const [p, kw] of Object.entries(clusters)) {
  const f = path.join(OUT, p, 'index.html'); ok(fs.existsSync(f), `missing page ${p}`); if (!fs.existsSync(f)) continue;
  const s = fs.readFileSync(f, 'utf8'); const t = get(s, /<title>([^<]*)<\/title>/) || '';
  ok(t.includes(kw) || text(get(s, /<h1[^>]*>([\s\S]*?)<\/h1>/) || '').includes(kw) || text(s).includes(kw), `${p}: target phrase "${kw}" missing`);
  ok(t.includes(kw.split(' ')[0]), `${p}: title should carry "${kw}"`);
}

/* 2. emphasis on e-commerce / products / entrepreneurship, general left open */
ok(/איקומרס/.test(homeH1), 'home H1 must mention איקומרס (the requested emphasis)');
ok(home.includes('/services/ecommerce/') && home.includes('/services/product-entrepreneurs/') && home.includes('/services/small-business/'), 'home must link e-commerce, entrepreneurs AND general small-business services');

/* 3. per-page technical SEO */
for (const f of html) {
  const s = fs.readFileSync(f, 'utf8'), r = rel(f);
  const t = get(s, /<title>([^<]*)<\/title>/), d = get(s, /<meta name="description" content="([^"]*)"/);
  ok(t && t.length >= 20 && t.length <= 80, `${r}: title length ${t && t.length} (20-80)`);
  ok(d && d.length >= 70 && d.length <= 175, `${r}: description length ${d && d.length} (70-175)`);
  ok((s.match(/<h1[\s>]/g) || []).length === 1, `${r}: must have exactly one H1`);
  ok(/<link rel="canonical" href="https:\/\/[^"]+">/.test(s), `${r}: canonical`);
  ok(/<html lang="he" dir="rtl">/.test(s), `${r}: lang/dir`);
  ok(s.includes('og:image'), `${r}: og:image`);
  ok(!/\{\{[A-Z_]+/.test(s), `${r}: unreplaced placeholder`);
  for (const m of s.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) { try { JSON.parse(m[1]); } catch (e) { ok(false, `${r}: invalid JSON-LD`); } }
  /* internal links + assets resolve */
  for (const m of s.matchAll(/(?:href|src)="(\/[^"#?]*)/g)) {
    const u = m[1]; const target = u.endsWith('/') ? path.join(OUT, u, 'index.html') : path.join(OUT, u);
    ok(fs.existsSync(target), `${r}: broken internal link/asset ${u}`);
  }
  /* imgs have alt */
  for (const m of s.matchAll(/<img\b[^>]*>/g)) ok(/\balt="/.test(m[0]), `${r}: <img> without alt`);
  /* content rules */
  const tx = text(s);
  ok(!/\d\+\s+[\u0590-\u05FF]/.test(text(s.replace(/<b>[^<]*<\/b>/g,''))), `${r}: "N+ word" in Hebrew prose flips to "+N" in RTL — write "יותר מ-N"`);
  ok(!tx.includes('עיסקי'), `${r}: misspelling "עיסקי" in visible text`);
  for (const bad of ['LATI', 'M19', 'Ruthie', 'מובטח', '100% הצלחה']) ok(!tx.includes(bad), `${r}: banned term "${bad}"`);
  ok(!/\d[\d.,]*[KM]?\$(?![\w])/.test(tx.replace(/\$[\d]/g, '')), `${r}: number with trailing $ (breaks in RTL) — write "$123" or "123 דולר"`);
}

/* 4. blog — daily SEO/GEO articles */
const posts = loadPosts();
ok(posts.length >= 10, `blog has ${posts.length} posts — need ≥10`);
const slugs = new Set();
for (const p of posts) {
  const id = `post ${p.slug}`;
  ok(!slugs.has(p.slug), `${id}: duplicate slug`); slugs.add(p.slug);
  ok(/^[a-z0-9-]+$/.test(p.slug), `${id}: slug must be latin-lowercase-hyphen`);
  ok(/^\d{4}-\d{2}-\d{2}$/.test(p.date), `${id}: date`);
  ok(p.title && p.description && p.keyword && p.category, `${id}: missing meta field`);
  ok(['ייעוץ עסקי', 'עסקים קטנים', 'איקומרס ומוצרים', 'יזמות', 'אסטרטגיה', 'AI לעסקים'].includes(p.category), `${id}: unknown category ${p.category}`);
  ok(p.description.length <= 165, `${id}: description too long (${p.description.length})`);
  const body = p.body.replace(/\r/g, '');
  ok(/^\s*>\s?\S/.test(body), `${id}: must open with an answer callout ("> ") for GEO`);
  ok(p.title.includes(p.keyword), `${id}: keyword "${p.keyword}" not in title`);
  const first = body.split(/\n\s*\n/).slice(0, 2).join(' ');
  ok(first.includes(p.keyword), `${id}: keyword not in the opening`);
  ok(/^##\s.*$/m.test(body), `${id}: no H2`);
  ok(body.split('\n').some(l => /^##\s/.test(l) && l.includes(p.keyword.split(' ').slice(0, 2).join(' '))), `${id}: keyword (first 2 words) not in any H2`);
  ok(p.words >= 850, `${id}: body ${p.words} words — need ≥850`);
  ok(Array.isArray(p.faq) && p.faq.length >= 3, `${id}: needs ≥3 FAQ`);
  ok(/\]\(\/services\//.test(body), `${id}: no internal link to a service page`);
  ok(/\]\(\/contact\/\)/.test(body), `${id}: no CTA link to /contact/`);
  ok(!/^#\s/m.test(body) && !/<[a-z]/i.test(body) && !/```/.test(body), `${id}: uses markdown outside the supported subset`);
  ok(!/₪\s?\d|\d\s?₪/.test(body) || /מעוף|ייעוץ-עסקי-מעוף|השתתפות עצמית|לפי /.test(body), `${id}: contains a ₪ price — Dvir's prices must not be published (allowed only for sourced program terms)`);
  const built = path.join(OUT, 'blog', p.slug, 'index.html');
  ok(fs.existsSync(built), `${id}: not built`);
  if (fs.existsSync(built)) { const s = fs.readFileSync(built, 'utf8'); ok(s.includes('"BlogPosting"') && s.includes('"FAQPage"'), `${id}: BlogPosting/FAQPage schema missing`); }
}

/* 5. crawl & GEO files */
const sm = fs.readFileSync(path.join(OUT, 'sitemap.xml'), 'utf8');
for (const p of posts) ok(sm.includes(p.path), `sitemap missing ${p.path}`);
for (const p of ['/', '/about/', '/clients/', '/blog/', '/contact/', ...SITE.services.map(s => s.path)]) ok(sm.includes(`${SITE.url}${p}<`), `sitemap missing ${p}`);
ok(fs.existsSync(path.join(OUT, 'llms.txt')) && fs.readFileSync(path.join(OUT, 'llms.txt'), 'utf8').includes('ייעוץ עסקי'), 'llms.txt missing or off-topic');
const robots = fs.readFileSync(path.join(OUT, 'robots.txt'), 'utf8');
ok(robots.includes('Sitemap:') && robots.includes('GPTBot') && robots.includes('PerplexityBot'), 'robots.txt must allow AI crawlers and list the sitemap');
ok(fs.existsSync(path.join(OUT, 'rss.xml')), 'rss.xml');
ok(fs.existsSync(path.join(OUT, 'CNAME')), 'CNAME');
ok(home.includes('"ProfessionalService"') && home.includes('"Person"') && home.includes('"FAQPage"'), 'home schema: ProfessionalService + Person + FAQPage');

/* 6. luxury + who-I-am + clients (private and business) */
const about = fs.readFileSync(path.join(OUT, 'about', 'index.html'), 'utf8');
ok(/בן-גוריון/.test(about) && /Kindle/.test(about) && /EZ-Commerce/.test(about), 'about must tell the career story');
const clients = text(fs.readFileSync(path.join(OUT, 'clients', 'index.html'), 'utf8'));
ok(/לקוחות פרטיים/.test(clients) && /לקוחות עסקיים/.test(clients), 'clients page must show BOTH private and business clients');

console.log(`${checks} checks, ${fails.length} failed`);
if (fails.length) { console.log(fails.map(f => ' ✗ ' + f).join('\n')); process.exit(1); }
console.log('ALL PASS');
