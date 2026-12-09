// Report a problem and My tickets (P3D-002, P3D-020).
//
// Gaylan runs one support desk for all his apps, on Tallward's relay
// (tipline repo: SUPPORT-DESK-FOR-APPS.md, FORMAT.md → Support desk). The app
// builds no inbox, AI or email of its own: it only sends tickets and shows the
// replies. Photo3D is a personal app (no business, no link code), so each install
// signs with its own random device key and sees only its own tickets
// (FORMAT.md → "Personal apps with no business", TPL-138). If the desk can't be
// reached, the report goes by Web3Forms email instead.
import { APP_NAME, VERSION, BUILD, W3F_KEY, REPORT_SUBJECT, DESK_URL, DESK_APP } from './config.js';
import { guideMarkdown } from './help-text.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const deskOn = () => !!DESK_URL;
const TICKETS = 'p3d.tickets', EMAIL = 'p3d.reportEmail', GUIDE_SENT = 'p3d.guideSent';
const STATUS = { new: 'New', answered: 'Answered', person: 'Waiting on a person', closed: 'Closed' };
const when = (iso) => (iso ? new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');

// Never send card, bank or Social Security numbers (SECURITY.md in the tipline
// repo). The desk blanks them too; this keeps them off the wire.
export function scrub(s) {
  return String(s)
    .replace(/\b\d{3}-\d{2}-\d{4}\b/g, '[number removed]')
    .replace(/\b\d(?:[ -]?\d){12,18}\b/g, '[number removed]')
    .replace(/\d{7,}/g, '[number removed]');
}

function device() {
  const ua = navigator.userAgent;
  const os = /iPhone/.test(ua) ? 'iPhone' : /iPad|Macintosh.*Mobile/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'iPad'
    : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'Mac' : 'Other';
  const br = /Edg\//.test(ua) ? 'Edge' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /FxiOS|Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'browser';
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone ? ', installed' : '';
  return os + ', ' + br + installed;
}

// ---------- desk calls (FORMAT.md → Support desk) ----------
// This install's own key, made once: "dev_" + 32 random bytes, base64url. It only
// tells one install from another; the desk keeps a hash of it, never the key.
function deviceKey() {
  let key = localStorage.getItem('support.deviceKey');
  if (!key || !/^dev_[A-Za-z0-9_-]{32,128}$/.test(key)) {
    const b = crypto.getRandomValues(new Uint8Array(32));
    key = 'dev_' + btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    localStorage.setItem('support.deviceKey', key);
  }
  return key;
}
class DeskError extends Error { constructor(m, status) { super(m); this.status = status; } }
// Every call carries the app tag. Desk messages (429 "Too many tickets…", 400) are shown as they come.
async function desk(op, body) {
  let res;
  try {
    res = await fetch(DESK_URL.replace(/\/+$/, '') + '/' + op, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + deviceKey() }, body: JSON.stringify({ ...body, app: DESK_APP }),
    });
  } catch { throw new DeskError('The support desk can\'t be reached.', 0); }
  let j = null; try { j = await res.json(); } catch {}
  if (!res.ok) throw new DeskError((j && j.error) || (res.status === 413 ? 'The screenshot is too big.' : 'The support desk said no (' + res.status + ').'), res.status);
  return j;
}

// Sends the user guide once per version so the desk's assistant answers from it.
export function sendGuide() {
  if (!deskOn() || localStorage.getItem(GUIDE_SENT) === VERSION) return;
  desk('guide', { version: VERSION, text: guideMarkdown(VERSION) })
    .then(() => localStorage.setItem(GUIDE_SENT, VERSION)).catch(() => {});
}

// ---------- phone notifications when a ticket gets a reply (P3D-023) ----------
// FORMAT.md → Personal apps → "Push when a ticket gets a reply" (TPL-149). The push
// says only "Reply to SUP-0012"; sw.js shows it and opens My tickets on that ticket.
const PUSH_ON = 'p3d.pushEndpoint';
const pushCan = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
function keyBytes(b64) {
  const s = atob(b64.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - b64.length % 4) % 4));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}
async function pushOn() {
  if (Notification.permission === 'denied') throw new DeskError('Notifications are blocked for Photo3D. Allow them in your phone or browser settings, then try again.', -1);
  if (await Notification.requestPermission() !== 'granted') throw new DeskError('Notifications were not allowed.', -1);
  const { key } = await desk('push', {});
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (sub && sub.options && sub.options.applicationServerKey) {
    const a = new Uint8Array(sub.options.applicationServerKey), b = keyBytes(key);
    if (a.length !== b.length || a.some((x, i) => x !== b[i])) { await sub.unsubscribe(); sub = null; } // the desk changed its key
  }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) });
  await desk('push', { subscription: sub.toJSON() });
  localStorage.setItem(PUSH_ON, sub.endpoint);
}
async function pushOff() {
  await desk('push', { off: true });
  localStorage.removeItem(PUSH_ON);
  try { const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } catch {}
}
// On start: if the browser changed the subscription since it was sent, send the new one.
export async function pushCheck() {
  const sent = localStorage.getItem(PUSH_ON);
  if (!sent || !deskOn() || !pushCan() || Notification.permission !== 'granted') return;
  try {
    const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    if (!sub) { localStorage.removeItem(PUSH_ON); return; }
    if (sub.endpoint !== sent) { await desk('push', { subscription: sub.toJSON() }); localStorage.setItem(PUSH_ON, sub.endpoint); }
  } catch {}
}

