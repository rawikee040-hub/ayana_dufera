'use strict';
import { app, db, fs } from './fb.js';
import * as au from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { BACKUP_COLLECTIONS, makeBackup, parseBackup, decodeValue } from './backup.js';
const { collection, getDocs, getDoc, doc, setDoc, addDoc, updateDoc, deleteDoc, query, where } = fs;
const auth = au.getAuth(app);
let off; const authReady = new Promise((r) => { off = au.onAuthStateChanged(auth, () => { off && off(); r(); }); });
const $ = (s) => document.querySelector(s);

function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'text') e.textContent = v; else if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v);
  }
  kids.flat(Infinity).forEach((c) => { if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); });
  return e;
}
// keep stray `false`/null values from being printed as text
const _rc = Element.prototype.replaceChildren; Element.prototype.replaceChildren = function (...a) { return _rc.apply(this, a.filter((x) => x !== false && x != null)); };
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2800); }

// ---- Firestore-backed data layer (same call shapes the dashboard UI uses) ----
const COL = { skills: 'skills', projects: 'projects', 'project-categories': 'categories', education: 'education', certificates: 'certificates', experience: 'experience', services: 'services', 'social-links': 'socialLinks', testimonials: 'testimonials', faqs: 'faqs', posts: 'posts', gallery: 'gallery', journey: 'journey', learning: 'learning', learn: 'lessons', awards: 'awards' };
const out = (data, meta) => ({ success: true, data, meta });
const fail = (msg, errors = {}) => Object.assign(new Error(msg), { errors });
const iso = (v) => (v && v.toDate ? v.toDate().toLocaleString() : v);
const ms = (v) => (v && v.toMillis ? v.toMillis() : 0);
const paged = (rowsAll, p) => { const per = +p.get('per_page') || 15, pg = Math.max(1, +p.get('page') || 1);
  return out(rowsAll.slice((pg - 1) * per, pg * per), { page: pg, per_page: per, total: rowsAll.length, total_pages: Math.max(1, Math.ceil(rowsAll.length / per)) }); };
const all = async (c) => (await getDocs(collection(db, c))).docs.map((x) => ({ id: x.id, ...x.data() }));

function toDataUrl(file, big) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      for (const [max, q] of (big ? [[1400, 0.8], [1100, 0.75], [900, 0.7], [600, 0.6], [400, 0.6]] : [[900, 0.8], [600, 0.7], [400, 0.6]])) {
        const s = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
        const d = c.toDataURL('image/jpeg', q);
        if (d.length < (big ? 450000 : 300000) || max === 400) { URL.revokeObjectURL(url); return res(d); }
      }
    };
    img.onerror = () => rej(fail('Could not read that image.'));
    img.src = url;
  });
}
function shape(fields, d) {
  const r = { ...d };
  fields.filter((f) => f.t === 'file').forEach((f) => { r[f.n] = d[f.n + '_url'] || ''; });
  if (Array.isArray(d.images)) r.images_text = d.images.map((i) => i.url).join('\n');
  return r;
}
async function fromForm(fields, fd) {
  const d = {}, errors = {};
  for (const f of fields) {
    if (f.t === 'file') {
      const file = fd.get(f.n);
      if (file && file.size) d[f.n + '_url'] = await toDataUrl(file, f.n === 'cover_image'); else if (fd.get('remove_' + f.n)) d[f.n + '_url'] = '';
      continue;
    }
    const v = String(fd.get(f.n) ?? '').trim();
    if (f.req && !v && f.t !== 'checkbox') { errors[f.n] = 'This field is required.'; continue; }
    d[f.n] = f.t === 'checkbox' ? v === '1' : f.t === 'number' ? (v === '' ? 0 : Number(v)) : v;
  }
  if (Object.keys(errors).length) throw fail('Validation failed.', errors);
  return d;
}

async function api(path, { method = 'GET', body } = {}) {
  await authReady;
  const [p, qs] = path.split('?'), params = new URLSearchParams(qs || '');
  const [key, id] = p.replace('/admin/', '').split('/');
  const m = (body instanceof FormData && body.get('_method')) || method;
  if (key === 'login') {
    try { await au.signInWithEmailAndPassword(auth, body.username, body.password); } catch { throw fail('Invalid email or password.'); }
    return out({});
  }
  if (!auth.currentUser) { showLogin('Please log in again.'); throw new Error('Not authenticated'); }
  if (key === 'me') return out({ admin: { email: auth.currentUser.email } });
  if (key === 'logout') { await au.signOut(auth); return out({}); }
  if (key === 'change-password') {
    const { current_password: cur = '', new_password: nw = '', confirm_password: cf = '' } = body, errors = {};
    if (!cur) errors.current_password = 'Enter your current password.';
    if (nw.length < 12) errors.new_password = 'Use at least 12 characters.';
    if (nw !== cf) errors.confirm_password = 'Passwords do not match.';
    if (Object.keys(errors).length) throw fail('Validation failed.', errors);
    try { await au.reauthenticateWithCredential(auth.currentUser, au.EmailAuthProvider.credential(auth.currentUser.email, cur)); }
    catch { throw fail('Current password is incorrect.', { current_password: 'Incorrect password.' }); }
    await au.updatePassword(auth.currentUser, nw); return out({});
  }
  if (key === 'dashboard') {
    const [pr, sk, ce, ed, ex, mg] = await Promise.all(['projects', 'skills', 'certificates', 'education', 'experience', 'messages'].map(all));
    mg.sort((a, b) => ms(b.created_at) - ms(a.created_at));
    return out({ total_projects: pr.length, published_projects: pr.filter((x) => x.status === 'published').length, total_skills: sk.length, total_certificates: ce.length,
      total_education: ed.length, total_experience: ex.length, total_messages: mg.length, unread_messages: mg.filter((x) => !x.is_read).length,
      recent_messages: mg.slice(0, 5).map((x) => ({ id: x.id, sender_name: x.name, subject: x.subject, is_read: !!x.is_read, created_at: iso(x.created_at) })) });
  }
  if (key === 'profile' || key === 'settings') {
    const ref = doc(db, key, 'main'), fields = key === 'profile' ? PROFILE : SETTINGS;
    if (m === 'GET') { const s = await getDoc(ref); return out(shape(fields, s.exists() ? s.data() : {})); }
    await setDoc(ref, await fromForm(fields, body), { merge: true }); return out({});
  }
  if (key === 'messages') {
    const ref = id && doc(db, 'messages', id);
    const map = (x) => ({ id: x.id, sender_name: x.name, sender_email: x.email, subject: x.subject, message: x.message, is_read: !!x.is_read, status: x.status || 'new', note: x.note || '', created_at: iso(x.created_at) });
    if (m === 'DELETE') { await deleteDoc(ref); return out({}); }
    if (m === 'PATCH') {
      const upd = {}; if ('is_read' in body) upd.is_read = !!body.is_read;
      if ('status' in body) { if (!['new', 'replied', 'archived'].includes(body.status)) throw fail('Invalid status.'); upd.status = body.status; if (body.status !== 'new') upd.is_read = true; }
      if ('note' in body) upd.note = String(body.note || '').slice(0, 2000);
      await updateDoc(ref, upd); return out({});
    }
    if (id) return out(map({ id, ...(await getDoc(ref)).data() }));
    const q = (params.get('q') || '').toLowerCase(), st = params.get('status');
    const list = (await all('messages')).sort((a, b) => ms(b.created_at) - ms(a.created_at))
      .filter((x) => (st === 'replied' || st === 'archived' ? (x.status || 'new') === st : st ? (st === 'read') === !!x.is_read && (x.status || 'new') !== 'archived' : (x.status || 'new') !== 'archived') && (!q || [x.name, x.email, x.subject, x.message].join(' ').toLowerCase().includes(q))).map(map);
    return paged(list, params);
  }
  const R = RES[key], c = COL[key];
  if (!R) throw fail('Unknown resource.');
  if (m === 'GET' && !id) {
    const q = (params.get('q') || '').toLowerCase(), st = params.get('status');
    const list = (await all(c)).filter((r) => (!st || r.status === st) && (!q || R.cols.map((k) => r[k]).join(' ').toLowerCase().includes(q)))
      .sort((a, b) => (a.display_order | 0) - (b.display_order | 0) || String(a[R.cols[0]] || '').localeCompare(String(b[R.cols[0]] || '')));
    return paged(list, params);
  }
  if (m === 'GET') { const s = await getDoc(doc(db, c, id)); if (!s.exists()) throw fail('Record not found.'); return out(shape(R.fields, { id, ...s.data() })); }
  if (m === 'DELETE') { await deleteDoc(doc(db, c, id)); return out({}); }
  const d = await fromForm(R.fields, body);
  if (R.status && !d.status) d.status = R.status[0];
  if (d.is_current) d.end_date = '';
  if (key === 'gallery') {
    const cur = id ? (await getDoc(doc(db, c, id))).data() || {} : {};
    const hasPhoto = d.photo_url || (d.photo_url === undefined && cur.photo_url) || d.photo_path, hasVideo = d.video_url;
    if (d.media_type === 'video' && !hasVideo) throw fail('Validation failed.', { video_url: 'Paste the video link for a video item.' });
    if (d.media_type !== 'video' && !hasPhoto) throw fail('Validation failed.', { photo: 'Choose a photo (or give a photo address).' });
    if (!id) d.created_at = Date.now();
  }
  if (d.start_date && d.end_date && d.end_date < d.start_date) throw fail('Validation failed.', { end_date: 'End date cannot be before the start date.' });
  if (key === 'projects') {
    d.technologies = (d.technologies || '').split(',').map((t) => t.trim()).filter(Boolean);
    d.images = (d.images_text || '').split('\n').map((u) => u.trim()).filter(Boolean).map((url) => ({ url, alt_text: '' })); delete d.images_text;
    d.category_name = d.category_id ? ((await getDoc(doc(db, 'categories', d.category_id))).data() || {}).category_name || '' : '';
  }
  if (id) { await setDoc(doc(db, c, id), d, { merge: true }); return out({ id }); }
  const ref = await addDoc(collection(db, c), d); return out({ id: ref.id });
}

