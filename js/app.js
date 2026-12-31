import { APP_NAME, VERSION, BUILD, WHATS_NEW, APP_URL, MINIATURES } from './config.js';
import { estimateDepth, depthDevice, avoidDevices, IS_IOS } from './depth.js';
import { makeHeightmap, baseDepth, renderPreview, luminance, DEFAULTS } from './relief.js';
import { alignStack, guessDirection, defaultDirection, photometricStereo, DIRS } from './stack.js';
import { png16, png8, tiff16, photoPng, download } from './export.js';
import { reliefMesh, standMesh, lampBaseMesh, ballStandMesh, wrapRadius, stlBlob, objBlob, threeMfBlob } from './mesh.js';
import { applyFinish, outlineSvg, FINISH_DEFAULTS } from './finish.js';
import { findFaces } from './face.js';
import { crystalPly, crystalSize } from './crystal.js';
import { makeGcode, fmtTime, CNC_DEFAULTS } from './gcode.js';
import { listProjects, getProject, putProject, deleteProject, findByHandle, idb } from './projects.js';
import { HAS_FS, projectBlob, readProject, pickSave, pickOpen, writeHandle, baseName, fileName } from './projectfile.js';
import { applyTheme, themeGrid } from './theme.js';
import { cleanupPhoto } from './cleanup.js';
import { open3D, update3D, close3D, is3DOpen } from './view3d.js';
import { PROFILES, savedProfile, saveProfile, testCard } from './profiles.js';
import { setupHelp } from './help.js';
import { setupReport, sendGuide, pushCheck } from './support.js';
import { setupCoffee, happyCup, showCard } from './coffee.js';
import { startI18n, LANGS, LANG, setLang } from './i18n.js';

applyTheme();
startI18n();

const $ = (id) => document.getElementById(id);
// Language (P3D-039): changing it reloads the page in the new language.
$('langSel').innerHTML = Object.entries(LANGS).map(([k, v]) => '<option value="' + k + '"' + (k === LANG ? ' selected' : '') + '>' + v + '</option>').join('');
$('langSel').addEventListener('change', (e) => { setLang(e.target.value); location.reload(); });
const MAX_PHOTO = IS_IOS ? 1600 : 2048; // longest side kept from the photo (iPhone: less memory)
const PREVIEW = IS_IOS ? 480 : 720; // longest side of the live preview (iPhone: less memory)
const MAX_STL = 600;      // longest side of the STL grid (keeps files under ~45 MB)
const MAX_SHAPED = IS_IOS ? 300 : 400; // longest side of the grid for shaped or cut-out models (two full surfaces)
const MAX_UNDO = IS_IOS ? 3 : 6; // photo edits kept for Undo (each is a full photo)
const MAX_3D = IS_IOS ? 160 : 256; // longest side of the rotatable 3D mesh (iPhone: less memory)

const state = { photo: null, undos: [], depth: null, view: 'photo', opts: { ...DEFAULTS }, finish: freshFinish(), face: null, name: 'relief', projectId: null, projectName: null, handle: null };
function freshFinish() { return { ...FINISH_DEFAULTS, edits: [], shape: 'flat', arcDeg: 120 }; }

// ---------- Crash guard ----------
// If the browser closes the page during AI depth (iPhone memory limit), the
// next load finds the attempt still marked, skips that engine, and restores the photo.
const ATTEMPT = 'p3d.aiAttempt', AVOID = 'p3d.aiAvoid';
const avoidList = JSON.parse(localStorage.getItem(AVOID) || '[]');
let crashedOn = localStorage.getItem(ATTEMPT);
// 'loading' = closed before an engine was picked (while the runtime started).
if (crashedOn === 'loading') crashedOn = IS_IOS || avoidList.includes('webgpu') ? 'wasm' : 'webgpu';
if (crashedOn) {
  localStorage.removeItem(ATTEMPT);
  if (!avoidList.includes(crashedOn)) avoidList.push(crashedOn);
  localStorage.setItem(AVOID, JSON.stringify(avoidList));
}
avoidDevices(avoidList);

// This window was opened by double-clicking a project file (?open=file, set in the
// manifest), or was reloaded with one open: that file is shown, not the last photo.
const OPENFILE = 'p3d.openFile';
const launchedWithFile = new URLSearchParams(location.search).get('open') === 'file';
const reopenId = launchedWithFile ? null : sessionStorage.getItem(OPENFILE);
const fileBoot = launchedWithFile || !!reopenId;
if (launchedWithFile) history.replaceState(null, '', location.pathname);

