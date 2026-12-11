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
const fmt = (d) => d ? new Date(d + 'T00:00:00').toLocaleDateString(undefined, { year: 'numeric', month: 'short' }) : '';
const range = (a, b, cur) => [fmt(a), cur ? 'Present' : fmt(b)].filter(Boolean).join(' – ');
const rows = async (c, s) => { try { return (await getDocs(query(collection(db, c), where('status', '==', s)))).docs.map((d) => ({ id: d.id, ...d.data() })); } catch { return []; } };
const section = (title, items) => items.length ? [h('h2', { text: title }), ...items] : [];

$('#print').onclick = () => window.print();
(async () => {
  let p;
  try { p = (await getDoc(doc(db, 'profile', 'main'))).data(); } catch {}
  if (!p) { $('#page').replaceChildren(h('p', { class: 'msg', text: 'Resume is not available right now.' })); return; }
  const [edu, exp, skills, certs, projects] = await Promise.all([rows('education', 'published'), rows('experience', 'published'), rows('skills', 'active'), rows('certificates', 'published'), rows('projects', 'published')]);
  document.title = p.full_name + ' - Resume';
  exp.sort((a, b) => (b.is_current | 0) - (a.is_current | 0) || str(b.start_date).localeCompare(str(a.start_date)));
  edu.sort((a, b) => str(b.start_date).localeCompare(str(a.start_date)));
  certs.sort((a, b) => str(b.issue_date).localeCompare(str(a.issue_date)));
  projects.sort((a, b) => (b.featured | 0) - (a.featured | 0) || str(b.completion_date).localeCompare(str(a.completion_date)));
  const groups = {}; skills.sort((a, b) => (a.display_order | 0) - (b.display_order | 0)).forEach((s) => (groups[s.category || 'Skills'] ||= []).push(s.skill_name));
  const contact = [p.email, p.phone, p.location, p.linkedin_url, p.github_url].filter(Boolean).map((t) => h('span', { text: String(t).replace(/^https?:\/\//, '') }));
  $('#page').replaceChildren(
    h('h1', { text: p.full_name }), p.professional_title && h('p', { class: 'sub', text: p.professional_title }), h('div', { class: 'contact' }, contact),
    ...section('Summary', p.biography ? [h('p', { text: p.biography })] : []),
    ...section('Experience', exp.map((x) => h('div', { class: 'item' }, h('div', { class: 'row' }, h('b', { text: x.job_title }), h('span', { class: 'when', text: range(x.start_date, x.end_date, x.is_current) })),
      h('div', { class: 'org', text: x.organization_name }), x.responsibilities && h('p', { text: x.responsibilities }), x.achievements && h('p', { text: x.achievements })))),
    ...section('Education', edu.map((e) => h('div', { class: 'item' }, h('div', { class: 'row' }, h('b', { text: e.degree }), h('span', { class: 'when', text: range(e.start_date, e.end_date, e.academic_status === 'in_progress') })),
      h('div', { class: 'org', text: e.institution_name + (e.department ? ' · ' + e.department : '') }), e.description && h('p', { text: e.description })))),
    ...section('Skills', Object.entries(groups).map(([c, list]) => h('div', { class: 'cat' }, h('b', { text: c }), h('div', { class: 'chips' }, list.map((s) => h('span', { class: 'chip', text: s })))))),
    ...section('Projects', projects.slice(0, 6).map((x) => h('div', { class: 'item' }, h('div', { class: 'row' }, h('b', { text: x.title }), h('span', { class: 'when', text: fmt(x.completion_date) })),
      x.short_description && h('p', { text: x.short_description }), (x.technologies || []).length ? h('p', { text: 'Tools: ' + x.technologies.join(', ') }) : null))),
    ...section('Certificates', certs.map((c) => h('div', { class: 'item' }, h('div', { class: 'row' }, h('b', { text: c.certificate_name }), h('span', { class: 'when', text: fmt(c.issue_date) })), h('div', { class: 'org', text: c.issuing_organization }))))
  );
})();