// ---- resource definitions ----
const S = (n, l, o = {}) => ({ n, l, t: 'text', ...o });
const STATUS_DP = ['draft', 'published'], STATUS_AI = ['active', 'inactive'], STATUS_TS = ['pending', 'active', 'inactive'];
// Optional translations: adds "in Afaan Oromoo" / "in Amharic" fields next to the English one. Empty = the English text is shown.
const TR = (n, l, o = {}) => [S(n + '_om', l + ' in Afaan Oromoo (optional)', o), S(n + '_am', l + ' in Amharic (optional)', o)];
const RES = {
  skills: { label: 'Skills', one: 'skill', cols: ['skill_name', 'category', 'proficiency_level', 'status'], status: STATUS_AI, fields: [
    S('skill_name', 'Skill name', { req: 1 }), S('category', 'Category', { req: 1 }), S('description', 'Description'),
    S('proficiency_level', 'Proficiency (0-100)', { t: 'number' }), S('icon', 'Icon (optional)'), S('display_order', 'Display order', { t: 'number' }), S('status', 'Status', { t: 'select', opts: STATUS_AI })] },
  projects: { label: 'Projects', one: 'project', cols: ['title', 'category_id', 'status', 'featured', 'completion_date'], status: STATUS_DP, fields: [
    S('title', 'Title', { req: 1 }), S('short_description', 'Short description', { t: 'textarea', rows: 2 }), S('full_description', 'Full description', { t: 'textarea', rows: 5 }),
    S('problem_statement', 'Problem statement', { t: 'textarea', rows: 3 }), S('objectives', 'Objectives', { t: 'textarea', rows: 3 }), S('main_functionalities', 'Main functionalities', { t: 'textarea', rows: 3 }), S('results', 'Results / impact (e.g. Used by 200 students; cut registration time from 10 to 2 minutes)', { t: 'textarea', rows: 3 }),
    ...TR('title', 'Title'), ...TR('short_description', 'Short description', { t: 'textarea', rows: 2 }), ...TR('full_description', 'Full description', { t: 'textarea', rows: 4 }),
    ...TR('problem_statement', 'Problem statement', { t: 'textarea', rows: 3 }), ...TR('objectives', 'Objectives', { t: 'textarea', rows: 3 }), ...TR('main_functionalities', 'Main functionalities', { t: 'textarea', rows: 3 }), ...TR('results', 'Results / impact', { t: 'textarea', rows: 3 }),
    S('technologies', 'Technologies (comma separated)'), S('category_id', 'Category', { t: 'select', opts: 'cats' }), S('completion_date', 'Completion date', { t: 'date' }),
    S('github_url', 'GitHub URL', { t: 'url' }), S('live_demo_url', 'Live demo URL', { t: 'url' }),
    S('demo_logins', 'Demo logins, one per line:  Role | username | password   (shown PUBLICLY on the project page. Use demo accounts only, never real passwords)', { t: 'textarea', rows: 4 }), S('demo_note', 'Demo note (optional, e.g. "Data resets every night. Try adding a student.")'),
    S('status', 'Status', { t: 'select', opts: STATUS_DP }), S('featured', 'Featured project', { t: 'checkbox' }), S('thumbnail', 'Thumbnail image (auto-resized)', { t: 'file', accept: 'image/jpeg,image/png,image/webp' }), S('images_text', 'Videos and photo links: one link per line. YouTube links and video files (e.g. videos/demo.mp4) play inside the page; photo addresses show as pictures. To upload photos from your phone, use the Project photos box at the bottom of this form.', { t: 'textarea', rows: 4 })] },
  'project-categories': { label: 'Categories', one: 'category', cols: ['category_name', 'description'], fields: [S('category_name', 'Name', { req: 1 }), S('description', 'Description')] },
  education: { label: 'Education', one: 'record', cols: ['degree', 'institution_name', 'academic_status', 'status'], status: STATUS_DP, fields: [
    S('institution_name', 'Institution', { req: 1 }), S('degree', 'Degree / qualification', { req: 1 }), S('department', 'Department'),
    ...TR('institution_name', 'Institution'), ...TR('degree', 'Degree / qualification'), ...TR('department', 'Department'), ...TR('description', 'Description', { t: 'textarea', rows: 3 }),
    S('start_date', 'Start date', { t: 'date' }), S('end_date', 'Graduation date', { t: 'date' }), S('academic_status', 'Academic status', { t: 'select', opts: ['completed', 'in_progress', 'paused'] }),
    S('description', 'Description', { t: 'textarea', rows: 3 }), S('display_order', 'Display order', { t: 'number' }), S('status', 'Status', { t: 'select', opts: STATUS_DP }),
    S('institution_logo', 'Institution logo (optional)', { t: 'file', accept: 'image/jpeg,image/png,image/webp' })] },
  certificates: { label: 'Certificates', one: 'certificate', cols: ['certificate_name', 'issuing_organization', 'issue_date', 'status'], status: STATUS_DP, fields: [
    S('certificate_name', 'Certificate name', { req: 1 }), S('issuing_organization', 'Issuing organization', { req: 1 }), S('issue_date', 'Issue date', { t: 'date' }),
    S('verification_url', 'Verification URL', { t: 'url' }), S('description', 'Description', { t: 'textarea', rows: 2 }), S('status', 'Status', { t: 'select', opts: STATUS_DP }),
    S('file_url', 'Certificate file URL (image or PDF link, e.g. cert1.pdf uploaded to this repo)')] },
  experience: { label: 'Experience', one: 'record', cols: ['job_title', 'organization_name', 'employment_type', 'is_current', 'status'], status: STATUS_DP, fields: [
    S('organization_name', 'Organization', { req: 1 }), S('job_title', 'Job title', { req: 1 }),
    ...TR('organization_name', 'Organization'), ...TR('job_title', 'Job title'), ...TR('responsibilities', 'Responsibilities', { t: 'textarea', rows: 3 }), ...TR('achievements', 'Achievements', { t: 'textarea', rows: 3 }),
    S('employment_type', 'Type', { t: 'select', opts: ['internship', 'freelance', 'employment', 'volunteer', 'practical_training'] }),
    S('start_date', 'Start date', { t: 'date' }), S('end_date', 'End date', { t: 'date' }), S('is_current', 'Current position', { t: 'checkbox' }),
    S('responsibilities', 'Responsibilities', { t: 'textarea', rows: 3 }), S('achievements', 'Achievements', { t: 'textarea', rows: 3 }), S('status', 'Status', { t: 'select', opts: STATUS_DP })] },
  services: { label: 'Services', one: 'service', cols: ['service_title', 'display_order', 'status'], status: STATUS_AI, fields: [
    S('service_title', 'Title', { req: 1 }), S('description', 'Description', { t: 'textarea', rows: 3 }), ...TR('service_title', 'Title'), ...TR('description', 'Description', { t: 'textarea', rows: 3 }), S('package_price', 'Package price (e.g. From 15,000 ETB)'), S('features', 'Included in the package (one item per line)', { t: 'textarea', rows: 4 }), S('delivery_time', 'Delivery time (e.g. 2-4 weeks)'), S('technologies', 'Technologies (comma separated)'), S('icon', 'Icon (optional)'),
    S('display_order', 'Display order', { t: 'number' }), S('status', 'Status', { t: 'select', opts: STATUS_AI })] },
  journey: { label: 'My Journey', one: 'milestone', cols: ['when', 'title', 'display_order', 'status'], status: STATUS_AI, fields: [
    S('when', 'When (e.g. 2019 or Sept 2021)', { req: 1 }), S('icon', 'Emoji (optional, e.g. 🎓 💻 🏆 🚀)'), S('title', 'Title', { req: 1 }), ...TR('title', 'Title'),
    S('description', 'Your story (what happened, what you learned)', { t: 'textarea', rows: 3 }), ...TR('description', 'Story', { t: 'textarea', rows: 3 }),
    S('display_order', 'Order (1 = first/oldest, 2, 3 …)', { t: 'number' }), S('status', 'Status', { t: 'select', opts: STATUS_AI })] },
  learning: { label: 'Currently Learning', one: 'topic', cols: ['topic', 'progress', 'display_order', 'status'], status: STATUS_AI, fields: [
    S('topic', 'What are you learning?', { req: 1 }), ...TR('topic', 'Topic'), S('progress', 'Progress % (optional, 0 to 100)', { t: 'number' }),
    S('note', 'Short note (optional, e.g. "Building a small API")'), ...TR('note', 'Note'), S('link_url', 'Link to the course or resource (optional)', { t: 'url' }),
    S('display_order', 'Display order', { t: 'number' }), S('status', 'Status', { t: 'select', opts: STATUS_AI })] },
  learn: { label: 'Learn', one: 'lesson', cols: ['title', 'kind', 'display_order', 'status'], status: STATUS_DP, fields: [
    S('kind', 'Type (guide = an article, path = a list of steps to follow, download = a file, link = a website that opens directly)', { t: 'select', opts: ['guide', 'path', 'download', 'link'], req: 1 }),
    S('title', 'Title', { req: 1 }), ...TR('title', 'Title'),
    S('summary', 'Short summary (shown on the card)', { t: 'textarea', rows: 2 }), ...TR('summary', 'Short summary', { t: 'textarea', rows: 2 }),
    S('image', 'Cover image (optional, auto-resized)', { t: 'file', accept: 'image/jpeg,image/png,image/webp' }),
    S('level', 'Level (optional)', { t: 'select', opts: ['beginner', 'intermediate', 'advanced'] }),
    S('content', 'GUIDE TEXT. Blank line = new paragraph. Start a line with ## for a heading, "- " for bullet points, "1. " for numbers, "> " for a tip box. A line with only ``` starts/ends a code box. A picture: ![what it shows](file-name.png) on its own line, with the file uploaded to this repo. Web addresses become links.', { t: 'textarea', rows: 12 }),
    ...TR('content', 'Guide text', { t: 'textarea', rows: 8 }),
    S('steps', 'PATH STEPS, one per line: Step name | link (the link is optional)', { t: 'textarea', rows: 6 }), ...TR('steps', 'Path steps', { t: 'textarea', rows: 4 }),
    S('file_url', 'DOWNLOAD: file name or link (e.g. cv-template.pdf uploaded to this repo)'),
    S('link_url', 'WEBSITE LINK (type = link): the full address, e.g. https://www.w3schools.com/', { t: 'url' }),
    S('display_order', 'Display order', { t: 'number' }), S('status', 'Status', { t: 'select', opts: STATUS_DP })] },
  awards: { label: 'Awards', one: 'award', cols: ['title', 'issuer', 'year', 'status'], status: STATUS_AI, fields: [
    S('title', 'Award title', { req: 1 }), ...TR('title', 'Title'), S('issuer', 'Given by (school, company, contest)'), S('year', 'Year (e.g. 2024)'),
    S('description', 'Why you received it (optional)', { t: 'textarea', rows: 3 }), ...TR('description', 'Description', { t: 'textarea', rows: 3 }),
    S('image', 'Photo of the award or certificate (optional, auto-resized)', { t: 'file', accept: 'image/jpeg,image/png,image/webp' }), S('link_url', 'Link (optional)', { t: 'url' }),
    S('display_order', 'Display order', { t: 'number' }), S('status', 'Status', { t: 'select', opts: STATUS_AI })] },
  gallery: { label: 'Gallery', one: 'item', cols: ['photo_url', 'title', 'media_type', 'status'], status: STATUS_AI, fields: [
    S('media_type', 'Type', { t: 'select', opts: ['photo', 'video'] }),
    S('photo', 'Photo (auto-resized). For a video this is the cover picture (optional)', { t: 'file', accept: 'image/jpeg,image/png,image/webp' }),
    S('photo_path', 'OR photo file in your GitHub repo / web address (e.g. gallery/photo1.jpg)'),
    S('video_url', 'Video link (YouTube link plays inside the site; a file in your repo, e.g. videos/demo.mp4, also plays; other links open in a new tab)'),
    S('title', 'Title (optional)'), ...TR('title', 'Title'), S('caption', 'Caption (optional)', { t: 'textarea', rows: 2 }), ...TR('caption', 'Caption', { t: 'textarea', rows: 2 }),
    S('display_order', 'Display order (small number = first)', { t: 'number' }), S('status', 'Status', { t: 'select', opts: STATUS_AI })] },
  posts: { label: 'Blog', one: 'article', cols: ['title', 'published_date', 'status'], status: STATUS_DP, fields: [
    S('title', 'Title', { req: 1 }), S('summary', 'Short summary (shown on the card)', { t: 'textarea', rows: 2 }), S('content', 'Article text (blank line = new paragraph)', { t: 'textarea', rows: 12, req: 1 }),
    S('cover', 'Cover image (optional, auto-resized; shown on the card and at the top of the article)', { t: 'file', accept: 'image/jpeg,image/png,image/webp' }),
    S('tags', 'Tags (comma separated)'), S('published_date', 'Date', { t: 'date' }), S('status', 'Status', { t: 'select', opts: STATUS_DP })] },
  faqs: { label: 'FAQ', one: 'question', cols: ['question', 'display_order', 'status'], status: STATUS_AI, fields: [
    S('question', 'Question', { req: 1 }), ...TR('question', 'Question'), S('answer', 'Answer', { t: 'textarea', rows: 5, req: 1 }), ...TR('answer', 'Answer', { t: 'textarea', rows: 5 }),
    S('display_order', 'Display order', { t: 'number' }), S('status', 'Status', { t: 'select', opts: STATUS_AI })] },
  testimonials: { label: 'Testimonials', one: 'testimonial', cols: ['author_name', 'author_role', 'display_order', 'status'], status: STATUS_TS, fields: [
    S('author_name', 'Name', { req: 1 }), S('author_role', 'Role / company'), S('quote', 'Testimonial', { t: 'textarea', rows: 4, req: 1 }), ...TR('quote', 'Testimonial', { t: 'textarea', rows: 4 }),
    S('photo', 'Photo of the person (optional, auto-resized, round)', { t: 'file', accept: 'image/jpeg,image/png,image/webp' }),
    S('source_url', 'Link to the original feedback (optional: LinkedIn post, Telegram, website, letter PDF)', { t: 'url' }), S('source_label', 'Link text (optional, e.g. View on LinkedIn)'),
    S('display_order', 'Display order', { t: 'number' }), S('status', 'Status', { t: 'select', opts: STATUS_TS })] },
  'social-links': { label: 'Social Links', one: 'link', cols: ['platform_name', 'profile_url', 'status'], status: STATUS_AI, fields: [
    S('platform_name', 'Platform', { req: 1 }), S('profile_url', 'Profile URL', { t: 'url', req: 1 }), S('icon', 'Icon (optional)'), S('display_order', 'Display order', { t: 'number' }), S('status', 'Status', { t: 'select', opts: STATUS_AI })] },
};
const IMG = 'image/jpeg,image/png,image/webp';
const PROFILE = [S('full_name', 'Full name', { req: 1 }), S('professional_title', 'Professional title (use | to type several, e.g. Web Developer | Problem Solver)'), S('tagline', 'Tagline'), S('biography', 'Biography', { t: 'textarea', rows: 5 }),
  S('tagline_om', 'Tagline in Afaan Oromoo (optional)'), S('tagline_am', 'Tagline in Amharic (optional)'), S('biography_om', 'Biography in Afaan Oromoo (optional)', { t: 'textarea', rows: 4 }), S('biography_am', 'Biography in Amharic (optional)', { t: 'textarea', rows: 4 }),
  S('full_name_om', 'Full name in Afaan Oromoo (optional)'), S('full_name_am', 'Full name in Amharic (optional)'),
  S('professional_title_om', 'Professional title in Afaan Oromoo (optional, use | for several)'), S('professional_title_am', 'Professional title in Amharic (optional, use | for several)'),
  S('career_interests', 'Career interests', { t: 'textarea', rows: 2 }), S('career_interests_om', 'Career interests in Afaan Oromoo (optional)', { t: 'textarea', rows: 2 }), S('career_interests_am', 'Career interests in Amharic (optional)', { t: 'textarea', rows: 2 }),
  S('professional_goals', 'Professional goals', { t: 'textarea', rows: 2 }), S('professional_goals_om', 'Professional goals in Afaan Oromoo (optional)', { t: 'textarea', rows: 2 }), S('professional_goals_am', 'Professional goals in Amharic (optional)', { t: 'textarea', rows: 2 }), S('current_status', 'Current status'),
  S('email', 'Public email', { t: 'email' }), S('phone', 'Phone'), S('location', 'Location'), S('github_url', 'GitHub URL', { t: 'url' }), S('linkedin_url', 'LinkedIn URL', { t: 'url' }),
  S('profile_image', 'Profile photo (round picture)', { t: 'file', accept: IMG }), S('open_to_work', 'Show the green "Open to work" badge', { t: 'checkbox' }), S('availability_text', 'Badge text (e.g. Open to work, Available for internships)'), S('hire_url', 'Hire me button link (e.g. Calendly or Telegram link). Empty = use my Telegram/WhatsApp or the contact form', { t: 'url' }),
  S('cover_image', 'Background photo (behind the top of your site, wide photo works best)', { t: 'file', accept: IMG }), S('cover_style', 'Background style', { t: 'select', opts: ['full background', 'banner (Facebook style)'] }), S('cover_position', 'Background photo: which part to show', { t: 'select', opts: ['top', 'center', 'bottom'] }), S('cv_url', 'CV file URL (e.g. cv.pdf uploaded to this repo, or a Drive link)'),
  S('intro_video_url', 'Intro video link, 30 to 60 seconds (YouTube link works best, use Unlisted; or a video file in your repo, e.g. videos/intro.mp4). Leave empty to hide.'), S('intro_video_poster', 'Intro video cover picture (optional)', { t: 'file', accept: IMG })];
