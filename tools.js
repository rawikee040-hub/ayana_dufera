'use strict';
// Free tools page: date converter, GPA calculator, VAT calculator. Runs entirely in the visitor's browser; nothing is sent or stored.
import './i18n.js';                       // language selector handling (sets <html lang> and fires "langchange")
import { countVisit } from './stats.js';
import { openShare } from './share.js';
const $ = (s) => document.querySelector(s), root = document.documentElement;
function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); }
  kids.flat().forEach((c) => { if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); });
  return e;
}

// ---------- text in 3 languages ----------
const EN = {
  back: '← Back to home', title: 'Free tools', intro: 'Small tools for everyday use. Free, no sign-up, and nothing you type is stored or sent anywhere.',
  d_title: 'Ethiopian ↔ Gregorian date converter', d_intro: 'Convert any date between the Ethiopian and the Gregorian (European) calendar.',
  d_mode: 'Convert from', d_g2e: 'Gregorian → Ethiopian', d_e2g: 'Ethiopian → Gregorian', d_year: 'Year', d_month: 'Month', d_day: 'Day', d_today: 'Today', d_bad: 'This date does not exist. Please check the day, month and year.',
  d_gres: 'Gregorian date', d_eres: 'Ethiopian date',
  g_title: 'GPA / CGPA calculator', g_intro: 'Add your courses to get your semester GPA, and your new cumulative GPA if you enter your previous result.',
  g_course: 'Course (optional)', g_credit: 'Credit hours', g_grade: 'Grade', g_add: '+ Add course', g_prev_c: 'Previous CGPA (optional)', g_prev_h: 'Previous credit hours (optional)', g_sem: 'Semester GPA', g_cum: 'New cumulative GPA', g_none: 'Enter credit hours to see your GPA.',
  g_note: 'Uses a common 4.0 scale (A = 4, A- = 3.75, B+ = 3.5, B = 3 …). Your university may use a different scale, so check your grade report.',
  v_title: 'VAT calculator', v_intro: 'Add VAT to a price, or find the VAT inside a price that already includes it.', v_amount: 'Amount (birr)', v_rate: 'VAT rate (%)', v_mode: 'What do you want to do?', v_add: 'Add VAT to this price', v_rem: 'This price already includes VAT',
  v_net: 'Price without VAT', v_vat: 'VAT', v_total: 'Total price', v_birr: 'birr', v_note: 'The standard VAT rate in Ethiopia is 15%. Change it if the rate changes or for another country.',
  remove: 'Remove', share: 'Share',
  gm: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  em: ['Meskerem', 'Tikimt', 'Hidar', 'Tahsas', 'Tir', 'Yekatit', 'Megabit', 'Miazia', 'Ginbot', 'Sene', 'Hamle', 'Nehase', 'Pagume'],
  wd: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
};
const OM = { ...EN,
  back: '← Gara fuulaatti deebi\'i', title: 'Meeshaalee bilisaa', intro: 'Meeshaalee xixiqqaa fayyadama guyyaa guyyaatiif. Bilisaa dha, galmee hin barbaachisu, waan barreessitan kamiyyuu hin kuufamu.',
  d_title: 'Jijjiirraa guyyaa Itoophiyaa ↔ Gregorian', d_intro: 'Guyyaa kamiyyuu kaalaandarii Itoophiyaa fi Gregorian gidduutti jijjiiri.',
  d_mode: 'Irraa jijjiiri', d_g2e: 'Gregorian → Itoophiyaa', d_e2g: 'Itoophiyaa → Gregorian', d_year: 'Waggaa', d_month: 'Ji\'a', d_day: 'Guyyaa', d_today: 'Har\'a', d_bad: 'Guyyaan kun hin jiru. Maaloo guyyaa, ji\'aa fi waggaa mirkaneessaa.',
  d_gres: 'Guyyaa Gregorian', d_eres: 'Guyyaa Itoophiyaa',
  g_title: 'Herrega GPA / CGPA', g_intro: 'Koorsiiwwan keessan itti dabaluun GPA kutaa barnootaa argadhaa; bu\'aa duraanii yoo galchitan CGPA haaraa argattu.',
  g_course: 'Koorsii (barbaachisaa yoo ta\'e)', g_credit: 'Sa\'aatii kireediitii', g_grade: 'Qabxii (Grade)', g_add: '+ Koorsii dabali', g_prev_c: 'CGPA duraanii (barbaachisaa yoo ta\'e)', g_prev_h: 'Sa\'aatii kireediitii duraanii (barbaachisaa yoo ta\'e)', g_sem: 'GPA kutaa barnootaa', g_cum: 'CGPA haaraa', g_none: 'GPA ilaaluuf sa\'aatii kireediitii galchaa.',
  g_note: 'Sadarkaa 4.0 beekamaa fayyadama (A = 4, A- = 3.75, B+ = 3.5, B = 3 …). Yuunivarsiitiin keessan sadarkaa biraa fayyadamuu danda\'a; waraqaa qabxii keessan ilaalaa.',
  v_title: 'Herrega VAT', v_intro: 'Gatii tokkotti VAT dabaluu, ykn gatii VAT of keessaa qabu keessaa VAT baasuu.', v_amount: 'Hanga (birrii)', v_rate: 'Dachaa VAT (%)', v_mode: 'Maal gochuu barbaaddu?', v_add: 'Gatii kanatti VAT dabali', v_rem: 'Gatiin kun VAT of keessaa qaba',
  v_net: 'Gatii VAT malee', v_vat: 'VAT', v_total: 'Gatii waliigalaa', v_birr: 'birrii', v_note: 'Dachaan VAT idilee Itoophiyaa 15% dha. Yoo jijjiirame ykn biyya biraaf jijjiiraa.',
  remove: 'Haqi', share: 'Qoodi',
};
const AM = { ...EN,
  back: '← ወደ መነሻ ተመለስ', title: 'ነፃ መሣሪያዎች', intro: 'ለዕለት ተዕለት አገልግሎት የሚውሉ ትናንሽ መሣሪያዎች። ነፃ ናቸው፣ ምዝገባ አያስፈልግም፣ የሚጽፉትም ምንም አይቀመጥም ወይም አይላክም።',
  d_title: 'የኢትዮጵያ ↔ የግሪጎሪያን ቀን መቀየሪያ', d_intro: 'ማንኛውንም ቀን በኢትዮጵያ እና በግሪጎሪያን (አውሮፓ) ዘመን አቆጣጠር መካከል ይቀይሩ።',
  d_mode: 'የሚቀየረው ከ', d_g2e: 'ግሪጎሪያን → ኢትዮጵያ', d_e2g: 'ኢትዮጵያ → ግሪጎሪያን', d_year: 'ዓመት', d_month: 'ወር', d_day: 'ቀን', d_today: 'ዛሬ', d_bad: 'ይህ ቀን የለም። እባክዎ ቀኑን፣ ወሩንና ዓመቱን ያረጋግጡ።',
  d_gres: 'የግሪጎሪያን ቀን', d_eres: 'የኢትዮጵያ ቀን',
  g_title: 'የGPA / CGPA ማስሊያ', g_intro: 'ኮርሶችዎን ያክሉና የሴሚስተር GPA ያግኙ፤ የቀድሞ ውጤትዎን ካስገቡ አዲሱን ድምር GPA ያያሉ።',
  g_course: 'ኮርስ (አማራጭ)', g_credit: 'ክሬዲት ሰዓት', g_grade: 'ውጤት (ግሬድ)', g_add: '+ ኮርስ ጨምር', g_prev_c: 'የቀድሞ CGPA (አማራጭ)', g_prev_h: 'የቀድሞ ክሬዲት ሰዓት (አማራጭ)', g_sem: 'የሴሚስተር GPA', g_cum: 'አዲስ ድምር GPA', g_none: 'GPA ለማየት ክሬዲት ሰዓት ያስገቡ።',
  g_note: 'የተለመደውን የ4.0 ስሌት ይጠቀማል (A = 4፣ A- = 3.75፣ B+ = 3.5፣ B = 3 …)። ዩኒቨርሲቲዎ የተለየ ስሌት ሊጠቀም ስለሚችል የውጤት ወረቀትዎን ያረጋግጡ።',
  v_title: 'የVAT ማስሊያ', v_intro: 'በዋጋ ላይ VAT ይጨምሩ፣ ወይም VAT የያዘ ዋጋ ውስጥ ያለውን VAT ያውጡ።', v_amount: 'መጠን (ብር)', v_rate: 'የVAT መጠን (%)', v_mode: 'ምን ማድረግ ይፈልጋሉ?', v_add: 'በዚህ ዋጋ ላይ VAT ጨምር', v_rem: 'ይህ ዋጋ VAT አካቷል',
  v_net: 'ያለ VAT ዋጋ', v_vat: 'VAT', v_total: 'ጠቅላላ ዋጋ', v_birr: 'ብር', v_note: 'በኢትዮጵያ መደበኛው የVAT መጠን 15% ነው። ከተቀየረ ወይም ለሌላ አገር ይቀይሩት።',
  remove: 'አስወግድ', share: 'አጋራ',
  gm: ['ጃንዋሪ', 'ፌብሩዋሪ', 'ማርች', 'ኤፕሪል', 'ሜይ', 'ጁን', 'ጁላይ', 'ኦገስት', 'ሴፕቴምበር', 'ኦክቶበር', 'ኖቬምበር', 'ዲሴምበር'],
  em: ['መስከረም', 'ጥቅምት', 'ኅዳር', 'ታኅሣሥ', 'ጥር', 'የካቲት', 'መጋቢት', 'ሚያዝያ', 'ግንቦት', 'ሰኔ', 'ሐምሌ', 'ነሐሴ', 'ጳጉሜ'],
  wd: ['እሑድ', 'ሰኞ', 'ማክሰኞ', 'ረቡዕ', 'ሐሙስ', 'ዓርብ', 'ቅዳሜ'],
};
OM.wd = ['Dilbata', 'Wiixata', 'Kibxata', 'Roobii', 'Kamisa', 'Jimaata', 'Sanbata'];
const L = () => ({ om: OM, am: AM }[root.lang] || EN);
const t = (k) => L()[k];
const live = [];                                   // [element, key] pairs refreshed when the language changes
const T = (tag, key, attrs = {}) => { const e = h(tag, attrs); e.textContent = t(key); live.push([e, key]); return e; };

