'use strict';
// Anonymous visit counters (no cookies, no personal data): total visits, visits per day, views per project.
// Counted once per browser session. Your own browser is skipped after you log in to admin.html.
import { db, fs } from './fb.js';
const { doc, setDoc, increment } = fs;
const skip = () => {
  try {
    return localStorage.getItem('noStats') === '1' || new URLSearchParams(location.search).has('demo') || ['localhost', '127.0.0.1'].includes(location.hostname) || navigator.webdriver === true;
  } catch { return false; }
};
const once = (key) => { try { if (sessionStorage.getItem(key)) return false; sessionStorage.setItem(key, '1'); } catch {} return true; };
const bump = (col, id, field) => { try { setDoc(doc(db, col, id), { [field]: increment(1) }, { merge: true }).catch(() => {}); } catch {} };
export const today = () => new Date().toISOString().slice(0, 10);   // UTC day, same in admin
export function countVisit() { if (skip() || !once('v:site')) return; bump('stats', 'site', 'page_views'); bump('viewsDaily', today(), 'views'); }
export function countProject(id) { if (!id || skip() || !once('v:p:' + id)) return; bump('projectViews', String(id), 'views'); }