const SETTINGS = [S('site_name', 'Website name'), S('learn_intro', 'Learn page: short introduction (optional)', { t: 'textarea', rows: 2 }), S('learn_intro_om', 'Learn page introduction in Afaan Oromoo (optional)', { t: 'textarea', rows: 2 }), S('learn_intro_am', 'Learn page introduction in Amharic (optional)', { t: 'textarea', rows: 2 }), S('professional_title', 'Professional title'), S('contact_email', 'Contact email', { t: 'email' }), S('footer_text', 'Footer text', { t: 'textarea', rows: 2 }),
  S('meta_description', 'SEO description', { t: 'textarea', rows: 2 }), S('meta_keywords', 'SEO keywords'), S('default_theme', 'Default theme', { t: 'select', opts: ['dark', 'light'] }),
  S('tax_brackets', 'TOOLS PAGE, income tax brackets (monthly). One per line: "up to amount | rate %". Last line: "above | rate %". Example: 2000 | 0   then 4000 | 15   ...   then above | 35. Empty = built-in rates.', { t: 'textarea', rows: 7 }),
  S('tax_pension_employee', 'Tools page: employee pension % (empty = 7)'), S('tax_pension_employer', 'Tools page: employer pension % (empty = 11)'), S('tax_effective', 'Tools page: rates valid from (shown to visitors, e.g. since July 2025, Proclamation 1395/2025)')];

