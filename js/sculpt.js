// Sculpted relief (P3D-024): the way relief software (Aspire, Carveco) builds a bas-relief.
// Instead of using the AI depth as heights directly, it works on the slopes:
//   1. the depth edges are snapped to the photo's edges (guided filter),
//   2. tall jumps at outlines are cut down to a small step, so one raised figure
//      doesn't use up the whole relief depth and there is no deep trench around it,
//   3. the remaining slopes are compressed (big ones squeezed, small ones kept),
//   4. fine and broad form are boosted, and fine shading from the photo is added,
//   5. the slopes are turned back into heights (a Poisson solve, done with a DCT).
// All classical image processing: no extra model and no download.
import { resample, blur } from './relief.js';

// ---------- FFT, any length (radix-2, Bluestein for the rest) ----------
function fft2(re, im, inv) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (inv ? 2 : -2) * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a), half = len >> 1;
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < half; k++) {
        const p = i + k, q = p + half;
        const tr = re[q] * cr - im[q] * ci, ti = re[q] * ci + im[q] * cr;
        re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti;
        const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
}

// Mixed-radix FFT for lengths whose only prime factors are 2, 3 and 5 (sculpt picks such
// sizes, see smooth5), recursive decimation in time with a generic small-radix butterfly.
function factors(n) {
  const f = [];
  for (const p of [4, 2, 3, 5]) while (n % p === 0 && n > 1) { f.push(p); n /= p; }
  return n === 1 ? f : null;
}
function mixedPlan(n) {
  const f = factors(n), cos = new Float64Array(n), sin = new Float64Array(n);
  for (let k = 0; k < n; k++) { cos[k] = Math.cos(-2 * Math.PI * k / n); sin[k] = Math.sin(-2 * Math.PI * k / n); }
  return { f, cos, sin, sr: new Float64Array(n), si: new Float64Array(n), tr: new Float64Array(5), ti: new Float64Array(5) };
}
// out[k] = sum_j in[off + j*stride] e^{-2 pi i jk/len}, recursively.
function mfft(P, ir, ii, off, stride, len, or, oi, oo, fi, N) {
  if (len === 1) { or[oo] = ir[off]; oi[oo] = ii[off]; return; }
  const p = P.f[fi], m = len / p, tw = N / len, np = N / p, tr = P.tr, ti = P.ti, C = P.cos, S = P.sin;
  for (let q = 0; q < p; q++) mfft(P, ir, ii, off + q * stride, stride * p, m, or, oi, oo + q * m, fi + 1, N);
  for (let k = 0; k < m; k++) {
    tr[0] = or[oo + k]; ti[0] = oi[oo + k];
    for (let q = 1, t = k * tw; q < p; q++, t += k * tw) {
      const j = oo + q * m + k, a = or[j], b = oi[j];
      tr[q] = a * C[t] - b * S[t]; ti[q] = a * S[t] + b * C[t];
    }
    for (let r = 0; r < p; r++) {
      let sr = tr[0], si = ti[0];
      for (let q = 1, u = r; q < p; q++, u += r) {
        const t = (u % p) * np;
        sr += tr[q] * C[t] - ti[q] * S[t]; si += tr[q] * S[t] + ti[q] * C[t];
      }
      or[oo + r * m + k] = sr; oi[oo + r * m + k] = si;
    }
  }
}

const plans = new Map();
function plan(n) {
  let p = plans.get(n);
  if (p) return p;
  p = { n, pow2: (n & (n - 1)) === 0 };
  if (!p.pow2 && factors(n)) p.mixed = mixedPlan(n);
  else if (!p.pow2) {
    let m = 1; while (m < 2 * n - 1) m <<= 1;
    const cr = new Float64Array(n), ci = new Float64Array(n);
    for (let k = 0; k < n; k++) { const a = Math.PI * ((k * k) % (2 * n)) / n; cr[k] = Math.cos(a); ci[k] = Math.sin(a); }
    const br = new Float64Array(m), bi = new Float64Array(m);
    br[0] = cr[0]; bi[0] = ci[0];
    for (let k = 1; k < n; k++) { br[k] = br[m - k] = cr[k]; bi[k] = bi[m - k] = ci[k]; }
    fft2(br, bi, false);
    Object.assign(p, { m, cr, ci, br, bi, ar: new Float64Array(m), ai: new Float64Array(m) });
  }
  // DCT twiddles
  p.tr = new Float64Array(n); p.ti = new Float64Array(n);
  for (let k = 0; k < n; k++) { p.tr[k] = Math.cos(-Math.PI * k / (2 * n)); p.ti[k] = Math.sin(-Math.PI * k / (2 * n)); }
  p.re = new Float64Array(n); p.im = new Float64Array(n);
  plans.set(n, p);
  return p;
}

