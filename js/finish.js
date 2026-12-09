// Finishing touches on the finished heightmap (0 = lowest, 1 = highest), at any size:
//  - Smooth skin on faces, eyes, brows, nose and mouth kept sharp (P3D-038)
//  - Touch-up brush strokes: Raise, Lower, Smooth, Restore (P3D-030)
//  - Frame, border and text (P3D-032), and the outline of the piece (P3D-031)
// Everything is stored in sizes relative to the picture, so the preview and the export match.
import { blur } from './relief.js';
import { faceMasks } from './face.js';

export const FINISH_DEFAULTS = {
  skin: 0,            // Smooth skin, 0-100 (needs face landmarks)
  edits: [],          // touch-up strokes: { t, r, s, p: [x, y, x, y, ...] } in 0..1 of the picture
  outline: 'rect',    // rect, rounded, oval, heart (flat pieces only)
  frameMm: 0,         // frame width in mm (0 = none)
  frameH: 100,        // frame height, % of the relief depth
  frameRound: true,   // rounded (beveled) frame edge
  text: '',           // one line of text
  textMm: 10,         // letter height in mm
  textPos: 'bottom',  // top, middle, bottom
  textMode: 'raised', // raised or engraved
  textFont: 'sans',   // sans or serif
};

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

// f: finish settings (+ f.face: landmarks from face.js, or null). widthMm: the piece's width.
// flat: false for curved, cylinder and ball (no outline). Returns { hm, mask } (mask: 0..1, or null).
export function applyFinish(hm, w, h, f, widthMm, flat = true) {
  if (!f) return { hm, mask: null };
  const pxmm = w / widthMm;
  if (f.skin > 0 && f.face && f.face.length) smoothSkin(hm, w, h, f);
  if (f.edits && f.edits.length) applyEdits(hm, w, h, f.edits);
  const outline = flat ? f.outline || 'rect' : 'rect';
  let mask = null;
  if (outline !== 'rect' || f.frameMm > 0 || (f.text && f.text.trim())) {
    const c = new OffscreenCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true });
    const read = () => { const d = g.getImageData(0, 0, w, h).data, out = new Float32Array(w * h); for (let i = 0; i < out.length; i++) out[i] = d[i * 4 + 3] / 255; return out; };
    const path = outlinePath(outline, w, h);
    // Frame: a band just inside the outline.
    if (f.frameMm > 0) {
      const bw = Math.max(1, f.frameMm * pxmm);
      g.clearRect(0, 0, w, h); g.save(); g.clip(path); g.lineWidth = bw * 2; g.strokeStyle = '#000'; g.lineJoin = 'round'; g.stroke(path); g.restore();
      let band = read();
      const level = clamp01((f.frameH ?? 100) / 100);
      if (f.frameRound) {
        // A rounded top: blur the band, then lift its middle (a soft bead).
        const soft = blur(band, w, h, Math.max(1, bw * 0.3), 2), edge = blur(band, w, h, Math.max(0.5, pxmm * 0.15), 1);
        for (let i = 0; i < hm.length; i++) {
          const k = edge[i]; if (!k) continue;
          const top = level * Math.sqrt(Math.min(1, soft[i] * 1.5));
          hm[i] = hm[i] * (1 - k) + top * k;
        }
      } else {
        band = blur(band, w, h, Math.max(0.5, pxmm * 0.15), 1);
        for (let i = 0; i < hm.length; i++) { const k = band[i]; if (k) hm[i] = hm[i] * (1 - k) + level * k; }
      }
    }
    // Text: one line, raised to the top or engraved to the bottom.
    if (f.text && f.text.trim()) {
      const size = Math.max(4, f.textMm * pxmm), inset = (f.frameMm > 0 ? f.frameMm * pxmm : 0) + size * 0.35;
      g.clearRect(0, 0, w, h);
      g.font = '700 ' + size + 'px ' + (f.textFont === 'serif' ? 'Georgia, "Times New Roman", serif' : '-apple-system, "Segoe UI", Roboto, Arial, sans-serif');
      g.textAlign = 'center'; g.fillStyle = '#000';
      // A heart or oval narrows toward the bottom and top, so keep the text near the middle.
      const narrow = outline === 'heart' || outline === 'oval';
      const maxW = narrow ? w * 0.52 : w - 2 * inset;
      let text = f.text.trim().slice(0, 80);
      const tw = g.measureText(text).width, sc = tw > maxW ? maxW / tw : 1;
      g.save();
      let y = f.textPos === 'top' ? inset + size * 0.8 : f.textPos === 'middle' ? h / 2 + size * 0.35 : h - inset - size * 0.2;
      if (narrow && f.textPos === 'bottom') y = Math.min(y, h * (outline === 'heart' ? 0.7 : 0.84));
      if (narrow && f.textPos === 'top') y = Math.max(y, h * (outline === 'heart' ? 0.3 : 0.2) + size * 0.8);
      g.translate(w / 2, y); g.scale(sc, 1); g.textBaseline = 'alphabetic'; g.fillText(text, 0, 0); g.restore();
      const t = blur(read(), w, h, Math.max(0.5, pxmm * 0.12), 1);
      const up = f.textMode !== 'engraved';
      for (let i = 0; i < hm.length; i++) { const k = t[i]; if (k) hm[i] = up ? hm[i] * (1 - k) + k : hm[i] * (1 - k); }
    }
    if (outline !== 'rect') {
      g.clearRect(0, 0, w, h); g.fillStyle = '#000'; g.fill(path);
      mask = read();
      for (let i = 0; i < hm.length; i++) hm[i] *= mask[i];
    }
  }
  for (let i = 0; i < hm.length; i++) hm[i] = clamp01(hm[i]);
  return { hm, mask };
}

