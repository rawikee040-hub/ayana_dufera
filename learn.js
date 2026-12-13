'use strict';
// Learn page: guides, learning paths and free downloads. Everything is written by the site owner in Admin > Learn.
//   learn.html            the list        learn.html#g-ID   one guide
import './i18n.js';                       // language selector (sets <html lang> and fires "langchange")
import { countVisit } from './stats.js';
import { openShare } from './share.js';
import { db, fs } from './fb.js';
const { collection, getDocs, getDoc, doc, query, where } = fs;
const $ = (s) => document.querySelector(s), root = document.documentElement;
function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); }
  kids.flat().forEach((c) => { if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); });
  return e;
}
const str = (v) => String(v || '');
const safe = (u) => { try { if (!String(u || '').trim()) return null; const x = new URL(String(u).trim(), location.href); return ['http:', 'https:'].includes(x.protocol) ? x.href : null; } catch { return null; } };

// ---------- interface text (your lessons stay exactly as you typed them) ----------
const TXT = {
  en: { back: '← Back to home', title: 'Learn', intro: 'Guides, learning paths and free downloads. Take what is useful to you.', paths: 'Learning paths', guides: 'Guides', links: 'Useful websites', downloads: 'Free downloads',
    empty: 'New lessons are on the way. Please check back soon.', read: 'Read', min: 'min read', all: '← All lessons', share: 'Share', download: 'Download', open: 'Open', community: 'Join my community', community_text: 'Ask questions and learn together.',
    beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced', notfound: 'This lesson could not be found.', loading: 'Loading…', error: 'The lessons could not be loaded. Please try again later.', steps: 'steps' },
  om: { back: '← Gara mana deebi\'i', title: 'Baradhu', intro: 'Qajeelfamoota, karaa barnootaa fi buufannoo bilisaa. Kan si fayyadu fudhadhu.', paths: 'Karaa barnootaa', guides: 'Qajeelfamoota', links: 'Marsaalee fayyadoo', downloads: 'Buufannoo bilisaa',
    empty: 'Barnoonni haaraan dhiyaachaa jira. Mee booda deebi\'ii ilaali.', read: 'Dubbisi', min: 'daqiiqaa dubbisuu', all: '← Barnoota hunda', share: 'Qoodi', download: 'Buufadhu', open: 'Banuu', community: 'Hawaasa koo makamuu', community_text: 'Gaaffii gaafadhu, waliin baradhaa.',
    beginner: 'Jalqabaa', intermediate: 'Giddugaleessa', advanced: 'Ol-aanaa', notfound: 'Barnoonni kun hin argamne.', loading: 'Ni fe\'aa jira…', error: 'Barnoonni hin fe\'amne. Mee booda yaali.', steps: 'tarkaanfii' },
  am: { back: '← ወደ መነሻ ተመለስ', title: 'ተማሩ', intro: 'መመሪያዎች፣ የመማሪያ መንገዶች እና ነፃ ማውረጃዎች። የሚጠቅምዎትን ይውሰዱ።', paths: 'የመማሪያ መንገዶች', guides: 'መመሪያዎች', links: 'ጠቃሚ ድረ-ገጾች', downloads: 'ነፃ ማውረጃዎች',
    empty: 'አዲስ ትምህርቶች በቅርቡ ይመጣሉ። እባክዎ ቆይተው ይመለሱ።', read: 'አንብብ', min: 'ደቂቃ ንባብ', all: '← ሁሉም ትምህርቶች', share: 'አጋራ', download: 'አውርድ', open: 'ክፈት', community: 'ማህበረሰቤን ይቀላቀሉ', community_text: 'ጥያቄ ይጠይቁ፣ አብረን እንማር።',
    beginner: 'ጀማሪ', intermediate: 'መካከለኛ', advanced: 'ከፍተኛ', notfound: 'ይህ ትምህርት አልተገኘም።', loading: 'በመጫን ላይ…', error: 'ትምህርቶቹ አልተጫኑም። እባክዎ ቆይተው ይሞክሩ።', steps: 'ደረጃዎች' },
};
const LANG = () => (TXT[root.lang] ? root.lang : 'en');
const t = (k) => TXT[LANG()][k] || TXT.en[k] || k;
const loc = (o, k) => (o && (o[k + '_' + LANG()] || o[k])) || '';

// ---------- data ----------
let items = [], settings = {}, community = null, ready = false, failed = false;
const byOrder = (a, b) => (a.display_order | 0) - (b.display_order | 0) || str(a.title).localeCompare(str(b.title));
async function load() {
  try {
    items = (await getDocs(query(collection(db, 'lessons'), where('status', '==', 'published')))).docs.map((d) => ({ id: d.id, ...d.data() })).sort(byOrder);
  } catch { failed = true; }
  try { const s = await getDoc(doc(db, 'settings', 'main')); if (s.exists()) settings = s.data(); } catch {}
  try {
    const soc = (await getDocs(query(collection(db, 'socialLinks'), where('status', '==', 'active')))).docs.map((d) => d.data());
    const c = soc.find((s) => /telegram|whatsapp/i.test(s.platform_name) && safe(s.profile_url)); community = c ? safe(c.profile_url) : null;
  } catch {}
  ready = true;
}

// Pictures: a file name from your repo (e.g. first-page.png) or a full https address. A cover image uploaded in Admin is stored as a data: address.
const imgSrc = (u, allowData) => { u = str(u).trim(); if (allowData && /^data:image\/(jpeg|png|webp);base64,/.test(u)) return u; return safe(u); };
const thumb = (p) => { const u = imgSrc(p.image_url, true); if (!u) return null; const d = h('div', { class: 'thumb', role: 'img', 'aria-label': loc(p, 'title') }); d.style.backgroundImage = `url("${u.replace(/"/g, '%22')}")`; return d; };

// ---------- text formatting for guides ----------
// Blank line = new paragraph.  "## text" = heading.  Lines starting "- " = bullets, "1. " = numbered list.  "> text" = tip box.  Web addresses become links.
function inline(text) {
  const out = [], re = /https?:\/\/[^\s<>"')]+/g; let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const u = safe(m[0]); out.push(u ? h('a', { href: u, target: '_blank', rel: 'noopener noreferrer', text: m[0] }) : m[0]); last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
const IMG = /^!\[([^\]]*)\]\(([^)\s]+)\)$/;   // ![what the picture shows](file-or-address)
function blocks(text) {
  return str(text).split(/\n{2,}/).map((b) => b.trim()).filter(Boolean).map((b) => {
    const lines = b.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.every((l) => IMG.test(l))) return lines.map((l) => { const [, alt, src] = l.match(IMG), u = imgSrc(src); return u ? h('figure', { class: 'ln-fig' }, h('a', { href: u, target: '_blank', rel: 'noopener noreferrer' }, h('img', { src: u, alt, loading: 'lazy' })), alt && h('figcaption', { text: alt })) : null; });
    if (/^##\s+/.test(lines[0])) { const head = h('h2', {}, inline(lines[0].replace(/^##\s+/, ''))); const rest = lines.slice(1).join('\n'); return rest ? [head, h('p', {}, inline(rest))] : head; }
    if (lines.every((l) => /^[-*•]\s+/.test(l))) return h('ul', {}, lines.map((l) => h('li', {}, inline(l.replace(/^[-*•]\s+/, '')))));
    if (lines.every((l) => /^\d+[.)]\s+/.test(l))) return h('ol', {}, lines.map((l) => h('li', {}, inline(l.replace(/^\d+[.)]\s+/, '')))));
    if (lines.every((l) => /^>\s?/.test(l))) return h('blockquote', {}, inline(lines.map((l) => l.replace(/^>\s?/, '')).join('\n')));
    return h('p', {}, inline(lines.join('\n')));
  }).flat();
}
// A line with only ``` starts and ends a code box (spaces and blank lines inside are kept exactly).
function body(text) {
  return str(text).replace(/\r/g, '').split(/^[ \t]*```[^\n]*$/m).flatMap((part, i) => (i % 2 ? [h('pre', {}, h('code', { text: part.replace(/^\n+|\s+$/g, '') }))] : blocks(part)));
}
const mins = (p) => Math.max(1, Math.round(str(loc(p, 'content')).split(/\s+/).filter(Boolean).length / 200));
const levelChip = (p) => (['beginner', 'intermediate', 'advanced'].includes(p.level) ? h('span', { class: 'chip', text: t(p.level) }) : null);

// ---------- list ----------
function pathCard(p) {
  const steps = str(loc(p, 'steps') || p.steps).split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const [name, ...rest] = l.split('|'); return { name: name.trim(), url: safe(rest.join('|').trim()) }; }).filter((s) => s.name);
  return h('div', { class: 'card ln-path' }, thumb(p), h('div', { class: 'ln-meta' }, levelChip(p), steps.length ? h('span', { class: 'muted', text: steps.length + ' ' + t('steps') }) : null),
    h('h3', { text: loc(p, 'title') }), loc(p, 'summary') && h('p', { class: 'muted', text: loc(p, 'summary') }),
    steps.length ? h('ol', {}, steps.map((s) => h('li', {}, h('span', { text: s.name }), s.url ? h('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer', text: t('open') + ' ↗' }) : null))) : null);
}
const guideCard = (p) => h('a', { class: 'card', href: '#g-' + encodeURIComponent(p.id), 'aria-label': loc(p, 'title') },
  thumb(p), h('div', { class: 'ln-meta' }, levelChip(p), h('span', { class: 'muted', text: mins(p) + ' ' + t('min') })), h('h3', { text: loc(p, 'title') }), loc(p, 'summary') && h('p', { class: 'muted', text: loc(p, 'summary') }));
// A website that teaches something: the whole card opens the site directly in a new tab.
function linkCard(p) {
  const u = safe(p.link_url), host = u ? new URL(u).hostname.replace(/^www\./, '') : '';
  const kids = [thumb(p), h('h3', { text: loc(p, 'title') }), loc(p, 'summary') && h('p', { class: 'muted', text: loc(p, 'summary') }),
    u ? h('span', { class: 'ln-go', text: t('open') + ' ↗  ' + host }) : null];
  return u ? h('a', { class: 'card ln-link', href: u, target: '_blank', rel: 'noopener noreferrer', 'aria-label': loc(p, 'title') + ' (' + host + ')' }, kids) : h('div', { class: 'card' }, kids);
}
function dlCard(p) {
  const u = safe(p.file_url);
  return h('div', { class: 'card' }, thumb(p), h('h3', { text: loc(p, 'title') }), loc(p, 'summary') && h('p', { class: 'muted', text: loc(p, 'summary') }),
    u ? h('a', { class: 'btn primary', href: u, target: '_blank', rel: 'noopener noreferrer', download: '', text: t('download') }) : null);
}
function renderList() {
  const kind = (k) => items.filter((x) => (x.kind || 'guide') === k);
  const fill = (sec, box, list, build) => { $(sec).hidden = !list.length; $(box).replaceChildren(...list.map(build)); };
  fill('#secPaths', '#paths', kind('path'), pathCard); fill('#secGuides', '#guides', kind('guide'), guideCard); fill('#secLinks', '#linkBox', kind('link'), linkCard); fill('#secDl', '#dls', kind('download'), dlCard);
  $('#hPaths').textContent = t('paths'); $('#hGuides').textContent = t('guides'); $('#hLinks').textContent = t('links'); $('#hDl').textContent = t('downloads');
  const st = $('#lState'); st.hidden = ready && !failed && items.length > 0; st.textContent = !ready ? t('loading') : failed ? t('error') : t('empty');
  $('#hCom').textContent = t('community'); $('#pCom').textContent = t('community_text'); $('#aCom').textContent = t('open') + ' ↗';
  if (community) { $('#aCom').href = community; $('#secCom').hidden = false; } else $('#secCom').hidden = true;
  $('#lTitle').textContent = t('title'); $('#lIntro').textContent = settings['learn_intro_' + LANG()] || settings.learn_intro || t('intro');
}

// ---------- one guide ----------
function renderGuide(id) {
  const p = items.find((x) => x.id === id), v = $('#view');
  if (!p) { v.replaceChildren(h('p', {}, h('a', { class: 'back', href: '#', text: t('all') })), h('p', { class: 'muted', text: ready ? t('notfound') : t('loading') })); return; }
  const title = loc(p, 'title'); document.title = title + ' | ' + ($('#brand').textContent || 'Portfolio');
  v.className = 'ln-article';
  v.replaceChildren(h('p', {}, h('a', { class: 'back', href: '#', text: t('all') })),
    h('div', { class: 'ln-meta' }, levelChip(p), h('span', { class: 'muted', text: mins(p) + ' ' + t('min') })), h('h1', { text: title }), imgSrc(p.image_url, true) && h('img', { class: 'ln-cover', src: imgSrc(p.image_url, true), alt: title }), loc(p, 'summary') && h('p', { class: 'muted', text: loc(p, 'summary') }),
    ...body(loc(p, 'content') || loc(p, 'summary')),
    h('div', { class: 'cta' }, h('button', { class: 'btn ghost', type: 'button', text: t('share'), onclick: () => openShare({ url: location.href, title }) })));
}

// ---------- routing & page chrome ----------
function route() {
  const m = location.hash.match(/^#g-(.+)$/), showGuide = !!m;
  $('#list').hidden = showGuide; $('#view').hidden = !showGuide; $('#back').hidden = showGuide;
  if (showGuide) { renderGuide(decodeURIComponent(m[1])); window.scrollTo(0, 0); } else { $('#view').className = ''; document.title = t('title') + ' | ' + ($('#brand').textContent || 'Portfolio'); renderList(); }
}
const applyLang = () => { $('#back').textContent = t('back'); $('#shareBtn').textContent = t('share'); route(); };
const applyTheme = (th, save) => { root.dataset.theme = th; const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = th === 'light' ? '#f5f7fc' : '#0d1321'; if (save) { try { localStorage.setItem('theme', th); } catch {} } };
applyTheme(root.dataset.theme === 'light' ? 'light' : 'dark', false);
$('#themeBtn').onclick = () => applyTheme(root.dataset.theme === 'dark' ? 'light' : 'dark', true);
$('#shareBtn').onclick = () => openShare({ url: location.href, title: document.title });
$('#year').textContent = new Date().getFullYear();
document.addEventListener('langchange', applyLang);
window.addEventListener('hashchange', route);
try { const c = localStorage.getItem('siteName'); if (c) { $('#brand').textContent = c; $('#fCopy').textContent = c; } } catch {}   // show the name instantly (saved from the last visit)
applyLang(); countVisit();
// Owner's name in the header, same as the home page: site name from Settings, otherwise the full name from Profile.
// (Loaded on its own, so it shows even if the lessons are slow to load.)
(async () => {
  let name = '';
  try { const s = await getDoc(doc(db, 'settings', 'main')); if (s.exists()) name = s.data().site_name || ''; } catch {}
  if (!name) { try { const p = await getDoc(doc(db, 'profile', 'main')); if (p.exists()) name = p.data().full_name || ''; } catch {} }
  if (name) { $('#brand').textContent = name; $('#fCopy').textContent = name; try { localStorage.setItem('siteName', name); } catch {} applyLang(); }
})();
load().then(() => { $('#fCopy').textContent = $('#brand').textContent; applyLang(); });
