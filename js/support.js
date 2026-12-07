// Report a problem and My tickets (P3D-002, P3D-020).
//
// Gaylan runs one support desk for all his apps, on Tallward's relay
// (tipline repo: SUPPORT-DESK-FOR-APPS.md, FORMAT.md → Support desk). The app
// builds no inbox, AI or email of its own: it only sends tickets and shows the
// replies. Until the desk takes Photo3D (DESK_URL empty, P3D-021), a report goes
// by Web3Forms email, without a screenshot and without My tickets.
import { APP_NAME, VERSION, BUILD, W3F_KEY, REPORT_SUBJECT, DESK_URL, DESK_TOKEN, DESK_APP } from './config.js';
import { guideMarkdown } from './help-text.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const deskOn = () => !!(DESK_URL && DESK_TOKEN);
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
async function desk(op, body) {
  const res = await fetch(DESK_URL.replace(/\/+$/, '') + '/' + op, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + DESK_TOKEN }, body: JSON.stringify(body),
  });
  let j = null; try { j = await res.json(); } catch {}
  if (!res.ok) throw new Error((j && j.error) || (res.status === 413 ? 'The screenshot is too big.' : 'The support desk said no (' + res.status + ').'));
  return j;
}

// Sends the user guide once per version so the desk's assistant answers from it.
export function sendGuide() {
  if (!deskOn() || localStorage.getItem(GUIDE_SENT) === VERSION) return;
  desk('guide', { app: DESK_APP, version: VERSION, text: guideMarkdown(VERSION) })
    .then(() => localStorage.setItem(GUIDE_SENT, VERSION)).catch(() => {});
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
    try {
      if (deskOn()) {
        const req = { app: DESK_APP, biz: APP_NAME, role: 'User', text: (scrub(text) + '\n\n— ' + device() + ' · depth: ' + ctxNow.depth).slice(0, 5000),
          ctx: { version: VERSION, build: BUILD, screen: ctxNow.screen, role: 'User' } };
        if (email) req.email = email;
        if (shot) req.shot = shot;
        const { ticket } = await desk('create', req);
        keepTicket(ticket);
        const ai = (ticket.msgs || []).find((m) => m.from === 'assistant');
        say('Sent as ' + ticket.no + '. ' + (ai ? 'There is already an answer below.' : 'A person will reply' + (email ? ' by email and' : '') + ' in My tickets.'));
        renderTickets();
        if (ai) openTicket(ticket.no);
      } else {
        const res = await fetch('https://api.web3forms.com/submit', {
          method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ access_key: W3F_KEY, subject: REPORT_SUBJECT, from_name: APP_NAME, botcheck: '', ...(email ? { email, replyto: email } : {}), message: body() }),
        });
        const j = await res.json();
        if (!(j && j.success)) throw new Error('not sent');
        say('Sent. Thank you.' + (email ? ' We\'ll answer by email.' : ''));
      }
      $('reportText').value = ''; shot = null; $('reportShotName').textContent = ''; $('reportShotClear').hidden = true;
    } catch (err) {
      try { await navigator.clipboard.writeText(body()); } catch {}
      say('Could not send' + (err && err.message && err.message !== 'not sent' && !/fetch/i.test(err.message) ? ' (' + err.message + ')' : '') + '. The report text is copied so you can paste it in an email.');
    } finally { $('sendReport').disabled = false; }
  });

  // ---------- My tickets ----------
  function renderTickets() {
    const l = myTickets();
    $('myTickets').innerHTML = l.length ? l.map((t) => '<li><button class="linkish" data-no="' + esc(t.no) + '"><b>' + esc(t.no) + '</b> ' + esc(t.subject || '') + ' <small>' + esc(STATUS[t.status] || t.status || '') + ' · ' + esc(when(t.at)) + '</small></button></li>').join('')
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
    $('ticketMsgs').innerHTML = (t.msgs || []).map((m) => '<div class="msg ' + esc(m.from) + '"><small>' + esc(m.from === 'person' ? 'You' : m.name || m.from) + ' · ' + esc(when(m.at)) + '</small><p>' + esc(m.text).replace(/\n/g, '<br>') + '</p></div>').join('');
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

  $('closeReport').addEventListener('click', () => dialog.close());
  return () => {
    ctxNow = context(); say('');
    $('reportCtx').textContent = 'Sent with it: ' + ctxLine() + '.';
    $('ticketView').hidden = true;
    if (deskOn()) renderTickets();
    if (!dialog.open) dialog.showModal();
  };
}