// The outline of the piece as a canvas path, in pixels.
export function outlinePath(kind, w, h) {
  const p = new Path2D();
  if (kind === 'rounded') {
    const r = Math.min(w, h) * 0.12;
    p.roundRect ? p.roundRect(0.5, 0.5, w - 1, h - 1, r) : p.rect(0, 0, w, h);
  } else if (kind === 'oval') {
    p.ellipse(w / 2, h / 2, w / 2 - 0.5, h / 2 - 0.5, 0, 0, Math.PI * 2);
  } else if (kind === 'heart') {
    // A classic heart that fills the box: two lobes on top, the point at the bottom.
    const X = (u) => u * w, Y = (v) => v * h;
    p.moveTo(X(0.5), Y(0.99));
    p.bezierCurveTo(X(0.36), Y(0.84), X(0.01), Y(0.62), X(0.01), Y(0.3));
    p.bezierCurveTo(X(0.01), Y(0.1), X(0.16), Y(0.01), X(0.28), Y(0.01));
    p.bezierCurveTo(X(0.4), Y(0.01), X(0.47), Y(0.08), X(0.5), Y(0.17));
    p.bezierCurveTo(X(0.53), Y(0.08), X(0.6), Y(0.01), X(0.72), Y(0.01));
    p.bezierCurveTo(X(0.84), Y(0.01), X(0.99), Y(0.1), X(0.99), Y(0.3));
    p.bezierCurveTo(X(0.99), Y(0.62), X(0.64), Y(0.84), X(0.5), Y(0.99));
    p.closePath();
  } else p.rect(0, 0, w, h);
  return p;
}

// The outline as an SVG cut line at its real size (laser cut-out or CNC profile).
export function outlineSvg(kind, widthMm, heightMm) {
  const W = widthMm, H = heightMm;
  let d;
  if (kind === 'rounded') {
    const r = Math.min(W, H) * 0.12;
    d = `M${r} 0H${W - r}A${r} ${r} 0 0 1 ${W} ${r}V${H - r}A${r} ${r} 0 0 1 ${W - r} ${H}H${r}A${r} ${r} 0 0 1 0 ${H - r}V${r}A${r} ${r} 0 0 1 ${r} 0Z`;
  } else if (kind === 'oval') {
    d = `M0 ${H / 2}A${W / 2} ${H / 2} 0 1 0 ${W} ${H / 2}A${W / 2} ${H / 2} 0 1 0 0 ${H / 2}Z`;
  } else if (kind === 'heart') {
    const P = (u, v) => (u * W).toFixed(3) + ' ' + (v * H).toFixed(3);
    d = `M${P(0.5, 0.99)}C${P(0.36, 0.84)} ${P(0.01, 0.62)} ${P(0.01, 0.3)}C${P(0.01, 0.1)} ${P(0.16, 0.01)} ${P(0.28, 0.01)}C${P(0.4, 0.01)} ${P(0.47, 0.08)} ${P(0.5, 0.17)}C${P(0.53, 0.08)} ${P(0.6, 0.01)} ${P(0.72, 0.01)}C${P(0.84, 0.01)} ${P(0.99, 0.1)} ${P(0.99, 0.3)}C${P(0.99, 0.62)} ${P(0.64, 0.84)} ${P(0.5, 0.99)}Z`;
  } else d = `M0 0H${W}V${H}H0Z`;
  const svg = `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}">\n<!-- Photo3D cut line: the outline of the relief at its real size -->\n<path d="${d}" fill="none" stroke="#ff0000" stroke-width="0.1"/>\n</svg>\n`;
  return new Blob([svg], { type: 'image/svg+xml' });
}

