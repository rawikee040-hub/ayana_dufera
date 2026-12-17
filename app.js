'use strict';
// API base: same-origin by default. Override by defining window.PORTFOLIO_API before this script.
import { db, fs } from './fb.js';
import * as cfg from './firebase-config.js';
import { tx } from './i18n.js';
import { countVisit } from './stats.js';
import { openShare } from './share.js';
import { initConsent, whenConsented } from './consent.js';
const { collection, getDocs, getDoc, doc, query, where, addDoc, serverTimestamp, setDoc, increment } = fs;
// Visitor statistics (Google Analytics via Firebase). View them in Firebase console > Analytics.
// Loaded only after the visitor accepts (see consent.js).
if (!new URLSearchParams(location.search).has('demo') && !['localhost', '127.0.0.1'].includes(location.hostname)) {
  whenConsented(() => {
    import('https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js').then(async (A) => {
      const an = await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-analytics.js');
      if (!(await an.isSupported())) return;
      const a = A.initializeApp({ ...cfg.firebaseConfig, measurementId: cfg.measurementId || 'G-BKVVE7DYWX' }, 'analytics');
      an.getAnalytics(a);
    }).catch(() => {});
  });
}
initConsent();
const DEMO = new URLSearchParams(location.search).has('demo');   // ?demo=1 previews the layout with sample data
const $ = (s) => document.querySelector(s);

function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'text') e.textContent = v;
    else if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v);
  }
  kids.flat().forEach((c) => { if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); });
  return e;
}
const safe = (u) => { if (u == null || !String(u).trim()) return null; try { const x = new URL(String(u).trim(), location.href); return ['http:', 'https:'].includes(x.protocol) ? x.href : null; } catch { return null; } };
const LANG = () => document.documentElement.lang;
// Translated field of a record: uses title_om / title_am ... when filled in Admin, otherwise the English text.
const loc = (o, k) => (o && (o[k + '_' + LANG()] || o[k])) || '';
const fmt = (d) => { if (!d) return ''; const dt = new Date(d + 'T00:00:00'), l = LANG(); try { return dt.toLocaleDateString(l === 'en' ? undefined : l, { year: 'numeric', month: 'short' }); } catch { return dt.toLocaleDateString(undefined, { year: 'numeric', month: 'short' }); } };
const range = (a, b, cur) => [fmt(a), cur ? tx('d_present') : fmt(b)].filter(Boolean).join(' – ');
const link = (label, url, cls) => { const u = safe(url); return u ? h('a', { href: u, target: '_blank', rel: 'noopener noreferrer', class: cls, text: label }) : null; };
const empty = (box, msg) => box.replaceChildren(h('p', { class: 'muted', text: msg }));

const demo = {
  '/profile': { full_name: 'Your Name', professional_title: 'Computer Science Student | Web Developer', tagline: 'I build secure, responsive web applications with PHP, MySQL and JavaScript.', biography: 'Sample biography text. Replace it from the Admin Dashboard.', career_interests: 'Full-stack web development', professional_goals: 'Grow into a software engineer.', current_status: 'Open to opportunities', location: 'Ethiopia', email: 'you@example.com', github_url: 'https://github.com/', linkedin_url: 'https://linkedin.com/', cv_available: false },
  '/settings': { site_name: 'Your Name', footer_text: 'Built with HTML, CSS, JavaScript, PHP and MySQL.' },
  '/skills': [['HTML5', 'Frontend Development', 90], ['CSS3', 'Frontend Development', 85], ['PHP', 'Backend Development', 80], ['MySQL', 'Database Management', 80], ['Git', 'Development Tools', 75]].map(([skill_name, category, proficiency_level]) => ({ skill_name, category, proficiency_level })),
  '/project-categories': [{ id: 1, category_name: 'Web Applications' }, { id: 2, category_name: 'Management Systems' }],
  '/projects': [{ id: 1, title: 'Sample Project', short_description: 'A short description of what this project does.', category_name: 'Web Applications', technologies: ['PHP', 'MySQL', 'JavaScript'] }, { id: 2, title: 'Another Project', short_description: 'Another example card.', category_name: 'Management Systems', technologies: ['PHP', 'MySQL'] }],
  '/projects/1': { id: 1, title: 'Sample Project', category_name: 'Web Applications', full_description: 'Longer description.', problem_statement: 'The problem it solves.', objectives: 'Its goals.', main_functionalities: 'Key features.', technologies: ['PHP', 'MySQL'], images: [] },
  '/education': [{ institution_name: 'Sample University', degree: 'BSc in Computer Science', department: 'Computer Science', start_date: '2022-09-01', academic_status: 'in_progress', description: 'Coursework in software engineering and databases.' }],
  '/certificates': [{ certificate_name: 'Sample Certificate', issuing_organization: 'Sample Academy', issue_date: '2025-06-01', description: 'Completed course.' }],
  '/experience': [{ organization_name: 'Sample Organization', job_title: 'Web Developer', employment_type: 'internship', start_date: '2025-01-01', is_current: true, responsibilities: 'Built and maintained web features.' }],
  '/services': [{ service_title: 'Website Development', description: 'Responsive, fast websites.', technologies: ['HTML', 'CSS', 'JS'] }, { service_title: 'Database Design', description: 'Clean relational schemas.', technologies: ['MySQL'] }],
  '/social-links': [{ platform_name: 'GitHub', profile_url: 'https://github.com/' }],
  '/posts': [{ id: 'p1', title: 'My first article', summary: 'A short summary.', content: 'Full text of the article.\n\nSecond paragraph.', published_date: '2026-01-01', tags: 'web, learning' }],
  '/testimonials': [{ author_name: 'Sample Client', author_role: 'Project Manager', quote: 'Great work, delivered on time and easy to work with.' }],
};

const PUB = { '/skills': ['skills', 'active'], '/education': ['education', 'published'], '/certificates': ['certificates', 'published'], '/experience': ['experience', 'published'],
  '/testimonials': ['testimonials', 'active'], '/faqs': ['faqs', 'active'], '/posts': ['posts', 'published'], '/services': ['services', 'active'], '/social-links': ['socialLinks', 'active'], '/gallery': ['gallery', 'active'], '/journey': ['journey', 'active'], '/learning': ['learning', 'active'], '/awards': ['awards', 'active'], '/project-categories': ['categories', null] };
const rows = async (c, status) => (await getDocs(status ? query(collection(db, c), where('status', '==', status)) : collection(db, c))).docs.map((d) => ({ id: d.id, ...d.data() }));
const str = (v) => String(v || '');
let projectCache = null;
async function get(path, params = {}) {
  if (DEMO) return demo[path.split('?')[0]];
  if (path === '/profile' || path === '/settings') {
    const s = await getDoc(doc(db, path.slice(1), 'main'));
    if (!s.exists()) throw new Error('Not found');
    const d = s.data(); if (path === '/profile') d.cv_available = !!d.cv_url; return d;
  }
  if (path.startsWith('/projects')) {
    projectCache ||= await rows('projects', 'published');
    if (path !== '/projects') return projectCache.find((p) => p.id === path.split('/')[2]);
    const q = str(params.q).toLowerCase();
    return projectCache.filter((p) => (!params.category || p.category_id === params.category) && (!q || [p.title, loc(p, 'title'), p.category_name, (p.technologies || []).join(' ')].join(' ').toLowerCase().includes(q)))
      .sort((a, b) => (b.featured | 0) - (a.featured | 0) || str(b.completion_date).localeCompare(str(a.completion_date)));
  }
  const [c, s] = PUB[path]; const r = await rows(c, s);
  if (path === '/services') r.forEach((x) => (x.technologies = x.technologies ? str(x.technologies).split(',').map((t) => t.trim()) : []));
  if (path === '/experience') r.sort((a, b) => (b.is_current | 0) - (a.is_current | 0) || str(b.start_date).localeCompare(str(a.start_date)));
  else if (path === '/certificates') r.sort((a, b) => str(b.issue_date).localeCompare(str(a.issue_date)));
  else if (path === '/posts') r.sort((a, b) => str(b.published_date).localeCompare(str(a.published_date)));
  else if (path === '/skills') r.sort((a, b) => str(a.category).localeCompare(str(b.category)) || (a.display_order | 0) - (b.display_order | 0));
  else if (path === '/project-categories') r.sort((a, b) => str(a.category_name).localeCompare(str(b.category_name)));
  else r.sort((a, b) => (a.display_order | 0) - (b.display_order | 0));
  return r;
}
const safeGet = (p, q) => get(p, q).catch(() => null);

