'use strict';
import { db, fs } from './fb.js';
import { tx } from './i18n.js';
import { countVisit, countProject } from './stats.js';
import { openShare } from './share.js';
const { collection, getDocs, getDoc, doc, query, where } = fs;
const $ = (s) => document.querySelector(s);
const root = document.documentElement;
function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'text') e.textContent = v; else if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v);
  }
  kids.flat().forEach((c) => { if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); });
  return e;
}
const str = (v) => String(v || '');
const YT = /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/))([\w-]{11})/i, VF = /\.(mp4|webm|mov|m4v)([?#]|$)/i;
const safe = (u) => { if (u == null || !String(u).trim()) return null; try { const x = new URL(String(u).trim(), location.href); return ['http:', 'https:'].includes(x.protocol) ? x.href : null; } catch { return null; } };
const loc = (o, k) => (o && (o[k + '_' + root.lang] || o[k])) || '';
const fmt = (d) => { if (!d) return ''; const dt = new Date(d + 'T00:00:00'), l = root.lang; try { return dt.toLocaleDateString(l === 'en' ? undefined : l, { year: 'numeric', month: 'long' }); } catch { return dt.toLocaleDateString(undefined, { year: 'numeric', month: 'long' }); } };
const link = (label, url, cls) => { const u = safe(url); return u ? h('a', { href: u, target: '_blank', rel: 'noopener noreferrer', class: cls, text: label }) : null; };
const setMeta = (sel, v) => { const m = document.querySelector(sel); if (m) m.setAttribute('content', v); };
if (!document.querySelector('link[rel="canonical"]') && new URLSearchParams(location.search).get('id')) { const cl = document.createElement('link'); cl.rel = 'canonical'; cl.href = location.origin + location.pathname + '?id=' + encodeURIComponent(new URLSearchParams(location.search).get('id')); document.head.append(cl); }

// Theme: saved choice > system setting > dark. Also keeps the phone's browser bar colour in sync.
const applyTheme = (t, save) => { root.dataset.theme = t; const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = t === 'light' ? '#f5f7fc' : '#0d1321'; $('#themeBtn').setAttribute('aria-pressed', t === 'dark'); if (save) { try { localStorage.setItem('theme', t); } catch {} } };
applyTheme(root.dataset.theme === 'light' ? 'light' : 'dark', false);
$('#themeBtn').onclick = () => applyTheme(root.dataset.theme === 'dark' ? 'light' : 'dark', true);
try { matchMedia('(prefers-color-scheme: light)').addEventListener('change', (e) => { if (!localStorage.getItem('theme')) applyTheme(e.matches ? 'light' : 'dark', false); }); } catch {}
$('#year').textContent = new Date().getFullYear();

const id = new URLSearchParams(location.search).get('id') || root.dataset.id || null;   // static pages (p/project-ID.html) carry the id in <html data-id>
let shareUrl = null;   // the static page address (good link previews), used once we know it exists
let P = null, ALL = [], PROFILE = null, UP = [];   // UP = photos uploaded from the dashboard (projectMedia)

// ---- image viewer (same behaviour as the main page) ----
const lb = $('#lb'); let lbList = [], lbI = 0, lbX = 0;
function showLb(i) {
  lbI = (i + lbList.length) % lbList.length; const im = lb.querySelector('img');
  im.src = lbList[lbI].src; im.alt = lbList[lbI].alt || ''; lb.querySelector('.lb-c').textContent = lbList.length > 1 ? (lbI + 1) + ' / ' + lbList.length : '';
  lb.classList.toggle('single', lbList.length < 2);
}
function openLb(list, i) { lbList = list; showLb(i); if (!lb.open) lb.showModal(); }
lb.querySelector('.lb-x').onclick = () => lb.close();
lb.querySelector('.lb-p').onclick = () => showLb(lbI - 1);
lb.querySelector('.lb-n').onclick = () => showLb(lbI + 1);
lb.addEventListener('click', (e) => { if (e.target === lb) lb.close(); });
lb.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') showLb(lbI - 1); else if (e.key === 'ArrowRight') showLb(lbI + 1); });
lb.addEventListener('touchstart', (e) => { lbX = e.changedTouches[0].clientX; }, { passive: true });
lb.addEventListener('touchend', (e) => { const dx = e.changedTouches[0].clientX - lbX; if (Math.abs(dx) > 50 && lbList.length > 1) showLb(lbI + (dx < 0 ? 1 : -1)); }, { passive: true });

// ---- data ----
const byDate = (a, b) => (b.featured | 0) - (a.featured | 0) || str(b.completion_date).localeCompare(str(a.completion_date));
async function load() {
  if (!id) return notFound();
  try {
    // Visitors can only read published projects (Firestore rules), so a draft id simply looks "not found".
    const [one, list] = await Promise.all([
      getDoc(doc(db, 'projects', id)).catch(() => null),
      getDocs(query(collection(db, 'projects'), where('status', '==', 'published'))).then((s) => s.docs.map((d) => ({ id: d.id, ...d.data() }))).catch(() => []),
    ]);
    ALL = list.sort(byDate);
    P = one && one.exists() && one.data().status === 'published' ? { id: one.id, ...one.data() } : ALL.find((p) => p.id === id) || null;
    try { const s = await getDoc(doc(db, 'profile', 'main')); PROFILE = s.exists() ? s.data() : null; } catch {}
  } catch { return notFound(tx('d_error', 'Could not load this project.')); }
  if (!P) return notFound();
  try { UP = (await getDocs(query(collection(db, 'projectMedia'), where('project_id', '==', P.id), where('status', '==', 'published')))).docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.display_order | 0) - (b.display_order | 0) || (a.created_at | 0) - (b.created_at | 0)); } catch { UP = []; }
  countVisit(); countProject(P.id);
  { const stat = new URL('p/project-' + P.id + '.html', document.baseURI).href; if (stat === location.href.split('#')[0]) shareUrl = stat; else fetch(stat, { method: 'HEAD' }).then((r) => { if (r.ok) shareUrl = stat; }).catch(() => {}); }
  render();
}
function notFound(msg) {
  document.title = tx('d_nf_title', 'Project not found');
  $('#page').replaceChildren(h('h1', { text: tx('d_nf_title', 'Project not found') }), h('p', { class: 'muted', text: msg || tx('d_nf_text', 'This project does not exist or is not published.') }),
    h('p', {}, h('a', { class: 'btn primary', href: './#projects', text: tx('d_back', 'All projects') })));
}

