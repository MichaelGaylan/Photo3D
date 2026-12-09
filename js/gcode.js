// CNC G-code straight from the relief (P3D-035): a roughing pass with a flat end mill
// (level by level) and a finishing pass with a ball nose (back and forth along X), with a
// time estimate. Plain G-code for GRBL, Carbide Motion, UGS, Mach3/4 and LinuxCNC:
// millimeters, absolute moves, no tool changes (each pass is its own file).
// Origin: X0 Y0 at the lower-left corner of the piece, Z0 at the top of the stock, which
// is the highest point of the relief. The deepest point is at -relief depth.
import { resample } from './relief.js';

export const CNC_DEFAULTS = {
  finishTool: 3.175,  // ball nose diameter, mm (1/8")
  stepover: 10,       // finishing stepover, % of the ball diameter
  roughTool: 6.35,    // flat end mill diameter, mm (1/4")
  stepDown: 2,        // roughing depth per level, mm
  allowance: 0.5,     // material left for the finishing pass, mm
  feed: 1500,         // cutting feed, mm/min
  plunge: 400,        // plunge feed, mm/min
  rpm: 18000,         // spindle speed
  safeZ: 5,           // safe height above the stock, mm
};
const RAPID = 2500; // assumed rapid speed for the time estimate, mm/min

// The lowest height the tool tip can reach at each grid point without cutting into the
// relief anywhere under the tool. S: surface heights in mm (0 top, negative down).
function toolSurface(S, gw, gh, g, R, ball) {
  const r = Math.ceil(R / g), offs = [];
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const d = Math.hypot(dx, dy) * g; if (d > R) continue;
    offs.push(dx, dy, ball ? Math.sqrt(R * R - d * d) - R : 0);
  }
  const Z = new Float32Array(gw * gh);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    let m = -Infinity;
    for (let k = 0; k < offs.length; k += 3) {
      const xx = x + offs[k], yy = y + offs[k + 1];
      if (xx < 0 || yy < 0 || xx >= gw || yy >= gh) continue;
      const v = S[yy * gw + xx] + offs[k + 2]; if (v > m) m = v;
    }
    Z[y * gw + x] = m;
  }
  return Z;
}