// ---- generic form ----
let catCache = null;
async function categories() { if (!catCache) catCache = (await api('/admin/project-categories?per_page=100')).data.map((c) => [c.id, c.category_name]); return catCache; }
const label = (s) => String(s).replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

async function buildForm(fields, rec = {}) {
  const form = h('form', { class: 'f', novalidate: true });
  for (const f of fields) {
    let ctl, val = rec[f.n];
    if (f.n === 'technologies' && Array.isArray(val)) val = val.join(', ');
    if (f.t === 'textarea') ctl = h('textarea', { name: f.n, rows: f.rows || 3 }), ctl.value = val ?? '';
    else if (f.t === 'select') {
      const opts = f.opts === 'cats' ? await categories() : f.opts.map((o) => [o, label(o)]);
      ctl = h('select', { name: f.n }, h('option', { value: '', text: f.req ? 'Select…' : '— none —' }), opts.map(([v, t]) => h('option', { value: v, text: t })));
      ctl.value = val ?? '';
    } else if (f.t === 'checkbox') ctl = h('input', { type: 'checkbox', name: f.n, checked: !!val });
    else if (f.t === 'file') ctl = h('input', { type: 'file', name: f.n, accept: f.accept });
    else { ctl = h('input', { type: f.t, name: f.n, maxlength: f.t === 'text' ? 255 : null }); ctl.value = val ?? ''; }
    if (f.req) ctl.required = true;
    const extra = [];
    if (f.t === 'file' && rec[f.n]) extra.push(h('span', { class: 'muted' }, 'Current: ', h('a', { href: rec[f.n + '_url'] || '#', target: '_blank', rel: 'noopener', text: 'view file' }),
      ' ', h('label', { class: 'chk' }, h('input', { type: 'checkbox', name: 'remove_' + f.n }), 'Remove')));
    form.append(h('label', { class: f.t === 'checkbox' ? 'chk' : null }, f.t === 'checkbox' ? [ctl, f.l] : [f.l + (f.req ? ' *' : ''), ctl]), extra, h('small', { class: 'err', 'data-for': f.n }));
  }
  return form;
}
function toFormData(form, fields, method) {
  const fd = new FormData();
  for (const f of fields) {
    const el = form.elements[f.n];
    if (f.t === 'checkbox') fd.set(f.n, el.checked ? '1' : '0');
    else if (f.t === 'file') { if (el.files[0]) fd.set(f.n, el.files[0]); const rm = form.elements['remove_' + f.n]; if (rm && rm.checked) fd.set('remove_' + f.n, '1'); }
    else fd.set(f.n, el.value);
  }
  if (method) fd.set('_method', method);
  return fd;
}
function showErrors(form, err) {
  form.querySelectorAll('.err').forEach((x) => (x.textContent = ''));
  Object.entries(err.errors || {}).forEach(([k, v]) => { const el = form.querySelector(`[data-for="${k}"]`); if (el) el.textContent = v; });
}
async function submitForm(form, fields, path, method, btn, done) {
  btn.disabled = true;
  try { const res = await api(path, { method: 'POST', body: toFormData(form, fields, method) }); await done(res); }
  catch (e) { showErrors(form, e); toast(e.message); } finally { btn.disabled = false; }
}

// ---- dialog ----
const dlg = $('#dlg');
$('#dClose').onclick = () => dlg.close();
const openDlg = (...kids) => { $('#dBody').replaceChildren(...kids); if (!dlg.open) dlg.showModal(); };

// ---- views ----
const view = $('#view');
const render = (...kids) => { view.replaceChildren(...kids); view.focus(); };
const state = {};