// Last photo kept on the device (IndexedDB) so a page reload doesn't lose it.
async function kv(key, value) {
  const db = await idb();
  return new Promise((res, rej) => {
    const tx = db.transaction('kv', value === undefined ? 'readonly' : 'readwrite'), st = tx.objectStore('kv');
    const r = value === undefined ? st.get(key) : st.put(value, key);
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}

// ---------- Workspace: dock the controls left, right or bottom (P3D-010) ----------
const DOCK = 'p3d.dock';
// Slides a segmented control's glass bubble under its selected button.
function bubble(seg) {
  const on = seg.querySelector('button.on'), b = seg.querySelector('.bubble');
  if (!b) return;
  if (!on || !on.offsetWidth) { b.style.width = '0'; return; }
  b.style.left = on.offsetLeft + 'px'; b.style.width = on.offsetWidth + 'px';
}
const segs = [$('viewSeg'), $('dockSeg'), $('styleSeg'), $('brushSeg')];
const segRO = new ResizeObserver(() => segs.forEach(bubble)); segs.forEach((s) => segRO.observe(s));
function setDock(d) {
  if (!['left', 'right', 'bottom'].includes(d)) d = 'bottom';
  localStorage.setItem(DOCK, d);
  document.body.classList.remove('dock-left', 'dock-right', 'dock-bottom');
  document.body.classList.add('dock-' + d);
  document.querySelectorAll('[data-dock]').forEach((x) => x.classList.toggle('on', x.dataset.dock === d));
  bubble($('dockSeg'));
  requestAnimationFrame(() => { bubble($('viewSeg')); if (cropping) layoutCrop(); });
}
document.querySelectorAll('[data-dock]').forEach((b) => b.addEventListener('click', () => setDock(b.dataset.dock)));
setDock(localStorage.getItem(DOCK) || (matchMedia('(min-width: 1100px)').matches ? 'right' : 'bottom'));

// ---------- 1. Photo ----------
for (const inp of [$('camIn'), $('fileIn')]) inp.addEventListener('change', async (e) => {
  const f = e.target.files[0]; if (!f) return;
  e.target.value = '';
  await loadPhoto(f, (f.name || 'relief').replace(/\.[^.]+$/, '').replace(/[^\w-]+/g, '_') || 'relief', true);
});

function savePhoto() {
  if (state.handle) return; // the project file is the safe copy; other windows use this store too
  kv('session', null).catch(() => {});
  const name = state.name;
  state.photo.toBlob((b) => kv('photo', { blob: b, name }).catch(() => {}), 'image/jpeg', 0.92);
}

// Different work from here on: Save must not touch the project that was open before.
function newWork(name) {
  state.name = name; state.projectId = null; state.projectName = null;
  setHandle(null);
}

async function loadPhoto(f, name, save) {
  const bmp = await createImageBitmap(f, { imageOrientation: 'from-image' });
  dropStack();
  newWork(name);
  const s = Math.min(1, MAX_PHOTO / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close && bmp.close();
  if (cropping) endCrop();
  clearUndos();
  state.photo = c;
  photoChanged();
  setStatus('Photo ready: ' + c.width + ' × ' + c.height + ' px.');
  if (save) savePhoto();
}

// ---------- Lighting stack (P3D-025) ----------
const STACK_MAX = IS_IOS ? 1280 : 1600; // longest side of each stack photo (memory: up to 8 of them)
const DIR_LABELS = { left: '← Left', topleft: '↖ Top left', top: '↑ Top', topright: '↗ Top right', right: '→ Right', bottomright: '↘ Bottom right', bottom: '↓ Bottom', bottomleft: '↙ Bottom left' };
$('stackIn').addEventListener('change', async (e) => {
  const fs = [...e.target.files]; e.target.value = '';
  if (!fs.length) return;
  if (fs.length < 3 || fs.length > 8) { $('stepDepth').hidden = false; setStatus('Choose 3 to 8 photos for a lighting stack (you chose ' + fs.length + ').'); return; }
  try { await loadStack(fs); } catch (err) { console.error(err); setStatus('Could not use these photos: ' + (err && err.message || err)); }
});

async function loadStack(fs) {
  $('stepDepth').hidden = false; setStatus('Reading ' + fs.length + ' photos…');
  const bmps = [];
  for (const f of fs) bmps.push(await createImageBitmap(f, { imageOrientation: 'from-image' }));
  const W0 = bmps[0].width, H0 = bmps[0].height;
  if (bmps.some((b) => Math.abs(b.width / b.height - W0 / H0) > 0.02)) {
    bmps.forEach((b) => b.close && b.close());
    throw new Error('the photos have different shapes. Take them all from the same spot, without zoom or crop.');
  }
  const s = Math.min(1, STACK_MAX / Math.max(W0, H0)), w = Math.round(W0 * s), h = Math.round(H0 * s);
  const cvs = bmps.map((b) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    c.getContext('2d').drawImage(b, 0, 0, w, h); b.close && b.close(); return c;
  });
  const lums = cvs.map((c) => luminance(c.getContext('2d').getImageData(0, 0, w, h)));
  setStatus('Lining up the photos…');
  await new Promise((r) => setTimeout(r, 30));
  const al = alignStack(lums, w, h);
  // The picture for texture and preview: all photos lined up and averaged (evenly lit).
  const mean = document.createElement('canvas'); mean.width = w; mean.height = h;
  const g = mean.getContext('2d');
  cvs.forEach((c, j) => { g.globalAlpha = 1 / (j + 1); g.drawImage(c, al.shifts[j][0], al.shifts[j][1]); });
  g.globalAlpha = 1;
  const mlum = new Float32Array(w * h);
  for (const a of al.lums) for (let i = 0; i < mlum.length; i++) mlum[i] += a[i] / al.lums.length;
  const dirs = al.lums.map((a, i) => guessDirection(a, mlum, w, h) || defaultDirection(i, al.lums.length));
  const thumbs = cvs.map((c) => { const t = document.createElement('canvas'), k = 160 / Math.max(w, h); t.width = Math.round(w * k); t.height = Math.round(h * k); t.getContext('2d').drawImage(c, 0, 0, t.width, t.height); freeCanvas(c); return t.toDataURL('image/jpeg', 0.8); });

  newWork((fs[0].name || 'relief').replace(/\.[^.]+$/, '').replace(/[^\w-]+/g, '_') + '_stack');
  if (cropping) endCrop();
  clearUndos();
  state.photo = mean;
  photoChanged();
  state.stack = { lums: al.lums, w, h, dirs };
  showStack(thumbs);
  savePhoto();
  const moved = al.shifts.filter(([x, y]) => Math.hypot(x, y) > w * 0.03).length;
  setStatus(al.lums.length + ' photos ready' + (moved ? '. Some moved a lot between shots, so the relief may be soft; a stand helps.' : ', lined up.') + ' Check the light directions, then tap Make relief.');
}

function showStack(thumbs) {
  const list = $('stackList'); list.innerHTML = '';
  state.stack.dirs.forEach((d, j) => {
    const fig = document.createElement('figure'), img = new Image(), sel = document.createElement('select');
    img.src = thumbs[j]; img.alt = 'Photo ' + (j + 1);
    for (const k of Object.keys(DIRS)) sel.add(new Option(DIR_LABELS[k], k));
    sel.value = d; sel.setAttribute('aria-label', 'Light direction, photo ' + (j + 1));
    sel.addEventListener('change', () => { state.stack.dirs[j] = sel.value; });
    fig.append(img, sel); list.append(fig);
  });
  $('stackCount').textContent = '(' + thumbs.length + ' photos, light moved)';
  $('stackPick').hidden = false;
  document.querySelector('input[name=mode][value=stack]').checked = true; modeChanged();
}

function dropStack() {
  if (!state.stack) return;
  state.stack = null; $('stackPick').hidden = true; $('stackBox').hidden = true; $('stackList').innerHTML = '';
  const m = document.querySelector('input[name=mode][value=stack]');
  if (m.checked) { document.querySelector('input[name=mode][value=ai]').checked = true; modeChanged(); }
}

function clearUndos() { state.undos.forEach(freeCanvas); state.undos = []; $('undoPhoto').hidden = true; }
function freeCanvas(c) { if (c) c.width = c.height = 0; } // hands the pixels back right away (iPhone)

// A new or edited photo: the old depth no longer fits it.
function photoChanged() {
  state.depth = null; cache.clear(); state.face = null; facePending = null;
  if (state.finish.edits.length) state.finish.edits = [];
  endBrush();
  $('stage').hidden = false; $('photoTools').hidden = false; $('stepDepth').hidden = false;
  $('stepAdjust').hidden = true; $('stepShape').hidden = true; $('stepExport').hidden = true;
  for (const b of $('viewSeg').querySelectorAll('button')) b.disabled = b.dataset.view !== 'photo';
  setView('photo');
  $('stage').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// Replace the photo with an edited copy (cleanup or crop). One step of Undo.
function editPhoto(c) {
  if (state.stack) setStatus('The lighting stack was set aside: an edited photo no longer lines up with it.');
  dropStack();
  state.undos.push(state.photo);
  while (state.undos.length > MAX_UNDO) freeCanvas(state.undos.shift());
  state.photo = c; $('undoPhoto').hidden = false;
  photoChanged(); savePhoto();
}
$('undoPhoto').addEventListener('click', () => {
  if (!state.undos.length) return;
  if (cropping) endCrop();
  freeCanvas(state.photo); state.photo = state.undos.pop(); $('undoPhoto').hidden = !state.undos.length;
  photoChanged(); savePhoto();
  setStatus(state.undos.length ? 'Back one step. Undo again to go back ' + state.undos.length + ' more.' : 'Back to the photo before your changes.');
});

// Clean up (P3D-009): dust and specks, uneven light, flat levels.
$('cleanBtn').addEventListener('click', () => {
  if (!state.photo) return;
  if (cropping) endCrop();
  $('cleanBtn').disabled = true; setStatus('Cleaning up the photo…');
  setTimeout(() => {
    try {
      const t0 = performance.now();
      editPhoto(cleanupPhoto(state.photo, +$('cleanStrength').value));
      setStatus('Photo cleaned up in ' + ((performance.now() - t0) / 1000).toFixed(1) + ' s. Tap Undo to go back.');
    } catch (err) { console.error(err); setStatus('Could not clean up this photo (' + (err && err.message || err) + ').'); }
    finally { $('cleanBtn').disabled = false; }
  }, 30);
});

// Crop (P3D-006): drag a box over the photo, then Apply.
let cropping = false, crop = null, drag = null;
$('cropBtn').addEventListener('click', () => {
  if (!state.photo) return;
  if (cropping) { endCrop(); return; }
  setView('photo');
  cropping = true; crop = { x: 0.05, y: 0.05, w: 0.9, h: 0.9 };
  $('cropBox').hidden = false; $('cropBar').hidden = false; $('cropBtn').classList.add('primary');
  layoutCrop();
});
function endCrop() {
  cropping = false; drag = null;
  $('cropBox').hidden = true; $('cropBar').hidden = true; $('cropBtn').classList.remove('primary');
}
// Fit the crop layer to the picture inside the canvas (the canvas can be letterboxed).
function layoutCrop() {
  const cv = $('preview'), cr = cv.getBoundingClientRect(), br = $('stageBox').getBoundingClientRect();
  if (!cv.width || !cr.width) return;
  const sc = Math.min(cr.width / cv.width, cr.height / cv.height), cw = cv.width * sc, ch = cv.height * sc;
  Object.assign($('cropBox').style, { left: (cr.left - br.left + (cr.width - cw) / 2) + 'px', top: (cr.top - br.top + (cr.height - ch) / 2) + 'px', width: cw + 'px', height: ch + 'px', right: 'auto', bottom: 'auto' });
  Object.assign($('cropRect').style, { left: crop.x * 100 + '%', top: crop.y * 100 + '%', width: crop.w * 100 + '%', height: crop.h * 100 + '%' });
}
const cropPoint = (e) => {
  const r = $('cropBox').getBoundingClientRect();
  return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))];
};
$('cropBox').addEventListener('pointerdown', (e) => {
  e.preventDefault(); $('cropBox').setPointerCapture(e.pointerId);
  const [px, py] = cropPoint(e), h = e.target.dataset && e.target.dataset.h;
  if (h) drag = { mode: h };
  else if (e.target === $('cropRect')) drag = { mode: 'move', px, py, x: crop.x, y: crop.y };
  else { crop = { x: px, y: py, w: 0, h: 0 }; drag = { mode: 'se' }; }
  drag.ax = drag.mode.includes('w') ? crop.x + crop.w : crop.x; // the fixed corner while resizing
  drag.ay = drag.mode.includes('n') ? crop.y + crop.h : crop.y;
});
$('cropBox').addEventListener('pointermove', (e) => {
  if (!drag) return;
  const [px, py] = cropPoint(e);
  if (drag.mode === 'move') {
    crop.x = Math.min(1 - crop.w, Math.max(0, drag.x + px - drag.px));
    crop.y = Math.min(1 - crop.h, Math.max(0, drag.y + py - drag.py));
  } else {
    crop = { x: Math.min(drag.ax, px), y: Math.min(drag.ay, py), w: Math.abs(px - drag.ax), h: Math.abs(py - drag.ay) };
  }
  layoutCrop();
});
const cropUp = () => {
  if (!drag) return; drag = null;
  if (crop.w < 0.03 || crop.h < 0.03) crop = { x: 0.05, y: 0.05, w: 0.9, h: 0.9 }; // a tap, not a drag
  layoutCrop();
};
$('cropBox').addEventListener('pointerup', cropUp); $('cropBox').addEventListener('pointercancel', cropUp);
$('cropCancel').addEventListener('click', endCrop);
$('cropApply').addEventListener('click', () => {
  const p = state.photo;
  const sx = Math.round(crop.x * p.width), sy = Math.round(crop.y * p.height);
  const sw = Math.max(8, Math.round(crop.w * p.width)), sh = Math.max(8, Math.round(crop.h * p.height));
  const c = document.createElement('canvas'); c.width = sw; c.height = sh;
  c.getContext('2d').drawImage(p, sx, sy, sw, sh, 0, 0, sw, sh);
  endCrop(); editPhoto(c);
  setStatus('Cropped to ' + sw + ' × ' + sh + ' px. Tap Undo to go back.');
});
window.addEventListener('resize', () => { if (cropping) layoutCrop(); });

