// Printable user guide PDF from the in-app Help text (js/help-text.js, P3D-019).
// Needs Playwright with Chromium (not part of the app):
//   node tools/make-user-guide-pdf.mjs [out.pdf]   (default: docs/Photo3D-User-Guide.pdf)
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { TOPICS } from '../js/help-text.js';
import { VERSION, BUILD } from '../js/config.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(process.argv[2] || resolve(root, 'docs/Photo3D-User-Guide.pdf'));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
const icon = readFileSync(resolve(root, 'icons/icon.svg'), 'utf8');

function body(lines) {
  const o = []; let list = null;
  const close = () => { if (list) { o.push('</' + list + '>'); list = null; } };
  for (const l of lines) {
    const m = /^(- |\d+\. )(.*)$/.exec(l);
    if (m) { const want = m[1] === '- ' ? 'ul' : 'ol'; if (list !== want) { close(); o.push('<' + want + '>'); list = want; } o.push('<li>' + inline(m[2]) + '</li>'); }
    else { close(); o.push('<p>' + inline(l) + '</p>'); }
  }
  close(); return o.join('');
}

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@page { size: Letter; margin: 18mm 16mm; }
body { font: 11pt/1.45 -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #1b2033; }
.cover { display: flex; align-items: center; gap: 14px; border-bottom: 3px solid #2463ff; padding-bottom: 10px; margin-bottom: 14px; }
.cover svg { width: 56px; height: 56px; border-radius: 12px; }
h1 { margin: 0; font-size: 24pt; } .sub { color: #5a6385; margin: 2px 0 0; }
h2 { font-size: 14pt; color: #2463ff; margin: 18px 0 4px; break-after: avoid; }
section { break-inside: avoid; } p { margin: 5px 0; } ul, ol { margin: 5px 0; padding-left: 20px; } li { margin: 3px 0; }
.toc { columns: 2; font-size: 10pt; color: #3b4466; padding-left: 18px; }
</style></head><body>
<div class="cover">${icon}<div><h1>Photo3D user guide</h1><p class="sub">Version ${VERSION} · build ${BUILD} · michaelgaylan.github.io/Photo3D</p></div></div>
<ol class="toc">${TOPICS.map((t) => '<li>' + esc(t.title) + '</li>').join('')}</ol>
${TOPICS.map((t) => '<section><h2>' + esc(t.title) + '</h2>' + body(t.lines) + '</section>').join('\n')}
</body></html>`;

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(html, { waitUntil: 'load' });
await page.pdf({ path: out, format: 'Letter', printBackground: true,
  displayHeaderFooter: true, headerTemplate: '<span></span>',
  footerTemplate: '<div style="font-size:8pt;color:#888;width:100%;text-align:center">Photo3D user guide · page <span class="pageNumber"></span> of <span class="totalPages"></span></div>' });
await browser.close();
console.log('PDF written: ' + out);