// ---------- calendar maths (Julian Day Number) ----------
const EO = 1723856;
const gToJdn = (y, m, d) => { const a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3; return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045; };
const jdnToG = (j) => { const a = j + 32044, b = Math.floor((4 * a + 3) / 146097), c = a - Math.floor(146097 * b / 4), d = Math.floor((4 * c + 3) / 1461), e = c - Math.floor(1461 * d / 4), m = Math.floor((5 * e + 2) / 153); return { y: 100 * b + d - 4800 + Math.floor(m / 10), m: m + 3 - 12 * Math.floor(m / 10), d: e - Math.floor((153 * m + 2) / 5) + 1 }; };
const eToJdn = (y, m, d) => EO + 365 + 365 * (y - 1) + Math.floor(y / 4) + 30 * m + d - 31;
const jdnToE = (j) => { const r = (j - EO) % 1461, n = (r % 365) + 365 * Math.floor(r / 1460); return { y: 4 * Math.floor((j - EO) / 1461) + Math.floor(r / 365) - Math.floor(r / 1460), m: Math.floor(n / 30) + 1, d: (n % 30) + 1 }; };
const gValid = (y, m, d) => { const dt = new Date(Date.UTC(2000, m - 1, d)); dt.setUTCFullYear(y); return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d; };
const eValid = (y, m, d) => m >= 1 && m <= 13 && d >= 1 && d <= (m < 13 ? 30 : (y % 4 === 3 ? 6 : 5));