// Pick up where you left off if the page reloaded within 30 minutes of making a relief.
function depthReady() {
  for (const b of $('viewSeg').querySelectorAll('button')) b.disabled = false;
  $('stepAdjust').hidden = false; $('stepShape').hidden = false; $('stepExport').hidden = false;
  setView(state.view === 'photo' ? 'shaded' : state.view); updateSize(); showFinish(); resetHistory();
  if (state.finish.skin > 0) needFaces();
}
if (!crashedOn && !fileBoot) {
  Promise.all([kv('photo'), kv('session')]).then(async ([saved, sess]) => {
    if (!saved || !saved.blob || !sess || !sess.depth || Date.now() - sess.t > 30 * 60 * 1000) return;
    await loadPhoto(saved.blob, saved.name, false);
    state.depth = sess.depth;
    setStatus('Picked up where you left off.');
    depthReady();
  }).catch(() => {});
}

if (crashedOn) {
  (fileBoot ? Promise.resolve(null) : kv('photo')).then(async (saved) => {
    if (saved && saved.blob) await loadPhoto(saved.blob, saved.name, false);
    if (!fileBoot) setStatus(crashedOn === 'webgpu'
      ? 'AI depth closed the page last time. Your photo is back. Tap Make relief to try the lighter AI mode.'
      : 'AI depth needs more memory than this browser allows, so Quick is selected. Your photo is back.');
    if (crashedOn !== 'webgpu') { document.querySelector('input[value=quick]').checked = true; modeChanged(); }
    $('tiled').checked = false;
  }).catch(() => {});
}

// ---------- 2. Depth ----------
function setStatus(text, frac) {
  $('status').innerHTML = '';
  $('status').append(text);
  if (frac != null) { const b = document.createElement('div'); b.className = 'bar'; b.innerHTML = '<i></i>'; b.firstChild.style.width = Math.round(frac * 100) + '%'; $('status').append(b); }
}

function modeChanged() {
  const m = document.querySelector('input[name=mode]:checked').value;
  $('tiledPick').hidden = m !== 'ai'; $('stackBox').hidden = m !== 'stack';
}
for (const r of document.querySelectorAll('input[name=mode]')) r.addEventListener('change', modeChanged);
modeChanged();

const files = {};
function onProgress(p) {
  if (p.status === 'device') { localStorage.setItem(ATTEMPT, p.device); return; }
  if (p.status === 'running') {
    if (p.n > 1) setStatus('Working out the depth, part ' + (p.i + 1) + ' of ' + p.n + '…', p.i / p.n);
    else setStatus('Working out the depth… this can take 10 to 20 seconds on a phone.');
    return;
  }
  if (p.status === 'progress' && p.total) {
    files[p.file] = [p.loaded, p.total];
    const v = Object.values(files), l = v.reduce((a, x) => a + x[0], 0), t = v.reduce((a, x) => a + x[1], 0);
    setStatus('Downloading the depth model (first time only): ' + (l / 1e6).toFixed(0) + ' of ' + (t / 1e6).toFixed(0) + ' MB', l / t);
  }
}

$('runBtn').addEventListener('click', async () => {
  if (!state.photo) return;
  if (cropping) endCrop();
  const mode = document.querySelector('input[name=mode]:checked').value, tiled = mode === 'ai' && $('tiled').checked;
  $('runBtn').disabled = true;
  const t0 = performance.now();
  try {
    if (mode === 'ai') localStorage.setItem(ATTEMPT, 'loading');
    setStatus(mode === 'ai' ? 'Loading the depth model…' : 'Working…');
    state.depth = null; cache.clear();
    if (mode === 'stack') {
      if (!state.stack) throw new Error('choose the lighting stack photos again');
      await new Promise((r) => setTimeout(r, 30));
      const st = state.stack;
      state.depth = photometricStereo(st.lums, st.dirs, st.w, st.h);
      setStyle('classic', false); // the stack already has true fine detail; Sculpted would soften it
    } else state.depth = await estimateDepth(state.photo, mode, onProgress, tiled);
    state.depthLabel = mode === 'stack' ? 'Lighting stack' : mode === 'ai' ? 'AI on ' + (depthDevice() === 'webgpu' ? 'GPU' : 'CPU') + (tiled ? ', extra detail' : '') : 'Quick';
    if (!state.handle) kv('session', { depth: state.depth, t: Date.now() }).catch(() => {});
    const secs = ((performance.now() - t0) / 1000).toFixed(1);
    if (mode === 'stack') setStatus('Lighting stack done in ' + secs + ' s. Relief style set to Classic, which keeps its fine detail best.');
    else setStatus((mode === 'ai' ? 'AI depth' + (tiled ? ' with extra detail' : '') + ' done on ' + (depthDevice() === 'webgpu' ? 'GPU' : 'CPU') : 'Quick depth done') + ' in ' + secs + ' s.');
    depthReady();
    $('stage').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch (err) {
    console.error(err);
    setStatus('Could not make AI depth on this device (' + (err && err.message || err) + '). Try Quick, or check your connection for the first download.');
  } finally { localStorage.removeItem(ATTEMPT); $('runBtn').disabled = false; }
});

// ---------- 3. Adjust and view ----------
const SLIDERS = ['detail', 'texture', 'edges', 'smooth', 'gamma', 'background'];
for (const k of SLIDERS) {
  $(k).value = state.opts[k];
  $(k).addEventListener('input', () => { state.opts[k] = +$(k).value; schedule(); });
  $(k).addEventListener('change', commit);
}
$('invert').addEventListener('change', () => { state.opts.invert = $('invert').checked; schedule(); commit(); });

// Relief style (P3D-024): Sculpted (relief-software style) or Classic (0.5.0 and before).
const STYLE = 'p3d.style';
function setStyle(v, remember = true) {
  if (!['sculpt', 'classic'].includes(v)) v = 'sculpt';
  state.opts.style = v;
  if (remember) try { localStorage.setItem(STYLE, v); } catch {}
  $('styleSeg').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x.dataset.style === v));
  $('edgesPick').hidden = v !== 'sculpt';
  bubble($('styleSeg'));
}
for (const b of $('styleSeg').querySelectorAll('button')) b.addEventListener('click', () => { setStyle(b.dataset.style); schedule(); commit(); });
setStyle(localStorage.getItem(STYLE) || 'sculpt');
for (const b of $('viewSeg').querySelectorAll('button')) b.addEventListener('click', () => { if (!b.disabled) setView(b.dataset.view); });