const myTickets = () => { try { return JSON.parse(localStorage.getItem(TICKETS) || '[]'); } catch { return []; } };
function keepTicket(t) {
  const l = myTickets().filter((x) => x.no !== t.no);
  l.unshift({ no: t.no, subject: t.subject, status: t.status, at: t.at });
  localStorage.setItem(TICKETS, JSON.stringify(l.slice(0, 50)));
}

// A screenshot as a JPEG data URL, at most 1400 px and 900,000 characters.
async function shrink(file) {
  const bmp = await createImageBitmap(file);
  for (const [side, q] of [[1400, 0.82], [1100, 0.72], [800, 0.6]]) {
    const s = Math.min(1, side / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
    c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const url = c.toDataURL('image/jpeg', q); c.width = c.height = 0;
    if (url.length <= 900000) { bmp.close && bmp.close(); return url; }
  }
  bmp.close && bmp.close();
  throw new Error('That screenshot is too big to send.');
}

// ---------- the Report a problem dialog ----------
// context(): { screen, depth } from the app, the moment the dialog opens.
export function setupReport(dialog, context) {
  let ctxNow = { screen: '', depth: '' }, shot = null;
  const ctxLine = () => APP_NAME + ' ' + VERSION + ' (build ' + BUILD + ') · ' + ctxNow.screen + ' step · ' + device() + ' · depth: ' + ctxNow.depth;
  const body = () => scrub($('reportText').value.trim()) + '\n\n— ' + ctxLine();
  const say = (t) => { $('reportStatus').textContent = t; };

  $('reportShotRow').hidden = !deskOn();
  $('myTicketsBox').hidden = !deskOn();
  if (!W3F_KEY && !deskOn()) $('sendReport').hidden = true;
  $('reportEmail').value = localStorage.getItem(EMAIL) || '';

  $('reportShot').addEventListener('change', async (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    try { shot = await shrink(f); $('reportShotName').textContent = 'Screenshot added.'; $('reportShotClear').hidden = false; }
    catch (err) { shot = null; $('reportShotName').textContent = err.message; }
  });
  $('reportShotClear').addEventListener('click', () => { shot = null; $('reportShotName').textContent = ''; $('reportShotClear').hidden = true; });

  $('copyReport').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(body()); say('Copied. Paste it into an email or message.'); } catch { say('Could not copy.'); }
  });

  $('sendReport').addEventListener('click', async () => {
    const text = $('reportText').value.trim(), email = $('reportEmail').value.trim();
    if (!text) { say('Write what went wrong first.'); $('reportText').focus(); return; }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { say('That email doesn\'t look right.'); $('reportEmail').focus(); return; }
    localStorage.setItem(EMAIL, email);
    $('sendReport').disabled = true; say('Sending…');
    const viaEmail = async () => {
      const res = await fetch('https://api.web3forms.com/submit', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ access_key: W3F_KEY, subject: REPORT_SUBJECT, from_name: APP_NAME, botcheck: '', ...(email ? { email, replyto: email } : {}), message: body() }),
      });
      const j = await res.json();
      if (!(j && j.success)) throw new Error('not sent');
    };
    try {
      let sentByDesk = false;
      if (deskOn()) {
        const req = { text: scrub(text).slice(0, 5000),
          ctx: { version: VERSION, build: BUILD, screen: (ctxNow.screen + ' · depth: ' + ctxNow.depth).slice(0, 100), where: device().slice(0, 40) } };
        if (email) req.email = email;
        if (shot) req.shot = shot;
        try {
          const { ticket } = await desk('create', req);
          sentByDesk = true;
          keepTicket(ticket);
          const ai = (ticket.msgs || []).find((m) => m.from === 'assistant');
          say('Sent as ' + ticket.no + '. ' + (ai ? 'There is already an answer below.' : 'A person will reply in My tickets' + (email ? ' and by email.' : '.')));
          renderTickets(true); renderPush();
          if (ai) openTicket(ticket.no);
        } catch (err) {
          // Only when the desk can't be reached does the report go by email; its own answers (like 429) are shown.
          if (!(err instanceof DeskError && err.status === 0) || !W3F_KEY) throw err;
        }
      }
      if (!sentByDesk) {
        await viaEmail();
        say('Sent by email' + (shot ? ', without the screenshot' : '') + '. Thank you.' + (email ? ' We\'ll answer by email.' : ''));
      }
      $('reportText').value = ''; shot = null; $('reportShotName').textContent = ''; $('reportShotClear').hidden = true;
    } catch (err) {
      if (err instanceof DeskError && err.status === 429) { say(err.message); return; }
      try { await navigator.clipboard.writeText(body()); } catch {}
      say('Could not send' + (err instanceof DeskError ? ': ' + err.message : '') + '. The report text is copied so you can paste it in an email.');
    } finally { $('sendReport').disabled = false; }
  });

  // ---------- My tickets ----------
  // My tickets: this install's tickets from the desk (/support/list), kept on the
  // device too so the list shows offline.
  async function renderTickets(fetchNow) {
    if (fetchNow) {
      try {
        const { tickets } = await desk('list', {});
        localStorage.setItem(TICKETS, JSON.stringify((tickets || []).slice(0, 50).map((t) => ({ no: t.no, subject: t.subject, status: t.status, at: t.upd || t.at }))));
      } catch {}
    }
    const l = myTickets();
    $('myTickets').innerHTML = l.length ? l.map((t) => '<li><button class="linkish" data-no="' + esc(t.no) + '"><b>' + esc(t.no) + '</b> <span data-notr>' + esc(t.subject || '') + '</span> <small>' + esc(STATUS[t.status] || t.status || '') + ' · ' + esc(when(t.at)) + '</small></button></li>').join('')
      : '<li class="hint">No reports sent from this device yet.</li>';
  }
  $('myTickets').addEventListener('click', (e) => { const b = e.target.closest('[data-no]'); if (b) openTicket(b.dataset.no); });

  let openNo = null;
  async function openTicket(no) {
    openNo = no; $('ticketView').hidden = false; $('ticketMsgs').innerHTML = '<p class="hint">Loading…</p>';
    $('ticketView').scrollIntoView({ behavior: 'smooth', block: 'start' });
    try { showTicket((await desk('get', { no })).ticket); }
    catch (err) { $('ticketMsgs').innerHTML = '<p class="hint">' + esc(err.message || 'Could not load it.') + '</p>'; }
  }
  function showTicket(t) {
    keepTicket(t); renderTickets();
    $('ticketHead').textContent = t.no + ' · ' + (STATUS[t.status] || t.status);
    $('ticketMsgs').innerHTML = (t.msgs || []).map((m) => '<div class="msg ' + esc(m.from) + '"><small>' + esc(m.from === 'person' ? 'You' : m.name || m.from) + ' · ' + esc(when(m.at)) + '</small><p data-notr>' + esc(m.text).replace(/\n/g, '<br>') + '</p></div>').join('');
    $('ticketClose').hidden = t.status === 'closed';
    $('ticketReopen').hidden = t.status !== 'closed';
  }
  const act = async (op, b) => {
    try { showTicket((await desk(op, { no: openNo, ...b })).ticket); } catch (err) { say(err.message || 'Could not send.'); }
  };
  $('ticketReplySend').addEventListener('click', async () => {
    const text = scrub($('ticketReply').value.trim()); if (!text) return;
    await act('reply', { text }); $('ticketReply').value = '';
  });
  $('ticketClose').addEventListener('click', () => act('set', { status: 'closed' }));
  $('ticketReopen').addEventListener('click', () => act('set', { status: 'person' }));
  $('ticketBack').addEventListener('click', () => { $('ticketView').hidden = true; openNo = null; });

  // Reply notifications: a button under My tickets.
  function renderPush(note) {
    const row = $('pushRow'); row.hidden = !deskOn(); if (row.hidden) return;
    const on = !!localStorage.getItem(PUSH_ON) && pushCan() && Notification.permission === 'granted';
    $('pushBtn').hidden = !pushCan();
    if (!pushCan()) {
      $('pushText').textContent = IOS && !navigator.standalone
        ? 'To get a notification when someone replies, add Photo3D to your Home Screen (Share → Add to Home Screen) and open it from there.'
        : 'This browser can\'t show notifications. Replies still show here' + ($('reportEmail').value ? ' and come by email.' : '.');
      return;
    }
    $('pushText').textContent = note || (on ? 'Notifications are on: you\'ll get one when someone replies.' : 'Get a notification on this device when someone replies.');
    $('pushBtn').textContent = on ? 'Turn off' : 'Turn on notifications';
    $('pushBtn').classList.toggle('primary', !on);
  }
  $('pushBtn').addEventListener('click', async () => {
    const on = !!localStorage.getItem(PUSH_ON) && Notification.permission === 'granted';
    $('pushBtn').disabled = true;
    try { if (on) { await pushOff(); renderPush('Notifications are off.'); } else { await pushOn(); renderPush('Notifications are on: you\'ll get one when someone replies.'); } }
    catch (err) { renderPush(err instanceof DeskError ? err.message : 'Could not turn on notifications on this device.'); }
    finally { $('pushBtn').disabled = false; }
  });
  // sw.js tells an open app which ticket's notification was tapped.
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data && e.data.type === 'ticket' && e.data.no) open(e.data.no);
  });

  $('closeReport').addEventListener('click', () => dialog.close());
  // Opens Report a problem; with a ticket number, opens that ticket in My tickets.
  function open(no) {
    ctxNow = context(); say('');
    $('reportCtx').textContent = 'Sent with it: ' + ctxLine() + '.';
    $('ticketView').hidden = true;
    if (deskOn()) renderTickets(true);
    renderPush();
    if (!dialog.open) dialog.showModal();
    if (no && deskOn()) openTicket(no);
  }
  return open;
}