// ---- theme & nav ----
const root = document.documentElement;
// Theme: saved choice > system setting > dark. Also keeps the phone's browser bar colour in sync.
const applyTheme = (t, save) => { root.dataset.theme = t; const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = t === 'light' ? '#f5f7fc' : '#0d1321'; $('#themeBtn').setAttribute('aria-pressed', t === 'dark'); if (save) { try { localStorage.setItem('theme', t); } catch {} } };
applyTheme(root.dataset.theme === 'light' ? 'light' : 'dark', false);
$('#themeBtn').onclick = () => applyTheme(root.dataset.theme === 'dark' ? 'light' : 'dark', true);
try { matchMedia('(prefers-color-scheme: light)').addEventListener('change', (e) => { if (!localStorage.getItem('theme')) applyTheme(e.matches ? 'light' : 'dark', false); }); } catch {}
$('#menuBtn').onclick = (e) => { const o = $('#links').classList.toggle('open'); e.currentTarget.setAttribute('aria-expanded', o); };
$('#links').addEventListener('click', () => { $('#links').classList.remove('open'); $('#menuBtn').setAttribute('aria-expanded', 'false'); });
$('#year').textContent = new Date().getFullYear();

// ---- renderers ----
// Typing animation for the title line. Use | to type several titles one after another, e.g. "Web Developer | Problem Solver".
function typeTitle(el, text) {
  const phrases = text.split('|').map((s) => s.trim()).filter(Boolean), run = (el._run = (el._run || 0) + 1);
  if (!phrases.length) { el.textContent = ''; return; }
  el.textContent = ''; el.setAttribute('aria-label', phrases.join(', ')); el.style.minHeight = '1.6em';
  const span = h('span', { 'aria-hidden': 'true' }), caret = h('span', { class: 'caret', 'aria-hidden': 'true' }); el.append(span, caret);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { span.textContent = phrases.join(' · '); caret.remove(); return; }
  let pi = 0, ci = 0, del = false;
  const step = () => {
    if (el._run !== run) return;
    const w = phrases[pi]; ci += del ? -1 : 1; span.textContent = w.slice(0, ci); let d = del ? 35 : 75;
    if (!del && ci === w.length) { if (phrases.length === 1) { setTimeout(() => caret.remove(), 2500); return; } d = 1700; del = true; }
    else if (del && ci === 0) { del = false; pi = (pi + 1) % phrases.length; d = 350; }
    setTimeout(step, d);
  };
  step();
}
let hireUrl = null, chatUrl = null;
// Latest public GitHub repos (no database needed). Hidden if there is no GitHub username or the request fails.
async function loadGithub(url) {
  const m = (url || '').match(/github\.com\/([A-Za-z0-9-]+)\/?$/); if (!m || DEMO) return;
  try {
    const key = 'gh:' + m[1]; let list; try { const c = JSON.parse(sessionStorage.getItem(key)); if (c) list = c; } catch {}
    if (!list) { const r = await fetch(`https://api.github.com/users/${m[1]}/repos?sort=updated&per_page=30`); if (!r.ok) return; list = await r.json(); try { sessionStorage.setItem(key, JSON.stringify(list)); } catch {} }
    const repos = list.filter((x) => !x.fork).slice(0, 6); if (!repos.length) return;
    $('#ghBox').replaceChildren(...repos.map((x) => h('a', { class: 'card', href: x.html_url, target: '_blank', rel: 'noopener noreferrer' },
      h('h3', { text: x.name }), x.description && h('p', { class: 'muted', text: x.description }),
      h('div', { class: 'chips' }, [x.language, x.stargazers_count ? '★ ' + x.stargazers_count : ''].filter(Boolean).map((t) => h('span', { class: 'chip', text: t }))))));
    $('#github').hidden = false;
  } catch {}
}
let profileData = null;
// Translated content: fill the "in Afaan Oromoo" / "in Amharic" fields (name, title, tagline, biography, career interests, goals) in Admin > Profile. Missing translations fall back to English.
const tr = (k) => { const l = document.documentElement.lang; return (profileData && profileData[k + '_' + l]) || (profileData && profileData[k]) || ''; };
const TXT_LABELS = {
  om: { career_interests: 'Fedhii hojii', professional_goals: 'Kaayyoo ogummaa', current_status: 'Haala yeroo ammaa', location: 'Iddoo' },
  am: { career_interests: 'የሙያ ፍላጎት', professional_goals: 'የሙያ ግቦች', current_status: 'አሁን ያለሁበት ሁኔታ', location: 'አድራሻ' },
};
function applyContentLang() {
  if (!profileData) return;
  const p = profileData, set = (id, k) => { const e = $(id); if (e) e.textContent = tr(k); };
  set('#hName', 'full_name'); set('#hTag', 'tagline'); set('#bioP', 'biography'); set('#careerP', 'career_interests'); set('#goalsP', 'professional_goals');
  const title = tr('professional_title'); typeTitle($('#hTitle'), title);
  document.title = tr('full_name') + (title ? ' | ' + title.split('|')[0].trim() : '');
  const L = TXT_LABELS[document.documentElement.lang] || {};
  document.querySelectorAll('[data-pk]').forEach((e) => { e.textContent = L[e.dataset.pk] || e.dataset.en; });
}
// ---- desktop menu: links that do not fit the bar move into a "More" drop-down (the phone menu is unchanged) ----
const navEl = $('#links'); let fitting = false, navObs;
const moreBox = h('div', { class: 'more', hidden: true }, h('button', { class: 'more-btn', type: 'button', 'aria-haspopup': 'true', 'aria-expanded': 'false' }), h('div', { class: 'more-menu', hidden: true }));
navEl.append(moreBox); [...navEl.querySelectorAll(':scope > a')].forEach((a, i) => { a.dataset.ord = i; });
const moreBtn = moreBox.querySelector('.more-btn'), moreMenu = moreBox.querySelector('.more-menu');
const closeMore = () => { moreMenu.hidden = true; moreBtn.setAttribute('aria-expanded', 'false'); };
moreBtn.onclick = () => { const open = moreMenu.hidden; moreMenu.hidden = !open; moreBtn.setAttribute('aria-expanded', String(open)); };
document.addEventListener('click', (e) => { if (!moreBox.contains(e.target)) closeMore(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMore(); });
moreMenu.addEventListener('click', closeMore);
function fitNav() {
  if (fitting) return; fitting = true;
  moreBtn.textContent = tx('n_more', 'More') + ' ▾';
  const links = [...navEl.querySelectorAll('a')].sort((a, b) => a.dataset.ord - b.dataset.ord);
  links.forEach((a) => navEl.insertBefore(a, moreBox)); moreMenu.replaceChildren(); moreBox.hidden = true; closeMore();
  if (!matchMedia('(max-width: 860px)').matches) {
    const movable = links.filter((a) => a.getAttribute('href') !== '#contact'); let i = movable.length - 1;
    while (navEl.scrollWidth > navEl.clientWidth + 1 && i >= 0) { moreBox.hidden = false; moreMenu.prepend(movable[i]); i--; }
    moreBox.hidden = !moreMenu.children.length;
  }
  moreBtn.classList.toggle('active', !!moreMenu.querySelector('[aria-current]'));
  fitting = false; if (navObs) navObs.takeRecords();
}
let fitT; const fitSoon = () => { clearTimeout(fitT); fitT = setTimeout(fitNav, 60); };
navObs = new MutationObserver(() => { if (!fitting) fitSoon(); }); navObs.observe(navEl, { childList: true, subtree: true });
window.addEventListener('resize', fitSoon); window.addEventListener('load', fitSoon); document.addEventListener('langchange', fitSoon);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitSoon);
fitSoon();