// The sliders and switches show state.opts (after Undo, Redo or opening a project).
function showOpts() {
  for (const k of SLIDERS) $(k).value = state.opts[k];
  $('invert').checked = !!state.opts.invert;
  setStyle(state.opts.style, false);
}

function setView(v) {
  state.view = v;
  $('viewSeg').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x.dataset.view === v));
  bubble($('viewSeg'));
  const r3 = v === 'rotate';
  if (r3 && cropping) endCrop();
  if (brush && (v === 'photo' || r3)) endBrush();
  $('preview').hidden = r3; $('view3d').hidden = !r3; $('viewHint').hidden = !r3;
  if (!r3) close3D();
  redraw();
}

// Redraw at most every 80 ms and never two at once, so dragging a slider
// doesn't pile up big temporary arrays (iPhone Safari closes the page when memory runs out).
let timer = 0, busy = false, dirty = false;
function schedule() {
  if (busy) { dirty = true; return; }
  clearTimeout(timer);
  timer = setTimeout(async () => { busy = true; try { await redraw(); } finally { busy = false; } if (dirty) { dirty = false; schedule(); } }, 80);
}

// Inputs that sliders don't change, per size (preview and 3D): computed once per photo and depth.
const cache = new Map();
function inputsFor(w, h) {
  const key = w + 'x' + h;
  let c = cache.get(key);
  if (!c) {
    if (cache.size >= 2) cache.clear();
    c = { lum: lumAt(w, h).lum, base: baseDepth(state.depth, w, h), img: null };
    cache.set(key, c);
  }
  return c;
}

function lumAt(w, h) {
  const c = new OffscreenCanvas(w, h), g = c.getContext('2d');
  g.drawImage(state.photo, 0, 0, w, h);
  return { lum: luminance(g.getImageData(0, 0, w, h)), canvas: c };
}

function sizeFor(longest) {
  const p = state.photo, s = longest / Math.max(p.width, p.height);
  return [Math.max(2, Math.round(p.width * s)), Math.max(2, Math.round(p.height * s))];
}

const mmInputs = () => [+$('widthMm').value || 100, +$('reliefMm').value || 3, +$('baseMm').value || 0];
const isFlat = () => state.finish.shape === 'flat';

// The finished relief at w x h: the relief from the sliders, then skin, touch-ups, frame,
// text and outline (js/finish.js). Returns { hm, mask }.
function reliefAt(w, h, lum, base) {
  const hm = makeHeightmap(state.depth, lum, w, h, state.opts, base);
  return applyFinish(hm, w, h, { ...state.finish, face: state.face }, mmInputs()[0], isFlat());
}
const meshOpts = (mask) => { const [widthMm, reliefMm, baseMm] = mmInputs(); return { widthMm, reliefMm, baseMm, shape: state.finish.shape, arcDeg: state.finish.arcDeg, mask }; };

async function redraw() {
  if (!state.photo) return;
  if (state.view === 'rotate') return draw3D();
  const [w, h] = sizeFor(Math.min(PREVIEW, Math.max(state.photo.width, state.photo.height)));
  const cv = $('preview'); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const g = cv.getContext('2d');
  if (state.view === 'photo' || !state.depth) { g.drawImage(state.photo, 0, 0, w, h); if (cropping) layoutCrop(); return; }
  const pi = inputsFor(w, h);
  if (!pi.img) pi.img = new ImageData(w, h);
  const { hm, mask } = reliefAt(w, h, pi.lum, pi.base);
  const [widthMm, reliefMm] = mmInputs();
  const img = renderPreview(hm, w, h, state.view === 'shaded' ? 'shaded' : 'height', reliefMm, widthMm / w, pi.img);
  if (mask) { // outside the outline: dimmed, it is cut away
    const d = img.data;
    for (let i = 0; i < mask.length; i++) if (mask[i] < 0.5) { d[i * 4] = d[i * 4] * 0.25 + 10; d[i * 4 + 1] = d[i * 4 + 1] * 0.25 + 14; d[i * 4 + 2] = d[i * 4 + 2] * 0.25 + 30; }
  }
  g.putImageData(img, 0, 0);
}

// Rotatable 3D preview (P3D-005): a small mesh in the chosen shape, freed when you leave this view.
async function draw3D() {
  if (!state.depth) return;
  const [w, h] = sizeFor(MAX_3D), pi = inputsFor(w, h);
  const { hm, mask } = reliefAt(w, h, pi.lum, pi.base);
  const m = reliefMesh(hm, w, h, meshOpts(mask));
  try {
    if (is3DOpen()) await update3D(m, state.finish.shape);
    else await open3D($('view3d'), m, state.finish.shape);
    if (state.view !== 'rotate') close3D(); // switched away while three.js was loading
  } catch (err) {
    console.error(err);
    $('viewHint').textContent = 'The 3D viewer could not start (' + (err && err.message || err) + '). It needs a connection the first time.';
  }
}

// ---------- Undo and Redo for settings and touch-ups (P3D-034) ----------
const hist = { past: [], future: [], cur: null };
const snap = () => JSON.stringify({ opts: state.opts, finish: state.finish });
function histButtons() { $('undoBtn').disabled = !hist.past.length; $('redoBtn').disabled = !hist.future.length; $('brushUndo').disabled = !hist.past.length; }
function resetHistory() { hist.past = []; hist.future = []; hist.cur = snap(); histButtons(); }
// Call after each finished change (slider let go, switch flipped, stroke painted).
function commit() {
  const s = snap(); if (s === hist.cur) return;
  if (hist.cur) hist.past.push(hist.cur);
  if (hist.past.length > 80) hist.past.shift();
  hist.cur = s; hist.future = []; histButtons();
}
function restoreSnap(s) {
  const o = JSON.parse(s);
  state.opts = { ...DEFAULTS, ...o.opts }; state.finish = { ...freshFinish(), ...o.finish };
  showOpts(); showFinish(); schedule();
  if (state.finish.skin > 0) needFaces();
}
$('undoBtn').addEventListener('click', () => { if (!hist.past.length) return; hist.future.push(hist.cur); hist.cur = hist.past.pop(); restoreSnap(hist.cur); histButtons(); });
$('redoBtn').addEventListener('click', () => { if (!hist.future.length) return; hist.past.push(hist.cur); hist.cur = hist.future.pop(); restoreSnap(hist.cur); histButtons(); });

// ---------- Smooth skin (P3D-038) ----------
let facePending = null;
function needFaces() {
  if (state.face || facePending || !state.photo) return;
  const photo = state.photo;
  $('skinHint').textContent = 'Finding faces… (the first time downloads the face finder, about 20 MB)';
  facePending = findFaces(photo).then((faces) => {
    if (photo !== state.photo) return;
    state.face = faces;
    $('skinHint').textContent = faces.length ? 'Found ' + faces.length + (faces.length > 1 ? ' faces.' : ' face.') + ' Eyes, brows, nose and mouth stay sharp.' : 'No face found in this photo, so Smooth skin does nothing here.';
    schedule();
  }).catch((err) => {
    console.error(err);
    $('skinHint').textContent = 'The face finder could not start (' + (err && err.message || err) + '). It needs a connection the first time.';
  }).finally(() => { facePending = null; });
}

