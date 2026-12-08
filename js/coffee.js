// "Buy me a coffee" (P3D-029, Gaylan's donate handoff 2026-12-08, same scheme as Dulypad).
// - Always there: a small cup link at the top of the menu and a donate button in About.
// - Gentle asks, taking turns: a soft card that drifts slowly along the bottom of the main
//   screen, or a little wiggling DONATE cup right after a relief file is exported.
// - Nothing for the first 3 days and 5 opens; then ONE ask every 2 weeks in total; nothing
//   for 90 days after any donate link is tapped; "Don't ask again" stops both for good.
// Every counter stays in this device's localStorage: nothing is sent anywhere. Tapping opens
// the Square page in a new tab; there is no payment code in the app.
import { DONATE_URL, APP_NAME } from './config.js';

const KEY = 'p3d.coffee';
const DAY = 86400000, ASK_GAP = 14 * DAY, AFTER_DONATE = 90 * DAY;

const info = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const save = (c) => { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch {} };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// The Donate cup tile (Gaylan's "Real Espresso" icon, from Dulypad). Each copy gets its own gradient ids.
let cupN = 0;
export function cupSvg() {
  const k = 'q' + (++cupN);
  return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" class="cupsvg" aria-hidden="true" focusable="false"><defs><radialGradient id="cbgK" cx="50%" cy="30%" r="75%"><stop offset="0" stop-color="#5e3c25"/><stop offset="1" stop-color="#24140b"/></radialGradient><linearGradient id="cbdK" x1="0" x2="1"><stop offset="0" stop-color="#c9c1b4"/><stop offset=".22" stop-color="#fff"/><stop offset=".55" stop-color="#ece7df"/><stop offset="1" stop-color="#a9a093"/></linearGradient><radialGradient id="ccfK" cx="50%" cy="40%" r="60%"><stop offset="0" stop-color="#dca067"/><stop offset=".5" stop-color="#9b5a2b"/><stop offset="1" stop-color="#5a3015"/></radialGradient><radialGradient id="cshK"><stop offset="0" stop-color="#000" stop-opacity=".35"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs><rect width="100" height="100" rx="24" fill="url(#cbgK)"/><g class="steam" fill="none" stroke="#fff" stroke-opacity=".38" stroke-width="2.6" stroke-linecap="round"><path d="M43 26c-3-3 3-5.5 0-9.5"/><path d="M55 26c-3-3 3-5.5 0-9.5"/></g><ellipse cx="50" cy="69" rx="38" ry="9.5" fill="#000" fill-opacity=".35"/><ellipse cx="50" cy="66.5" rx="37" ry="9" fill="#efebe4"/><ellipse cx="50" cy="65.5" rx="23" ry="5" fill="#d3ccc1"/><ellipse cx="50" cy="65" rx="17" ry="3.5" fill="url(#cshK)"/><path d="M68.5 40.5c9-3 13.5 3 10 9.5-2.6 4.8-8.4 7-12.6 6" fill="none" stroke="#d9d3c9" stroke-width="4.2" stroke-linecap="round"/><path d="M29 38c0 15 7.5 25.5 20.5 25.5S70 53 70 38z" fill="url(#cbdK)"/><ellipse cx="49.5" cy="38" rx="20.5" ry="5.6" fill="#f7f4ef"/><ellipse cx="49.5" cy="38.6" rx="17.6" ry="4.2" fill="url(#ccfK)"/><text x="50" y="91" text-anchor="middle" font-family="-apple-system,system-ui,Segoe UI,Roboto,sans-serif" font-size="13" font-weight="800" letter-spacing="1.6" fill="#f4dcb8">DONATE</text></svg>')
    .replace(/K"/g, k + '"').replace(/K\)/g, k + ')');
}
// Small line cup for the menu link and the About button.
const CUP_ICON = '<svg class="cupicon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 9.5h12v5a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5z"/><path d="M16.5 11h1.5a2.5 2.5 0 0 1 0 5h-2"/><path d="M8.5 3.5c-1 1 1 2 0 3.5M12.5 3.5c-1 1 1 2 0 3.5"/></svg>';
export const coffeeLink = (cls) => '<a class="' + cls + '" href="' + esc(DONATE_URL) + '" target="_blank" rel="noopener noreferrer">' + CUP_ICON + '<span>Buy me a coffee</span></a>';