async function listView(key) {
  const R = RES[key], st = state[key] ||= { page: 1, q: '', status: '' };
  const q = h('input', { type: 'search', placeholder: 'Search…', 'aria-label': 'Search' }); q.value = st.q;
  const sel = R.status && h('select', { 'aria-label': 'Filter by status' }, h('option', { value: '', text: 'All statuses' }), R.status.map((s) => h('option', { value: s, text: label(s) })));
  if (sel) sel.value = st.status;
  const body = h('div');
  render(h('div', { class: 'head' }, h('h2', { text: R.label }), R.fields.some((f) => f.n === 'display_order') ? h('button', { class: 'btn', onclick: () => reorderView(key) }, '↕ Reorder') : '', h('button', { class: 'btn primary', onclick: () => editView(key) }, '+ Add ' + R.one)), h('div', { class: 'toolbar' }, q, sel), body);
  let timer; const reload = () => listView.load(key, body, st);
  q.oninput = () => { clearTimeout(timer); timer = setTimeout(() => { st.q = q.value; st.page = 1; reload(); }, 300); };
  if (sel) sel.onchange = () => { st.status = sel.value; st.page = 1; reload(); };
  reload();
}
listView.load = async (key, body, st) => {
  const R = RES[key];
  try {
    const params = new URLSearchParams({ page: st.page, per_page: 15, q: st.q, status: st.status });
    const { data, meta } = await api(`/admin/${key}?${params}`);
    const cats = key === 'projects' ? new Map(await categories()) : null;
    const cell = (c, v) => c === 'photo_url' ? (v ? h('img', { src: v, alt: '', class: 'th' }) : '—') : c === 'category_id' ? (cats.get(v) || '—') : typeof v === 'boolean' ? (v ? '✓' : '—') : v == null || v === '' ? '—'
      : c === 'status' ? h('span', { class: 'badge' + (['published', 'active'].includes(v) ? ' on' : ''), text: v }) : String(v).replace(/_/g, ' ');
    body.replaceChildren(
      data.length ? h('div', { class: 'tbl' }, h('table', {}, h('thead', {}, h('tr', {}, R.cols.map((c) => h('th', { text: label(c === 'category_id' ? 'category' : c === 'photo_url' ? 'picture' : c) })), h('th'))),
        h('tbody', {}, data.map((r) => h('tr', {}, R.cols.map((c) => h('td', {}, cell(c, r[c]))),
          h('td', { class: 'act' }, key === 'testimonials' && r.status === 'pending' ? h('button', { class: 'btn sm primary', onclick: async () => { try { await updateDoc(doc(db, 'testimonials', r.id), { status: 'active' }); toast('Approved: it now shows on your site'); listView(key); unreadBadge(); } catch (e) { toast(e.message); } } }, 'Approve') : '', ' ',
            h('button', { class: 'btn sm', onclick: () => editView(key, r.id) }, 'Edit'), ' ',
            h('button', { class: 'btn sm', onclick: () => editView(key, null, r.id) }, 'Copy'), ' ',
            h('button', { class: 'btn sm danger', onclick: () => del(key, r) }, 'Delete'))))))) : h('p', { class: 'muted', text: 'Nothing here yet.' }),
      meta.total_pages > 1 && h('div', { class: 'pager' }, h('button', { class: 'btn sm', disabled: st.page <= 1, onclick: () => { st.page--; listView.load(key, body, st); } }, '‹ Prev'),
        `Page ${meta.page} of ${meta.total_pages}`, h('button', { class: 'btn sm', disabled: st.page >= meta.total_pages, onclick: () => { st.page++; listView.load(key, body, st); } }, 'Next ›')));
  } catch (e) { body.replaceChildren(h('p', { class: 'bad', text: e.message })); }
};
async function reorderView(key) {
  const R = RES[key], c = COL[key];
  const nm = (r) => r.title || r.topic || r.skill_name || r.degree || r.certificate_name || r.job_title || r.service_title || r.platform_name || r.category_name || r.author_name || r.when || r[R.cols[0]] || 'item';
  let rows;
  try { rows = (await all(c)).sort((a, b) => (a.display_order | 0) - (b.display_order | 0) || String(nm(a)).localeCompare(String(nm(b)))); } catch (e) { toast(e.message); return; }
  const ul = h('ul', { class: 'reorder' });
  const mk = (r) => {
    const li = h('li', { 'data-id': r.id }, h('span', { class: 'grip', title: 'Drag to move', 'aria-hidden': 'true', text: '☰' }), h('span', { class: 'nm', text: String(nm(r)) }),
      h('button', { class: 'btn sm', type: 'button', 'aria-label': 'Move up', onclick: () => { const p = li.previousElementSibling; if (p) ul.insertBefore(li, p); } }, '▲'),
      h('button', { class: 'btn sm', type: 'button', 'aria-label': 'Move down', onclick: () => { const n = li.nextElementSibling; if (n) ul.insertBefore(n, li); } }, '▼'));
    const grip = li.querySelector('.grip');
    grip.addEventListener('pointerdown', (e) => { e.preventDefault(); grip.setPointerCapture(e.pointerId); li.classList.add('drag'); });
    grip.addEventListener('pointermove', (e) => {
      if (!li.classList.contains('drag')) return;
      const t = document.elementFromPoint(e.clientX, e.clientY); const hit = t && t.closest ? t.closest('.reorder li') : null;
      if (hit && hit !== li && hit.parentNode === ul) { const b = hit.getBoundingClientRect(); ul.insertBefore(li, e.clientY < b.top + b.height / 2 ? hit : hit.nextSibling); }
    });
    const end = () => li.classList.remove('drag'); grip.addEventListener('pointerup', end); grip.addEventListener('pointercancel', end);
    return li;
  };
  ul.append(...rows.map(mk));
  const save = h('button', { class: 'btn primary', type: 'button' }, 'Save order');
  save.onclick = async () => {
    save.disabled = true;
    try {
      const byId = new Map(rows.map((r) => [r.id, r]));
      await Promise.all([...ul.children].map((li, i) => (byId.get(li.dataset.id).display_order === i + 1 ? null : updateDoc(doc(db, c, li.dataset.id), { display_order: i + 1 }))).filter(Boolean));
      catFlush(); toast('Order saved'); listView(key);
    } catch (e) { toast(e.message); save.disabled = false; }
  };
  render(h('div', { class: 'head' }, h('h2', { text: 'Reorder: ' + R.label }), save, h('button', { class: 'btn', type: 'button', onclick: () => listView(key) }, 'Cancel')),
    h('p', { class: 'muted', text: 'Drag the ☰ handle (or use ▲ ▼) to move items. The top item shows first on your site. Then tap Save order.' }), ul);
}
// ---- project photos: pick many photos at once (like Gallery). Each photo is a small separate record, so a project can hold many. ----
const listProjectMedia = async (pid) => (await getDocs(query(collection(db, 'projectMedia'), where('project_id', '==', pid)))).docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.display_order | 0) - (b.display_order | 0) || (a.created_at | 0) - (b.created_at | 0));
async function uploadProjectPhotos(pid, files, startAt, progress) {
  let ok = 0;
  for (const f of files) {
    try { await addDoc(collection(db, 'projectMedia'), { project_id: pid, kind: 'photo', photo_url: await toDataUrl(f, false), display_order: startAt + ok + 1, status: 'published', created_at: Date.now() }); ok++; if (progress) progress(ok); } catch {}
  }
  return ok;
}
function projectMediaBox(pid, pending) {
  let items = []; const list = h('div', { class: 'pm-list' }), msg = h('p', { class: 'muted' });
  const input = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', multiple: true });
  const draw = () => list.replaceChildren(...items.map((m, i) => h('div', { class: 'pm-item' }, h('img', { src: m.photo_url, alt: '' }), h('span', { class: 'pm-n', text: String(i + 1) }),
    h('button', { class: 'btn sm', type: 'button', 'aria-label': 'Move up', onclick: () => move(i, -1) }, '▲'), h('button', { class: 'btn sm', type: 'button', 'aria-label': 'Move down', onclick: () => move(i, 1) }, '▼'),
    h('button', { class: 'btn sm danger', type: 'button', onclick: () => remove(i) }, 'Remove'))));
  const load = async () => { if (!pid) return; try { items = await listProjectMedia(pid); draw(); } catch (e) { msg.textContent = e.message; } };
  const move = async (i, d) => {
    const j = i + d; if (j < 0 || j >= items.length) return; [items[i], items[j]] = [items[j], items[i]];
    try { await Promise.all(items.map((m, k) => (m.display_order === k + 1 ? null : updateDoc(doc(db, 'projectMedia', m.id), { display_order: k + 1 }))).filter(Boolean)); items.forEach((m, k) => (m.display_order = k + 1)); } catch (e) { toast(e.message); }
    draw();
  };
  const remove = async (i) => {
    if (!confirm('Remove this photo?')) return;
    try { await deleteDoc(doc(db, 'projectMedia', items[i].id)); items.splice(i, 1); await Promise.all(items.map((m, k) => (m.display_order === k + 1 ? null : updateDoc(doc(db, 'projectMedia', m.id), { display_order: k + 1 }))).filter(Boolean)); items.forEach((m, k) => (m.display_order = k + 1)); } catch (e) { toast(e.message); }
    draw();
  };
  input.onchange = async () => {
    const files = [...input.files]; if (!files.length) return;
    if (!pid) { pending.push(...files); msg.textContent = pending.length + ' photo(s) selected. They are uploaded when you tap Create.'; input.value = ''; return; }
    msg.textContent = 'Uploading…'; const n = await uploadProjectPhotos(pid, files, items.length, (k) => (msg.textContent = 'Uploaded ' + k + ' of ' + files.length + '…'));
    input.value = ''; await load(); msg.textContent = n === files.length ? 'Done: ' + n + ' photo(s) added. They are live on the project page.' : n + ' of ' + files.length + ' uploaded. Some photos failed, try those again.';
  };
  load();
  return h('div', { class: 'pm-box' }, h('h3', { text: 'Project photos: choose many from your phone' }),
    h('p', { class: 'muted', text: pid ? 'Select several photos at once. They are shrunk automatically and appear on the project page right away (the first one shows at the top, the rest behind "Show more"). For videos use the "Photos and videos" box above: a YouTube link, or a file in your repo like videos/demo.mp4.' : 'Select several photos now. They are uploaded when you tap Create. For videos use the "Photos and videos" box above.' }), input, msg, list);
}
async function del(key, r) {
  const name = r.title || r.topic || r.skill_name || r.degree || r.certificate_name || r.job_title || r.service_title || r.platform_name || r.category_name || 'this record';
  if (!confirm(`Delete "${name}"? This cannot be undone.`)) return;
  try { if (key === 'projects') { for (const m of await listProjectMedia(r.id)) await deleteDoc(doc(db, 'projectMedia', m.id)); } await api(`/admin/${key}/${r.id}`, { method: 'DELETE' }); toast('Deleted'); listView.load(key, $('#view > div:last-child'), state[key]); } catch (e) { toast(e.message); }
}
async function editView(key, id, copyOf) {
  const R = RES[key];
  try {
    let rec = {};
    if (id) rec = (await api(`/admin/${key}/${id}`)).data;
    else if (copyOf) {
      rec = (await api(`/admin/${key}/${copyOf}`)).data; delete rec.id;
      const first = R.fields.find((f) => f.t === 'text' && f.n !== 'display_order');
      if (first && rec[first.n]) rec[first.n] = 'Copy of ' + rec[first.n];
      if (R.status) rec.status = R.status.includes('draft') ? 'draft' : R.status.includes('inactive') ? 'inactive' : rec.status;
      if ('featured' in rec) rec.featured = false;
    }
    const form = await buildForm(R.fields, rec);
    const btn = h('button', { class: 'btn primary', type: 'submit', text: id ? 'Save changes' : 'Create' });
    form.append(btn);
    const pending = [], mbox = key === 'projects' ? projectMediaBox(id || null, pending) : '';
    form.onsubmit = (e) => { e.preventDefault(); submitForm(form, R.fields, id ? `/admin/${key}/${id}` : `/admin/${key}`, id ? 'PUT' : null, btn, async (res) => { if (key === 'projects' && !id && pending.length && res && res.data) { toast('Uploading photos…'); await uploadProjectPhotos(res.data.id, pending, 0); } toast('Saved'); dlg.close(); listView(key); }); };
    openDlg(h('h2', { text: (id ? 'Edit ' : copyOf ? 'Duplicate ' : 'Add ') + R.one }), copyOf ? h('p', { class: 'muted', text: 'This is a copy. Change what you need and tap Create. Pictures are not copied, so add them again if needed. It is saved as a draft / inactive.' }) : '', form, mbox);
  } catch (e) { toast(e.message); }
}