// ---------- Touch up (P3D-030) ----------
let brush = null, stroke = null;
function setBrush(t) {
  if (brush) brush.t = t;
  $('brushSeg').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x.dataset.brush === t));
  bubble($('brushSeg'));
}
function startBrush() {
  if (!state.depth) return;
  if (state.view === 'photo' || state.view === 'rotate') setView('shaded');
  brush = { t: ($('brushSeg').querySelector('button.on') || {}).dataset?.brush || 'raise' };
  document.body.classList.add('brushing');
  $('brushBar').hidden = false; $('touchBtn').classList.add('primary'); $('touchBtn').textContent = 'Touch up: on';
  setBrush(brush.t); histButtons();
  $('stage').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function endBrush() {
  brush = null; stroke = null;
  document.body.classList.remove('brushing');
  $('brushBar').hidden = true; $('brushRing').hidden = true;
  $('touchBtn').classList.remove('primary'); $('touchBtn').textContent = 'Touch up';
}
$('touchBtn').addEventListener('click', () => (brush ? endBrush() : startBrush()));
$('brushDone').addEventListener('click', endBrush);
$('brushUndo').addEventListener('click', () => $('undoBtn').click());
for (const b of $('brushSeg').querySelectorAll('button')) b.addEventListener('click', () => setBrush(b.dataset.brush));
$('clearEdits').addEventListener('click', () => { state.finish.edits = []; showFinishBits(); schedule(); commit(); });
const brushR = () => (+$('brushSize').value || 6) / 200; // radius, share of the picture's width
// Where the pointer is on the picture (the canvas can be letterboxed), 0..1.
function picturePoint(e) {
  const cv = $('preview'), r = cv.getBoundingClientRect();
  const sc = Math.min(r.width / cv.width, r.height / cv.height), cw = cv.width * sc, ch = cv.height * sc;
  return { x: (e.clientX - r.left - (r.width - cw) / 2) / cw, y: (e.clientY - r.top - (r.height - ch) / 2) / ch, cw };
}
function moveRing(e) {
  const ring = $('brushRing'), br = $('stageBox').getBoundingClientRect(), p = picturePoint(e), d = brushR() * 2 * p.cw;
  Object.assign(ring.style, { left: (e.clientX - br.left) + 'px', top: (e.clientY - br.top) + 'px', width: d + 'px', height: d + 'px' });
  ring.hidden = false;
}
$('preview').addEventListener('pointerdown', (e) => {
  if (!brush) return;
  e.preventDefault(); $('preview').setPointerCapture(e.pointerId);
  const p = picturePoint(e);
  stroke = { t: brush.t, r: brushR(), s: (+$('brushStrength').value || 50) / 100, p: [p.x, p.y] };
  state.finish.edits.push(stroke); moveRing(e); schedule();
});
$('preview').addEventListener('pointermove', (e) => {
  if (!brush) return;
  moveRing(e);
  if (!stroke) return;
  const p = picturePoint(e), n = stroke.p.length;
  if (Math.hypot(p.x - stroke.p[n - 2], (p.y - stroke.p[n - 1]) * $('preview').height / $('preview').width) < stroke.r * 0.25) return;
  stroke.p.push(+p.x.toFixed(4), +p.y.toFixed(4)); schedule();
});
const strokeEnd = () => { if (!stroke) return; stroke = null; showFinishBits(); commit(); };
$('preview').addEventListener('pointerup', strokeEnd);
$('preview').addEventListener('pointercancel', strokeEnd);
$('preview').addEventListener('pointerleave', () => { if (!stroke) $('brushRing').hidden = true; });

// ---------- Shape, frame and text (P3D-031, P3D-032) ----------
const FIN_FIELDS = ['shape', 'arcDeg', 'outline', 'frameMm', 'frameH', 'text', 'textMm', 'textPos', 'textMode', 'textFont', 'skin'];
for (const k of FIN_FIELDS) {
  const el = $(k), num = el.type === 'number' || el.type === 'range';
  el.addEventListener('input', () => {
    state.finish[k] = num ? (+el.value || 0) : el.value;
    showFinishBits(); schedule();
    if (k === 'skin' && state.finish.skin > 0) needFaces();
    if (k === 'shape' && state.view !== 'rotate' && state.finish.shape !== 'flat' && state.depth) setView('rotate');
  });
  el.addEventListener('change', commit);
}
$('frameRound').addEventListener('change', () => { state.finish.frameRound = $('frameRound').checked; schedule(); commit(); });
function showFinish() {
  for (const k of FIN_FIELDS) $(k).value = state.finish[k];
  $('frameRound').checked = !!state.finish.frameRound;
  showFinishBits();
}
function showFinishBits() {
  const f = state.finish, flat = f.shape === 'flat', across = Math.round(mmInputs()[0] / Math.PI);
  $('arcPick').hidden = f.shape !== 'curved';
  $('outlinePick').hidden = !flat;
  $('svgBtn').hidden = !flat || f.outline === 'rect';
  $('flatNote').hidden = flat;
  $('clearEdits').hidden = !f.edits.length;
  $('shapeHint').textContent = {
    flat: '',
    curved: 'The photo bends around an arc, like a curved lithophane. Curve sets how far it bends.',
    cylinder: 'The photo wraps once around a tube. The Width is the distance around it, so this tube is about ' + across + ' mm across. For a lamp shade turn on Invert, and see Lithophane extras for the base.',
    ball: 'The photo wraps around a ball with an opening at the bottom for the light. The Width is the distance around it, so this ball is about ' + across + ' mm across. The photo is stretched to cover it.',
  }[f.shape] || '';
  $('standBtn').hidden = f.shape === 'curved';
  $('standBtn').textContent = f.shape === 'cylinder' ? 'Lamp base (STL)' : f.shape === 'ball' ? 'Ball stand (STL)' : 'Stand (STL)';
}

// ---------- 4. Size, machine and export ----------
const MESH_KINDS = ['stl', 'obj', '3mf'];
function exportSize(kind) {
  const p = state.photo, widthMm = +$('widthMm').value || 100, ppm = +$('pxPerMm').value || 10;
  let w = Math.round(widthMm * ppm), h = Math.round(w * p.height / p.width);
  if (MESH_KINDS.includes(kind)) {
    const cap = kind === 'stl' && isFlat() && state.finish.outline === 'rect' ? MAX_STL : MAX_SHAPED;
    const s = Math.min(1, cap / Math.max(w, h)); w = Math.round(w * s); h = Math.round(h * s);
  }
  return [Math.max(2, w), Math.max(2, h)];
}
function updateSize() {
  if (!state.photo) return;
  const widthMm = +$('widthMm').value || 100, [w, h] = exportSize('png');
  $('sizeInfo').textContent = 'Finished size ' + widthMm + ' × ' + (widthMm * h / w).toFixed(1) + ' mm, heightmap ' + w + ' × ' + h + ' px.';
  showFinishBits();
}
for (const id of ['widthMm', 'reliefMm', 'baseMm', 'pxPerMm']) $(id).addEventListener('input', () => { updateSize(); schedule(); });

// Machine and material profiles (P3D-007): starting values and the export that suits.
for (const [k, p] of Object.entries(PROFILES)) $('profile').add(new Option(p.label, k));
function applyProfile(k, setValues) {
  const p = PROFILES[k] || PROFILES.custom;
  $('profile').value = PROFILES[k] ? k : 'custom';
  if (setValues && p.widthMm) {
    $('widthMm').value = p.widthMm; $('reliefMm').value = p.reliefMm; $('baseMm').value = p.baseMm; $('pxPerMm').value = p.pxPerMm;
    $('invert').checked = state.opts.invert = !!p.invert;
    state.finish.shape = p.shape || 'flat'; showFinish();
  }
  const best = p.export || 'png16';
  document.querySelectorAll('[data-export]').forEach((b) => b.classList.toggle('primary', b.dataset.export === best));
  if (best === 'ply') $('crystalBox').open = true;
  $('profileTip').hidden = !p.tip; $('profileTip').textContent = p.tip || '';
}
$('profile').addEventListener('change', () => { saveProfile($('profile').value); applyProfile($('profile').value, true); updateSize(); schedule(); commit(); });
applyProfile(savedProfile(), true);
const bestExport = () => { const e = (PROFILES[$('profile').value] || {}).export || 'png16'; return ['png16', 'png8', 'stl'].includes(e) ? e : 'png16'; };

// Smooth 8-bit (dither) is remembered.
$('dither').checked = localStorage.getItem('p3d.dither') !== '0';
$('dither').addEventListener('change', () => localStorage.setItem('p3d.dither', $('dither').checked ? '1' : '0'));

// CNC G-code settings (P3D-035), remembered on this device.
const CNC_IDS = { finishTool: 'cncFinishTool', stepover: 'cncStepover', roughTool: 'cncRoughTool', stepDown: 'cncStepDown', allowance: 'cncAllowance', feed: 'cncFeed', plunge: 'cncPlunge', rpm: 'cncRpm', safeZ: 'cncSafeZ' };
let cnc = { ...CNC_DEFAULTS };
try { cnc = { ...cnc, ...JSON.parse(localStorage.getItem('p3d.cnc') || '{}') }; } catch {}
function showCnc() { for (const [k, id] of Object.entries(CNC_IDS)) $(id).value = cnc[k]; }
showCnc();
for (const [k, id] of Object.entries(CNC_IDS)) $(id).addEventListener('input', () => {
  const v = +$(id).value; if (v > 0 || (k === 'allowance' && v === 0)) cnc[k] = v;
  try { localStorage.setItem('p3d.cnc', JSON.stringify(cnc)); } catch {}
});

const tick = () => new Promise((r) => setTimeout(r, 30));
function alertStatus(t) { $('sizeInfo').textContent = t; }

// Inside Miniatures (P3D-042): the 8-bit picture goes straight to that page.
const HOST = window.parent === window ? '' : (() => {
  try { return (location.ancestorOrigins && location.ancestorOrigins[0]) || new URL(document.referrer).origin; } catch { return ''; }
})();
const inMiniatures = MINIATURES.test(HOST);
$('sendBtn').hidden = !inMiniatures;

for (const b of document.querySelectorAll('[data-export]')) b.addEventListener('click', () => exportFile(b.dataset.export, b));
async function exportFile(kind, b) {
  if (!state.depth) return;
  b.disabled = true;
  try {
    const [widthMm, reliefMm, baseMm] = mmInputs(), tag = state.name + '_' + widthMm + 'mm';
    if (kind === 'svg') {
      const [w, h] = exportSize('png');
      download(outlineSvg(state.finish.outline, widthMm, +(widthMm * h / w).toFixed(3)), tag + '_cutline.svg');
      return;
    }
    const big = ['rough', 'finish', 'ply', ...MESH_KINDS].includes(kind);
    if (big) { alertStatus('Making the file…'); await tick(); }
    const [w, h] = kind === 'ply' ? crystalSize(...exportSize('png')) : exportSize(kind);
    const { lum } = lumAt(w, h);
    const { hm, mask } = reliefAt(w, h, lum);
    const shapeTag = isFlat() ? '' : '_' + state.finish.shape;
    if (kind === 'png16') download(await png16(hm, w, h, w / widthMm), tag + '_16bit.png');
    else if (kind === 'png8') download(await png8(hm, w, h, w / widthMm, $('dither').checked, mask), tag + '_8bit.png');
    else if (kind === 'send' && inMiniatures) {
      window.parent.postMessage({ type: 'photo3d-relief', name: tag + '.png', file: await png8(hm, w, h, w / widthMm, $('dither').checked, mask) }, HOST);
      return;
    }
    else if (kind === 'tiff') download(tiff16(hm, w, h, w / widthMm), tag + '_16bit.tif');
    else if (MESH_KINDS.includes(kind)) {
      const m = reliefMesh(hm, w, h, meshOpts(mask));
      if (kind === 'stl') download(stlBlob(m), tag + shapeTag + '.stl');
      if (kind === 'obj') download(objBlob(m, state.name), tag + shapeTag + '.obj');
      if (kind === '3mf') download(await threeMfBlob(m, state.name), tag + shapeTag + '.3mf');
    } else if (kind === 'ply') {
      const spacing = +$('dotMm').value || 0.1;
      const r = crystalPly(hm, lum, mask, w, h, { widthMm, depthMm: reliefMm, spacingMm: spacing, shading: $('crystalShade').checked });
      download(r.blob, tag + '_crystal.ply');
      alertStatus('Crystal point cloud: ' + r.count.toLocaleString() + ' points' + (r.spacing > spacing * 1.01 ? ', with the dot spacing widened to ' + r.spacing.toFixed(2) + ' mm to keep the file a size engraving software can open.' : '.'));
    } else if (kind === 'rough' || kind === 'finish') {
      const r = makeGcode(hm, w, h, { ...cnc, widthMm, reliefMm, name: state.name }, kind);
      download(new Blob([r.text], { type: 'text/plain' }), tag + (kind === 'rough' ? '_rough_' + cnc.roughTool + 'mm' : '_finish_ball_' + cnc.finishTool + 'mm') + '.nc');
      $('cncInfo').textContent = (kind === 'rough' ? 'Roughing' : 'Finishing') + ' pass saved: about ' + fmtTime(r.minutes) + ' at these feeds.';
    }
    if (big && kind !== 'ply') updateSize();
    setTimeout(() => happyCup(false), 900); // the happy moment: a relief file is saved (P3D-029)
  } catch (err) { console.error(err); alertStatus('Export failed: ' + (err && err.message || err)); }
  finally { b.disabled = false; }
}

// Lithophane extras (P3D-037): a stand, a lamp base or a ball stand, and a color print.
$('standBtn').addEventListener('click', () => {
  const [widthMm, reliefMm, baseMm] = mmInputs(), sh = state.finish.shape, tag = state.name + '_' + widthMm + 'mm';
  const R = wrapRadius(widthMm), back = Math.max(baseMm, 0.6);
  if (sh === 'cylinder') download(stlBlob(lampBaseMesh(R, R + back + reliefMm)), tag + '_lamp_base.stl');
  else if (sh === 'ball') download(stlBlob(ballStandMesh(R, R + back + reliefMm)), tag + '_ball_stand.stl');
  else download(stlBlob(standMesh(widthMm, baseMm + reliefMm)), tag + '_stand.stl');
});
$('colorBtn').addEventListener('click', async () => {
  if (!state.photo) return;
  const widthMm = mmInputs()[0], p = state.photo;
  let w = Math.round(widthMm * 12); if (w > 6000) w = 6000; // about 300 dpi
  const h = Math.max(2, Math.round(w * p.height / p.width));
  download(await photoPng(p, w, h, w / widthMm), state.name + '_' + widthMm + 'mm_color_print.png');
});

// Calibration test card in the selected size and export.
$('testCardBtn').addEventListener('click', async () => {
  const kind = bestExport(), [widthMm, reliefMm, baseMm] = mmInputs();
  let ppm = +$('pxPerMm').value || 10;
  if (kind === 'stl') ppm = Math.min(ppm, MAX_STL / widthMm);
  $('testCardBtn').disabled = true;
  try {
    const { hm, w, h } = testCard(widthMm, ppm);
    if ($('invert').checked) for (let i = 0; i < hm.length; i++) hm[i] = 1 - hm[i];
    const tag = 'Photo3D_test_card_' + widthMm + 'mm';
    if (kind === 'png16') download(await png16(hm, w, h, w / widthMm), tag + '_16bit.png');
    if (kind === 'png8') download(await png8(hm, w, h, w / widthMm, $('dither').checked), tag + '_8bit.png');
    if (kind === 'stl') download(stlBlob(reliefMesh(hm, w, h, { widthMm, reliefMm, baseMm, shape: 'flat' })), tag + '.stl');
  } catch (err) { console.error(err); alertStatus('Test card failed: ' + (err && err.message || err)); }
  finally { $('testCardBtn').disabled = false; }
});

// ---------- My projects (P3D-034, P3D-041) ----------
// Each project is one .photo3d file: photo, depth, faces, every setting and touch-up.
// Where the browser can write files (Chrome, Edge), Save goes back to the same file and
// the list only links to it. Elsewhere (iPhone, iPad, Safari, Firefox) Save keeps the
// project inside the app, and Save as a file hands a copy out.
const SIZE_IDS = ['widthMm', 'reliefMm', 'baseMm', 'pxPerMm'];
const sizeNow = () => ({ profile: $('profile').value, ...Object.fromEntries(SIZE_IDS.map((k) => [k, $(k).value])) });
// The JPEG a photo was opened from or saved as, so saving again never recompresses it.
const photoBlobs = new WeakMap();
async function projectRecord(name) {
  const cv = state.photo;
  let photo = photoBlobs.get(cv);
  const t = document.createElement('canvas'), k = 160 / Math.max(cv.width, cv.height);
  t.width = Math.max(2, Math.round(cv.width * k)); t.height = Math.max(2, Math.round(cv.height * k));
  const src = state.depth && state.view !== 'rotate' && !$('preview').hidden ? $('preview') : cv;
  t.getContext('2d').drawImage(src, 0, 0, t.width, t.height);
  const rec = {
    id: state.projectId || newId(),
    name, t: Date.now(), thumb: t.toDataURL('image/jpeg', 0.7), photoName: state.name,
    depth: state.depth, depthLabel: state.depthLabel || '', face: state.face,
    opts: structuredClone(state.opts), finish: structuredClone(state.finish), size: sizeNow(),
  };
  if (!photo) { photo = await new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.92)); photoBlobs.set(cv, photo); }
  return { ...rec, photo };
}
const newId = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// What Save would write now, to tell whether the open file has unsaved changes.
let savedMark = null;
const mark = () => ({ s: snap() + JSON.stringify(sizeNow()), photo: state.photo, depth: state.depth });
const unsaved = () => { if (!state.handle || !savedMark) return false; const m = mark(); return m.s !== savedMark.s || m.photo !== savedMark.photo || m.depth !== savedMark.depth; };
window.addEventListener('beforeunload', (e) => { if (unsaved()) { e.preventDefault(); e.returnValue = ''; } });

