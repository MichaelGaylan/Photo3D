// Languages (P3D-039): English, Español, Français, Deutsch, Português.
// The app is written in English. A watcher translates every piece of text and every
// placeholder, title and label as it appears on screen, from the table in
// js/i18n-table.js: exact sentences, or patterns with {0}, {1} for numbers and names.
// Help has its own translated topics (js/help-*.js). Text inside [data-notr]
// (ticket messages, project names, the language list) is never touched.
import { ROWS } from './i18n-table.js';

export const LANGS = { en: 'English', es: 'Español', fr: 'Français', de: 'Deutsch', pt: 'Português' };
const COL = { es: 1, fr: 2, de: 3, pt: 4 };
const KEY = 'p3d.lang';

export function getLang() {
  let l = null;
  try { l = localStorage.getItem(KEY); } catch {}
  if (l && LANGS[l]) return l;
  for (const n of navigator.languages || [navigator.language || 'en']) { const p = String(n).slice(0, 2).toLowerCase(); if (LANGS[p]) return p; }
  return 'en';
}
export function setLang(l) { try { localStorage.setItem(KEY, l); } catch {} }

export const LANG = getLang();
const exact = new Map(), patterns = [];
if (LANG !== 'en') {
  const c = COL[LANG];
  for (const r of ROWS) {
    if (!r[c]) continue;
    if (r[0].includes('{')) {
      const names = [];
      const re = new RegExp('^' + r[0].replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{(\d)\}/g, (m, d) => { names.push(+d); return '([\\s\\S]+?)'; }) + '$');
      patterns.push({ re, names, out: r[c] });
    } else exact.set(r[0], r[c]);
  }
}

// Translate one string (English in, current language out). vars: { 0: ..., 1: ... }.
export function t(s, vars) {
  let out = s;
  if (LANG !== 'en') {
    const hit = tr(s);
    if (hit != null) out = hit;
  }
  if (vars) out = out.replace(/\{(\d)\}/g, (m, d) => (vars[d] != null ? vars[d] : m));
  return out;
}
function tr(s) {
  const k = s.trim();
  if (!k) return null;
  const e = exact.get(k);
  if (e != null) return s.replace(k, e);
  for (const p of patterns) {
    const m = p.re.exec(k);
    if (!m) continue;
    let out = p.out;
    p.names.forEach((d, i) => { const v = m[i + 1]; const sub = exact.get(v.trim()); out = out.replace('{' + d + '}', sub != null ? sub : v); });
    return s.replace(k, out);
  }
  return null;
}

const ATTRS = ['placeholder', 'title', 'aria-label'];
function skip(node) { const el = node.nodeType === 1 ? node : node.parentElement; return !el || !!el.closest('[data-notr],script,style'); }
function doText(n) { if (skip(n)) return; const v = tr(n.nodeValue); if (v != null && v !== n.nodeValue) n.nodeValue = v; }
function doEl(el) {
  if (skip(el)) return;
  for (const a of ATTRS) { const v = el.getAttribute(a); if (v) { const o = tr(v); if (o != null && o !== v) el.setAttribute(a, o); } }
}
function walk(root) {
  if (root.nodeType === 3) return doText(root);
  if (root.nodeType !== 1) return;
  doEl(root);
  for (const el of root.querySelectorAll('[placeholder],[title],[aria-label]')) doEl(el);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let n; while ((n = w.nextNode())) doText(n);
}

// Translate the page now and keep translating whatever the app writes later.
export function startI18n() {
  document.documentElement.lang = LANG;
  if (LANG === 'en') return;
  walk(document.body);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') doText(m.target);
      else if (m.type === 'attributes') doEl(m.target);
      else for (const n of m.addedNodes) walk(n);
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
