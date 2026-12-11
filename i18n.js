// Interface translations (English / Afaan Oromoo / Amharic). Your own content (bio, projects...) stays as you typed it.
const T = {
  om: { n_home: 'Mana', n_about: "Waa'ee Koo", n_skills: 'Dandeettii', n_projects: 'Pirojektoota', n_education: 'Barnoota', n_certificates: 'Ragaalee', n_experience: 'Muuxannoo', n_services: 'Tajaajila', n_testimonials: "Ragaa Ba'umsaa", n_blog: 'Barruulee', n_contact: 'Na Qunnami',
    h_about: "Waa'ee Koo", h_skills: 'Dandeettii Teeknikaa', b_view: 'Pirojektoota Ilaali', b_hire: 'Na Qacaraa', b_cv: 'CV Buufadhu', b_contact: 'Na Qunnami',
    f_name: 'Maqaa guutuu', f_email: 'Teessoo imeelii', f_subject: 'Mata duree', f_msg: 'Ergaa', f_send: 'Ergaa Ergi', ph_search: 'Maqaa, meeshaa ykn ramaddii barbaadi', all_cat: 'Ramaddii hunda' },
  am: { n_home: 'መነሻ', n_about: 'ስለ እኔ', n_skills: 'ክህሎቶች', n_projects: 'ፕሮጀክቶች', n_education: 'ትምህርት', n_certificates: 'ሰርተፊኬቶች', n_experience: 'ልምድ', n_services: 'አገልግሎቶች', n_testimonials: 'ምስክርነቶች', n_blog: 'ብሎግ', n_contact: 'አግኙኝ',
    h_about: 'ስለ እኔ', h_skills: 'የቴክኒክ ክህሎቶች', b_view: 'ፕሮጀክቶችን ይመልከቱ', b_hire: 'ቅጠሩኝ', b_resume: 'ሪዙሜ (ለህትመት)', b_cv: 'CV ያውርዱ', b_contact: 'ያግኙኝ',
    f_name: 'ሙሉ ስም', f_email: 'ኢሜይል አድራሻ', f_subject: 'ርዕስ', f_msg: 'መልዕክት', f_send: 'መልዕክት ላክ', ph_search: 'በርዕስ፣ በመሣሪያ ወይም በምድብ ይፈልጉ', all_cat: 'ሁሉም ምድቦች' },
};
const els = [...document.querySelectorAll('[data-i18n]')], phs = [...document.querySelectorAll('[data-i18n-ph]')];
const text = (el) => (el.children.length ? [...el.childNodes].find((n) => n.nodeType === 3 && n.nodeValue.trim()) : el.firstChild);
els.forEach((el) => { const n = text(el); el._en = n ? n.nodeValue.trim() : ''; });
phs.forEach((el) => (el._en = el.placeholder));
export function setLang(l) {
  const t = T[l] || {};
  els.forEach((el) => { const v = t[el.dataset.i18n] || el._en, n = text(el); if (n) n.nodeValue = el.children.length ? v : v; });
  phs.forEach((el) => (el.placeholder = t[el.dataset.i18nPh] || el._en));
  document.documentElement.lang = T[l] ? l : 'en';
  try { localStorage.setItem('lang', l); } catch {}
  document.dispatchEvent(new CustomEvent('langchange', { detail: l }));
}
const sel = document.querySelector('#langSel');
let saved = 'en'; try { saved = localStorage.getItem('lang') || 'en'; } catch {}
sel.value = T[saved] ? saved : 'en';
sel.addEventListener('change', () => setLang(sel.value));
if (sel.value !== 'en') setLang(sel.value);