// The file Save writes to (null: none yet), and when it was last written.
function setHandle(h, file) {
  state.handle = h || null; state.fileTime = file ? file.lastModified : 0; savedMark = h ? mark() : null;
  document.title = h ? state.projectName + ' · ' + APP_NAME : APP_NAME;
  if (h) sessionStorage.setItem(OPENFILE, state.projectId); else sessionStorage.removeItem(OPENFILE);
}

// A short message that shows on any screen, and in My projects when that is open.
let toastTimer = 0;
function toast(text, long) {
  $('projectStatus').textContent = text;
  if ($('projects').open) return;
  $('toast').textContent = text; $('toast').hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').hidden = true; }, long ? 12000 : 4000);
}
const why = (err) => (err && err.message) || String(err);

async function openProjects(note) {
  $('saveRow').hidden = !state.photo;
  $('nameField').hidden = HAS_FS;
  $('projectName').value = state.projectName || state.name;
  $('projectsHint').textContent = HAS_FS
    ? 'Each project is one file with everything in it: the photo, the depth, every setting and touch-up. Save updates that same file.'
    : 'Save keeps the project inside this app. Save as a file puts everything in one file you can keep, move or open on another device.';
  $('projectSaveNew').textContent = HAS_FS ? 'Save as a new file' : 'Save as new';
  $('projectSaveFile').hidden = HAS_FS;
  $('projectStatus').textContent = typeof note === 'string' ? note : '';
  showSaveButtons();
  $('toast').hidden = true;
  await fillProjects();
  if (!$('projects').open) $('projects').showModal();
}
function showSaveButtons() { $('projectSaveNew').hidden = HAS_FS ? !state.handle : !state.projectId; }
async function fillProjects() {
  let list = [];
  try { list = await listProjects(); } catch (err) { console.error(err); }
  const ul = $('projectList'); ul.innerHTML = '';
  $('projectNone').hidden = list.length > 0;
  for (const p of list) {
    const li = document.createElement('li'), img = new Image(), txt = document.createElement('span'), row = document.createElement('span');
    img.src = p.thumb || ''; img.alt = '';
    const b = document.createElement('b'); b.textContent = p.name; b.dataset.notr = '';
    const sm = document.createElement('small'); sm.textContent = new Date(p.t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) + (p.id === state.projectId ? ' · open now' : '');
    txt.append(b, sm); row.className = 'row';
    if (HAS_FS) { const kind = document.createElement('small'); kind.className = 'kind'; kind.textContent = p.handle ? 'File' : 'Inside the app, not a file yet'; txt.append(kind); }
    const open = document.createElement('button'); open.className = 'btn small primary'; open.textContent = 'Open';
    open.addEventListener('click', () => { if (mayLeave(open)) openProject(p); });
    // A file is only taken off the list, never deleted. A project inside the app is deleted.
    const del = document.createElement('button'), word = p.handle ? 'Remove from list' : 'Delete'; del.className = 'btn small'; del.textContent = word;
    del.addEventListener('click', async () => {
      if (!p.handle && !del.dataset.sure) { del.dataset.sure = '1'; del.textContent = 'Delete?'; setTimeout(() => { delete del.dataset.sure; del.textContent = word; }, 4000); return; }
      await deleteProject(p.id);
      if (state.projectId === p.id && !state.handle) state.projectId = null;
      showSaveButtons();
      fillProjects();
    });
    row.append(open, del); li.append(img, txt, row); ul.append(li);
  }
}
// Opening another project over unsaved changes takes a second tap.
function mayLeave(btn) {
  if (!unsaved() || btn.dataset.sure) return true;
  btn.dataset.sure = '1'; setTimeout(() => { delete btn.dataset.sure; }, 8000);
  toast('“' + state.projectName + '” has changes you haven\'t saved. Tap Save first, or tap the same button again to leave them.');
  return false;
}

