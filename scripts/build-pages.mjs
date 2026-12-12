#!/usr/bin/env node
// Builds static pages so that links to your projects and articles show the right title, text and picture
// when shared (WhatsApp, Telegram, Facebook, LinkedIn) and can be found by Google.
//   p/project-<id>.html   one page per published project (same design as project.html, JavaScript still enhances it)
//   p/post-<id>.html      one page per published article
//   p/img/                pictures that were stored inside the database, saved as real files (link previews need real files)
//   sitemap.xml, feed.xml (RSS feed of your articles)
// Needs Node 18+ and no packages. It only reads PUBLISHED items, exactly what visitors may read (see firestore.rules).
// Run by .github/workflows/build-pages.yml. Local test: node scripts/build-pages.mjs   (DATA_FILE=sample.json uses a file instead of Firestore)
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, 'p');
const SITE = (process.env.SITE_URL || 'https://rawikee040-hub.github.io/ayana_dufera').replace(/\/+$/, '');
const OKID = /^[A-Za-z0-9_-]{1,100}$/;
const read = (f) => readFileSync(resolve(ROOT, f), 'utf8');

// ---------- data ----------
async function loadData() {
  if (process.env.DATA_FILE) return JSON.parse(readFileSync(process.env.DATA_FILE, 'utf8'));
  const pid = (read('firebase-config.js').match(/projectId:\s*'([^']+)'/) || [])[1];
  if (!pid) throw new Error('projectId not found in firebase-config.js');
  const API = `https://firestore.googleapis.com/v1/projects/${pid}/databases/(default)/documents`;
  const val = (v) => {
    if (!v) return null;
    if ('stringValue' in v) return v.stringValue; if ('integerValue' in v) return Number(v.integerValue); if ('doubleValue' in v) return v.doubleValue;
    if ('booleanValue' in v) return v.booleanValue; if ('timestampValue' in v) return v.timestampValue;
    if ('arrayValue' in v) return (v.arrayValue.values || []).map(val); if ('mapValue' in v) return fields(v.mapValue.fields); return null;
  };
  const fields = (f = {}) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, val(v)]));
  const published = async (col) => {
    const r = await fetch(`${API}:runQuery`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ structuredQuery: { from: [{ collectionId: col }], where: { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: 'published' } } } } }) });
    if (!r.ok) throw new Error(`${col}: HTTP ${r.status} ${await r.text()}`);
    return (await r.json()).filter((x) => x.document).map((x) => ({ id: x.document.name.split('/').pop(), updated: x.document.updateTime, ...fields(x.document.fields) }));
  };
  const pr = await fetch(`${API}/profile/main`); const profile = pr.ok ? fields((await pr.json()).fields) : {};
  return { profile, projects: await published('projects'), posts: await published('posts'), lessons: await published('lessons') };
}

// ---------- helpers ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const oneLine = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);
const paras = (s) => String(s || '').split(/\n{2,}/).map((x) => x.trim()).filter(Boolean).map((x) => `<p>${esc(x).replace(/\n/g, '<br>')}</p>`).join('');
const day = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || '')) ? String(d).slice(0, 10) : null);
const safeUrl = (u) => { try { const x = new URL(String(u || '').trim()); return ['http:', 'https:'].includes(x.protocol) ? x.href : null; } catch { return null; } };
const sub = (s, re, rep) => { if (!re.test(s)) throw new Error('project.html changed, cannot find: ' + re); return s.replace(re, () => rep); };

// A picture stored inside the database (data: address) is saved as a real file so link previews can load it.
function imageUrl(key, url) {
  url = String(url || '').trim(); if (!url) return null;
  const m = url.match(/^data:image\/(jpeg|png|webp);base64,([\s\S]+)$/);
  if (m) { const ext = m[1] === 'jpeg' ? 'jpg' : m[1]; mkdirSync(resolve(OUT, 'img'), { recursive: true }); writeFileSync(resolve(OUT, 'img', `${key}.${ext}`), Buffer.from(m[2], 'base64')); return `${SITE}/p/img/${key}.${ext}`; }
  if (/^https?:\/\//i.test(url)) return url;
  if (/^[\w./-]+$/.test(url) && !url.includes('..')) return `${SITE}/${url.replace(/^\.?\//, '')}`;
  return null;
}

// ---------- pages ----------
const { profile, projects, posts, lessons = [] } = await loadData();
const owner = oneLine(profile.full_name, 80) || 'Portfolio';
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });
const tpl = read('project.html');
const urls = [{ loc: SITE + '/', freq: 'weekly' }, { loc: SITE + '/tools.html', freq: 'monthly' }, { loc: SITE + '/learn.html', freq: 'weekly' }];

