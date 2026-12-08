// Lighting stack (P3D-025): photometric stereo. Several photos from the same spot, each lit
// from a different side. A surface facing the light is brighter, so from how the brightness
// of each point changes from photo to photo we get the true slope of the surface there,
// then the slopes are turned into heights (same Poisson solve as the Sculpted relief).
// Classical math (Woodham 1980), runs on the device, no model.
import { blur } from './relief.js';
import { integrate } from './sculpt.js';

// The 8 light directions offered in the app, as angles in degrees (0 = from the right,
// 90 = from the top, screen-style: y grows downwards, so "top" is -y).
export const DIRS = { left: 180, topleft: 135, top: 90, topright: 45, right: 0, bottomright: -45, bottom: -90, bottomleft: -135 };
const NAMES = Object.keys(DIRS);
export const ELEVATION = 40; // assumed height of the light above the table, degrees

// Integer shift of src by (dx, dy), edges repeated.
function shift(src, w, h, dx, dy) {
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const sy = Math.min(h - 1, Math.max(0, y - dy)) * w;
    for (let x = 0; x < w; x++) out[y * w + x] = src[sy + Math.min(w - 1, Math.max(0, x - dx))];
  }
  return out;
}

// Downscale by 2 (box).
function half(a, w, h) {
  const W = w >> 1, H = h >> 1, o = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = 2 * y * w + 2 * x;
    o[y * W + x] = (a[i] + a[i + 1] + a[i + w] + a[i + w + 1]) / 4;
  }
  return [o, W, H];
}

// Edges only (gradient magnitude of a contrast-normalized image): the outlines stay put when
// the light moves, the shading does not, so this is what we line the photos up on.
function edges(a, w, h) {
  const m = blur(a, w, h, Math.max(2, w / 40), 2), o = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, k = 1 / (m[i] + 0.05);
    o[i] = Math.hypot(a[i + 1] - a[i - 1], a[i + w] - a[i - w]) * k;
  }
  return o;
}

function cost(a, b, w, h, dx, dy) {
  let s = 0, n = 0;
  const m = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))) + 1;
  for (let y = m; y < h - m; y += 1) for (let x = m; x < w - m; x += 1) {
    const d = a[y * w + x] - b[(y - dy) * w + x - dx]; s += d * d; n++;
  }
  return s / Math.max(1, n);
}

// Shift (dx, dy) that lines `b` up with `a`, coarse to fine, up to ~4% of the width.
export function findShift(a, b, w, h) {
  const levels = [[a, b, w, h]];
  while (levels[levels.length - 1][2] > 160) {
    const [pa, pb, pw, ph] = levels[levels.length - 1];
    const [ha, W, H] = half(pa, pw, ph), [hb] = half(pb, pw, ph);
    levels.push([ha, hb, W, H]);
  }
  let dx = 0, dy = 0;
  for (let l = levels.length - 1; l >= 0; l--) {
    const [la, lb, lw, lh] = levels[l], ea = edges(la, lw, lh), eb = edges(lb, lw, lh);
    const r = l === levels.length - 1 ? Math.max(2, Math.round(lw * 0.04)) : 2;
    let best = Infinity, bx = dx, by = dy;
    for (let y = dy - r; y <= dy + r; y++) for (let x = dx - r; x <= dx + r; x++) {
      const c = cost(ea, eb, lw, lh, x, y);
      if (c < best) { best = c; bx = x; by = y; }
    }
    dx = bx; dy = by;
    if (l) { dx *= 2; dy *= 2; }
  }
  return [dx, dy];
}

// Where the light most likely was, from how the brightness falls off across the frame
// (a lamp or phone torch nearby lights its own side more). Returns a DIRS name, or ''
// if the photo gives no clear answer.
export function guessDirection(lum, mean, w, h) {
  const n = w * h, r = new Float32Array(n);
  for (let i = 0; i < n; i++) r[i] = lum[i] / (mean[i] + 0.02);
  const s = blur(r, w, h, Math.max(4, w / 12), 2);
  let sx = 0, sy = 0, tot = 0, avg = 0;
  for (let i = 0; i < n; i++) avg += s[i];
  avg /= n;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = s[y * w + x] / avg - 1;
    sx += v * (x / w - 0.5); sy += v * (y / h - 0.5); tot++;
  }
  sx /= tot; sy /= tot;
  if (Math.hypot(sx, sy) < 0.004) return '';
  const ang = Math.atan2(-sy, sx) * 180 / Math.PI; // screen y down -> "top" is +90
  let best = '', bd = 999;
  for (const k of NAMES) { const d = Math.abs(((ang - DIRS[k] + 540) % 360) - 180); if (d < bd) { bd = d; best = k; } }
  return best;
}

// Order-based default when the light can't be guessed: left, top, right, bottom, then diagonals.
export function defaultDirection(i, n) {
  const order = n <= 4 ? ['left', 'top', 'right', 'bottom'] : ['left', 'topleft', 'top', 'topright', 'right', 'bottomright', 'bottom', 'bottomleft'];
  const step = n <= 4 ? 1 : 8 / n;
  return order[Math.round(i * step) % order.length];
}