async function singleView(title, path, fields) {
  const rec = (await api(path)).data;
  const form = await buildForm(fields, rec);
  const btn = h('button', { class: 'btn primary', type: 'submit', text: 'Save changes' });
  form.append(btn);
  form.onsubmit = (e) => { e.preventDefault(); submitForm(form, fields, path, 'PUT', btn, () => { toast('Saved'); route(); }); };
  render(h('div', { class: 'head' }, h('h2', { text: title })), h('div', { class: 'box' }, form));
}

async function dashboardView() {
  const d = (await api('/admin/dashboard')).data;
  let cvN = 0; try { const s = await getDoc(doc(db, 'stats', 'cv')); cvN = s.exists() ? s.data().cv_downloads || 0 : 0; } catch {}
  const stat = (n, t, sub) => h('div', { class: 'stat' }, h('b', { text: n }), t, sub && h('div', { class: 'muted', text: sub }));
  render(h('h2', { text: 'Overview' }), backupNotice() || '', h('div', { class: 'stats' },
    stat(d.total_projects, 'Projects', d.published_projects + ' published'), stat(d.total_skills, 'Skills'), stat(d.total_certificates, 'Certificates'),
    stat(d.total_education, 'Education records'), stat(d.total_experience, 'Experience records'), stat(d.total_messages, 'Messages', d.unread_messages + ' unread'), stat(cvN, 'CV downloads')),
    await statsBox(),
    h('div', { class: 'box' }, h('h3', { text: 'Recent messages' }), d.recent_messages.length ? d.recent_messages.map((m) =>
      h('p', {}, h('a', { href: '#/messages' }, (m.is_read ? '' : '● ') + m.subject), h('span', { class: 'muted', text: ' — ' + m.sender_name + ', ' + m.created_at }))) : h('p', { class: 'muted', text: 'No messages yet.' })));
}

// Visitor statistics: total visits, last 14 days, most viewed projects (counters written by stats.js).
async function statsBox() {
  const day = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
  let total = 0, daily = {}, views = [], titles = {};
  try { const s = await getDoc(doc(db, 'stats', 'site')); total = s.exists() ? s.data().page_views || 0 : 0; } catch {}
  try { (await getDocs(fs.query(collection(db, 'viewsDaily'), fs.where(fs.documentId(), '>=', day(13))))).docs.forEach((d) => (daily[d.id] = d.data().views || 0)); } catch {}
  try { (await getDocs(collection(db, 'projects'))).docs.forEach((d) => (titles[d.id] = d.data().title || d.id)); } catch {}
  try { views = (await getDocs(collection(db, 'projectViews'))).docs.map((d) => ({ id: d.id, n: d.data().views || 0 })).filter((v) => titles[v.id]).sort((a, b) => b.n - a.n).slice(0, 5); } catch {}
  const days = Array.from({ length: 14 }, (_, i) => day(13 - i)), vals = days.map((d) => daily[d] || 0), max = Math.max(1, ...vals);
  const week = vals.slice(7).reduce((a, b) => a + b, 0), todayN = vals[13];
  return h('div', { class: 'box' }, h('h3', { text: 'Visitors' }),
    h('p', { class: 'muted', text: 'Total visits: ' + total + ' · last 7 days: ' + week + ' · today: ' + todayN + ' (UTC day). One visit = one browser session; your own browser is not counted.' }),
    h('div', { class: 'bars', role: 'img', 'aria-label': 'Visits per day, last 14 days' }, vals.map((v, i) => h('div', { title: days[i] + ': ' + v, style: 'height:' + Math.max(3, Math.round(v / max * 100)) + '%' }))),
    h('h3', { text: 'Most viewed projects' }),
    views.length ? h('ol', { class: 'topn' }, views.map((v) => h('li', {}, titles[v.id] + ' — ', h('b', { text: v.n })))) : h('p', { class: 'muted', text: 'No project views yet.' }));
}