let saving = false;
async function saveProject(asNew) {
  if (!state.photo || saving) return;
  saving = true; $('projectSave').disabled = $('saveProjectBtn').disabled = true;
  try {
    if (HAS_FS) await saveToFile(asNew); else await saveInApp(asNew);
  } finally { saving = false; $('projectSave').disabled = $('saveProjectBtn').disabled = false; }
  showSaveButtons();
  if ($('projects').open) fillProjects();
}
async function saveInApp(asNew) {
  if (asNew) state.projectId = null;
  const name = ($('projectName').value || state.name).trim().slice(0, 60) || 'Relief', photo = state.photo;
  try {
    const rec = await projectRecord(name);
    await putProject(rec);
    if (state.photo === photo) { state.projectId = rec.id; state.projectName = name; }
    toast('Saved “' + name + '” on this device.');
  } catch (err) {
    console.error(err);
    toast('Could not save (' + why(err) + '). The device may be out of space for this app; delete an old project and try again.', true);
  }
}
let overwriteOk = 0;
async function saveToFile(asNew) {
  // The pickers and the permission question need the click that got us here, so they come first.
  let handle = asNew ? null : state.handle;
  const photo = state.photo;
  try {
    if (!handle) {
      try { handle = await pickSave(state.projectName || state.name); }
      catch (err) { console.error(err); await sendFile(); return; } // no picker here after all: hand the file out
      if (!handle) return;
    } else {
      if (await handle.requestPermission({ mode: 'readwrite' }) !== 'granted') { toast('Not saved: the browser needs your OK to change the file. Tap Save again and choose Save changes.', true); return; }
      const f = await handle.getFile().catch(() => null);
      if (f && f.lastModified !== state.fileTime && Date.now() - overwriteOk > 15000) {
        overwriteOk = Date.now();
        toast('This file was changed somewhere else since you opened it. Tap Save again to replace it with this one.', true);
        return;
      }
    }
    if (state.photo !== photo) return;
    const name = baseName(handle.name), known = handle === state.handle ? null : await findByHandle(handle);
    const rec = await projectRecord(name), now = mark();
    if (handle !== state.handle) rec.id = known ? known.id : asNew || !state.projectId ? newId() : state.projectId;
    const file = await writeHandle(handle, await projectBlob(rec));
    // The first save of a project kept inside the app turns its entry into a link to the
    // file, so there is one copy, not two. Only once the file reads back properly.
    const old = await getProject(rec.id).catch(() => null);
    if (old && old.photo) await readProject(file);
    await putProject({ id: rec.id, name, t: rec.t, thumb: rec.thumb, handle }).catch((err) => console.error(err));
    if (state.photo === photo) {
      const first = !state.handle;
      state.projectId = rec.id; state.projectName = name;
      setHandle(handle, file); savedMark = now;
      if (first) kv('session', null).catch(() => {}); // a new window should not bring it back as separate work
    }
    overwriteOk = 0;
    toast('Saved to ' + handle.name + '.');
  } catch (err) {
    console.error(err);
    toast(err && err.name === 'NotFoundError'
      ? 'The file was moved or deleted. Use Save as a new file in My projects to keep your work.'
      : 'Could not save the file (' + why(err) + '). Your work is still open here. Try Save as a new file in My projects.', true);
  }
}
// Hands the project out as a file: the share sheet on iPhone and iPad (Save to Files), else a download.
async function sendFile() {
  if (!state.photo) return;
  try {
    const name = ($('projectName').value || state.projectName || state.name).trim().slice(0, 60) || 'Relief';
    const blob = await projectBlob(await projectRecord(name)), fn = fileName(name);
    const f = new File([blob], fn, { type: blob.type });
    if (IS_IOS && navigator.canShare && navigator.canShare({ files: [f] })) {
      try { await navigator.share({ files: [f] }); return; } catch (err) { if (err && err.name === 'AbortError') return; }
    }
    download(blob, fn);
    toast('Saved ' + fn + ' to your downloads.');
  } catch (err) { console.error(err); toast('Could not make the file (' + why(err) + ').', true); }
}