// hm: heightmap (0..1) at w x h. o: CNC settings plus widthMm, reliefMm, name.
// kind: 'finish' or 'rough'. Returns { text, minutes, bytes }.
export function makeGcode(hm, w, h, o, kind) {
  const W = o.widthMm, H = W * h / w, D = o.reliefMm;
  const ball = kind === 'finish', tool = ball ? o.finishTool : o.roughTool, R = tool / 2;
  // Work on a grid fine enough for the tool (about 12 points across its radius), capped in size.
  let g = Math.max(0.05, tool / 24);
  while ((W / g) * (H / g) > 1.6e6) g *= 1.1;
  const gw = Math.max(2, Math.round(W / g) + 1), gh = Math.max(2, Math.round(H / g) + 1);
  g = W / (gw - 1);
  const src = resample({ w, h, data: hm }, gw, gh);
  for (let i = 0; i < src.length; i++) src[i] = (Math.min(1, Math.max(0, src[i])) - 1) * D;
  const Z = toolSurface(src, gw, gh, g, R, ball);
  const zAt = (x, y) => { // bilinear on the grid, x, y in mm (y from the top edge of the picture)
    const fx = Math.min(gw - 1, Math.max(0, x / g)), fy = Math.min(gh - 1, Math.max(0, y / g));
    const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(gw - 1, x0 + 1), y1 = Math.min(gh - 1, y0 + 1), tx = fx - x0, ty = fy - y0;
    return (Z[y0 * gw + x0] * (1 - tx) + Z[y0 * gw + x1] * tx) * (1 - ty) + (Z[y1 * gw + x0] * (1 - tx) + Z[y1 * gw + x1] * tx) * ty;
  };
  const colMax = (x, ya, yb) => { // the highest tool height along X = x between two rows
    let m = -Infinity; const a = Math.min(ya, yb), b = Math.max(ya, yb);
    for (let y = a; y <= b + 1e-9; y += g) m = Math.max(m, zAt(x, y));
    return Math.max(m, zAt(x, b));
  };

  const out = [], n3 = (v) => (Math.round(v * 1000) / 1000).toFixed(3).replace(/\.?0+$/, '') || '0';
  const sz = o.safeZ;
  let cx = 0, cy = 0, cz = sz, cut = 0, plunge = 0, rapid = 0;
  const G0 = (x, y, z) => { const p = []; if (x != null) { p.push('X' + n3(x)); } if (y != null) p.push('Y' + n3(y)); if (z != null) p.push('Z' + n3(z));
    rapid += Math.hypot((x ?? cx) - cx, (y ?? cy) - cy, (z ?? cz) - cz); cx = x ?? cx; cy = y ?? cy; cz = z ?? cz; out.push('G0 ' + p.join(' ')); };
  let lastF = 0;
  const G1 = (x, y, z, f) => {
    const len = Math.hypot(x - cx, y - cy, z - cz); if (len < 1e-6) return;
    if (Math.abs(x - cx) < 1e-6 && Math.abs(y - cy) < 1e-6 && z < cz) plunge += len; else cut += len;
    const p = [];
    if (Math.abs(x - cx) > 1e-6) p.push('X' + n3(x)); if (Math.abs(y - cy) > 1e-6) p.push('Y' + n3(y)); if (Math.abs(z - cz) > 1e-6) p.push('Z' + n3(z));
    if (f !== lastF) { p.push('F' + Math.round(f)); lastF = f; }
    cx = x; cy = y; cz = z; out.push('G1 ' + p.join(' '));
  };
  const Y = (y) => H - y; // machine Y runs up from the lower-left corner

  const head = [
    '(Photo3D ' + (ball ? 'finishing' : 'roughing') + ' pass: ' + (o.name || 'relief') + ')',
    '(Piece ' + n3(W) + ' x ' + n3(H) + ' mm, relief depth ' + n3(D) + ' mm)',
    ball ? '(Tool: ' + n3(tool) + ' mm ball nose, stepover ' + n3(o.stepover) + '% = ' + n3(tool * o.stepover / 100) + ' mm)'
      : '(Tool: ' + n3(tool) + ' mm flat end mill, ' + n3(o.stepDown) + ' mm per level, ' + n3(o.allowance) + ' mm left for finishing)',
    '(Origin: X0 Y0 = lower-left corner of the piece, Z0 = top of the stock)',
    '(Feed ' + Math.round(o.feed) + ' mm/min, plunge ' + Math.round(o.plunge) + ' mm/min, spindle ' + Math.round(o.rpm) + ' rpm, safe Z ' + n3(sz) + ' mm)',
    'G21 G90 G94 G17', 'M3 S' + Math.round(o.rpm), 'G0 Z' + n3(sz),
  ];

  if (ball) {
    const step = Math.max(0.02, tool * o.stepover / 100), rows = Math.max(1, Math.ceil(H / step));
    const xs = []; for (let x = 0; x < W; x += g) xs.push(x); xs.push(W);
    for (let r = 0; r <= rows; r++) {
      const y = Math.min(H, r * step), fwd = r % 2 === 0, line = fwd ? xs : xs.slice().reverse();
      const zs = line.map((x) => zAt(x, y));
      if (r === 0) { G0(line[0], Y(y), null); G1(line[0], Y(y), zs[0], o.plunge); }
      else { // step over to the next row without cutting into the relief
        const lift = Math.max(cz, colMax(line[0], y - step, y));
        if (lift > cz + 1e-6) G1(cx, cy, lift, o.feed);
        G1(line[0], Y(y), lift, o.feed);
        G1(line[0], Y(y), zs[0], o.feed);
      }
      // Leave out points on flat or straight stretches.
      for (let k = 1; k < line.length; k++) {
        const last = k === line.length - 1;
        if (!last && Math.abs(zs[k] - cz) < 0.001 && Math.abs(zs[k + 1] - cz) < 0.001) continue;
        G1(line[k], Y(y), zs[k], o.feed);
      }
    }
  } else {
    const step = tool * 0.4, rows = Math.max(1, Math.ceil(H / step));
    const xs = []; for (let x = 0; x < W; x += g) xs.push(x); xs.push(W);
    let prev = 0;
    for (let L = -Math.min(o.stepDown, D); ; L = Math.max(-D, L - o.stepDown)) {
      for (let r = 0; r <= rows; r++) {
        const y = Math.min(H, r * step), line = r % 2 === 0 ? xs : xs.slice().reverse();
        // Cut where material is left above this level: the tool (plus allowance) is below the last level.
        let run = null;
        const flush = () => {
          if (!run || run.length < 1) { run = null; return; }
          G0(null, null, sz); G0(run[0][0], Y(y), null); G1(run[0][0], Y(y), run[0][1], o.plunge);
          for (let k = 1; k < run.length; k++) { if (k < run.length - 1 && Math.abs(run[k][1] - run[k - 1][1]) < 1e-9 && Math.abs(run[k + 1][1] - run[k][1]) < 1e-9) continue; G1(run[k][0], Y(y), run[k][1], o.feed); }
          G0(null, null, sz); run = null;
        };
        for (const x of line) {
          const floor = zAt(x, y) + o.allowance;
          if (floor < prev - 1e-6) { (run = run || []).push([x, Math.max(L, floor)]); } else flush();
        }
        flush();
      }
      prev = L;
      if (L <= -D + 1e-9) break;
    }
  }
  const tail = ['G0 Z' + n3(sz), 'M5', 'G0 X0 Y0', 'M30', ''];
  const minutes = cut / o.feed + plunge / o.plunge + rapid / RAPID;
  head.splice(5, 0, '(Estimated time: ' + fmtTime(minutes) + ')');
  const text = head.concat(out, tail).join('\n');
  return { text, minutes, bytes: text.length };
}

export function fmtTime(min) {
  if (min < 1) return 'under a minute';
  const h = Math.floor(min / 60), m = Math.round(min - h * 60);
  return h ? h + ' h ' + m + ' min' : m + ' min';
}