document.addEventListener('langchange', applyContentLang);
// Re-draw the translated lists when the visitor switches language.
document.addEventListener('langchange', () => { if (restArgs) renderRest(...restArgs); if (projectCache) loadProjects(); });
// Scroll-spy: highlight the menu link of the section being read.
(function spy() {
  if (!('IntersectionObserver' in window)) return;
  const links = [...document.querySelectorAll('#links a')], map = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));
  const io = new IntersectionObserver((en) => en.forEach((x) => { if (x.isIntersecting) { links.forEach((a) => a.removeAttribute('aria-current')); const a = map.get(x.target.id); if (a) a.setAttribute('aria-current', 'true'); } }), { rootMargin: '-40% 0px -55% 0px' });
  map.forEach((_, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
})();
function applyHire() { const u = hireUrl || chatUrl, b = $('#hireBtn'); if (u) { b.href = u; b.target = '_blank'; b.rel = 'noopener noreferrer'; } }
function renderStats(c) {
  const map = { st_projects: c.projects, st_skills: c.skills, st_certs: c.certs, st_exp: c.exp }; let any = false;
  Object.entries(map).forEach(([id, n]) => { const el = $('#' + id); if (n > 0) { any = true; el.hidden = false; el.querySelector('b').dataset.n = n; } });
  if (!any) return; const sec = $('#stats'); sec.hidden = false;
  const run = () => sec.querySelectorAll('b').forEach((b) => { const to = +b.dataset.n, t0 = performance.now(); const tick = (t) => { const k = Math.min(1, (t - t0) / 1200); b.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
  if ('IntersectionObserver' in window) { const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) { io.disconnect(); run(); } }); io.observe(sec); } else sec.querySelectorAll('b').forEach((b) => (b.textContent = b.dataset.n));
}
function renderProfile(p) {
  if (!p) { $('#hName').textContent = 'Welcome'; empty($('#aboutBox'), 'Profile information is not available right now.'); return; }
  $('#hName').textContent = p.full_name;
  typeTitle($('#hTitle'), p.professional_title || '');
  $('#hTag').textContent = p.tagline || '';
  profileData = p;
  if (p.open_to_work) { const o = $('#hOpen'); o.querySelector('span').textContent = p.availability_text || 'Open to work'; o.hidden = false; }
  hireUrl = safe(p.hire_url); applyHire();
  document.title = p.full_name + (p.professional_title ? ' | ' + p.professional_title : '');
  try { const ld = document.createElement('script'); ld.type = 'application/ld+json'; ld.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'Person', name: p.full_name, jobTitle: p.professional_title || undefined, description: p.tagline || undefined, url: location.origin + location.pathname, sameAs: [p.github_url, p.linkedin_url].filter((u) => safe(u)) }); document.head.append(ld); } catch {}
  if (p.cover_image_url) { const cv = $('#cover'); cv.style.setProperty('--cover', `url("${encodeURI(p.cover_image_url)}")`); cv.style.setProperty('--pos', p.cover_position ? 'center ' + p.cover_position : 'center 35%'); cv.classList.add('on'); adaptCoverText(p.cover_image_url); $('#home').classList.add('has-cover'); if (/banner/i.test(p.cover_style || '')) $('#home').classList.add('fb'); }
  const av = $('#avatar');
  if (p.profile_image_url) av.style.backgroundImage = `url("${encodeURI(p.profile_image_url)}")`; else av.textContent = p.full_name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  if (p.cv_available) { const b = $('#cvBtn'); b.href = p.cv_url; b.hidden = false;
    // Count CV downloads (shown in Admin > Overview). Fails silently.
    if (!DEMO) b.addEventListener('click', () => { try { setDoc(doc(db, 'stats', 'cv'), { cv_downloads: increment(1) }, { merge: true }).catch(() => {}); } catch {} }); }
  loadGithub(p.github_url);
  const soc = [link('GitHub', p.github_url), link('LinkedIn', p.linkedin_url)].filter(Boolean);
  $('#hSocial').replaceChildren(...soc);

  const about = [];
  if (p.biography) about.push(h('p', { id: 'bioP', text: p.biography }));
  [['Career interests', 'career_interests', 'careerP'], ['Professional goals', 'professional_goals', 'goalsP'], ['Current status', 'current_status'], ['Location', 'location']]
    .forEach(([t, k, id]) => { const v = p[k]; if (v) about.push(h('h3', { text: t, 'data-pk': k, 'data-en': t }), h('p', id ? { id, text: v } : { text: v })); });
  applyContentLang();
  renderIntro(p);
  about.length ? $('#aboutBox').replaceChildren(...about) : empty($('#aboutBox'), 'No information added yet.');

  const info = [];
  if (p.email) info.push(h('p', {}, 'Email: ', h('a', { href: 'mailto:' + p.email, text: p.email })));
  if (p.phone) info.push(h('p', { text: 'Phone: ' + p.phone }));
  if (p.location) info.push(h('p', { text: 'Location: ' + p.location }));
  $('#contactInfo').replaceChildren(h('p', { text: "Have a project or opportunity in mind? Send me a message and I'll get back to you." }), ...info);
}

function renderSettings(s, p) {
  const name = (s && s.site_name) || (p && p.full_name) || 'Portfolio';
  $('#brand').textContent = name; $('#fName').textContent = name; $('#fCopy').textContent = name;
  if (s && s.footer_text) $('#fText').textContent = s.footer_text;
  const setMeta = (sel, v) => { const e = document.querySelector(sel); if (e) e.content = v; };
  if (s && s.meta_description) setMeta('meta[name=description]', s.meta_description);
  let saved = null; try { saved = localStorage.getItem('theme'); } catch {}
  if (!saved && s && (s.default_theme === 'light' || s.default_theme === 'dark')) root.dataset.theme = s.default_theme;
}

function renderSkills(list) {
  const box = $('#skillsBox');
  if (!list || !list.length) return empty(box, 'No skills added yet.');
  const groups = {};
  list.forEach((s) => (groups[s.category] ||= []).push(s));
  box.replaceChildren(...Object.entries(groups).map(([cat, items]) => h('div', { class: 'card' }, h('h3', { text: cat }),
    items.map((s) => h('div', { class: 'skill-row' },
      h('span', {}, h('b', { text: s.skill_name }), h('span', { class: 'muted', text: s.proficiency_level + '%' })),
      h('div', { class: 'bar-track', role: 'progressbar', 'aria-label': s.skill_name, 'aria-valuenow': s.proficiency_level, 'aria-valuemin': 0, 'aria-valuemax': 100 },
        h('div', { class: 'bar-fill', style: `--w:${Math.min(100, +s.proficiency_level || 0)}%` }))))))) ;
}