// ---------- tool 1: date converter ----------
function dateTool() {
  const mode = h('select', { id: 'dMode' }), yr = h('input', { type: 'number', inputmode: 'numeric', id: 'dY' }), mo = h('select', { id: 'dM' }), dy = h('input', { type: 'number', inputmode: 'numeric', min: 1, max: 31, id: 'dD' });
  const out = h('p', { class: 'out', role: 'status', 'aria-live': 'polite' });
  const fillMode = () => { const v = mode.value || 'g2e'; mode.replaceChildren(h('option', { value: 'g2e' }, t('d_g2e')), h('option', { value: 'e2g' }, t('d_e2g'))); mode.value = v; };
  const fillMonths = () => { const v = mo.value, names = mode.value === 'g2e' ? t('gm') : t('em'); mo.replaceChildren(...names.map((n, i) => h('option', { value: i + 1 }, n))); mo.value = v && +v <= names.length ? v : 1; };
  const setToday = () => { const n = new Date(), y = n.getFullYear(), m = n.getMonth() + 1, d = n.getDate(); if (mode.value === 'g2e') { yr.value = y; fillMonths(); mo.value = m; dy.value = d; } else { const e = jdnToE(gToJdn(y, m, d)); yr.value = e.y; fillMonths(); mo.value = e.m; dy.value = e.d; } calc(); };
  const calc = () => {
    const y = +yr.value, m = +mo.value, d = +dy.value, g2e = mode.value === 'g2e';
    if (!yr.value || !dy.value || !Number.isInteger(y) || !Number.isInteger(d) || (g2e ? !gValid(y, m, d) : !eValid(y, m, d)) || y < 1 || y > 9999) { out.className = 'out bad'; out.textContent = t('d_bad'); return; }
    const j = g2e ? gToJdn(y, m, d) : eToJdn(y, m, d), g = jdnToG(j), e = jdnToE(j), wd = t('wd')[(j + 1) % 7];
    out.className = 'out';
    const ge = (lab, txt) => [h('span', { class: 'muted' }, t(lab) + ': '), h('b', {}, txt), h('br')];
    out.replaceChildren(...ge('d_gres', `${t('gm')[g.m - 1]} ${g.d}, ${g.y}`), ...ge('d_eres', `${t('em')[e.m - 1]} ${e.d}, ${e.y}`), h('span', { class: 'muted' }, wd));
  };
  mode.onchange = () => { const g2e = mode.value === 'g2e'; const was = { y: +yr.value, m: +mo.value, d: +dy.value }; fillMonths(); /* convert the shown date to the other calendar */
    const prev = g2e ? 'e2g' : 'g2e'; if (was.y && was.d && (prev === 'g2e' ? gValid(was.y, was.m, was.d) : eValid(was.y, was.m, was.d))) { const j = prev === 'g2e' ? gToJdn(was.y, was.m, was.d) : eToJdn(was.y, was.m, was.d), c = g2e ? jdnToG(j) : jdnToE(j); yr.value = c.y; mo.value = c.m; dy.value = c.d; } calc(); };
  [yr, mo, dy].forEach((x) => x.addEventListener('input', calc));
  const card = h('section', { class: 'card tool' }, T('h2', 'd_title'), T('p', 'd_intro', { class: 'muted' }),
    h('label', {}, T('span', 'd_mode'), mode),
    h('div', { class: 'row' }, h('label', {}, T('span', 'd_day'), dy), h('label', {}, T('span', 'd_month'), mo), h('label', {}, T('span', 'd_year'), yr)),
    h('div', { class: 'btns' }, (() => { const b = T('button', 'd_today', { class: 'btn', type: 'button' }); b.onclick = setToday; return b; })()), out);
  const refresh = () => { fillMode(); fillMonths(); calc(); };
  fillMode(); setToday(); return { card, refresh };
}

