// Crystal 3D photo (P3D-036): a point cloud (PLY) for engraving inside glass or crystal
// (subsurface laser engraving, such as xTool's inner engraving). Each point becomes a tiny
// white mark inside the glass. The points follow the relief's surface, and with Photo
// shading on, bright parts of the photo get more points, so the picture shows from the front.
export const MAX_POINTS = 3e6;

// hm: heightmap (0..1) at hw x hh. lum: photo brightness (0..1) at hw x hh, or null.
// mask: outline (0..1) at hw x hh, or null. o: { widthMm, depthMm, spacingMm, shading }.
// Returns { blob, count, spacing } (spacing is raised if the cloud would be too big).
export function crystalPly(hm, lum, mask, hw, hh, o) {
  const W = o.widthMm, H = W * hh / hw, D = Math.max(0.5, o.depthMm);
  let sp = Math.max(0.02, o.spacingMm);
  // Estimate the number of points and widen the spacing if it is too many.
  let mean = 1;
  if (o.shading && lum) { let s = 0; for (let i = 0; i < lum.length; i += 7) s += dens(lum[i]); mean = s / Math.ceil(lum.length / 7); }
  while ((W / sp) * (H / sp) * mean > MAX_POINTS) sp *= 1.15;
  const nx = Math.max(2, Math.round(W / sp)), ny = Math.max(2, Math.round(H / sp));
  const at = (src, u, v) => { // bilinear sample of a hw x hh map
    const fx = Math.min(hw - 1, Math.max(0, u * hw - 0.5)), fy = Math.min(hh - 1, Math.max(0, v * hh - 0.5));
    const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(hw - 1, x0 + 1), y1 = Math.min(hh - 1, y0 + 1), tx = fx - x0, ty = fy - y0;
    return (src[y0 * hw + x0] * (1 - tx) + src[y0 * hw + x1] * tx) * (1 - ty) + (src[y1 * hw + x0] * (1 - tx) + src[y1 * hw + x1] * tx) * ty;
  };
  let seed = 12345; // same points every time for the same settings
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  let pts = new Float32Array(Math.min(MAX_POINTS * 1.1, nx * ny * mean * 1.2 + 1024) * 3 | 0), n = 0;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const u = (i + rnd()) / nx, v = (j + rnd()) / ny;
    if (mask && at(mask, u, v) < 0.5) { rnd(); rnd(); continue; }
    const keep = o.shading && lum ? dens(at(lum, u, v)) : 1, r = rnd(), z = at(hm, u, v);
    const jz = (rnd() - 0.5) * sp; // a little depth jitter so layers don't show as stripes
    if (r >= keep) continue;
    if (n * 3 + 3 > pts.length) { const b = new Float32Array(pts.length * 1.5 | 0); b.set(pts); pts = b; }
    pts[n * 3] = (u - 0.5) * W; pts[n * 3 + 1] = (0.5 - v) * H; pts[n * 3 + 2] = (z - 0.5) * D + jz;
    n++;
  }
  const head = 'ply\nformat binary_little_endian 1.0\ncomment Photo3D crystal 3D photo, units: millimeters\nelement vertex ' + n + '\nproperty float x\nproperty float y\nproperty float z\nend_header\n';
  return { blob: new Blob([head, pts.subarray(0, n * 3)], { type: 'application/octet-stream' }), count: n, spacing: sp };
}

// Point density for a brightness: dark parts stay clear, bright parts are dense.
function dens(l) { return Math.min(1, Math.max(0, (l - 0.06) / 0.94)) ** 1.3; }

// The maps for a crystal export at a moderate size (points sample them smoothly).
export function crystalSize(w, h) { const s = Math.min(1, 1400 / Math.max(w, h)); return [Math.max(2, Math.round(w * s)), Math.max(2, Math.round(h * s))]; }