// lums: brightness images (0..1, same w x h, already lined up); dirs: DIRS names.
// Returns { w, h, data } heights (larger = nearer), like the depth models.
export function photometricStereo(lums, dirs, w, h, opts = {}) {
  const k = lums.length, n = w * h, el = (opts.elevation || ELEVATION) * Math.PI / 180;
  // Each photo scaled to the same average brightness (phones change exposure per shot).
  const imgs = lums.map((a) => {
    let m = 0; for (let i = 0; i < n; i++) m += a[i]; m = m / n || 1;
    const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = a[i] / m * 0.5; return o;
  });
  const L = dirs.map((d) => {
    const a = (DIRS[d] ?? 0) * Math.PI / 180;
    return [Math.cos(el) * Math.cos(a), -Math.cos(el) * Math.sin(a), Math.sin(el)];
  });
  const gx = new Float32Array(n), gy = new Float32Array(n), alb = new Float32Array(n);
  const I = new Float64Array(k), wt = new Float64Array(k);
  for (let i = 0; i < n; i++) {
    let mx = 0;
    for (let j = 0; j < k; j++) { I[j] = imgs[j][i]; if (I[j] > mx) mx = I[j]; }
    // Leave out shadows (very dark) and shine (clipped highlights).
    for (let j = 0; j < k; j++) wt[j] = I[j] < mx * 0.06 || lums[j][i] > 0.985 ? 0.02 : 1;
    let a00 = 1e-6, a01 = 0, a02 = 0, a11 = 1e-6, a12 = 0, a22 = 1e-6, b0 = 0, b1 = 0, b2 = 0;
    for (let j = 0; j < k; j++) {
      const [lx, ly, lz] = L[j], q = wt[j];
      a00 += q * lx * lx; a01 += q * lx * ly; a02 += q * lx * lz; a11 += q * ly * ly; a12 += q * ly * lz; a22 += q * lz * lz;
      b0 += q * lx * I[j]; b1 += q * ly * I[j]; b2 += q * lz * I[j];
    }
    // 3x3 symmetric solve (Cramer).
    const c00 = a11 * a22 - a12 * a12, c01 = a02 * a12 - a01 * a22, c02 = a01 * a12 - a02 * a11;
    const det = a00 * c00 + a01 * c01 + a02 * c02;
    if (Math.abs(det) < 1e-12) continue;
    const c11 = a00 * a22 - a02 * a02, c12 = a01 * a02 - a00 * a12, c22 = a00 * a11 - a01 * a01;
    const nx = (c00 * b0 + c01 * b1 + c02 * b2) / det;
    const ny = (c01 * b0 + c11 * b1 + c12 * b2) / det;
    const nz = Math.max((c02 * b0 + c12 * b1 + c22 * b2) / det, 0.25 * Math.hypot(nx, ny), 1e-4);
    alb[i] = Math.hypot(nx, ny, nz);
    // slopes, capped at about 70 degrees
    gx[i] = Math.max(-3, Math.min(3, -nx / nz)); gy[i] = Math.max(-3, Math.min(3, -ny / nz));
  }
  // Very dark points (black paint, deep holes) have no reliable slope: fade them out.
  let am = 0; for (let i = 0; i < n; i++) am += alb[i]; am /= n;
  for (let i = 0; i < n; i++) { const f = Math.min(1, alb[i] / (am * 0.15 + 1e-9)); gx[i] *= f; gy[i] *= f; }
  // integrate() wants forward differences between neighbours: average the two slopes.
  const fx = new Float32Array(n), fy = new Float32Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (x < w - 1) fx[i] = (gx[i] + gx[i + 1]) / 2;
    if (y < h - 1) fy[i] = (gy[i] + gy[i + w]) / 2;
  }
  let z = integrate(fx, fy, w, h);
  // Near lights bend the result into a shallow bowl or tilt: take off the best-fitting
  // smooth (quadratic) surface, which keeps the form of the object itself.
  removeQuadratic(z, w, h);
  return { w, h, data: z };
}

function removeQuadratic(z, w, h) {
  // least squares of z ~ c0 + c1 x + c2 y + c3 x^2 + c4 xy + c5 y^2 on a grid of samples
  const A = Array.from({ length: 6 }, () => new Float64Array(6)), b = new Float64Array(6), f = new Float64Array(6);
  const step = Math.max(1, Math.round(Math.sqrt(w * h / 40000)));
  const basis = (x, y) => { const u = x / w - 0.5, v = y / h - 0.5; f[0] = 1; f[1] = u; f[2] = v; f[3] = u * u; f[4] = u * v; f[5] = v * v; };
  for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) {
    basis(x, y); const t = z[y * w + x];
    for (let i = 0; i < 6; i++) { b[i] += f[i] * t; for (let j = 0; j < 6; j++) A[i][j] += f[i] * f[j]; }
  }
  // Gaussian elimination
  for (let i = 0; i < 6; i++) {
    let p = i; for (let r = i + 1; r < 6; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]];
    if (Math.abs(A[i][i]) < 1e-12) return;
    for (let r = i + 1; r < 6; r++) { const k = A[r][i] / A[i][i]; for (let c = i; c < 6; c++) A[r][c] -= k * A[i][c]; b[r] -= k * b[i]; }
  }
  const c = new Float64Array(6);
  for (let i = 5; i >= 0; i--) { let t = b[i]; for (let j = i + 1; j < 6; j++) t -= A[i][j] * c[j]; c[i] = t / A[i][i]; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    basis(x, y); let t = 0; for (let i = 0; i < 6; i++) t += c[i] * f[i];
    z[y * w + x] -= t;
  }
}

// Lines the photos up on the first one and returns the shifted brightness images.
export function alignStack(lums, w, h, onStep) {
  const out = [lums[0]], shifts = [[0, 0]];
  for (let j = 1; j < lums.length; j++) {
    onStep && onStep(j);
    const [dx, dy] = findShift(lums[0], lums[j], w, h);
    shifts.push([dx, dy]);
    out.push(dx || dy ? shift(lums[j], w, h, dx, dy) : lums[j]);
  }
  return { lums: out, shifts };
}