// ---------- Touch-up strokes (P3D-030) ----------
// Each stroke paints a soft brush along its path. Raise and Lower add or take away height,
// Smooth blends toward a blurred copy, Restore takes earlier touch-ups away where it paints.
const RAISE = 0.35; // the most one stroke at full strength raises, as a share of the relief depth
export function applyEdits(hm, w, h, edits) {
  const add = new Float32Array(w * h), sm = new Float32Array(w * h), m = new Float32Array(w * h);
  for (const e of edits) {
    const R = Math.max(1, e.r * w), s = clamp01(e.s);
    // The stroke's coverage: the most any dab along it reaches each pixel.
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    const dab = (cx, cy) => {
      const ax = Math.max(0, Math.floor(cx - R)), bx = Math.min(w - 1, Math.ceil(cx + R));
      const ay = Math.max(0, Math.floor(cy - R)), by = Math.min(h - 1, Math.ceil(cy + R));
      if (ax < x0) x0 = ax; if (bx > x1) x1 = bx; if (ay < y0) y0 = ay; if (by > y1) y1 = by;
      for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) {
        const d = Math.hypot(x - cx, y - cy) / R; if (d >= 1) continue;
        const k = 1 - d * d; const f = k * k; // soft falloff
        const i = y * w + x; if (f > m[i]) m[i] = f;
      }
    };
    const p = e.p;
    for (let j = 0; j < p.length; j += 2) {
      const cx = p[j] * w, cy = p[j + 1] * h;
      if (j >= 2) { // fill the gap since the last point
        const px = p[j - 2] * w, py = p[j - 1] * h, n = Math.ceil(Math.hypot(cx - px, cy - py) / (R * 0.3));
        for (let k = 1; k < n; k++) dab(px + (cx - px) * k / n, py + (cy - py) * k / n);
      }
      dab(cx, cy);
    }
    if (x1 < 0) continue;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * w + x, f = m[i]; if (!f) continue;
      const k = f * s;
      if (e.t === 'raise') add[i] += k * RAISE;
      else if (e.t === 'lower') add[i] -= k * RAISE;
      else if (e.t === 'smooth') sm[i] = 1 - (1 - sm[i]) * (1 - k);
      else if (e.t === 'restore') { add[i] *= 1 - k; sm[i] *= 1 - k; }
      m[i] = 0;
    }
  }
  let any = false;
  for (let i = 0; i < sm.length; i++) if (sm[i] > 0) { any = true; break; }
  if (any) {
    const b = blur(hm, w, h, Math.max(1.5, w * 0.006), 3);
    for (let i = 0; i < hm.length; i++) { const k = sm[i]; if (k) hm[i] = hm[i] * (1 - k) + b[i] * k; }
  }
  for (let i = 0; i < hm.length; i++) if (add[i]) hm[i] += add[i];
}

// ---------- Smooth skin (P3D-038) ----------
function smoothSkin(hm, w, h, f) {
  const { skin, keep } = faceMasks(f.face, w, h);
  if (!skin) return;
  const k = f.skin / 100;
  const b = blur(hm, w, h, Math.max(1.5, w * 0.004 + w * 0.006 * k), 3);
  for (let i = 0; i < hm.length; i++) {
    const a = skin[i] * (1 - keep[i]) * k;
    if (a > 0) hm[i] = hm[i] * (1 - a) + b[i] * a;
  }
}