function render() {
  if (!P) return;
  const title = loc(P, 'title'), short = loc(P, 'short_description'), owner = PROFILE ? (loc(PROFILE, 'full_name') || '') : '';
  document.title = title + (owner ? ' | ' + owner : ' | Portfolio');
  const desc = (short || loc(P, 'full_description') || '').replace(/\s+/g, ' ').slice(0, 200);
  setMeta('meta[name=description]', desc); setMeta('meta[property="og:title"]', document.title); setMeta('meta[property="og:description"]', desc);
  const img0 = (P.images || []).map((i) => i && i.url).find((u) => u && !YT.test(u) && !VF.test(u)) || P.thumbnail_url;
  if (img0 && /^https?:/i.test(img0)) setMeta('meta[property="og:image"]', img0);
  $('#fCopy').textContent = owner;
  $('#brand').textContent = owner || 'Portfolio';
  $('#back').textContent = '← ' + tx('d_back', 'All projects'); $('#back2').textContent = '← ' + tx('d_back', 'All projects');

  const sec = (t, v) => v ? h('section', { class: 'pj-sec' }, h('h2', { text: t }), h('p', { text: v })) : null;
  // Photos and videos (one link per line in the dashboard). TWO pictures are shown at first (the top picture + the next one);
  // the rest stay hidden behind "Show more" and fold back to two with "Show less". YouTube links and video files play inside the page.
  const uploaded = UP.filter((u) => u.photo_url).map((u) => ({ kind: 'photo', url: u.photo_url, alt: '' }));
  const media = uploaded.concat((P.images || []).filter((i) => i && i.url).map((i) => {
    const m = String(i.url).match(YT), v = safe(i.url);
    return m && v ? { kind: 'yt', id: m[1], url: v } : VF.test(i.url) && v ? { kind: 'file', url: v } : { kind: 'photo', url: i.url, alt: i.alt_text || '' };
  }));
  const photos = media.filter((m) => m.kind === 'photo'), photoList = photos.map((p) => ({ src: p.url, alt: p.alt || title }));
  const heroM = photos[0] || null, hero = heroM ? heroM.url : P.thumbnail_url, rest = media.filter((m) => m !== heroM);
  const heroEl = hero ? h('img', { class: 'pj-hero', src: hero, alt: title, title: tx('d_enlarge', 'Tap to enlarge') }) : null;
  const BASE = heroEl ? 1 : 2; let shown = Math.min(BASE, rest.length);   // two pictures visible at first: the top picture + one more
  const box = h('div', { class: 'shots' }), moreB = h('button', { class: 'btn ghost', type: 'button' }), lessB = h('button', { class: 'btn ghost', type: 'button' });
  const tile = (m) => {
    if (m.kind === 'photo') {
      const im = h('img', { class: 'ph', src: m.url, alt: m.alt || title + ' screenshot', loading: 'lazy', tabindex: '0', title: tx('d_enlarge', 'Tap to enlarge') });
      im.onclick = () => openLb(photoList, photos.indexOf(m)); im.onkeydown = (e) => { if (e.key === 'Enter') im.click(); }; return im;
    }
    const cover = m.kind === 'yt' ? h('img', { src: 'https://i.ytimg.com/vi/' + m.id + '/hqdefault.jpg', alt: '', loading: 'lazy' }) : h('video', { src: m.url + '#t=0.5', preload: 'metadata', muted: '', playsinline: '', 'aria-hidden': 'true' });
    return h('button', { class: 'pv-tile', type: 'button', 'aria-label': tx('d_play', 'Play video'), onclick: () => playVideo(m) }, cover, h('span', { class: 'pv-play', 'aria-hidden': 'true', text: '▶' }));
  };
  const draw = () => {
    box.replaceChildren(...rest.slice(0, shown).map(tile));
    const left = rest.length - shown;
    moreB.hidden = left <= 0; moreB.textContent = tx('g_more', 'Show more') + ' (' + left + ')';
    lessB.hidden = shown <= BASE; lessB.textContent = tx('g_less', 'Show less');
  };
  moreB.onclick = () => { shown = Math.min(rest.length, shown + 12); draw(); };
  lessB.onclick = () => { shown = Math.min(BASE, rest.length); draw(); (heroEl || moreB).scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  draw();
  const gallery = rest.length ? h('section', { class: 'pj-sec' }, h('h2', { text: tx(media.some((m) => m.kind !== 'photo') ? 'd_media' : 'd_shots', 'Screenshots') }), box, h('p', { class: 'pj-more' }, moreB, ' ', lessB)) : null;
  const meta = [P.completion_date && tx('d_completed', 'Completed') + ': ' + fmt(P.completion_date)].filter(Boolean);

  const shareBtn = h('button', { class: 'btn ghost', type: 'button', onclick: () => openShare({ url: shareUrl || location.href, title, text: short || title }) }, tx('d_share'));
  const live = link(tx('d_demo'), P.live_demo_url, 'btn primary'), repo = link(tx('d_repo'), P.github_url, 'btn');

  // Demo box: "Role | username | password" per line (public demo accounts only).
  const logins = str(P.demo_logins).split('\n').map((l) => l.split('|').map((x) => x.trim())).filter((c) => c.length >= 3 && c[1] && c[2]);
  const copy = (txt, btn) => async () => { try { await navigator.clipboard.writeText(txt); } catch { const i = h('input', { value: txt }); document.body.append(i); i.select(); try { document.execCommand('copy'); } catch {} i.remove(); } const old = btn.textContent; btn.textContent = tx('d_ok'); setTimeout(() => { btn.textContent = old; }, 1500); };
  const cp = (txt) => { const b = h('button', { class: 'btn sm ghost', type: 'button', 'aria-label': tx('d_copy') }, tx('d_copy')); b.onclick = copy(txt, b); return b; };
  const demoBox = (live || logins.length) ? h('section', { class: 'card demo-box' }, h('h2', { text: '▶ ' + tx('d_try') }),
    str(P.demo_note).trim() && h('p', { text: P.demo_note }),
    logins.length ? h('div', { class: 'tbl' }, h('table', {}, h('thead', {}, h('tr', {}, [tx('d_role'), tx('d_user'), tx('d_pass')].map((x) => h('th', { text: x })))),
      h('tbody', {}, logins.map(([role, user, pass]) => h('tr', {}, h('td', { text: role }), h('td', {}, h('code', { text: user }), ' ', cp(user)), h('td', {}, h('code', { text: pass }), ' ', cp(pass))))))) : null,
    logins.length && h('p', { class: 'muted', text: tx('d_public') }),
    live && h('p', {}, link(tx('d_demo') + ' ↗', P.live_demo_url, 'btn primary'))) : null;

  const i = ALL.findIndex((p) => p.id === P.id), prev = i > 0 ? ALL[i - 1] : null, next = i >= 0 && i < ALL.length - 1 ? ALL[i + 1] : null;
  const nav = (prev || next) ? h('nav', { class: 'pj-nav', 'aria-label': tx('d_more', 'More projects') },
    prev ? h('a', { href: 'project.html?id=' + encodeURIComponent(prev.id), rel: 'prev' }, h('small', { text: '← ' + tx('d_prev', 'Previous project') }), h('b', { text: loc(prev, 'title') })) : h('span'),
    next ? h('a', { class: 'nx', href: 'project.html?id=' + encodeURIComponent(next.id), rel: 'next' }, h('small', { text: tx('d_next', 'Next project') + ' →' }), h('b', { text: loc(next, 'title') })) : null) : null;
  const related = ALL.filter((p) => p.id !== P.id && P.category_id && p.category_id === P.category_id).slice(0, 3);
  const rel = related.length ? h('section', { class: 'pj-rel' }, h('h2', { text: tx('d_related', 'Related projects') }),
    h('div', { class: 'grid' }, related.map((p) => { const th = h('div', { class: 'thumb' }); if (p.thumbnail_url) th.style.backgroundImage = `url("${encodeURI(p.thumbnail_url)}")`;
      return h('a', { class: 'card', href: 'project.html?id=' + encodeURIComponent(p.id) }, th, h('h3', { text: loc(p, 'title') }), loc(p, 'short_description') && h('p', { class: 'muted', text: loc(p, 'short_description') })); }))) : null;

  $('#page').replaceChildren(...[
    P.category_name && h('p', { class: 'pj-cat', text: P.category_name }),
    h('h1', { text: title }),
    short && h('p', { class: 'pj-short', text: short }),
    h('div', { class: 'chips' }, (P.technologies || []).map((t) => h('span', { class: 'chip', text: t }))),
    meta.length ? h('div', { class: 'pj-meta' }, meta.map((m) => h('span', { text: m }))) : null,
    h('div', { class: 'cta' }, live, repo, shareBtn),
    demoBox,
    heroEl,
    sec(tx('d_overview'), loc(P, 'full_description')), sec(tx('d_problem'), loc(P, 'problem_statement')), sec(tx('d_objectives'), loc(P, 'objectives')), sec(tx('d_func'), loc(P, 'main_functionalities')), sec(tx('d_results'), loc(P, 'results')),
    gallery, nav, rel].filter(Boolean));

  if (heroEl) { heroEl.onclick = () => (photoList.length ? openLb(photoList, 0) : openLb([{ src: heroEl.src, alt: heroEl.alt }], 0)); }
}
// ---- video player (YouTube plays inside the page; video files too) ----
let pvd;
function playVideo(m) {
  if (!pvd) {
    pvd = h('dialog', { class: 'pv-dlg', 'aria-label': 'Video' }, h('button', { class: 'pv-x', type: 'button', 'aria-label': 'Close', text: '×' }), h('div', { class: 'pv-stage' }));
    document.body.append(pvd);
    pvd.querySelector('.pv-x').onclick = () => pvd.close();
    pvd.addEventListener('click', (e) => { if (e.target === pvd) pvd.close(); });
    pvd.addEventListener('close', () => pvd.querySelector('.pv-stage').replaceChildren());   // stops the video
  }
  pvd.querySelector('.pv-stage').replaceChildren(m.kind === 'yt'
    ? h('iframe', { src: 'https://www.youtube-nocookie.com/embed/' + m.id + '?autoplay=1&rel=0&playsinline=1', allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowfullscreen: '', title: 'Video' })
    : h('video', { src: m.url, controls: '', autoplay: '', playsinline: '' }));
  if (!pvd.open) pvd.showModal();
}
document.addEventListener('langchange', render);
load();