function projectCard(p) {
  const thumb = h('div', { class: 'thumb' });
  if (p.thumbnail_url) thumb.style.backgroundImage = `url("${encodeURI(p.thumbnail_url)}")`;
  return h('a', { class: 'card', href: 'project.html?id=' + encodeURIComponent(p.id), 'aria-label': 'View details: ' + loc(p, 'title') },
    thumb, p.featured && h('span', { class: 'badge-feat', text: '★ ' + tx('d_featured') }), (p.live_demo_url || p.demo_logins) && h('span', { class: 'badge-demo', text: '▶ ' + tx('d_live') }), p.category_name && h('span', { class: 'muted', text: p.category_name }), h('h3', { text: loc(p, 'title') }),
    loc(p, 'short_description') && h('p', { class: 'muted', text: loc(p, 'short_description') }),
    h('div', { class: 'chips' }, (p.technologies || []).map((t) => h('span', { class: 'chip', text: t }))));
}
let projTimer;
async function loadProjects() {
  const box = $('#projectsBox');
  box.replaceChildren(h('p', { class: 'muted', text: 'Loading…' }));
  try {
    const list = await get('/projects', { q: $('#q').value.trim(), category: $('#cat').value, per_page: 50 });
    list && list.length ? box.replaceChildren(...list.map(projectCard)) : empty(box, 'No projects found.');
  } catch { empty(box, 'Projects could not be loaded. Please try again later.'); }
}
$('#q').addEventListener('input', () => { clearTimeout(projTimer); projTimer = setTimeout(loadProjects, 300); });
$('#cat').addEventListener('change', loadProjects);

const dlg = $('#dlg');
$('#dClose').onclick = () => dlg.close();
dlg.addEventListener('close', () => { const hs = location.hash; if (hs.startsWith('#project-')) history.replaceState(null, '', location.pathname + location.search + '#projects'); else if (hs.startsWith('#post-')) history.replaceState(null, '', location.pathname + location.search + '#blog'); });
dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
async function openProject(id) {
  const body = $('#dBody');
  body.replaceChildren(h('p', { class: 'muted', text: 'Loading…' }));
  history.replaceState(null, '', '#project-' + id);
  if (!dlg.open) dlg.showModal();
  const share = $('#dShare'); share.replaceChildren();
  try {
    const p = await get('/projects/' + id);
    if (!p) throw new Error('missing');
    share.replaceChildren(h('button', { class: 'btn ghost', type: 'button', onclick: async (e) => { const u = location.href; try { if (navigator.share) await navigator.share({ title: loc(p, 'title'), url: u }); else { await navigator.clipboard.writeText(u); e.target.textContent = 'Link copied ✓'; } } catch {} } }, tx('d_share')));
    const sec = (t, v) => v ? [h('h4', { text: t }), h('p', { text: v })] : [];
    body.replaceChildren(
      p.category_name && h('span', { class: 'muted', text: p.category_name }),
      h('h3', { id: 'dTitle', text: loc(p, 'title') }),
      h('div', { class: 'chips' }, (p.technologies || []).map((t) => h('span', { class: 'chip', text: t }))),
      sec(tx('d_overview'), loc(p, 'full_description') || loc(p, 'short_description')), sec(tx('d_problem'), loc(p, 'problem_statement')), sec(tx('d_objectives'), loc(p, 'objectives')), sec(tx('d_func'), loc(p, 'main_functionalities')),
      p.completion_date && h('p', { class: 'muted', text: tx('d_completed') + ': ' + fmt(p.completion_date) }),
      p.images && p.images.length ? h('div', { class: 'shots' }, p.images.map((i) => h('img', { src: i.url, alt: i.alt_text || loc(p, 'title') + ' screenshot', loading: 'lazy' }))) : null,
      h('div', { class: 'cta' }, link(tx('d_repo'), p.github_url, 'btn'), link(tx('d_demo'), p.live_demo_url, 'btn primary')));
    const imgs = [...body.querySelectorAll('.shots img')];
    imgs.forEach((im, i) => { im.tabIndex = 0; im.title = 'Tap to enlarge'; im.onclick = () => openLb(imgs.map((x) => ({ src: x.src, alt: x.alt })), i); im.onkeydown = (e) => { if (e.key === 'Enter') im.click(); }; });
  } catch { body.replaceChildren(h('p', { class: 'bad', text: 'Could not load this project.' })); }
}

// ---- image gallery (full-screen viewer with next / previous / swipe) ----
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

// ---- install as app ----
let installEv = null; const ib = $('#installBtn');
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEv = e; ib.hidden = false; });
ib.onclick = async () => { if (!installEv) return; installEv.prompt(); try { await installEv.userChoice; } catch {} installEv = null; ib.hidden = true; };
window.addEventListener('appinstalled', () => { ib.hidden = true; });
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  // Updates: the service worker always asks GitHub for the newest files. When a new version takes over, reload once so the new files are used right away.
  const hadSW = !!navigator.serviceWorker.controller; let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    const typing = document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    if (!hadSW || reloaded || typing || document.querySelector('dialog[open]')) return; reloaded = true; location.reload();
  });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => reg.update().catch(() => {})).catch(() => {});
}

const listSection = (box, items, msg, build) => items && items.length ? box.replaceChildren(...items.map(build)) : empty(box, msg);

let restArgs = null;
function renderRest(edu, certs, exp, svc, soc) {
  restArgs = [edu, certs, exp, svc, soc];
  listSection($('#eduBox'), edu, 'No education records yet.', (e) => h('div', { class: 'card' },
    h('h3', { text: loc(e, 'degree') }), h('p', { text: loc(e, 'institution_name') + (loc(e, 'department') ? ' · ' + loc(e, 'department') : '') }),
    h('p', { class: 'muted when', text: [range(e.start_date, e.end_date, e.academic_status === 'in_progress'), e.academic_status === 'in_progress' ? tx('d_inprog') : ''].filter(Boolean).join(' · ') }),
    loc(e, 'description') && h('p', { text: loc(e, 'description') })));
  listSection($('#certBox'), certs && certs.data ? certs.data : certs, 'No certificates published yet.', (c) => h('div', { class: 'card' },
    h('h3', { text: c.certificate_name }), h('p', { text: c.issuing_organization }), c.issue_date && h('p', { class: 'muted', text: fmt(c.issue_date) }),
    c.description && h('p', { class: 'muted', text: c.description }),
    h('div', { class: 'cta' }, link(tx('d_view'), c.file_url, 'btn'), link(tx('d_verify'), c.verification_url, 'btn ghost'))));
  listSection($('#expBox'), exp, 'No experience records yet.', (x) => h('div', { class: 'card' },
    h('h3', { text: loc(x, 'job_title') }), h('p', { text: loc(x, 'organization_name') + ' · ' + (x.employment_type ? tx('e_' + x.employment_type, String(x.employment_type).replace(/_/g, ' ')) : '') }),
    h('p', { class: 'muted when', text: range(x.start_date, x.end_date, x.is_current) }),
    loc(x, 'responsibilities') && h('p', { text: loc(x, 'responsibilities') }), loc(x, 'achievements') && h('p', { class: 'muted', text: loc(x, 'achievements') })));
  listSection($('#svcBox'), svc, 'No services listed yet.', (s) => h('div', { class: 'card pkg' },
    h('h3', { text: loc(s, 'service_title') }), s.package_price && h('p', { class: 'pkg-price', text: s.package_price }),
    loc(s, 'description') && h('p', { class: 'muted', text: loc(s, 'description') }),
    str(s.features).trim() && h('ul', { class: 'pkg-feat' }, str(s.features).split('\n').map((x) => x.trim()).filter(Boolean).map((x) => h('li', { text: x }))),
    s.delivery_time && h('p', { class: 'muted', text: tx('q_deliv') + ': ' + s.delivery_time }),
    h('div', { class: 'chips' }, (s.technologies || []).map((t) => h('span', { class: 'chip', text: t }))),
    h('button', { class: 'btn primary', type: 'button', onclick: () => openQuote(loc(s, 'service_title')) }, tx('q_btn'))));
  const chat = (soc || []).find((s) => /telegram|whatsapp/i.test(s.platform_name) && safe(s.profile_url));
  if (chat) { chatUrl = safe(chat.profile_url); applyHire(); }
  $('#fSocial').replaceChildren(...(soc || []).map((s) => link(s.platform_name, s.profile_url)).filter(Boolean));
}