function headTags({ url, title, desc, image, type, extra = '' }) {
  return `<link rel="canonical" href="${esc(url)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:site_name" content="${esc(owner)}">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${esc(image)}">${extra}`;
}

for (const p of projects) {
  if (!OKID.test(p.id)) continue;
  const url = `${SITE}/p/project-${p.id}.html`, title = oneLine(p.title, 120) || 'Project';
  const desc = oneLine(p.short_description || p.full_description, 200) || `${title} by ${owner}`;
  const first = (p.images || []).map((i) => i && i.url).find(Boolean);
  const image = imageUrl('project-' + p.id, p.thumbnail_url || first) || `${SITE}/og-image.png`;
  const ld = `\n<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'CreativeWork', name: title, description: desc, image, url, author: { '@type': 'Person', name: owner }, dateModified: day(p.updated) || undefined, keywords: (p.technologies || []).join(', ') || undefined }).replace(/</g, '\\u003c')}</script>`;
  const sec = (t, v) => (String(v || '').trim() ? `<section class="pj-sec"><h2>${t}</h2>${paras(v)}</section>` : '');
  const live = safeUrl(p.live_demo_url), repo = safeUrl(p.github_url);
  const body = `<article id="page">${p.category_name ? `<p class="pj-cat">${esc(p.category_name)}</p>` : ''}<h1>${esc(title)}</h1>${p.short_description ? `<p class="pj-short">${esc(p.short_description)}</p>` : ''}
<div class="chips">${(p.technologies || []).map((t) => `<span class="chip">${esc(t)}</span>`).join('')}</div>
<div class="cta">${live ? `<a class="btn primary" href="${esc(live)}" rel="noopener noreferrer">Live demo</a>` : ''}${repo ? `<a class="btn" href="${esc(repo)}" rel="noopener noreferrer">Source code</a>` : ''}</div>
${sec('Overview', p.full_description)}${sec('Problem', p.problem_statement)}${sec('Objectives', p.objectives)}${sec('Main functionality', p.main_functionalities)}${sec('Results', p.results)}</article>`;
  let h = tpl;
  h = sub(h, /<html lang="en" data-theme="dark">/, `<html lang="en" data-theme="dark" data-id="${esc(p.id)}">`);
  h = sub(h, /<meta charset="utf-8">/, '<meta charset="utf-8">\n<base href="../">');   // so style.css, project.js ... still load from the site root
  h = sub(h, /<title>[\s\S]*?<\/title>/, `<title>${esc(title)} | ${esc(owner)}</title>`);
  h = sub(h, /<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(desc)}">`);
  h = sub(h, /<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(title)} | ${esc(owner)}">`);
  h = sub(h, /<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(desc)}">`);
  h = sub(h, /<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${esc(image)}">`);
  h = sub(h, /<\/head>/, headTags({ url, title, desc, image }) + ld + '\n</head>');
  h = sub(h, /<a class="skip" href="#main">/, `<a class="skip" href="${esc(url)}#main">`);   // fragment links would otherwise resolve against <base>
  h = sub(h, /<article id="page">[\s\S]*?<\/article>/, body);
  writeFileSync(resolve(OUT, `project-${p.id}.html`), h);
  urls.push({ loc: url, mod: day(p.updated), freq: 'monthly' });
}

const feedItems = [];
const sortedPosts = posts.filter((x) => OKID.test(x.id)).sort((a, b) => String(b.published_date || '').localeCompare(String(a.published_date || '')));
for (const p of sortedPosts) {
  const url = `${SITE}/p/post-${p.id}.html`, title = oneLine(p.title, 140) || 'Article';
  const desc = oneLine(p.summary || p.content, 200) || title;
  const image = imageUrl('post-' + p.id, p.cover_url) || `${SITE}/og-image.png`;
  const tags = String(p.tags || '').split(',').map((t) => t.trim()).filter(Boolean);
  const words = String(p.content || '').split(/\s+/).filter(Boolean).length, mins = Math.max(1, Math.round(words / 200));
  const ld = `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'BlogPosting', headline: title, description: desc, image, url, datePublished: day(p.published_date) || undefined, author: { '@type': 'Person', name: owner }, keywords: tags.join(', ') || undefined }).replace(/</g, '\\u003c')}</script>`;
  const html = `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<base href="../">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} | ${esc(owner)}</title>
<meta name="theme-color" content="#0d1321">
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="article">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(image)}">
<meta name="twitter:card" content="summary_large_image">
${headTags({ url, title, desc, image })}
<link rel="alternate" type="application/rss+xml" title="${esc(owner)}" href="feed.xml">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" type="image/png" href="icon-192.png">
<link rel="apple-touch-icon" href="icon-192.png">
<script>try{var t=localStorage.getItem('theme');if(!t&&matchMedia('(prefers-color-scheme: light)').matches)t='light';if(t){document.documentElement.dataset.theme=t;var m=document.querySelector('meta[name=theme-color]');if(m)m.content=t==='light'?'#f5f7fc':'#0d1321'}}catch(e){}</script>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+Ethiopic:wght@400;600;700&amp;display=swap">
<link rel="stylesheet" href="style.css">
<link rel="stylesheet" href="project.css">
${ld}
</head>
<body>
<a class="skip" href="${esc(url)}#main">Skip to content</a>
<header class="nav"><div class="wrap bar"><a class="brand" href="./">${esc(owner)}</a><button id="themeBtn" class="icon-btn" type="button" aria-label="Switch light/dark theme">&#9680;</button></div></header>
<main id="main" class="wrap pj">
<p><a class="back" href="./#blog">&larr; All articles</a></p>
<article id="page">
${image !== `${SITE}/og-image.png` && p.cover_url ? `<img class="pj-hero" src="${esc(image)}" alt="${esc(title)}">` : ''}
<p class="muted">${[day(p.published_date), mins + ' min read'].filter(Boolean).join(' · ')}</p>
<h1>${esc(title)}</h1>
<div class="chips">${tags.map((t) => `<span class="chip">${esc(t)}</span>`).join('')}</div>
${paras(p.content || p.summary)}
<div class="cta"><button class="btn ghost" id="shareBtn" type="button">Share this article</button></div>
</article>
</main>
<footer><div class="wrap"><p class="muted copy" style="margin:0">&copy; ${new Date().getUTCFullYear()} ${esc(owner)} <a href="./#blog">&larr; All articles</a></p></div></footer>
<script>(function(){var r=document.documentElement,b=document.getElementById('themeBtn'),s=document.getElementById('shareBtn');b.onclick=function(){var t=r.dataset.theme==='dark'?'light':'dark';r.dataset.theme=t;var m=document.querySelector('meta[name=theme-color]');if(m)m.content=t==='light'?'#f5f7fc':'#0d1321';try{localStorage.setItem('theme',t)}catch(e){}};s.onclick=function(){var u=location.href;if(navigator.share){navigator.share({title:document.title,url:u}).catch(function(){})}else if(navigator.clipboard){navigator.clipboard.writeText(u).then(function(){s.textContent='Link copied \\u2713'})}};})();</script>
</body>
</html>
`;
  writeFileSync(resolve(OUT, `post-${p.id}.html`), html);
  urls.push({ loc: url, mod: day(p.published_date) || day(p.updated), freq: 'yearly' });
  feedItems.push({ url, title, desc, date: day(p.published_date) });
}


// ---------- Learn guides (p/learn-<id>.html) ----------
// Same text rules as learn.js: blank line = paragraph, "## " heading, "- " bullets, "1. " numbers, "> " tip box.
const IMGLINE = /^!\[([^\]]*)\]\(([^)\s]+)\)$/;
const guideImg = (src) => { src = String(src).trim(); if (/^https?:\/\//i.test(src)) return safeUrl(src); return /^[\w./-]+$/.test(src) && !src.includes('..') ? src.replace(/^\.?\//, '') : null; };   // files in the repo root (the page uses <base href="../">)
const guideBlocks = (text) => String(text || '').split(/\n{2,}/).map((x) => x.trim()).filter(Boolean).map((blk) => {
  const lines = blk.split('\n').map((l) => l.trim()).filter(Boolean), li = (re) => lines.map((l) => `<li>${esc(l.replace(re, ''))}</li>`).join('');
  if (lines.every((l) => IMGLINE.test(l))) return lines.map((l) => { const [, alt, src] = l.match(IMGLINE), u = guideImg(src); return u ? `<figure class="ln-fig"><a href="${esc(u)}"><img src="${esc(u)}" alt="${esc(alt)}" loading="lazy"></a>${alt ? `<figcaption>${esc(alt)}</figcaption>` : ''}</figure>` : ''; }).join('\n');
  if (/^##\s+/.test(lines[0])) return `<h2>${esc(lines[0].replace(/^##\s+/, ''))}</h2>` + (lines.length > 1 ? `<p>${esc(lines.slice(1).join('\n')).replace(/\n/g, '<br>')}</p>` : '');
  if (lines.every((l) => /^[-*•]\s+/.test(l))) return `<ul>${li(/^[-*•]\s+/)}</ul>`;
  if (lines.every((l) => /^\d+[.)]\s+/.test(l))) return `<ol>${li(/^\d+[.)]\s+/)}</ol>`;
  if (lines.every((l) => /^>\s?/.test(l))) return `<blockquote>${esc(lines.map((l) => l.replace(/^>\s?/, '')).join('\n')).replace(/\n/g, '<br>')}</blockquote>`;
  return `<p>${esc(lines.join('\n')).replace(/\n/g, '<br>')}</p>`;
}).join('\n');
// A line with only ``` starts and ends a code box (same rule as learn.js).
const guideHtml = (text) => String(text || '').replace(/\r/g, '').split(/^[ \t]*```[^\n]*$/m).map((part, i) => (i % 2 ? `<pre><code>${esc(part.replace(/^\n+|\s+$/g, ''))}</code></pre>` : guideBlocks(part))).join('\n');
let guideCount = 0;
for (const g of lessons.filter((x) => OKID.test(x.id) && (x.kind || 'guide') === 'guide' && String(x.content || '').trim())) {
  const url = `${SITE}/p/learn-${g.id}.html`, title = oneLine(g.title, 140) || 'Guide', desc = oneLine(g.summary || g.content, 200) || title, cover = imageUrl('learn-' + g.id, g.image_url), image = cover || `${SITE}/og-image.png`;
  const mins = Math.max(1, Math.round(String(g.content).split(/\s+/).filter(Boolean).length / 200));
  const ld = `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Article', headline: title, description: desc, url, author: { '@type': 'Person', name: owner }, dateModified: day(g.updated) || undefined }).replace(/</g, '\\u003c')}</script>`;
  const html = `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<base href="../">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} | ${esc(owner)}</title>
<meta name="theme-color" content="#0d1321">
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="article">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(image)}">
<meta name="twitter:card" content="summary_large_image">
${headTags({ url, title, desc, image })}
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" type="image/png" href="icon-192.png">
<script>try{var t=localStorage.getItem('theme');if(!t&&matchMedia('(prefers-color-scheme: light)').matches)t='light';if(t){document.documentElement.dataset.theme=t}}catch(e){}</script>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+Ethiopic:wght@400;600;700&amp;display=swap">
<link rel="stylesheet" href="style.css">
<link rel="stylesheet" href="learn.css">
${ld}
</head>
<body>
<a class="skip" href="${esc(url)}#main">Skip to content</a>
<header class="nav"><div class="wrap bar"><a class="brand" href="./">${esc(owner)}</a></div></header>
<main id="main" class="wrap ln">
<p><a class="back" href="learn.html">&larr; All lessons</a></p>
<article class="ln-article">
<p class="muted">${mins} min read</p>
<h1>${esc(title)}</h1>
${cover ? `<img class="ln-cover" src="${esc(cover)}" alt="${esc(title)}">` : ''}
${g.summary ? `<p class="muted">${esc(g.summary)}</p>` : ''}
${guideHtml(g.content)}
<div class="cta"><a class="btn ghost" href="learn.html#g-${esc(g.id)}">Open on the site (English, Afaan Oromoo, Amharic)</a></div>
</article>
</main>
<footer><div class="wrap"><p class="muted copy" style="margin:0">&copy; ${new Date().getUTCFullYear()} ${esc(owner)} <a href="learn.html">&larr; All lessons</a></p></div></footer>
</body>
</html>
`;
  writeFileSync(resolve(OUT, `learn-${g.id}.html`), html); guideCount++;
  urls.push({ loc: url, mod: day(g.updated), freq: 'monthly' });
}

// ---------- sitemap + RSS ----------
writeFileSync(resolve(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${esc(u.loc)}</loc>${u.mod ? `<lastmod>${u.mod}</lastmod>` : ''}<changefreq>${u.freq}</changefreq></url>`).join('\n')}\n</urlset>\n`);
const rfc = (d) => (d ? new Date(d + 'T12:00:00Z').toUTCString() : null);
writeFileSync(resolve(ROOT, 'feed.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>\n<title>${esc(owner)}</title><link>${SITE}/</link><description>${esc(oneLine(profile.tagline, 200) || 'Articles by ' + owner)}</description><atom:link href="${SITE}/feed.xml" rel="self" type="application/rss+xml"/>\n${feedItems.map((i) => `<item><title>${esc(i.title)}</title><link>${esc(i.url)}</link><guid>${esc(i.url)}</guid>${rfc(i.date) ? `<pubDate>${rfc(i.date)}</pubDate>` : ''}<description>${esc(i.desc)}</description></item>`).join('\n')}\n</channel></rss>\n`);

console.log(`Built ${projects.length} project page(s), ${sortedPosts.length} article page(s), ${guideCount} guide page(s), sitemap.xml and feed.xml.`);