// Nearest size >= n with only 2, 3 and 5 as prime factors (fast FFT lengths).
export function smooth5(n) {
  for (let k = Math.max(1, n); ; k++) if (factors(k)) return k;
}

// In-place forward (inv = false) or inverse unnormalized DFT of length n.
function fft(p, re, im, inv) {
  if (p.pow2) return fft2(re, im, inv);
  if (p.mixed) {
    const M = p.mixed, n = p.n;
    if (inv) for (let k = 0; k < n; k++) im[k] = -im[k];
    mfft(M, re, im, 0, 1, n, M.sr, M.si, 0, 0, n);
    for (let k = 0; k < n; k++) { re[k] = M.sr[k]; im[k] = inv ? -M.si[k] : M.si[k]; }
    return;
  }
  const { n, m, cr, ci, br, bi, ar, ai } = p, s = inv ? -1 : 1;
  ar.fill(0); ai.fill(0);
  for (let k = 0; k < n; k++) { // a = x * conj(chirp)
    const c = cr[k], d = -s * ci[k];
    ar[k] = re[k] * c - im[k] * d; ai[k] = re[k] * d + im[k] * c;
  }
  fft2(ar, ai, false);
  for (let k = 0; k < m; k++) { // * B (conjugated for the inverse)
    const c = br[k], d = s * bi[k];
    const r = ar[k] * c - ai[k] * d; ai[k] = ar[k] * d + ai[k] * c; ar[k] = r;
  }
  fft2(ar, ai, true);
  for (let k = 0; k < n; k++) {
    const c = cr[k], d = -s * ci[k], r = ar[k] / m, i = ai[k] / m;
    re[k] = r * c - i * d; im[k] = r * d + i * c;
  }
}

// DCT-II (Makhoul) of x[off + i*stride], i < n, in place. inverse = DCT-III, scaled so dct then idct = identity.
function dct(p, x, off, stride, inverse) {
  const { n, re, im, tr, ti } = p;
  if (!inverse) {
    for (let i = 0; i < n; i++) {
      const v = i < (n + 1) >> 1 ? x[off + 2 * i * stride] : x[off + (2 * (n - 1 - i) + 1) * stride];
      re[i] = v; im[i] = 0;
    }
    fft(p, re, im, false);
    for (let k = 0; k < n; k++) x[off + k * stride] = re[k] * tr[k] - im[k] * ti[k];
  } else {
    // V[k] = (X[k] - i X[n-k]) * conj(twiddle) ; v = ifft(V); x reorders v.
    for (let k = 0; k < n; k++) {
      const a = x[off + k * stride], b = k ? -x[off + (n - k) * stride] : 0;
      re[k] = a * tr[k] + b * ti[k]; im[k] = b * tr[k] - a * ti[k];
      // multiply by conj(twiddle): (a + ib)(tr - i ti)... ti is sin(-x), so conj is (tr, -ti)
    }
    fft(p, re, im, true);
    for (let i = 0; i < n; i++) {
      const v = re[i] / n;
      if (i < (n + 1) >> 1) x[off + 2 * i * stride] = v; else x[off + (2 * (n - 1 - i) + 1) * stride] = v;
    }
  }
}

function dct2d(a, w, h, inverse) {
  const pw = plan(w), ph = plan(h);
  for (let y = 0; y < h; y++) dct(pw, a, y * w, 1, inverse);
  for (let x = 0; x < w; x++) dct(ph, a, x, w, inverse);
}

// Heights whose slopes best match (gx, gy) (forward differences), flat-edged borders.
export function integrate(gx, gy, w, h) {
  const f = new Float64Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    f[i] = gx[i] - (x ? gx[i - 1] : 0) + gy[i] - (y ? gy[i - w] : 0);
  }
  dct2d(f, w, h, false);
  const cx = new Float64Array(w), cy = new Float64Array(h);
  for (let x = 0; x < w; x++) cx[x] = 2 * Math.cos(Math.PI * x / w) - 2;
  for (let y = 0; y < h; y++) cy[y] = 2 * Math.cos(Math.PI * y / h) - 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    f[i] = (x || y) ? f[i] / (cx[x] + cy[y]) : 0;
  }
  dct2d(f, w, h, true);
  return Float32Array.from(f);
}

// ---------- filters ----------
function sample(data, q) {
  const step = Math.max(1, Math.floor(data.length / 20000)), s = [];
  for (let i = 0; i < data.length; i += step) s.push(data[i]);
  s.sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
}