// Picks light or dark hero text automatically, based on how bright the cover photo is.
function adaptCoverText(url) {
  const home = $('#home'), img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, 32, 32);
    const d = x.getImageData(0, 11, 32, 21).data; let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
    const photo = sum / (d.length / 4);
    const decide = () => {
      const m = (getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g) || [255, 255, 255]).map(Number);
      const bg = (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255, seen = photo * 0.72 + bg * 0.28;
      home.classList.toggle('tl', seen < 0.55); home.classList.toggle('td', seen >= 0.55);
    };
    decide(); $('#themeBtn').addEventListener('click', () => setTimeout(decide, 80));
  };
  img.src = url;
}
let postsCache = [];
function renderBlog(list) {
  const box = $('#blogBox'); postsCache = list || [];
  if (!postsCache.length) return box.closest('section').remove(), document.querySelector('a[href="#blog"]')?.remove();
  box.replaceChildren(...postsCache.map((p) => h('button', { class: 'card', type: 'button', onclick: () => openPost(p.id), 'aria-label': 'Read: ' + p.title },
    p.cover_url && h('img', { class: 'post-cover', src: p.cover_url, alt: '', loading: 'lazy' }),
    p.published_date && h('span', { class: 'muted', text: fmt(p.published_date) }), h('h3', { text: p.title }), p.summary && h('p', { class: 'muted', text: p.summary }),
    h('div', { class: 'chips' }, String(p.tags || '').split(',').map((t) => t.trim()).filter(Boolean).map((t) => h('span', { class: 'chip', text: t }))))));
}
function openPost(id) {
  const p = postsCache.find((x) => x.id === id); if (!p) return;
  const stat = new URL('p/post-' + id + '.html', location.href).href; let shareTo = null; fetch(stat, { method: 'HEAD' }).then((r) => { if (r.ok) shareTo = stat; }).catch(() => {});
  history.replaceState(null, '', '#post-' + id); if (!dlg.open) dlg.showModal();
  $('#dBody').replaceChildren(p.cover_url && h('img', { class: 'post-cover', src: p.cover_url, alt: p.title }), p.published_date && h('span', { class: 'muted', text: fmt(p.published_date) }), h('h3', { id: 'dTitle', text: p.title }),
    h('div', { class: 'chips' }, String(p.tags || '').split(',').map((t) => t.trim()).filter(Boolean).map((t) => h('span', { class: 'chip', text: t }))),
    ...String(p.content || p.summary || '').split(/\n{2,}/).map((para) => h('p', { text: para })));
  $('#dShare').replaceChildren(h('button', { class: 'btn ghost', type: 'button', onclick: async (e) => { const u = shareTo || location.href; try { if (navigator.share) await navigator.share({ title: p.title, url: u }); else { await navigator.clipboard.writeText(u); e.target.textContent = 'Link copied ✓'; } } catch {} } }, 'Share this article'));
}

let testiList = null;
document.addEventListener('langchange', () => { if (testiList) renderTestimonials(testiList); });
function renderTestimonials(list) {
  const box = $('#testiBox');
  testiList = list || [];
  if (!testiList.length) return box.replaceChildren(h('p', { class: 'muted', text: tx('t_none') }));
  box.replaceChildren(...testiList.map((t) => {
    const av = h('div', { class: 'q-av', 'aria-hidden': 'true' });
    if (t.photo_url) av.style.backgroundImage = `url("${encodeURI(t.photo_url)}")`; else av.textContent = str(t.author_name).split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
    return h('figure', { class: 'card quote' }, h('blockquote', { text: '“' + (loc(t, 'quote') || t.quote) + '”' }),
      h('figcaption', { class: 'q-cap' }, av, h('div', {}, h('b', { text: t.author_name }), t.author_role && h('div', { class: 'muted', text: t.author_role }),
        link((t.source_label || '').trim() || tx('t_view'), t.source_url, 'q-link'))));
  }));
}

const topBtn = $('#toTop');
topBtn.onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });
window.addEventListener('scroll', () => { topBtn.hidden = window.scrollY < 700; }, { passive: true });

