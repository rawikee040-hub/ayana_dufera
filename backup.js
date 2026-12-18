'use strict';
// Backup and restore format for Admin > Account. No Firebase code here, so it can be tested anywhere.
// A backup is one JSON file: { format, version: 2, created, collections: { name: [ { id, data } ] } }.
// Dates are saved as { "__ts": "2026-12-12T08:00:00.000Z" } so a restore gives back the exact original date.
export const BACKUP_FORMAT = 'ayana-portfolio-backup';
// Every collection that holds YOUR content. (Visitor counters in stats/viewsDaily/projectViews are not content and are not saved.)
export const BACKUP_COLLECTIONS = ['profile', 'settings', 'categories', 'skills', 'projects', 'education', 'certificates', 'experience', 'services', 'testimonials', 'faqs', 'posts', 'socialLinks', 'gallery', 'projectMedia', 'journey', 'learning', 'lessons', 'awards', 'messages'];
const OK_ID = /^[A-Za-z0-9_-]{1,100}$/, ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/, MAX_DOC = 950000;   // Firestore documents are limited to 1 MB
const plain = (o) => o && typeof o === 'object' && !Array.isArray(o);

export function encodeValue(v) {
  if (v && typeof v === 'object') {
    if (typeof v.toDate === 'function') return { __ts: v.toDate().toISOString() };
    if (v instanceof Date) return { __ts: v.toISOString() };
    if (Array.isArray(v)) return v.map(encodeValue);
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, encodeValue(x)]));
  }
  return v;
}
export function decodeValue(v, makeTs) {
  if (Array.isArray(v)) return v.map((x) => decodeValue(x, makeTs));
  if (plain(v)) { const k = Object.keys(v); if (k.length === 1 && k[0] === '__ts' && typeof v.__ts === 'string' && !Number.isNaN(Date.parse(v.__ts))) return makeTs(v.__ts); return Object.fromEntries(Object.entries(v).map(([a, x]) => [a, decodeValue(x, makeTs)])); }
  return v;
}

// dump: { collectionName: [ { id, ...fields } ] }  (what the Admin's all() returns)
export function makeBackup(dump, now = new Date()) {
  const collections = {};
  for (const n of BACKUP_COLLECTIONS) collections[n] = (dump[n] || []).map(({ id, ...rest }) => ({ id, data: encodeValue(rest) }));
  return { format: BACKUP_FORMAT, version: 2, created: now.toISOString(), collections };
}

// Reads a backup file's text (new format, or the older "name: [ {id, ...fields} ]" files) and returns only what is safe to write.
export function parseBackup(text) {
  let j; try { j = JSON.parse(text); } catch { return { ok: false, error: 'This is not a valid backup file (cannot read it).' }; }
  if (!plain(j)) return { ok: false, error: 'This is not a portfolio backup file.' };
  const v2 = j.format === BACKUP_FORMAT && j.version === 2 && plain(j.collections), src = v2 ? j.collections : j, collections = {}, skipped = [];
  if (!v2 && j.format) return { ok: false, error: 'This backup was made by a newer version. Update the site files first.' };
  let total = 0;
  for (const [name, list] of Object.entries(src)) {
    if (!BACKUP_COLLECTIONS.includes(name)) { if (Array.isArray(list)) skipped.push(`${name} (unknown section)`); continue; }
    if (!Array.isArray(list)) continue;
    const docs = [];
    for (const item of list) {
      let id, data;
      if (v2) { id = item && item.id; data = item && item.data; }
      else if (plain(item)) { ({ id, ...data } = item); if (name === 'messages' && typeof data.created_at === 'string' && ISO.test(data.created_at)) data.created_at = { __ts: data.created_at }; }   // old files kept dates as plain text
      if (typeof id !== 'string' || !OK_ID.test(id) || !plain(data)) { skipped.push(`${name}: item without a valid id`); continue; }
      if (JSON.stringify(data).length > MAX_DOC) { skipped.push(`${name}/${id}: too large`); continue; }
      docs.push({ id, data });
    }
    if (docs.length) { collections[name] = docs; total += docs.length; }
  }
  if (!total) return { ok: false, error: 'This file has no portfolio data in it.' };
  return { ok: true, collections, total, skipped, created: typeof j.created === 'string' ? j.created.slice(0, 10) : '' };
}
