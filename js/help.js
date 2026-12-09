// Help (P3D-019): the user guide inside the app, with a search box.
// Topics open one at a time. Text lives in js/help-text.js (English) and
// js/help-es.js, help-fr.js, help-de.js, help-pt.js (P3D-039), picked by the app language.
import { LANG } from './i18n.js';
const { TOPICS } = await import(LANG === 'en' ? './help-text.js' : './help-' + LANG + '.js');

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');

function topicHtml(t) {
  const out = []; let list = null;
  const close = () => { if (list) { out.push('</' + list + '>'); list = null; } };
  for (const l of t.lines) {
    const m = /^(- |\d+\. )(.*)$/.exec(l);
    if (m) {
      const want = m[1] === '- ' ? 'ul' : 'ol';
      if (list !== want) { close(); out.push('<' + want + '>'); list = want; }
      out.push('<li>' + inline(m[2]) + '</li>');
    } else { close(); out.push('<p>' + inline(l) + '</p>'); }
  }
  close();
  return out.join('');
}

// Fills the Help dialog. Returns open(topicId?) to show it, optionally at one topic.
export function setupHelp(dialog) {
  const list = dialog.querySelector('.helpTopics'), search = dialog.querySelector('input[type=search]'), none = dialog.querySelector('.helpNone');
  list.innerHTML = TOPICS.map((t) => '<details data-id="' + t.id + '"><summary>' + esc(t.title) + '</summary><div class="helpBody">' + topicHtml(t) + '</div></details>').join('');
  const items = [...list.querySelectorAll('details')];
  const text = new Map(items.map((d, i) => [d, (TOPICS[i].title + ' ' + TOPICS[i].lines.join(' ')).toLowerCase().replace(/\*\*/g, '')]));
  // One topic open at a time.
  for (const d of items) d.addEventListener('toggle', () => { if (d.open && !search.value.trim()) items.forEach((x) => { if (x !== d) x.open = false; }); });
  search.addEventListener('input', () => {
    const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const d of items) {
      const hit = words.every((w) => text.get(d).includes(w));
      d.hidden = !hit; d.open = hit && words.length > 0; if (hit) shown++;
    }
    none.hidden = shown > 0;
  });
  return (id) => {
    search.value = ''; search.dispatchEvent(new Event('input'));
    items.forEach((d) => { d.open = d.dataset.id === id; });
    if (!dialog.open) dialog.showModal();
    const d = id && items.find((x) => x.dataset.id === id);
    if (d) d.scrollIntoView({ block: 'start' }); else list.scrollTop = 0;
  };
}