// ---- gallery (photos + short videos) ----
// Photo: uploaded in Admin (stored in the database) or a file/address. Video: YouTube link (plays inside the site), a video file in your repo, or any other link (opens in a new tab).
const YT = /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})/;
function galMedia(it) {
  const v = it.video_url ? safe(it.video_url) : null, p = it.photo_url || (it.photo_path ? safe(it.photo_path) : '') || '';
  if (it.media_type === 'video' && v) {
    const m = v.match(YT);
    if (m) return { kind: 'yt', id: m[1], src: v, thumb: p || `https://i.ytimg.com/vi/${m[1]}/hqdefault.jpg` };
    if (/\.(mp4|webm|mov|m4v)([?#]|$)/i.test(v)) return { kind: 'file', src: v, thumb: p };
    return { kind: 'ext', src: v, thumb: p };
  }
  return p ? { kind: 'photo', src: p, thumb: p } : null;
}
let galItems = [], galCur = [], galFilter = 'all', galShown = 1, gvI = 0;   // starts with ONE item; "Show more" reveals the rest
const gv = $('#gv'), gvStage = $('#gvStage');
function renderGallery(list) {
  galItems = (list || []).map((it) => ({ it, m: galMedia(it) })).filter((x) => x.m)
    .sort((a, b) => (a.it.display_order | 0) - (b.it.display_order | 0) || (b.it.created_at | 0) - (a.it.created_at | 0));
  if (!galItems.length) { $('#gallery').remove(); document.querySelector('a[href="#gallery"]')?.remove(); return; }
  drawGallery();
}
function drawGallery() {
  if (!$('#gallery')) return;
  const hasP = galItems.some((x) => x.m.kind === 'photo'), hasV = galItems.some((x) => x.m.kind !== 'photo'), tabs = $('#gTabs');
  tabs.replaceChildren();
  if (hasP && hasV) [['all', 'g_all'], ['photo', 'g_photos'], ['video', 'g_videos']].forEach(([k, t]) => tabs.append(h('button', { class: 'chip-btn' + (galFilter === k ? ' on' : ''), type: 'button', 'aria-pressed': String(galFilter === k), onclick: () => { galFilter = k; galShown = 12; drawGallery(); } }, tx(t))));
  else galFilter = 'all';
  galCur = galItems.filter((x) => galFilter === 'all' || (galFilter === 'photo') === (x.m.kind === 'photo'));
  const box = $('#galBox'); box.replaceChildren(...galCur.slice(0, galShown).map(galTile));
  box.classList.toggle('one', galShown === 1 && galCur.length > 1);
  const left = Math.max(0, galCur.length - galShown), more = $('#galMore'); more.hidden = left <= 0; more.textContent = tx('g_more') + ' (' + left + ')';
  $('#galLess').hidden = galShown <= 1 || galCur.length <= 1;
}
function galTile(x) {
  const { it, m } = x, title = loc(it, 'title');
  const media = m.thumb ? h('img', { src: m.thumb, alt: title || loc(it, 'caption') || '', loading: 'lazy', decoding: 'async' })
    : m.kind === 'file' ? h('video', { src: m.src + '#t=0.5', preload: 'metadata', muted: '', playsinline: '', 'aria-hidden': 'true' }) : h('span', { class: 'g-ph' });
  const kids = [media, m.kind !== 'photo' && h('span', { class: 'g-play', 'aria-hidden': 'true', text: '▶' }), title && h('span', { class: 'g-cap', text: title })];
  if (m.kind === 'ext') return h('a', { class: 'g-tile', href: m.src, target: '_blank', rel: 'noopener noreferrer', 'aria-label': title || tx('g_videos') }, kids);
  return h('button', { class: 'g-tile', type: 'button', 'aria-label': title || tx('n_gallery'), onclick: () => openGv(galCur.indexOf(x)) }, kids);
}
$('#galMore').onclick = () => { galShown = galShown < 12 ? 12 : galShown + 12; drawGallery(); };
$('#galLess').onclick = () => { galShown = 1; drawGallery(); $('#gallery').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
document.addEventListener('langchange', () => { if (galItems.length) drawGallery(); });
function showGv(i) {
  if (!galCur.length) return;
  gvI = (i + galCur.length) % galCur.length;
  const { it, m } = galCur[gvI], t = loc(it, 'title'), c = loc(it, 'caption'); let el;
  if (m.kind === 'photo') el = h('img', { src: m.src, alt: t || '' });
  else if (m.kind === 'yt') el = h('iframe', { src: `https://www.youtube-nocookie.com/embed/${m.id}?autoplay=1&rel=0&playsinline=1`, allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowfullscreen: '', title: t || 'Video' });
  else el = h('video', { src: m.src, controls: '', autoplay: '', playsinline: '', poster: m.thumb || null });
  gvStage.replaceChildren(el, (t || c) ? h('div', { class: 'gv-cap' }, t && h('b', { text: t }), c && h('p', { text: c })) : null);
  gv.querySelector('.lb-c').textContent = galCur.length > 1 ? (gvI + 1) + ' / ' + galCur.length : '';
  gv.classList.toggle('single', galCur.length < 2);
}
function openGv(i) { showGv(i); if (!gv.open) gv.showModal(); }
gv.querySelector('.lb-x').onclick = () => gv.close();
gv.querySelector('.lb-p').onclick = () => showGv(gvI - 1);
gv.querySelector('.lb-n').onclick = () => showGv(gvI + 1);
gv.addEventListener('close', () => gvStage.replaceChildren());          // stops any playing video
gv.addEventListener('click', (e) => { if (e.target === gv) gv.close(); });
gv.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') showGv(gvI - 1); else if (e.key === 'ArrowRight') showGv(gvI + 1); });
let gvX = 0;
gv.addEventListener('touchstart', (e) => { gvX = e.changedTouches[0].clientX; }, { passive: true });
gv.addEventListener('touchend', (e) => { if (/^(VIDEO|IFRAME)$/.test(e.target.tagName)) return; const dx = e.changedTouches[0].clientX - gvX; if (Math.abs(dx) > 50 && galCur.length > 1) showGv(gvI + (dx < 0 ? 1 : -1)); }, { passive: true });

$('#shareBtn').onclick = () => openShare({ url: location.origin + location.pathname, title: document.title, text: (document.querySelector('#hTag')?.textContent || '').trim() || document.title });

// ---- intro video (30-60 sec), journey timeline, currently learning, awards ----
function renderIntro(p) {
  const box = $('#introVideo'), v = p.intro_video_url ? safe(p.intro_video_url) : null;
  if (!v) { box.hidden = true; return; }
  const yt = v.match(YT), file = /\.(mp4|webm|mov|m4v)([?#]|$)/i.test(v), poster = p.intro_video_poster_url || (yt ? `https://i.ytimg.com/vi/${yt[1]}/hqdefault.jpg` : '');
  const bg = poster ? h('img', { src: poster, alt: '', loading: 'lazy' }) : file ? h('video', { src: v + '#t=0.5', preload: 'metadata', muted: '', playsinline: '', 'aria-hidden': 'true' }) : h('span', { class: 'g-ph' });
  const kids = [bg, h('span', { class: 'intro-ico', 'aria-hidden': 'true', text: '▶' })];
  const start = () => box.querySelector('.intro-stage').replaceChildren(yt
    ? h('iframe', { src: `https://www.youtube-nocookie.com/embed/${yt[1]}?autoplay=1&rel=0&playsinline=1`, allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowfullscreen: '', title: tx('i_watch') })
    : h('video', { src: v, controls: '', autoplay: '', playsinline: '', poster: poster || null }));
  const play = (yt || file) ? h('button', { class: 'intro-play', type: 'button', 'aria-label': tx('i_watch'), onclick: start }, kids)
    : h('a', { class: 'intro-play', href: v, target: '_blank', rel: 'noopener noreferrer', 'aria-label': tx('i_watch') }, kids);   // other sites (Facebook, TikTok...) open in a new tab
  box.replaceChildren(h('div', { class: 'intro-stage' }, play), h('p', { class: 'muted intro-cap', text: tx('i_watch') })); box.hidden = false;
}
let extras = null;
function renderExtras() {
  if (!extras) return;
  const gone = (id) => { document.getElementById(id)?.remove(); document.querySelector('a[href="#' + id + '"]')?.remove(); };
  const fill = (id, boxId, list, build) => { if (!list || !list.length) return gone(id); const box = document.getElementById(boxId); if (box) box.replaceChildren(...list.map(build)); };
  fill('journey', 'journeyBox', extras.journey, (x) => h('div', { class: 'card' },
    str(x.when) && h('p', { class: 'muted when', text: x.when }), h('h3', { text: (x.icon ? x.icon + ' ' : '') + (loc(x, 'title') || x.title) }), loc(x, 'description') && h('p', { text: loc(x, 'description') })));
  fill('learning', 'learnBox', extras.learning, (x) => {
    const pr = parseFloat(x.progress), has = Number.isFinite(pr) && str(x.progress) !== '', pct = Math.max(0, Math.min(100, pr));
    return h('div', { class: 'card' }, h('h3', {}, loc(x, 'topic') || x.topic, has && h('span', { class: 'l-pct', text: Math.round(pct) + '%' })),
      loc(x, 'note') && h('p', { class: 'muted', text: loc(x, 'note') }),
      has && h('div', { class: 'bar-track', role: 'progressbar', 'aria-label': loc(x, 'topic') || x.topic, 'aria-valuenow': Math.round(pct), 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('div', { class: 'bar-fill', style: `--w:${pct}%` })),
      link(tx('d_view') + ' ↗', x.link_url, 'btn ghost'));
  });
  fill('awards', 'awardBox', extras.awards, (x) => {
    const ttl = loc(x, 'title') || x.title, img = x.image_url ? h('img', { class: 'aw-img', src: x.image_url, alt: ttl, loading: 'lazy', tabindex: '0', onclick: () => openLb([{ src: x.image_url, alt: ttl }], 0), onkeydown: (e) => { if (e.key === 'Enter') e.target.click(); } }) : null;
    return h('div', { class: 'card' }, img, h('h3', { text: '🏆 ' + ttl }), (x.issuer || x.year) && h('p', { class: 'muted', text: [x.issuer, x.year].filter(Boolean).join(' · ') }),
      loc(x, 'description') && h('p', { text: loc(x, 'description') }), link(tx('d_view') + ' ↗', x.link_url, 'btn ghost'));
  });
}
document.addEventListener('langchange', () => { renderExtras(); const c = document.querySelector('.intro-cap'); if (c) c.textContent = tx('i_watch'); });

// ---- contact form ----
const form = $('#form');
// Spam protection: (1) hidden honeypot field, (2) bots that submit in under 3 seconds, (3) per-browser limits: 1 message per minute, 3 per hour, no repeats.
const formOpened = Date.now(), MSG_LOG = 'msgLog';
const readLog = () => { try { return (JSON.parse(localStorage.getItem(MSG_LOG)) || []).filter((x) => Date.now() - x.t < 3600000); } catch { return []; } };
const writeLog = (l) => { try { localStorage.setItem(MSG_LOG, JSON.stringify(l)); } catch {} };
const sig = (d) => (d.email + '|' + d.subject + '|' + d.message).toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 300);
function throttled(d) {
  const log = readLog(), last = log[log.length - 1];
  if (last && Date.now() - last.t < 60000) return 'Please wait a minute before sending another message.';
  if (log.length >= 3) return 'You have sent several messages already. Please try again later, or contact me by email.';
  if (log.some((x) => x.s === sig(d))) return 'This message was already sent. Thank you!';
  return '';
}
// Shared by the contact form and the quote form: saves the message (shown in Admin > Messages) and sends the optional email / Telegram alerts.
async function deliver(data) {
    const wait = throttled(data); if (wait) throw new Error(wait);
    try { await addDoc(collection(db, 'messages'), { name: data.name.trim(), email: data.email.trim(), subject: data.subject.trim(), message: data.message.trim(), is_read: false, created_at: serverTimestamp() }); }
    catch { throw new Error('Could not send your message. Please try again later.'); }
    if (cfg.notifyEmail) fetch('https://formsubmit.co/ajax/' + encodeURIComponent(cfg.notifyEmail), { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ _subject: 'New portfolio message: ' + data.subject.trim(), name: data.name.trim(), email: data.email.trim(), message: data.message.trim() }) }).catch(() => {});
    if (cfg.telegramUrl) fetch(cfg.telegramUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: data.name.trim(), email: data.email.trim(), subject: data.subject.trim(), message: data.message.trim() }), keepalive: true }).catch(() => {});
    writeLog([...readLog(), { t: Date.now(), s: sig(data) }]);
}
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const msg = $('#formMsg'); msg.className = ''; msg.textContent = '';
  form.querySelectorAll('.err').forEach((x) => (x.textContent = ''));
  const data = Object.fromEntries(new FormData(form));
  const errs = {};
  if ((data.name || '').trim().length < 2) errs.name = 'Please enter your name.';
  if (!/^\S+@\S+\.\S+$/.test(data.email || '')) errs.email = 'Enter a valid email address.';
  if ((data.subject || '').trim().length < 3) errs.subject = 'Please enter a subject.';
  if ((data.message || '').trim().length < 10) errs.message = 'Message must be at least 10 characters.';
  const show = (er) => Object.entries(er).forEach(([k, v]) => { const el = form.querySelector(`[data-for="${k}"]`); if (el) el.textContent = v; });
  if (Object.keys(errs).length) return show(errs);
  const btn = $('#sendBtn'); btn.disabled = true; btn.textContent = 'Sending…';
  try {
    if (DEMO) throw new Error('Demo mode: messages are not sent.');
    // Bots: filled the hidden field or submitted instantly. Pretend it worked so they do not retry, but send nothing.
    if (data.website || Date.now() - formOpened < 3000) { form.reset(); msg.className = 'ok'; msg.textContent = 'Message sent. Thank you!'; return; }
    await deliver(data);
    form.reset(); msg.className = 'ok'; msg.textContent = 'Message sent. Thank you!';
  } catch (err) { msg.className = 'bad'; msg.textContent = err.message; }
  finally { btn.disabled = false; btn.textContent = 'Send Message'; }
});