// Ask now? kind = 'card' or 'cup'. The one that asked last waits an extra week so the other gets its turn.
function due(kind) {
  const c = info(), now = Date.now();
  if (!DONATE_URL || c.off || (c.opens || 0) < 5 || now - (c.first || now) < 3 * DAY) return false;
  if (now < (c.next || 0)) return false;
  return c.last !== kind || now >= (c.next || 0) + 7 * DAY;
}
function asked(kind) { const c = info(); c.next = Date.now() + ASK_GAP; c.last = kind; save(c); }
function donated() { const c = info(); c.next = Math.max(c.next || 0, Date.now() + AFTER_DONATE); save(c); }

const busy = () => !!document.querySelector('dialog[open]') || !document.getElementById('updateBar').hidden || !!document.querySelector('#cropBar:not([hidden])');

// The drifting card. force = show it now (tests and screenshots).
export function showCard(force) {
  const el = document.getElementById('coffee');
  if (!el || (!force && (!due('card') || busy()))) return;
  el.innerHTML = '<span class="coffeeCup">' + cupSvg() + '</span><div class="coffeeTxt"><b>Enjoying ' + esc(APP_NAME) + '?</b><br>Consider buying the developer a coffee.</div>' +
    '<a class="btn small primary coffeeGo" href="' + esc(DONATE_URL) + '" target="_blank" rel="noopener noreferrer" data-act="go">Buy a coffee</a>' +
    '<button class="coffeeX" data-act="later" aria-label="Close">×</button><button class="coffeeOff" data-act="off">Don\'t ask again</button>';
  el.hidden = false;
  if (!force) asked('card');
}

// The wiggling DONATE cup, right after a relief file is exported (the happy moment).
export function happyCup(force) {
  if (!force) { if (!due('cup')) return; asked('cup'); }
  let el = document.getElementById('cup');
  if (!el) {
    el = document.createElement('a'); el.id = 'cup'; el.className = 'cup'; el.target = '_blank'; el.rel = 'noopener noreferrer';
    el.setAttribute('aria-label', 'Donate: buy the developer a coffee'); document.body.appendChild(el);
  }
  el.href = DONATE_URL; el.innerHTML = cupSvg();
  el.classList.remove('cupOn'); void el.offsetWidth; el.classList.add('cupOn');
  clearTimeout(happyCup.t);
  happyCup.t = setTimeout(() => el.classList.remove('cupOn'), 6000);
}

export function setupCoffee() {
  if (!DONATE_URL) { document.querySelectorAll('.donateOnly').forEach((e) => { e.hidden = true; }); return; }
  document.getElementById('menuCoffee').innerHTML = coffeeLink('coffeeTop');
  document.getElementById('aboutCoffee').innerHTML = coffeeLink('btn small primary coffeeBtn');
  const c = info(); c.opens = (c.opens || 0) + 1; if (!c.first) c.first = Date.now(); save(c);
  const card = document.getElementById('coffee');
  card.addEventListener('click', (e) => {
    const a = e.target.closest('[data-act]'); if (!a) return;
    if (a.dataset.act === 'off') {
      const c = info(); c.off = true; save(c);
      card.innerHTML = '<span class="coffeeCup">' + cupSvg() + '</span><div class="coffeeTxt"><b>OK, it won\'t pop up again.</b><br>The coffee link stays at the top of the menu (☰).</div>' +
        '<button class="btn small coffeeOk" data-act="done">OK</button>';
      return;
    }
    card.hidden = true;
  });
  // Tapping any donate link (menu, About, card or cup) pauses the asks for 90 days.
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (a && a.href === DONATE_URL) donated();
  }, true);
  setTimeout(() => showCard(false), 20000); // never right at startup
}