// ---------- tool 2: GPA ----------
const GRADES = [['A', 4], ['A-', 3.75], ['B+', 3.5], ['B', 3], ['B-', 2.75], ['C+', 2.5], ['C', 2], ['C-', 1.75], ['D', 1], ['F', 0]];
function gpaTool() {
  const rows = h('div'), out = h('p', { class: 'out', role: 'status', 'aria-live': 'polite' });
  const pc = h('input', { type: 'number', inputmode: 'decimal', min: 0, max: 4, step: '0.01' }), ph = h('input', { type: 'number', inputmode: 'decimal', min: 0, step: '0.5' });
  const calc = () => {
    let pts = 0, cr = 0;
    rows.querySelectorAll('.crs').forEach((r) => { const c = parseFloat(r.querySelector('.cr').value), g = parseFloat(r.querySelector('.gr').value); if (c > 0 && c <= 40 && !isNaN(g)) { cr += c; pts += c * g; } });
    if (!cr) { out.className = 'out'; out.textContent = t('g_none'); return; }
    const sem = pts / cr, p = parseFloat(pc.value), hr = parseFloat(ph.value), parts = [h('span', { class: 'muted' }, t('g_sem') + ': '), h('b', {}, sem.toFixed(2))];
    if (p >= 0 && p <= 4 && hr > 0) parts.push(h('br'), h('span', { class: 'muted' }, t('g_cum') + ': '), h('b', {}, ((p * hr + pts) / (hr + cr)).toFixed(2)));
    out.className = 'out'; out.replaceChildren(...parts);
  };
  const addRow = () => {
    const gr = h('select', { class: 'gr' }, GRADES.map(([g, p]) => h('option', { value: p }, g + ' (' + p + ')'))), cr = h('input', { class: 'cr', type: 'number', inputmode: 'decimal', min: 0.5, max: 40, step: '0.5' });
    const rm = T('button', 'remove', { class: 'btn ghost', type: 'button' }); const row = h('div', { class: 'crs' }, h('label', {}, T('span', 'g_course'), h('input', { type: 'text', maxlength: 60 })), h('label', {}, T('span', 'g_credit'), cr), h('label', {}, T('span', 'g_grade'), gr), rm);
    rm.onclick = () => { if (rows.children.length > 1) { row.remove(); calc(); } }; row.addEventListener('input', calc); rows.append(row);
  };
  for (let i = 0; i < 3; i++) addRow();
  [pc, ph].forEach((x) => x.addEventListener('input', calc));
  const add = T('button', 'g_add', { class: 'btn', type: 'button' }); add.onclick = () => { addRow(); };
  const card = h('section', { class: 'card tool' }, T('h2', 'g_title'), T('p', 'g_intro', { class: 'muted' }), rows, h('div', { class: 'btns' }, add),
    h('div', { class: 'row' }, h('label', {}, T('span', 'g_prev_c'), pc), h('label', {}, T('span', 'g_prev_h'), ph)), out, T('small', 'g_note'));
  return { card, refresh: calc };
}

