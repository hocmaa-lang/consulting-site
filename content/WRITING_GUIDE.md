# מדריך כתיבה — בלוג "ייעוץ עסקי | דביר כהן"

This file is the contract for every blog post, written by a person or by the daily routine.
Read it in full before writing. Posts are in Hebrew. Read `content/facts.md` — it is the ONLY
source for claims about Dvir, his companies and his clients.

## File format
One file per post: `content/posts/<slug>.md`. The slug is lowercase Latin transliteration with
hyphens (e.g. `kama-ole-yoetz-iski`). The file starts with a JSON front matter block between two
lines of exactly `---`:

```
---
{
  "title": "כמה עולה יועץ עסקי? מחירים, מודלים ומה באמת מקבלים",
  "slug": "kama-ole-yoetz-iski",
  "date": "2026-12-12",
  "description": "עד 155 תווים. משפט שעונה על השאלה ומזמין להיכנס.",
  "keyword": "יועץ עסקי מחיר",
  "category": "ייעוץ עסקי",
  "readMinutes": 7,
  "faq": [
    {"q": "שאלה כפי שאנשים מקלידים אותה?", "a": "תשובה של 2-3 משפטים, עצמאית, בלי 'כפי שראינו'."}
  ]
}
---
```

Categories (pick one): `ייעוץ עסקי` · `עסקים קטנים` · `איקומרס ומוצרים` · `יזמות` · `אסטרטגיה` · `AI לעסקים`.

## Markdown subset (the build supports ONLY this)
- `## ` and `### ` headings (never `#` — the title is the H1)
- paragraphs separated by a blank line
- `- ` bullet lists and `1. ` numbered lists (one level, no nesting)
- `**bold**`, `[text](/path/)` links
- `> ` a single-paragraph callout
- tables: header row, `|---|---|` row, body rows
Nothing else: no images, no HTML, no code blocks, no italics, no nested lists.

## Structure that ranks on Google AND gets quoted by AI engines (SEO + GEO)
1. **First paragraph = the answer.** Start with a line `> ` callout that answers the title's question in
   2-3 sentences, self-contained (an AI engine must be able to quote it alone). Then 1 paragraph of context.
2. The exact `keyword` appears in: the title, the first paragraph, at least one `##` heading, and
   naturally 3-6 times in total. Use close variants too (יועץ עסקי / ייעוץ עסקי / ליווי עסקי).
   Correct spelling is **עסקי** — never write "עיסקי".
3. 5-8 `##` sections whose headings are real questions or clear claims people search for.
4. At least one list or table that sums things up (AI engines love extractable structure).
5. Concrete, practical, specific: numbers, steps, examples, checklists. No filler, no "בעולם של היום".
6. A section near the end from Dvir's experience in the first person — **only** using facts in
   `content/facts.md`. Never invent a client, a quote, a result or a number.
7. 2-4 internal links to the service pages (list below) + 1-2 to other existing posts in
   `content/posts/` (check the folder; link only to slugs that exist).
8. End with `## ` + a short CTA paragraph inviting the free "פגישת מיפוי" (30 min; ends with a written one-page "מפת 3 הצעדים") — link `/contact/`.
9. `faq`: 3-5 questions phrased as people type them (see keyword research), short standalone answers.
10. Length: 900-1,400 words of body. `readMinutes` = words / 200, rounded.

## Facts discipline
- Government programs (מעוף, הסוכנות לעסקים קטנים ובינוניים, מענקים, מיסוי): verify on an official
  or reputable source before stating eligibility, amounts or percentages. If not verified, describe
  generally and tell the reader to check the current terms on the official site (gov.il).
- Prices: never present a specific market price as fact unless sourced; describe price models and
  what drives the price. Dvir's own prices are NOT published — do not state them.
- No medical, legal or tax advice beyond general orientation; say "מומלץ להתייעץ עם רו״ח / עו״ד".
- No competitor names in a negative light. No guarantees ("מובטח", "100% הצלחה").

## Voice
Dvir Cohen speaks: direct, warm, experienced, a builder not a theoretician. Short sentences.
Speak to the reader in plural (אתם) or neutral. Hebrew only, English only for product names
(Amazon, Shopify, ChatGPT, Claude).

## Service pages (internal links)
- `/` — ייעוץ עסקי (homepage)
- `/services/small-business/` — ייעוץ עסקי לעסקים קטנים
- `/services/business-mentoring/` — ליווי עסקי
- `/services/ecommerce/` — ייעוץ עסקי לאיקומרס ולמותגי מוצרים (Amazon, Shopify)
- `/services/product-entrepreneurs/` — ליווי יזמים: מרעיון למוצר
- `/services/strategy/` — ייעוץ אסטרטגי ותוכנית עסקית
- `/about/` — אודות דביר · `/clients/` — לקוחות · `/contact/` — פגישת מיפוי

## Before saving
Run `node build.js && node tools/verify.js`. Fix anything it reports. Do not push a red build.
