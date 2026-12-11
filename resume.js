'use strict';
import { db, fs } from './fb.js';
const { collection, getDocs, getDoc, doc, query, where } = fs;
const $ = (s) => document.querySelector(s);
function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k === 'text') e.textContent = v; else if (v != null && v !== false) e.setAttribute(k, v); }
  kids.flat().forEach((c) => { if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); });
  return e;
}
const str = (v) => String(v || '');
const LABELS = {
  en: { back: '← Back to portfolio', print: 'Save as PDF / Print', summary: 'Summary', interests: 'Career interests', goals: 'Professional goals', experience: 'Experience', education: 'Education', skills: 'Skills', projects: 'Projects', certificates: 'Certificates', present: 'Present', tools: 'Tools', loading: 'Loading…', na: 'Resume is not available right now.' },
  om: { back: '← Gara portfoliyoo deebi\'i', print: 'PDF godhi / Maxxansi', summary: 'Cuunfaa', interests: 'Fedhii hojii', goals: 'Kaayyoo ogummaa', experience: 'Muuxannoo', education: 'Barnoota', skills: 'Dandeettii', projects: 'Pirojektoota', certificates: 'Ragaalee', present: 'Amma', tools: 'Meeshaalee', loading: 'Ni fe\'aa jira…', na: 'Ammaaf Resume hin argamu.' },
  am: { back: '← ወደ ፖርትፎሊዮ ተመለስ', print: 'እንደ PDF አስቀምጥ / አትም', summary: 'ማጠቃለያ', interests: 'የሙያ ፍላጎት', goals: 'የሙያ ግቦች', experience: 'ልምድ', education: 'ትምህርት', skills: 'ክህሎቶች', projects: 'ፕሮጀክቶች', certificates: 'ሰርተፊኬቶች', present: 'አሁን', tools: 'መሣሪያዎች', loading: 'በመጫን ላይ…', na: 'ሪዙሜው አሁን አይገኝም።' },
};
let lang = 'en'; try { const s = localStorage.getItem('lang'); if (LABELS[s]) lang = s; } catch {}
const L = (k) => LABELS[lang][k];
const LOCALE = { en: undefined, om: 'om', am: 'am' };
const fmt = (d) => { if (!d) return ''; const dt = new Date(d + 'T00:00:00'); try { return dt.toLocaleDateString(LOCALE[lang], { year: 'numeric', month: 'short' }); } catch { return dt.toLocaleDateString(undefined, { year: 'numeric', month: 'short' }); } };
const range = (a, b, cur) => [fmt(a), cur ? L('present') : fmt(b)].filter(Boolean).join(' – ');
const tr = (p, k) => p[k + '_' + lang] || p[k] || '';
const rows = async (c, s) => { try { return (await getDocs(query(collection(db, c), where('status', '==', s)))).docs.map((d) => ({ id: d.id, ...d.data() })); } catch { return []; } };
const section = (title, items) => items.length ? [h('h2', { text: title }), ...items] : [];

$('#print').onclick = () => window.print();
const sel = $('#rlang'); sel.value = lang;
sel.onchange = () => { lang = sel.value; try { localStorage.setItem('lang', lang); } catch {} render(); };
let DATA = null;
async function load() {
  let p;
  try { p = (await getDoc(doc(db, 'profile', 'main'))).data(); } catch {}
  if (!p) { DATA = { p: null }; render(); return; }
  const [edu, exp, skills, certs, projects] = await Promise.all([rows('education', 'published'), rows('experience', 'published'), rows('skills', 'active'), rows('certificates', 'published'), rows('projects', 'published')]);
  exp.sort((a, b) => (b.is_current | 0) - (a.is_current | 0) || str(b.start_date).localeCompare(str(a.start_date)));
  edu.sort((a, b) => str(b.start_date).localeCompare(str(a.start_date)));
  certs.sort((a, b) => str(b.issue_date).localeCompare(str(a.issue_date)));
  projects.sort((a, b) => (b.featured | 0) - (a.featured | 0) || str(b.completion_date).localeCompare(str(a.completion_date)));
  const groups = {}; skills.sort((a, b) => (a.display_order | 0) - (b.display_order | 0)).forEach((s) => (groups[s.category || 'Skills'] ||= []).push(s.skill_name));
  DATA = { p, edu, exp, certs, projects, groups };
  render();
}
load();
function render() {
  document.documentElement.lang = lang; sel.value = lang;
  $('#back').textContent = L('back'); $('#print').textContent = L('print');
  const { p, edu, exp, certs, projects, groups } = DATA || {};
  if (!DATA) { $('#page').replaceChildren(h('p', { class: 'msg', text: L('loading') })); return; }
  if (!p) { $('#page').replaceChildren(h('p', { class: 'msg', text: L('na') })); return; }
  document.title = tr(p, 'full_name') + ' - Resume';
  const contact = [p.email, p.phone, p.location, p.linkedin_url, p.github_url].filter(Boolean).map((t) => h('span', { text: String(t).replace(/^https?:\/\//, '') }));
  $('#page').replaceChildren(
    h('h1', { text: tr(p, 'full_name') }), tr(p, 'professional_title') && h('p', { class: 'sub', text: tr(p, 'professional_title').split('|').map((s) => s.trim()).filter(Boolean).join(' · ') }), h('div', { class: 'contact' }, contact),
    ...section(L('summary'), tr(p, 'biography') ? [h('p', { text: tr(p, 'biography') })] : []),
    ...section(L('interests'), tr(p, 'career_interests') ? [h('p', { text: tr(p, 'career_interests') })] : []),
    ...section(L('goals'), tr(p, 'professional_goals') ? [h('p', { text: tr(p, 'professional_goals') })] : []),
    ...section(L('experience'), exp.map((x) => h('div', { class: 'item' }, h('div', { class: 'row' }, h('b', { text: tr(x, 'job_title') }), h('span', { class: 'when', text: range(x.start_date, x.end_date, x.is_current) })),
      h('div', { class: 'org', text: tr(x, 'organization_name') }), tr(x, 'responsibilities') && h('p', { text: tr(x, 'responsibilities') }), tr(x, 'achievements') && h('p', { text: tr(x, 'achievements') })))),
    ...section(L('education'), edu.map((e) => h('div', { class: 'item' }, h('div', { class: 'row' }, h('b', { text: tr(e, 'degree') }), h('span', { class: 'when', text: range(e.start_date, e.end_date, e.academic_status === 'in_progress') })),
      h('div', { class: 'org', text: tr(e, 'institution_name') + (tr(e, 'department') ? ' · ' + tr(e, 'department') : '') }), tr(e, 'description') && h('p', { text: tr(e, 'description') })))),
    ...section(L('skills'), Object.entries(groups).map(([c, list]) => h('div', { class: 'cat' }, h('b', { text: c }), h('div', { class: 'chips' }, list.map((s) => h('span', { class: 'chip', text: s })))))),
    ...section(L('projects'), projects.slice(0, 6).map((x) => h('div', { class: 'item' }, h('div', { class: 'row' }, h('b', { text: tr(x, 'title') }), h('span', { class: 'when', text: fmt(x.completion_date) })),
      tr(x, 'short_description') && h('p', { text: tr(x, 'short_description') }), (x.technologies || []).length ? h('p', { text: L('tools') + ': ' + x.technologies.join(', ') }) : null))),
    ...section(L('certificates'), certs.map((c) => h('div', { class: 'item' }, h('div', { class: 'row' }, h('b', { text: c.certificate_name }), h('span', { class: 'when', text: fmt(c.issue_date) })), h('div', { class: 'org', text: c.issuing_organization }))))
  );
}