// ---------- tool 3: VAT ----------
function vatTool() {
  const amt = h('input', { type: 'number', inputmode: 'decimal', min: 0, step: '0.01' }), rate = h('input', { type: 'number', inputmode: 'decimal', min: 0, max: 100, step: '0.1', value: '15' }), mode = h('select');
  const out = h('p', { class: 'out', role: 'status', 'aria-live': 'polite' });
  const fillMode = () => { const v = mode.value || 'add'; mode.replaceChildren(h('option', { value: 'add' }, t('v_add')), h('option', { value: 'rem' }, t('v_rem'))); mode.value = v; };
  const money = (n) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ' + t('v_birr');
  const calc = () => {
    const a = parseFloat(amt.value), r = parseFloat(rate.value);
    if (!(a >= 0) || !(r >= 0)) { out.className = 'out'; out.textContent = ''; return; }
    const net = mode.value === 'add' ? a : a / (1 + r / 100), vat = mode.value === 'add' ? a * r / 100 : a - net, total = net + vat;
    out.className = 'out';
    out.replaceChildren(h('span', { class: 'muted' }, t('v_net') + ': '), h('b', {}, money(net)), h('br'), h('span', { class: 'muted' }, t('v_vat') + ` (${r}%): `), h('b', {}, money(vat)), h('br'), h('span', { class: 'muted' }, t('v_total') + ': '), h('b', {}, money(total)));
  };
  [amt, rate, mode].forEach((x) => x.addEventListener('input', calc));
  const card = h('section', { class: 'card tool' }, T('h2', 'v_title'), T('p', 'v_intro', { class: 'muted' }),
    h('label', {}, T('span', 'v_mode'), mode), h('div', { class: 'row' }, h('label', {}, T('span', 'v_amount'), amt), h('label', {}, T('span', 'v_rate'), rate)), out, T('small', 'v_note'));
  fillMode(); return { card, refresh: () => { fillMode(); calc(); } };
}

// ---------- page ----------
const tools = [dateTool(), gpaTool(), vatTool()];
$('#tools').replaceChildren(...tools.map((x) => x.card));
const applyLang = () => {
  live.forEach(([e, k]) => { e.textContent = t(k); });
  $('#tTitle').textContent = t('title'); $('#tIntro').textContent = t('intro'); $('#back').textContent = t('back');
  $('#shareBtn').textContent = (L().share || 'Share'); document.title = t('title') + ' | ' + ($('#brand').textContent || 'Portfolio'); tools.forEach((x) => x.refresh());
};
const applyTheme = (th, save) => { root.dataset.theme = th; const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = th === 'light' ? '#f5f7fc' : '#0d1321'; $('#themeBtn').setAttribute('aria-pressed', th === 'dark'); if (save) { try { localStorage.setItem('theme', th); } catch {} } };
applyTheme(root.dataset.theme === 'light' ? 'light' : 'dark', false);
$('#themeBtn').onclick = () => applyTheme(root.dataset.theme === 'dark' ? 'light' : 'dark', true);
$('#shareBtn').onclick = () => openShare({ url: location.href, title: document.title });
$('#year').textContent = new Date().getFullYear();
document.addEventListener('langchange', applyLang);
applyLang(); countVisit();