async function messagesView() {
  const st = state.messages ||= { page: 1, q: '', status: '' };
  const q = h('input', { type: 'search', placeholder: 'Search messages…', 'aria-label': 'Search messages' }); q.value = st.q;
  const sel = h('select', { 'aria-label': 'Filter' }, [['', 'Inbox'], ['unread', 'Unread'], ['read', 'Read'], ['replied', 'Replied'], ['archived', 'Archived']].map(([v, t]) => h('option', { value: v, text: t }))); sel.value = st.status;
  const body = h('div');
  const markAll = h('button', { class: 'btn', type: 'button', text: 'Mark all as read' }), csvBtn = h('button', { class: 'btn', type: 'button', text: 'Download (.csv)' });
  markAll.onclick = async () => {
    try { const un = (await all('messages')).filter((x) => !x.is_read); if (!un.length) return toast('No unread messages'); await Promise.all(un.map((x) => updateDoc(doc(db, 'messages', x.id), { is_read: true }))); toast(un.length + ' marked as read'); load(); unreadBadge(); } catch (e) { toast(e.message); }
  };
  csvBtn.onclick = async () => {
    try {
      const cell = (v) => { let t = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; };
      const rows = (await all('messages')).sort((a, b) => ms(b.created_at) - ms(a.created_at));
      const lines = [['Date', 'Name', 'Email', 'Subject', 'Message', 'Read', 'Status', 'Note']].concat(rows.map((x) => [iso(x.created_at), x.name, x.email, x.subject, x.message, x.is_read ? 'yes' : 'no', x.status || 'new', x.note || ''])).map((r) => r.map(cell).join(','));
      const a = h('a', { href: URL.createObjectURL(new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })), download: 'messages-' + new Date().toISOString().slice(0, 10) + '.csv' });
      document.body.append(a); a.click(); a.remove(); toast('Downloaded ' + rows.length + ' messages');
    } catch (e) { toast(e.message); }
  };
  render(h('h2', { text: 'Messages' }), h('div', { class: 'toolbar' }, q, sel, markAll, csvBtn), body);
  const load = async () => {
    try {
      const { data, meta } = await api('/admin/messages?' + new URLSearchParams({ page: st.page, per_page: 15, q: st.q, status: st.status }));
      body.replaceChildren(data.length ? h('div', { class: 'tbl' }, h('table', {}, h('thead', {}, h('tr', {}, ['From', 'Subject', 'Status', 'Date'].map((t) => h('th', { text: t })), h('th'))),
        h('tbody', {}, data.map((m) => h('tr', { class: m.is_read ? '' : 'unread' }, h('td', { text: m.sender_name }), h('td', { text: m.subject }), h('td', {}, h('span', { class: 'badge' + (m.status === 'replied' ? ' on' : ''), text: m.status }), m.note ? h('span', { class: 'muted', title: m.note, text: ' 📝' }) : ''), h('td', { text: m.created_at }),
          h('td', { class: 'act' }, h('button', { class: 'btn sm', onclick: () => openMsg(m.id, load) }, 'Open'), ' ',
            h('button', { class: 'btn sm danger', onclick: async () => { if (confirm('Delete this message?')) { await api('/admin/messages/' + m.id, { method: 'DELETE' }); load(); } } }, 'Delete'))))))) : h('p', { class: 'muted', text: 'No messages.' }),
        meta.total_pages > 1 && h('div', { class: 'pager' }, h('button', { class: 'btn sm', disabled: st.page <= 1, onclick: () => { st.page--; load(); } }, '‹ Prev'), `Page ${meta.page} of ${meta.total_pages}`,
          h('button', { class: 'btn sm', disabled: st.page >= meta.total_pages, onclick: () => { st.page++; load(); } }, 'Next ›')));
    } catch (e) { body.replaceChildren(h('p', { class: 'bad', text: e.message })); }
  };
  let t; q.oninput = () => { clearTimeout(t); t = setTimeout(() => { st.q = q.value; st.page = 1; load(); }, 300); };
  sel.onchange = () => { st.status = sel.value; st.page = 1; load(); };
  load();
}
async function openMsg(id, refresh) {
  const m = (await api('/admin/messages/' + id)).data;
  if (!m.is_read) { await api('/admin/messages/' + id, { method: 'PATCH', body: { is_read: true } }); m.is_read = true; refresh(); }
  const phone = (String(m.message).match(/\+?\d[\d\s().-]{7,}\d/) || [])[0], tgm = String(m.message).match(/(?:^|[\s(])@([A-Za-z0-9_]{5,32})\b/), tg = tgm && tgm[1];
  let wa = phone ? phone.replace(/\D/g, '') : ''; if (/^0\d{9}$/.test(wa)) wa = '251' + wa.slice(1); if (wa.length < 9 || wa.length > 15) wa = '';
  const toggle = h('button', { class: 'btn', onclick: async () => { await api('/admin/messages/' + id, { method: 'PATCH', body: { is_read: !m.is_read } }); dlg.close(); refresh(); } }, 'Mark as ' + (m.is_read ? 'unread' : 'read'));
  const stSel = h('select', { 'aria-label': 'Status' }, [['new', 'New'], ['replied', 'Replied'], ['archived', 'Archived']].map(([v, t]) => h('option', { value: v, text: t }))); stSel.value = m.status || 'new';
  const note = h('textarea', { rows: 3, maxlength: 2000, placeholder: 'Private note (only you can see this)', 'aria-label': 'Private note' }); note.value = m.note || '';
  const saveSt = h('button', { class: 'btn primary', type: 'button', text: 'Save status & note', onclick: async () => { try { await api('/admin/messages/' + id, { method: 'PATCH', body: { status: stSel.value, note: note.value } }); toast('Saved'); dlg.close(); refresh(); unreadBadge(); } catch (e) { toast(e.message); } } });
  openDlg(h('h2', { text: m.subject }), h('p', { class: 'muted', text: `${m.sender_name} <${m.sender_email}> · ${m.created_at}` }), h('div', { class: 'msgbody', text: m.message }),
    h('div', { class: 'msgf' }, h('label', {}, 'Status', stSel), h('label', {}, 'Private note', note), h('p', {}, saveSt)),
    h('p', { class: 'msgact' }, h('a', { class: 'btn primary', href: 'mailto:' + encodeURIComponent(m.sender_email).replace('%40', '@') + '?subject=' + encodeURIComponent('Re: ' + m.subject) }, 'Reply by email'), ' ',
      wa ? h('a', { class: 'btn', target: '_blank', rel: 'noopener noreferrer', href: 'https://wa.me/' + wa + '?text=' + encodeURIComponent('Hello ' + m.sender_name + ', thank you for your message (' + m.subject + ').') }, 'Reply on WhatsApp') : '', ' ',
      tg ? h('a', { class: 'btn', target: '_blank', rel: 'noopener noreferrer', href: 'https://t.me/' + tg }, 'Reply on Telegram') : '', ' ',
      h('button', { class: 'btn', type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(m.sender_email); toast('Email copied'); } catch { toast('Could not copy'); } } }, 'Copy email'), ' ', toggle));
}