// Puts a project record on the screen. keep: also remember it as the last photo.
async function showProject(p, keep) {
  await loadPhoto(p.photo, p.photoName || 'relief', keep);
  photoBlobs.set(state.photo, p.photo);
  state.opts = { ...DEFAULTS, ...p.opts }; state.finish = { ...freshFinish(), ...p.finish };
  showOpts();
  if (p.size) {
    applyProfile(p.size.profile, false);
    for (const k of SIZE_IDS) if (p.size[k] != null) $(k).value = p.size[k];
  }
  showFinish();
  if (p.depth) {
    state.depth = p.depth; state.depthLabel = p.depthLabel; state.face = p.face || null;
    if (keep) kv('session', { depth: state.depth, t: Date.now() }).catch(() => {});
    depthReady();
  }
  setStatus('Opened “' + p.name + '”.' + (p.depth ? '' : ' Tap Make relief.'));
}
async function openProject(item) {
  if (item.handle) return openHandle(item.handle, true);
  const p = await getProject(item.id).catch(() => null);
  if (!p || !p.photo) { toast('That project could not be opened.'); return; }
  $('projects').close();
  await showProject(p, true);
  state.projectId = p.id; state.projectName = p.name;
}
// ask: the person just tapped, so the browser may ask them to allow the file.
async function openHandle(handle, ask) {
  try {
    if (ask && await handle.requestPermission({ mode: 'read' }) !== 'granted') { toast('Not opened: the browser needs your OK to read the file. Tap Open again and choose Allow.', true); return; }
    await openFile(await handle.getFile(), handle);
  } catch (err) { openFailed(err); }
}
function openFailed(err) {
  console.error(err);
  toast(err && err.name === 'NotFoundError' ? 'The file was moved or deleted. Find it on your device and open it from there.'
    : err && err.code === 'newer' ? 'This file was made by a newer Photo3D. Update Photo3D (menu ☰), then open it again.'
    : err && err.code === 'bad' ? 'This is not a Photo3D project, or the file is damaged.'
    : 'That project could not be opened.', true);
}
async function openFile(file, handle) {
  const p = await readProject(file), name = baseName(file.name);
  if ($('projects').open) $('projects').close();
  await showProject({ ...p, name }, !handle);
  state.projectName = name;
  if (!handle) return;
  const known = await findByHandle(handle).catch(() => null);
  state.projectId = known ? known.id : newId();
  setHandle(handle, file);
  putProject({ id: state.projectId, name, t: Date.now(), thumb: p.thumb, handle }).catch((err) => console.error(err));
}
$('projectsBtn').addEventListener('click', openProjects);
$('saveProjectBtn').addEventListener('click', () => (HAS_FS ? saveProject(false) : openProjects()));
$('projectSave').addEventListener('click', () => saveProject(false));
$('projectSaveNew').addEventListener('click', () => saveProject(true));
$('projectSaveFile').addEventListener('click', sendFile);
$('closeProjects').addEventListener('click', () => $('projects').close());
$('projectOpenFile').addEventListener('click', async () => {
  if (!HAS_FS) { $('projectIn').click(); return; }
  if (!mayLeave($('projectOpenFile'))) return;
  try { const h = await pickOpen(); if (h) await openHandle(h, false); }
  catch (err) { console.error(err); $('projectIn').click(); }
});
$('projectIn').addEventListener('change', (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (f) openFile(f, null).catch(openFailed);
});
// Ctrl+S or Cmd+S saves from anywhere.
document.addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 's') return;
  e.preventDefault();
  if (!state.photo || e.repeat) return;
  if (HAS_FS) saveProject(false); else openProjects();
});

// Install (P3D-041): puts Photo3D on the computer with its icon, and from then on
// double-clicking a .photo3d file opens it here. Shown only where the browser offers it.
let installAsk = null;
function showInstall() { $('menuInstall').hidden = $('projectInstall').hidden = !installAsk; }
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installAsk = e; showInstall(); });
window.addEventListener('appinstalled', () => { installAsk = null; showInstall(); });
for (const id of ['menuInstallBtn', 'projectInstallBtn']) $(id).addEventListener('click', async () => {
  const ask = installAsk; if (!ask) return;
  installAsk = null; showInstall();
  ask.prompt();
});

// A double-clicked file arrives here; each file gets its own window (manifest).
if ('launchQueue' in window) launchQueue.setConsumer((params) => { if (params.files && params.files.length) openHandle(params.files[0], false); });
// Reloaded (an update, a new language) with a file open: open it again.
if (reopenId) {
  getProject(reopenId).then(async (p) => {
    if (!p || !p.handle) return;
    if (await p.handle.queryPermission({ mode: 'read' }) === 'granted') await openHandle(p.handle, false);
    else openProjects('Tap Open to carry on with “' + p.name + '”.');
  }).catch((err) => console.error(err));
}

// ---------- Menu, What's new, Report a problem ----------
$('ver').textContent = APP_NAME + ' ' + VERSION + ' · build ' + BUILD;
$('whatsNew').innerHTML = WHATS_NEW.map(([v, t]) => '<li><b>' + v + '</b> ' + t.replace(/</g, '&lt;') + '</li>').join('');
$('aboutVer').textContent = 'Version ' + VERSION + ', build ' + BUILD + '.';
$('themes').append(themeGrid());
$('menuBtn').addEventListener('click', () => { $('menu').showModal(); bubble($('dockSeg')); });
$('closeMenu').addEventListener('click', () => $('menu').close());

// Help (P3D-019) and Report a problem (P3D-020).
const openHelp = setupHelp($('help'));
const VIEWS = { shaded: '3D look', rotate: 'Rotate 3D', height: 'Heightmap', photo: 'Photo' };
// The step the person was on: the furthest card showing, and the picture's view.
function screenNow() {
  const step = !$('stepExport').hidden ? 'Size and export' : !$('stepAdjust').hidden ? 'Adjust' : !$('stepDepth').hidden ? 'Depth' : 'Photo';
  return step + (state.photo ? ' (' + (cropping ? 'Crop' : VIEWS[state.view] || state.view) + ' view)' : '');
}
const openReport = setupReport($('report'), () => ({
  screen: screenNow(),
  depth: state.depth ? state.depthLabel || 'restored after a reload' : 'not run',
}));
$('helpBtn').addEventListener('click', () => openHelp());
$('menuHelp').addEventListener('click', () => { $('menu').close(); openHelp(); });
$('menuReport').addEventListener('click', () => { $('menu').close(); openReport(); });
$('menuProjects').addEventListener('click', () => { $('menu').close(); openProjects(); });

// Share app (P3D-027): the device's share sheet, else copy the link, else show it.
$('menuShare').addEventListener('click', async () => {
  const note = $('shareNote'), say = (t) => { note.textContent = t; note.hidden = false; };
  const data = { title: 'Photo3D', text: 'Photo3D turns a photo into a 3D relief for laser engravers, CNC routers and 3D printers.', url: APP_URL };
  note.hidden = true;
  if (navigator.share && (!navigator.canShare || navigator.canShare(data))) {
    try { await navigator.share(data); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(APP_URL); say('Link copied: ' + APP_URL); }
  catch { say('Copy this link to share Photo3D: ' + APP_URL); }
});
$('helpReport').addEventListener('click', () => { $('help').close(); openReport(); });
$('closeHelp').addEventListener('click', () => $('help').close());
sendGuide();
pushCheck();
setupCoffee();
window.__p3dCoffee = { showCard, happyCup }; // used by the automated browser tests
// Opened from a reply notification (sw.js): show that ticket.
{
  const no = new URLSearchParams(location.search).get('ticket');
  if (no && /^SUP-\d+$/.test(no)) { history.replaceState(null, '', location.pathname); openReport(no); }
}

// ---------- Offline and updates ----------
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').then((reg) => {
    // The update bar stays until Update now or Later is tapped. After Later,
    // the menu (☰) keeps an "Install the update" button.
    const show = (w) => {
      const go = () => w.postMessage('skipWaiting');
      $('updateBar').hidden = false; $('menuUpdate').hidden = false;
      $('updateNow').onclick = go; $('menuUpdateNow').onclick = go;
      $('updateLater').onclick = () => { $('updateBar').hidden = true; };
    };
    // Check for a new version when the app comes back to the front.
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
    if (reg.waiting) show(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) show(w); });
    });
  }).catch(() => {});
  // Reload only when a new version takes over, not on the very first install.
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
}