// Guided filter (He et al. 2010): p smoothed so that its edges follow the guide I.
export function guided(p, I, w, h, r, eps) {
  const m = (x) => blur(x, w, h, r, 1), n = p.length;
  const mI = m(I), mp = m(p), t1 = new Float32Array(n), t2 = new Float32Array(n);
  for (let i = 0; i < n; i++) { t1[i] = I[i] * p[i]; t2[i] = I[i] * I[i]; }
  const mIp = m(t1), mII = m(t2);
  for (let i = 0; i < n; i++) {
    const a = (mIp[i] - mI[i] * mp[i]) / (mII[i] - mI[i] * mI[i] + eps);
    t1[i] = a; t2[i] = mp[i] - a * mI[i];
  }
  const ma = m(t1), mb = m(t2), out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = ma[i] * I[i] + mb[i];
  return out;
}

function grads(z, w, h) {
  const gx = new Float32Array(w * h), gy = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (x < w - 1) gx[i] = z[i + 1] - z[i];
    if (y < h - 1) gy[i] = z[i + w] - z[i];
  }
  return [gx, gy];
}

// d: normalized depth (0..1) at w x h, lum: photo brightness at w x h.
// o: { detail 0-100, texture 0-100, edges 0-100 }. Returns raw heights (normalize after).
// memo: an object kept per photo and size; it keeps the filtered photo and depth, which
// only change with the photo, the depth and Smoothing, so slider moves skip them.
export function sculpt(d, lum, w, h, o, memo = {}) {
  const s = w / 1000, n = w * h;
  const detail = (o.detail / 100) * 1.5, volume = (o.detail / 100) * 2, texture = (o.texture / 100) * 3.5;
  const step = o.edges / 100, compress = 0.5;

  // Photo brightness without noise and skin/JPEG speckle, edges kept.
  if (memo.lum !== lum || memo.w !== w) {
    memo.lum = lum; memo.w = w; memo.smooth = null;
    memo.L = lum ? guided(lum, lum, w, h, Math.max(1, Math.round(2 * s)), 0.004) : null;
  }
  const L = memo.L;
  // 1. Depth edges follow the photo's edges.
  if (memo.smooth !== o.smooth) {
    const z0 = L ? guided(d, L, w, h, Math.max(2, Math.round(8 * s)), 1e-3) : d;
    memo.z = blur(z0, w, h, Math.max(1, s), 1); memo.smooth = o.smooth;
  }
  const z = memo.z;

  let [gx, gy] = grads(z, w, h);
  const mag = new Float32Array(n);
  for (let i = 0; i < n; i++) mag[i] = Math.hypot(gx[i], gy[i]) + 1e-9;
  const t = sample(mag, 0.95) + 1e-9, cap = t * 3, a = 1 / (t * compress * 2);
  for (let i = 0; i < n; i++) {
    let m = mag[i];
    // 2. outlines: the part of a jump above the cap shrinks to `step` of its height
    const f1 = m > cap ? (cap + (m - cap) * step) / m : 1;
    m *= f1;
    // 3. log compression of the remaining slopes
    const f = f1 * (Math.log1p(a * m) / a / m);
    gx[i] *= f; gy[i] *= f;
  }
  // 4. fine form (unsharp on slopes) and broad form (band between ~6 and ~40 px per 1000)
  const r1 = Math.max(2, 6 * s), r2 = Math.max(4, 40 * s);
  for (const g of [gx, gy]) {
    const b1 = blur(g, w, h, r1, 2), b2 = blur(g, w, h, r2, 2);
    for (let i = 0; i < n; i++) g[i] += (g[i] - b1[i]) * detail + (b1[i] - b2[i]) * volume;
  }
  // Photo shading: slopes of the fine brightness detail, with hard color edges clipped
  // so a black-to-white boundary doesn't become a wall.
  if (L && texture > 0) {
    const lb = blur(L, w, h, Math.max(2, 10 * s), 2);
    for (let i = 0; i < n; i++) lb[i] = L[i] - lb[i];
    const [lx, ly] = grads(lb, w, h), lm = new Float32Array(n);
    for (let i = 0; i < n; i++) lm[i] = Math.hypot(lx[i], ly[i]);
    const lim = sample(lm, 0.97) + 1e-9, sc = t * texture * 3 / lim;
    for (let i = 0; i < n; i++) {
      const k = Math.min(1, lim / (lm[i] + 1e-9)) * sc;
      gx[i] += lx[i] * k; gy[i] += ly[i] * k;
    }
  }
  // 5. back to heights
  return integrate(gx, gy, w, h);
}

// Cheap one-off check that the DCT pair round-trips (used by tests).
export function _dctRoundTrip(w, h) {
  const a = new Float64Array(w * h).map(() => Math.random()), b = a.slice();
  dct2d(b, w, h, false); dct2d(b, w, h, true);
  let e = 0; for (let i = 0; i < a.length; i++) e = Math.max(e, Math.abs(a[i] - b[i]));
  return e;
}
export { resample };