const lastBackupAt = () => { try { const v = localStorage.getItem('lastBackup'); const d = v && new Date(v); return d && !Number.isNaN(+d) ? d : null; } catch { return null; } };
async function downloadBackup(prefix) {
  const dump = {}; for (const n of BACKUP_COLLECTIONS) dump[n] = await all(n);
  const b = makeBackup(dump), txt = JSON.stringify(b), items = Object.values(b.collections).reduce((s, l) => s + l.length, 0);
  const a = h('a', { href: URL.createObjectURL(new Blob([txt], { type: 'application/json' })), download: prefix + '-' + new Date().toISOString().slice(0, 10) + '.json' });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 8000);
  if (prefix === 'portfolio-backup') { try { localStorage.setItem('lastBackup', new Date().toISOString()); } catch {} }
  return items;
}
function backupNotice() {   // reminder on the Overview page when the last backup from this device is older than 30 days
  const l = lastBackupAt(), days = l ? Math.floor((Date.now() - +l) / 864e5) : null;
  if (days !== null && days <= 30) return null;
  return h('div', { class: 'box' }, h('b', { text: days === null ? 'No backup yet from this device. ' : 'Your last backup is ' + days + ' days old. ' }), h('a', { href: '#/account', text: 'Make a backup now' }));
}
function accountView() {
  const fields = [S('current_password', 'Current password', { t: 'password', req: 1 }), S('new_password', 'New password (min 12 characters)', { t: 'password', req: 1 }), S('confirm_password', 'Confirm new password', { t: 'password', req: 1 })];
  const form = h('form', { class: 'f', novalidate: true }, fields.map((f) => [h('label', {}, f.l, h('input', { type: 'password', name: f.n, autocomplete: f.n === 'current_password' ? 'current-password' : 'new-password', required: true })), h('small', { class: 'err', 'data-for': f.n })]));
  const btn = h('button', { class: 'btn primary', type: 'submit', text: 'Change password' }); form.append(btn);
  form.onsubmit = async (e) => {
    e.preventDefault(); btn.disabled = true;
    try { await api('/admin/change-password', { method: 'POST', body: Object.fromEntries(new FormData(form)) }); form.reset(); showErrors(form, {}); toast('Password updated'); }
    catch (er) { showErrors(form, er); toast(er.message); } finally { btn.disabled = false; }
  };
  const lastP = h('p', { class: 'muted' }), bk = h('button', { class: 'btn primary', type: 'button', text: 'Download backup (.json)' });
  bk.onclick = async () => {
    bk.disabled = true; bk.textContent = 'Preparing…';
    try { const n = await downloadBackup('portfolio-backup'); lastP.textContent = 'Last backup from this device: ' + new Date().toISOString().slice(0, 10); toast('Backup downloaded (' + n + ' items)'); }
    catch (er) { toast('Backup failed: ' + er.message); } finally { bk.disabled = false; bk.textContent = 'Download backup (.json)'; }
  };
  // Restore: reads a backup file, shows what is inside, saves a safety copy of the CURRENT data first, then writes. Never deletes anything.
  const file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true }), rs = h('button', { class: 'btn', type: 'button', text: 'Restore from a backup file…' });
  rs.onclick = () => file.click();
  file.onchange = async () => {
    const f = file.files[0]; file.value = ''; if (!f) return;
    if (f.size > 60e6) return toast('That file is too large to be a backup.');
    const p = parseBackup(await f.text()); if (!p.ok) return toast(p.error);
    const lines = Object.entries(p.collections).map(([n, l]) => n + ': ' + l.length).join('\n');
    if (!confirm(`Restore ${p.total} items from this backup${p.created ? ' (made on ' + p.created + ')' : ''}?\n\n${lines}\n${p.skipped.length ? '\nSkipped: ' + p.skipped.length + ' item(s) that were not valid.\n' : ''}\nItems with the same ID are replaced by the backup version. Nothing is deleted. Your current data is downloaded first as a safety copy.\n\nContinue?`)) return;
    rs.disabled = true;
    try {
      toast('Saving a safety copy of your current data…'); await downloadBackup('portfolio-before-restore');
      let batch = fs.writeBatch(db), ops = 0, bytes = 0, done = 0;
      const flush = async () => { if (ops) { await batch.commit(); batch = fs.writeBatch(db); ops = 0; bytes = 0; } };
      for (const [col, list] of Object.entries(p.collections)) for (const d of list) {
        const data = decodeValue(d.data, (iso) => fs.Timestamp.fromDate(new Date(iso))), size = JSON.stringify(data).length;
        if (ops >= 200 || bytes + size > 4e6) await flush();   // keep every request small (photos live inside the documents)
        batch.set(doc(db, col, d.id), data); ops++; bytes += size; done++; if (done % 20 === 0) toast(`Restoring… ${done}/${p.total}`);
      }
      await flush(); toast(`Restored ${done} items.`); catCache = null;
    } catch (er) { toast('Restore failed: ' + er.message + ' (your safety copy was downloaded)'); } finally { rs.disabled = false; }
  };
  const last = lastBackupAt(); lastP.textContent = last ? 'Last backup from this device: ' + last.toISOString().slice(0, 10) : 'No backup made from this device yet.';
  render(h('h2', { text: 'Account' }), h('div', { class: 'box' }, form), h('div', { class: 'box' }, h('h3', { text: 'Backup and restore' }),
    h('p', { class: 'muted', text: 'Saves everything you wrote and uploaded (profile, projects, gallery, journey, blog, messages, settings…) to one file on your phone. Do it once a month and keep the file somewhere safe (Telegram "Saved messages", Google Drive).' }),
    lastP, h('div', { class: 'btns' }, bk, rs), file));
}

// ---- routing & auth ----
const PAGES = [['dashboard', 'Overview'], ['profile', 'Profile'], ['skills', 'Skills'], ['projects', 'Projects'], ['gallery', 'Gallery'], ['journey', 'Journey'], ['learning', 'Learning'], ['learn', 'Learn'], ['awards', 'Awards'], ['project-categories', 'Categories'], ['education', 'Education'],
  ['certificates', 'Certificates'], ['experience', 'Experience'], ['services', 'Services'], ['testimonials', 'Testimonials'], ['faqs', 'FAQ'], ['posts', 'Blog'], ['social-links', 'Social Links'], ['messages', 'Messages'], ['settings', 'Settings'], ['account', 'Account']];
$('#nav').replaceChildren(...PAGES.map(([k, t]) => h('a', { href: '#/' + k, 'data-k': k, text: t })));

async function unreadBadge() {
  try {
    const n = (await all('messages')).filter((x) => !x.is_read).length, a = document.querySelector('#nav a[data-k="messages"]');
    if (a) a.textContent = 'Messages' + (n ? ' (' + n + ' new)' : '');
    let p = 0; try { p = (await all('testimonials')).filter((x) => x.status === 'pending').length; } catch {}
    const ta = document.querySelector('#nav a[data-k="testimonials"]'); if (ta) ta.textContent = 'Testimonials' + (p ? ' (' + p + ' new)' : '');
    document.title = (n + p ? '(' + (n + p) + ') ' : '') + 'Admin';
  } catch {}
}
// Gallery: add many photos in one go (each becomes a published item; add titles later if you like).
function galleryBulk() {
  const input = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', multiple: true }), msg = h('p', { class: 'muted' });
  const btn = h('button', { class: 'btn primary', type: 'button' }, 'Upload selected photos');
  btn.onclick = async () => {
    const files = [...input.files]; if (!files.length) { msg.textContent = 'Choose photos first.'; return; }
    btn.disabled = true; let ok = 0;
    for (const [i, f] of files.entries()) {
      msg.textContent = `Uploading ${i + 1} of ${files.length}…`;
      try { await addDoc(collection(db, 'gallery'), { media_type: 'photo', photo_url: await toDataUrl(f, false), title: '', caption: '', display_order: 0, status: 'active', created_at: Date.now() }); ok++; } catch {}
    }
    toast(ok + ' of ' + files.length + ' photos added'); route();
  };
  return h('div', { class: 'box' }, h('h3', { text: 'Add many photos at once' }),
    h('p', { class: 'muted', text: 'Select several photos from your phone. They are shrunk automatically and appear on the site straight away. For videos use "+ Add item" below.' }), input, ' ', btn, msg);
}

async function route() {
  const key = location.hash.replace('#/', '') || 'dashboard';
  unreadBadge();
  document.querySelectorAll('#nav a').forEach((a) => a.classList.toggle('on', a.dataset.k === key));
  try {
    if (key === 'dashboard') await dashboardView();
    else if (key === 'profile') await singleView('Profile', '/admin/profile', PROFILE);
    else if (key === 'settings') await singleView('Website Settings', '/admin/settings', SETTINGS);
    else if (key === 'messages') await messagesView();
    else if (key === 'account') accountView();
    else if (RES[key]) { await listView(key); if (key === 'gallery') view.insertBefore(galleryBulk(), view.children[1]); }
    else location.hash = '#/dashboard';
  } catch (e) { if (e.message !== 'Not authenticated') render(h('p', { class: 'bad', text: e.message })); }
}
window.addEventListener('hashchange', route);

function showLogin(msg = '') { clearTimeout(idleT); clearTimeout(warnT); $('#app').hidden = true; $('#login').hidden = false; $('#loginMsg').textContent = msg; }
async function showApp() { try { localStorage.setItem('noStats', '1'); } catch {} $('#login').hidden = true; $('#app').hidden = false; armIdle(); await route(); }
$('#loginForm').onsubmit = async (e) => {
  e.preventDefault();
  const f = e.target, btn = f.querySelector('button'); btn.disabled = true; $('#loginMsg').textContent = '';
  try { await api('/admin/login', { method: 'POST', body: { username: f.username.value.trim(), password: f.password.value } }); f.reset(); showApp(); }
  catch (er) { $('#loginMsg').textContent = er.message; } finally { btn.disabled = false; }
};
$('#logout').onclick = async () => { try { await api('/admin/logout', { method: 'POST' }); } catch {} catFlush(); showLogin(); };
const catFlush = () => { catCache = null; Object.keys(state).forEach((k) => delete state[k]); };

// Auto log-out after 20 minutes without activity (warning at 19 minutes).
let idleT, warnT, lastAct = Date.now(); const IDLE = 20 * 60e3;
async function idleOut() { try { await au.signOut(auth); } catch {} catFlush(); showLogin('You were logged out after 20 minutes without activity. Please log in again.'); }
function armIdle() {
  lastAct = Date.now(); clearTimeout(idleT); clearTimeout(warnT); if ($('#app').hidden) return;
  warnT = setTimeout(() => toast('You will be logged out in 1 minute because of no activity.'), IDLE - 60e3); idleT = setTimeout(idleOut, IDLE);
}
['pointerdown', 'keydown', 'touchstart', 'scroll'].forEach((ev) => window.addEventListener(ev, armIdle, { passive: true }));
document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('#app').hidden && Date.now() - lastAct > IDLE) idleOut(); });
(async function init() {
  try { await api('/admin/me'); showApp(); } catch { showLogin(); }
})();