// ---- quote request (opened from a service card) ----
const qdlg = $('#qdlg'), qform = $('#qform'); let qOpened = 0;
function openQuote(service) {
  qform.reset(); qform.dataset.service = service; $('#qService').textContent = tx('q_service') + ': ' + service; $('#qMsg').textContent = ''; $('#qMsg').className = '';
  qform.querySelectorAll('.err').forEach((x) => (x.textContent = '')); qOpened = Date.now(); qdlg.showModal();
}
$('#qClose').onclick = () => qdlg.close();
qdlg.addEventListener('click', (e) => { if (e.target === qdlg) qdlg.close(); });
qform.addEventListener('submit', async (e) => {
  e.preventDefault();
  const m = $('#qMsg'), d = Object.fromEntries(new FormData(qform)), service = qform.dataset.service || '';
  m.className = ''; m.textContent = ''; const er = {};
  if ((d.name || '').trim().length < 2) er.name = tx('q_e_name', 'Please enter your name.');
  if (!/^\S+@\S+\.\S+$/.test(d.email || '')) er.email = tx('q_e_email', 'Enter a valid email address.');
  if (!d.business) er.business = tx('q_e_biz', 'Please choose a business type.');
  qform.querySelectorAll('.err').forEach((x) => (x.textContent = er[x.dataset.for] || ''));
  if (Object.keys(er).length) return;
  const btn = $('#qSend'); btn.disabled = true;
  try {
    if (DEMO) throw new Error('Demo mode: requests are not sent.');
    if (d.website || Date.now() - qOpened < 3000) { m.className = 'ok'; m.textContent = tx('q_sent'); return; }
    const lines = ['Service: ' + service, 'Business type: ' + d.business, 'Budget: ' + (d.budget || '').trim().slice(0, 100), 'Deadline: ' + (d.deadline || ''), '', (d.details || '').trim().slice(0, 1500)];
    await deliver({ name: d.name.trim(), email: d.email.trim(), subject: ('Quote request: ' + service).slice(0, 150), message: lines.join('\n').trim() });
    m.className = 'ok'; m.textContent = tx('q_sent'); setTimeout(() => { if (qdlg.open) qdlg.close(); }, 2200);
  } catch (err) { m.className = 'bad'; m.textContent = err.message; }
  finally { btn.disabled = false; }
});

// ---- FAQ (questions and answers; each opens and closes) ----
let faqList = [];
document.addEventListener('langchange', () => { if (faqList.length) renderFaq(faqList); });
function renderFaq(list) {
  const sec = $('#faq'), box = $('#faqBox'); if (!sec) return;
  faqList = Array.isArray(list) ? list : [];
  if (!faqList.length) { sec.remove(); document.querySelector('a[href="#faq"]')?.remove(); return; }
  box.replaceChildren(...faqList.map((f) => h('details', { class: 'faq-item' }, h('summary', { text: loc(f, 'question') || f.question }), h('p', { text: loc(f, 'answer') || f.answer }))));
  let ld = document.getElementById('faqld'); if (!ld) { ld = document.createElement('script'); ld.type = 'application/ld+json'; ld.id = 'faqld'; document.head.append(ld); }
  ld.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqList.map((f) => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } })) });
}

