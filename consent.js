'use strict';
// Cookie / analytics consent. Google Analytics is loaded ONLY after the visitor taps "Accept".
// The choice is saved on the visitor's phone (localStorage "consent" = yes / no) and can be changed from "Cookie settings" in the footer.
import { tx } from './i18n.js';
const KEY = 'consent', waiting = []; let bar = null;
export const getConsent = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const blockedByBrowser = () => navigator.globalPrivacyControl === true || navigator.doNotTrack === '1';   // "Do not track" / Global Privacy Control = treat as "no"
export function whenConsented(fn) { if (getConsent() === 'yes' && !blockedByBrowser()) fn(); else waiting.push(fn); }
function choose(v) {
  const before = getConsent(); try { localStorage.setItem(KEY, v); } catch {}
  if (bar) { bar.remove(); bar = null; }
  if (v === 'yes' && !blockedByBrowser()) waiting.splice(0).forEach((f) => f());
  else if (before === 'yes' && v === 'no') location.reload();   // stops tracking that is already running
}
export function showConsent() {
  if (bar) bar.remove();
  const el = (t, a, ...k) => { const e = document.createElement(t); Object.entries(a).forEach(([n, v]) => (n === 'text' ? (e.textContent = v) : n === 'class' ? (e.className = v) : n.startsWith('on') ? e.addEventListener(n.slice(2), v) : e.setAttribute(n, v))); k.forEach((c) => e.append(c)); return e; };
  bar = el('div', { class: 'consent', role: 'dialog', 'aria-labelledby': 'cText', 'aria-live': 'polite' },
    el('p', { id: 'cText', text: tx('c_text') }),
    el('div', { class: 'consent-btns' },
      el('button', { class: 'btn primary', type: 'button', text: tx('c_accept'), onclick: () => choose('yes') }),
      el('button', { class: 'btn', type: 'button', text: tx('c_decline'), onclick: () => choose('no') })));
  document.body.append(bar);
}
export function initConsent() {
  if (getConsent() === null && !blockedByBrowser()) showConsent();
  document.querySelectorAll('[data-consent-open]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); showConsent(); }));
  document.addEventListener('langchange', () => { if (bar) showConsent(); });
}
