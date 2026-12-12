'use strict';
// Share panel: native share (phone), WhatsApp, Telegram, Facebook, LinkedIn, X, email, copy link and a QR code (made in the browser, no external service).
import { tx } from './i18n.js';
const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); }
  kids.flat().forEach((c) => { if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); });
  return e;
};
const cleanUrl = (u) => { try { const x = new URL(u, location.href); x.hash = x.hash.startsWith('#/') ? '' : x.hash; return x.href; } catch { return location.href; } };

let dlg = null;
function build() {
  dlg = el('dialog', { class: 'sh', 'aria-label': 'Share' });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  document.body.append(dlg);
}

async function drawQr(box, url) {
  box.replaceChildren(el('p', { class: 'muted', text: '…' }));
  try {
    const { default: qrcode } = await import('./qr-lib.js');
    const qr = qrcode(0, 'M'); qr.addData(url); qr.make();
    const n = qr.getModuleCount(), quiet = 4, size = n + quiet * 2, scale = 8, cv = el('canvas', { width: size * scale, height: size * scale, role: 'img', 'aria-label': 'QR code', class: 'sh-qr' });
    const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = '#000';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) g.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
    const dl = el('a', { class: 'btn primary', href: '#', download: 'qr-code.png', text: tx('s_dl') });
    dl.onclick = (e) => { e.preventDefault(); cv.toBlob((b) => { const a = el('a', { href: URL.createObjectURL(b), download: 'qr-code.png' }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }); };
    box.replaceChildren(cv, el('p', { class: 'muted', text: tx('s_qr_note') }), dl);
  } catch { box.replaceChildren(el('p', { class: 'bad', text: tx('s_qr_err') })); }
}

export function openShare({ url, title, text } = {}) {
  if (!dlg) build();
  const u = cleanUrl(url || location.href), ttl = title || document.title, msg = text || ttl;
  const enc = encodeURIComponent, line = `${msg} ${u}`;
  const links = [
    ['WhatsApp', 'https://wa.me/?text=' + enc(line), 'wa'],
    ['Telegram', 'https://t.me/share/url?url=' + enc(u) + '&text=' + enc(msg), 'tg'],
    ['Facebook', 'https://www.facebook.com/sharer/sharer.php?u=' + enc(u), 'fb'],
    ['LinkedIn', 'https://www.linkedin.com/sharing/share-offsite/?url=' + enc(u), 'in'],
    ['X', 'https://twitter.com/intent/tweet?url=' + enc(u) + '&text=' + enc(msg), 'x'],
    [tx('s_email'), 'mailto:?subject=' + enc(ttl) + '&body=' + enc(line), 'em'],
  ];
  const qrBox = el('div', { class: 'sh-qrbox', hidden: true }), copyBtn = el('button', { class: 'btn', type: 'button', text: tx('s_copy') });
  copyBtn.onclick = async () => { try { await navigator.clipboard.writeText(u); } catch { const i = el('input', { value: u }); document.body.append(i); i.select(); try { document.execCommand('copy'); } catch {} i.remove(); } copyBtn.textContent = tx('s_copied'); setTimeout(() => { copyBtn.textContent = tx('s_copy'); }, 2200); };
  const qrBtn = el('button', { class: 'btn', type: 'button', text: tx('s_qr'), 'aria-expanded': 'false' });
  qrBtn.onclick = () => { qrBox.hidden = !qrBox.hidden; qrBtn.setAttribute('aria-expanded', String(!qrBox.hidden)); if (!qrBox.hidden && !qrBox.firstChild) drawQr(qrBox, u); };
  const native = navigator.share && el('button', { class: 'btn primary', type: 'button', text: tx('s_native'), onclick: () => navigator.share({ title: ttl, text: msg, url: u }).catch(() => {}) });
  dlg.replaceChildren(el('div', { class: 'dlg-in' },
    el('button', { class: 'icon-btn close', type: 'button', 'aria-label': 'Close', text: '×', onclick: () => dlg.close() }),
    el('h3', { text: tx('s_title') }), el('p', { class: 'muted sh-url', text: u }),
    el('div', { class: 'sh-grid' }, native, links.map(([n, href]) => el('a', { class: 'btn', href, target: '_blank', rel: 'noopener noreferrer', text: n })), copyBtn, qrBtn), qrBox));
  if (!dlg.open) dlg.showModal();
}