// ---- site-wide search (projects, articles, skills, certificates, services, education, experience, FAQ) ----
let SRC = {};
const sdlg = $('#sdlg'), sIn = $('#sIn'), sRes = $('#sRes'), sHint = $('#sHint');
const asArr = (v) => (Array.isArray(v) ? v : v && Array.isArray(v.data) ? v.data : []);
const titleOf = (o) => loc(o, 'title') || o.title || o.skill_name || o.certificate_name || loc(o, 'service_title') || o.degree || o.job_title || loc(o, 'question') || o.question || o.name || '';
const blobOf = (o) => Object.entries(o).filter(([k]) => !/(_url|^id$|created_at|updated_at)$/.test(k)).map(([, v]) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string').join(' ') : typeof v === 'string' && !v.startsWith('data:') && !/^https?:\/\//.test(v) ? v : '')).join(' ');
function searchItems() {
  const out = [], add = (type, sec, list, go) => asArr(list).forEach((o) => { const title = String(titleOf(o)); if (title) out.push({ type, sec, o, go, title, blob: (title + ' ' + blobOf(o)).toLowerCase() }); });
  add('project', 'projects', projectCache, (o) => { location.href = 'project.html?id=' + encodeURIComponent(o.id); });
  add('article', 'blog', SRC.posts, (o) => openPost(o.id));
  add('skill', 'skills', SRC.skills); add('cert', 'certificates', SRC.certs); add('service', 'services', SRC.svc);
  add('edu', 'education', SRC.edu); add('exp', 'experience', SRC.exp); add('faq', 'faq', SRC.faqs);
  return out;
}
function runSearch() {
  const q = sIn.value.trim().toLowerCase(); sRes.replaceChildren();
  if (q.length < 2) { sHint.textContent = tx('s_hint'); return; }
  const words = q.split(/\s+/);
  const hits = searchItems().filter((it) => words.every((w) => it.blob.includes(w)))
    .map((it) => ({ it, score: it.title.toLowerCase().includes(q) ? 0 : words.some((w) => it.title.toLowerCase().includes(w)) ? 1 : 2 }))
    .sort((a, b) => a.score - b.score).slice(0, 30);
  sHint.textContent = hits.length ? '' : tx('s_none');
  sRes.replaceChildren(...hits.map(({ it }) => {
    const o = it.o, snip = String(loc(o, 'short_description') || o.short_description || o.description || o.summary || loc(o, 'answer') || o.answer || o.issuing_organization || o.institution_name || o.organization_name || '').slice(0, 110);
    return h('li', {}, h('button', { class: 's-item', type: 'button', onclick: () => { sdlg.close(); if (it.go) it.go(o); else document.getElementById(it.sec)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } },
      h('span', { class: 's-type', text: tx('type_' + it.type) }), h('b', { text: it.title }), snip && h('small', { text: snip })));
  }));
}
let sT; sIn.addEventListener('input', () => { clearTimeout(sT); sT = setTimeout(runSearch, 120); });
$('#searchBtn').onclick = () => { sIn.value = ''; sRes.replaceChildren(); sHint.textContent = tx('s_hint'); sdlg.showModal(); sIn.focus(); };
$('#sClose').onclick = () => sdlg.close();
sdlg.addEventListener('click', (e) => { if (e.target === sdlg) sdlg.close(); });

// ---- leave a testimonial (saved as "pending"; only shown after you approve it in the dashboard) ----
const tdlg = $('#tdlg'), tform = $('#tform'); let tOpened = 0;
$('#tLeave').onclick = () => { tform.reset(); $('#tMsg').textContent = ''; $('#tMsg').className = ''; tform.querySelectorAll('.err').forEach((x) => (x.textContent = '')); tOpened = Date.now(); tdlg.showModal(); };
$('#tClose').onclick = () => tdlg.close();
tdlg.addEventListener('click', (e) => { if (e.target === tdlg) tdlg.close(); });
tform.addEventListener('submit', async (e) => {
  e.preventDefault();
  const m = $('#tMsg'), d = Object.fromEntries(new FormData(tform)), er = {}; m.className = ''; m.textContent = '';
  if ((d.name || '').trim().length < 2) er.name = tx('q_e_name', 'Please enter your name.');
  if ((d.quote || '').trim().length < 15) er.quote = tx('t_e_quote');
  tform.querySelectorAll('.err').forEach((x) => (x.textContent = er[x.dataset.for] || ''));
  if (Object.keys(er).length) return;
  const btn = $('#tSend'); btn.disabled = true;
  try {
    if (DEMO) throw new Error('Demo mode: testimonials are not sent.');
    if (d.website || Date.now() - tOpened < 3000) { m.className = 'ok'; m.textContent = tx('t_sent'); return; }   // bots: pretend it worked
    let log = []; try { log = (JSON.parse(localStorage.getItem('testiLog')) || []).filter((x) => Date.now() - x < 3600000); } catch {}
    if (log.length >= 1) throw new Error(tx('t_wait'));
    await addDoc(collection(db, 'testimonials'), { author_name: d.name.trim(), author_role: (d.role || '').trim(), quote: d.quote.trim(), status: 'pending', created_at: serverTimestamp() });
    try { localStorage.setItem('testiLog', JSON.stringify([...log, Date.now()])); } catch {}
    if (cfg.notifyEmail) fetch('https://formsubmit.co/ajax/' + encodeURIComponent(cfg.notifyEmail), { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ _subject: 'New testimonial waiting for your approval', name: d.name.trim(), role: (d.role || '').trim(), testimonial: d.quote.trim() }) }).catch(() => {});
    m.className = 'ok'; m.textContent = tx('t_sent'); tform.reset(); setTimeout(() => { if (tdlg.open) tdlg.close(); }, 2800);
  } catch (err) { m.className = 'bad'; m.textContent = err.message; }
  finally { btn.disabled = false; }
});

// ---- init ----
(async function init() {
  countVisit();
  const [profile, settings, skills, cats, edu, certs, exp, svc, soc, testi, posts, faqs] = await Promise.all(
    ['/profile', '/settings', '/skills', '/project-categories', '/education', '/certificates', '/experience', '/services', '/social-links', '/testimonials', '/posts', '/faqs'].map((p) => safeGet(p)));
  renderProfile(profile); renderSettings(settings, profile); renderSkills(skills);
  (cats || []).forEach((c) => $('#cat').append(h('option', { value: c.id, text: c.category_name })));
  renderRest(edu, certs, exp, svc, soc); renderTestimonials(testi); renderFaq(faqs); renderBlog(posts); safeGet('/gallery').then(renderGallery);
  Promise.all(['/journey', '/learning', '/awards'].map((p) => safeGet(p))).then(([j, l, a]) => { extras = { journey: j, learning: l, awards: a }; renderExtras(); });
  await loadProjects();
  SRC = { posts, skills, certs, svc, edu, exp, faqs };
  renderStats({ projects: projectCache ? projectCache.length : 0, skills: (skills || []).length, certs: ((certs && certs.data) || certs || []).length, exp: (exp || []).length });
  const openFromHash = () => { const m = location.hash.match(/^#project-(.+)$/), n = location.hash.match(/^#post-(.+)$/); if (m) location.replace('project.html?id=' + encodeURIComponent(decodeURIComponent(m[1]))); else if (n) openPost(decodeURIComponent(n[1])); };
  openFromHash(); window.addEventListener('hashchange', openFromHash);
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => en.forEach((x) => { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }), { threshold: 0.08 });
    document.querySelectorAll('section.wrap').forEach((s) => { s.classList.add('reveal'); io.observe(s); });
  }
})();

// Keep anchor links from hiding under the sticky menu bar (its height changes when a long name wraps the buttons to a second row).
(() => { const nav = document.querySelector('.nav'); if (!nav || !('ResizeObserver' in window)) return; new ResizeObserver(() => document.documentElement.style.setProperty('--navh', (nav.offsetHeight + 12) + 'px')).observe(nav); })();
