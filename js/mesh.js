// 3D models from a heightmap (P3D-031, P3D-033, P3D-037): a solid piece that is flat,
// cut to an outline (heart, oval, rounded), bent into an arc, wrapped into a cylinder
// (lamp shade) or a ball (moon lamp); stands and lamp bases; STL, OBJ and 3MF writers.
// A mesh is { pos: Float32Array (x, y, z per vertex, mm), tri: Uint32Array (3 per triangle) }.

export const SHAPES = ['flat', 'curved', 'cylinder', 'ball'];
const BALL_TOP = 80 * Math.PI / 180, BALL_BOTTOM = -60 * Math.PI / 180; // ball: open at both poles

// The piece: relief on the outside (top), smooth back (bottom). hm 0..1 at w x h.
// o: { widthMm, reliefMm, baseMm, shape, arcDeg, mask (0..1 per pixel, flat only) }.
export function reliefMesh(hm, w, h, o) {
  const shape = o.shape || 'flat';
  if (shape === 'flat' && !o.mask) return flatSlab(hm, w, h, o);
  const wrap = shape === 'cylinder' || shape === 'ball';
  const W = o.widthMm, H = W * h / w, base = o.baseMm, rel = o.reliefMm;
  // Ball and cylinder need some wall so the back is solid.
  const back = wrap || shape === 'curved' ? Math.max(base, 0.6) : base;
  let map;
  if (shape === 'curved') {
    const th = Math.max(10, Math.min(300, o.arcDeg || 120)) * Math.PI / 180, R = W / th;
    map = (x, y, z) => { const f = (x / (w - 1) - 0.5) * th, r = R + z; return [r * Math.sin(f), H / 2 - y * H / (h - 1), r * Math.cos(f) - R]; };
  } else if (shape === 'cylinder') {
    const R = W / (2 * Math.PI);
    map = (x, y, z) => { const f = x / w * 2 * Math.PI, r = R + z; return [r * Math.cos(f), r * Math.sin(f), H - y * H / (h - 1)]; };
  } else if (shape === 'ball') {
    const R = W / (2 * Math.PI);
    map = (x, y, z) => {
      const f = x / w * 2 * Math.PI, l = BALL_TOP + (BALL_BOTTOM - BALL_TOP) * y / (h - 1), r = R + z;
      return [r * Math.cos(l) * Math.cos(f), r * Math.cos(l) * Math.sin(f), r * Math.sin(l) - R * Math.sin(BALL_BOTTOM)];
    };
  } else {
    map = (x, y, z) => [x * W / (w - 1), H - y * H / (h - 1), z];
  }
  const inCell = o.mask && shape === 'flat'
    ? (x, y) => o.mask[y * w + x] >= 0.5 && o.mask[y * w + x + 1] >= 0.5 && o.mask[(y + 1) * w + x] >= 0.5 && o.mask[(y + 1) * w + x + 1] >= 0.5
    : () => true;
  const m = gridShell(w, h, wrap, inCell, (x, y, top) => map(x, y, top ? back + hm[y * w + x] * rel : 0));
  if (shape !== 'flat') { // sit it on the build plate: lowest point at Z = 0
    let lo = Infinity; for (let i = 2; i < m.pos.length; i += 3) if (m.pos[i] < lo) lo = m.pos[i];
    for (let i = 2; i < m.pos.length; i += 3) m.pos[i] -= lo;
  }
  return orient(m);
}

// Flat rectangle: relief top, four walls, and a bottom fanned from the middle (small file).
function flatSlab(hm, w, h, o) {
  const W = o.widthMm, H = W * h / w, sx = W / (w - 1), sy = H / (h - 1);
  const nB = 2 * (w - 1) + 2 * (h - 1);
  const pos = new Float32Array((w * h + nB + 1) * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 3; pos[i] = x * sx; pos[i + 1] = H - y * sy; pos[i + 2] = o.baseMm + hm[y * w + x] * o.reliefMm;
  }
  // The boundary ring, in the order the top surface runs around its edge.
  const ring = [];
  for (let x = 0; x < w - 1; x++) ring.push([x, h - 1]);          // bottom row, left to right
  for (let y = h - 1; y > 0; y--) ring.push([w - 1, y]);          // right column, upward
  for (let x = w - 1; x > 0; x--) ring.push([x, 0]);              // top row, right to left
  for (let y = 0; y < h - 1; y++) ring.push([0, y]);              // left column, downward
  const bot = w * h;
  ring.forEach(([x, y], k) => { const i = (bot + k) * 3; pos[i] = x * sx; pos[i + 1] = H - y * sy; pos[i + 2] = 0; });
  const mid = bot + nB; pos[mid * 3] = W / 2; pos[mid * 3 + 1] = H / 2; pos[mid * 3 + 2] = 0;
  const tri = new Uint32Array(((w - 1) * (h - 1) * 2 + nB * 3) * 3);
  let t = 0;
  const T = (a, b, c) => { tri[t++] = a; tri[t++] = b; tri[t++] = c; };
  for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
    const a = y * w + x, b = a + 1, c = a + w, d = c + 1;
    T(a, c, b); T(b, c, d);
  }
  // Ring edges run c->d along the bottom row etc., the same way the top triangles run them.
  for (let k = 0; k < nB; k++) {
    const [x0, y0] = ring[k], [x1, y1] = ring[(k + 1) % nB];
    const t0 = y0 * w + x0, t1 = y1 * w + x1, b0 = bot + k, b1 = bot + (k + 1) % nB;
    T(t0, b0, t1); T(t1, b0, b1); T(mid, b1, b0);
  }
  return orient({ pos, tri });
}

// A closed shell on a grid: top surface (relief), bottom surface (back), and walls where
// a cell has no neighbor (outline, or the open ends). wrap: the last column joins the first.
function gridShell(w, h, wrap, inCell, P) {
  const cw = wrap ? w : w - 1, ch = h - 1;
  const cell = new Uint8Array(cw * ch);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) cell[y * cw + x] = (wrap && x === w - 1) ? 1 : inCell(x, y) ? 1 : 0;
  const used = new Uint8Array(w * h);
  const xr = (x) => (wrap ? (x + w) % w : x);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (cell[y * cw + x]) {
    used[y * w + x] = used[y * w + xr(x + 1)] = used[(y + 1) * w + x] = used[(y + 1) * w + xr(x + 1)] = 1;
  }
  const idx = new Int32Array(w * h).fill(-1);
  let nv = 0;
  for (let i = 0; i < w * h; i++) if (used[i]) idx[i] = nv++;
  const pos = new Float32Array(nv * 2 * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = idx[y * w + x]; if (k < 0) continue;
    pos.set(P(x, y, true), k * 3); pos.set(P(x, y, false), (nv + k) * 3);
  }
  const has = (x, y) => y >= 0 && y < ch && (wrap ? true : x >= 0 && x < cw) && cell[y * cw + xr(x)] === 1;
  const tris = [];
  const T = (a, b, c) => tris.push(a, b, c);
  const V = (x, y) => idx[y * w + xr(x)];
  const wall = (p, q) => { const b0 = nv + p, b1 = nv + q; T(p, b0, q); T(q, b0, b1); };
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    if (!cell[y * cw + x]) continue;
    const a = V(x, y), b = V(x + 1, y), c = V(x, y + 1), d = V(x + 1, y + 1);
    T(a, c, b); T(b, c, d);                       // top
    T(nv + a, nv + b, nv + c); T(nv + b, nv + d, nv + c); // bottom (reversed)
    if (!has(x, y - 1)) wall(b, a);
    if (!has(x - 1, y)) wall(a, c);
    if (!has(x, y + 1)) wall(c, d);
    if (!has(x + 1, y)) wall(d, b);
  }
  return { pos, tri: Uint32Array.from(tris) };
}

// Turn the triangles outward if the shape mapping mirrored them (signed volume < 0).
function orient(m) {
  const { pos, tri } = m;
  let v = 0;
  for (let i = 0; i < tri.length; i += 3) {
    const a = tri[i] * 3, b = tri[i + 1] * 3, c = tri[i + 2] * 3;
    v += pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1]) - pos[a + 1] * (pos[b] * pos[c + 2] - pos[b + 2] * pos[c]) + pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c]);
  }
  if (v < 0) for (let i = 0; i < tri.length; i += 3) { const t = tri[i + 1]; tri[i + 1] = tri[i + 2]; tri[i + 2] = t; }
  return m;
}

// ---------- Stands and lamp bases (P3D-037) ----------

// Extrude a closed profile (points [a, b] in mm, a = depth, b = height) along X.
function extrude(poly, caps, len) {
  const n = poly.length, pos = new Float32Array(n * 2 * 3), tri = [];
  poly.forEach(([a, b], i) => { pos.set([0, a, b], i * 3); pos.set([len, a, b], (n + i) * 3); });
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri.push(i, j, n + j, i, n + j, n + i); }
  for (const [a, b, c] of caps) tri.push(a, c, b, n + a, n + b, n + c);
  return orient({ pos, tri: Uint32Array.from(tri) });
}

// Revolve a closed profile (points [r, z], r > 0) around the Z axis.
function revolve(poly, seg = 96) {
  const n = poly.length, pos = new Float32Array(n * seg * 3), tri = [];
  for (let s = 0; s < seg; s++) {
    const f = s / seg * 2 * Math.PI, c = Math.cos(f), si = Math.sin(f);
    poly.forEach(([r, z], i) => pos.set([r * c, r * si, z], (s * n + i) * 3));
  }
  for (let s = 0; s < seg; s++) {
    const s2 = (s + 1) % seg;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = s * n + i, b = s * n + j, c = s2 * n + i, d = s2 * n + j;
      tri.push(a, b, d, a, d, c);
    }
  }
  return orient({ pos, tri: Uint32Array.from(tri) });
}

// A stand with a slot that holds a flat piece upright. thick: the piece's full thickness.
export function standMesh(widthMm, thick) {
  const slot = thick + 0.4, wall = 4, D = Math.max(36, slot + 2 * wall + 20), Hb = 4, H = 16, c = D / 2;
  const p1l = c - slot / 2 - wall, p1r = c - slot / 2, p2l = c + slot / 2, p2r = c + slot / 2 + wall;
  const poly = [[0, 0], [D, 0], [D, Hb], [p2r, Hb], [p2r, H], [p2l, H], [p2l, Hb], [p1r, Hb], [p1r, H], [p1l, H], [p1l, Hb], [0, Hb]];
  //            0       1       2        3          4         5          6          7          8         9          10         11
  const caps = [[0, 1, 2], [0, 2, 3], [0, 3, 6], [0, 6, 7], [0, 7, 10], [0, 10, 11], [10, 7, 8], [10, 8, 9], [6, 3, 4], [6, 4, 5]];
  const len = Math.min(widthMm, Math.max(40, widthMm * 0.6));
  return extrude(poly, caps, len);
}

// A round base for a cylinder lamp shade: a plate with a hole for an LED tea light and a lip
// that the shade sits inside. outerR: the shade's outside radius.
export function lampBaseMesh(innerR, outerR) {
  const lipIn = outerR + 0.4, lipOut = lipIn + 2.4, plate = 3, lip = 8;
  const hole = Math.max(5, Math.min(19.5, innerR - 4));
  return revolve([[hole, 0], [lipOut, 0], [lipOut, lip], [lipIn, lip], [lipIn, plate], [hole, plate]]);
}

// A ring stand for the ball (moon lamp): its open bottom rests on the ring.
export function ballStandMesh(innerR, outerR) {
  const rimIn = innerR * Math.cos(BALL_BOTTOM), rimOut = outerR * Math.cos(BALL_BOTTOM);
  const ri = Math.max(4, rimIn - 1.5), ro = rimOut + 1.5, plate = 3, ring = 10, Rp = ro + 8;
  const hole = Math.max(3, Math.min(19.5, ri - 2));
  return revolve([[hole, 0], [Rp, 0], [Rp, plate], [ro, plate], [ro, plate + ring], [ri, plate + ring], [ri, plate], [hole, plate]]);
}

// The cylinder and ball radii for a width (the photo's width wraps once around).
export function wrapRadius(widthMm) { return widthMm / (2 * Math.PI); }

// ---------- Writers ----------

export function stlBlob(m) {
  const { pos, tri } = m, count = tri.length / 3;
  const buf = new ArrayBuffer(84 + count * 50), dv = new DataView(buf);
  const head = 'Photo3D relief';
  for (let i = 0; i < head.length; i++) dv.setUint8(i, head.charCodeAt(i));
  dv.setUint32(80, count, true);
  let o = 84;
  for (let t = 0; t < tri.length; t += 3) {
    const a = tri[t] * 3, b = tri[t + 1] * 3, c = tri[t + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
    const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1;
    dv.setFloat32(o, nx / l, true); dv.setFloat32(o + 4, ny / l, true); dv.setFloat32(o + 8, nz / l, true); o += 12;
    for (const k of [a, b, c]) { dv.setFloat32(o, pos[k], true); dv.setFloat32(o + 4, pos[k + 1], true); dv.setFloat32(o + 8, pos[k + 2], true); o += 12; }
    o += 2;
  }
  return new Blob([buf], { type: 'model/stl' });
}

// Text in pieces, so big models don't build one huge string.
function textParts(n, line) {
  const parts = []; let chunk = [];
  for (let i = 0; i < n; i++) { chunk.push(line(i)); if (chunk.length === 20000) { parts.push(chunk.join('')); chunk = []; } }
  if (chunk.length) parts.push(chunk.join(''));
  return parts;
}
const f4 = (v) => (Math.round(v * 1e4) / 1e4).toString();

export function objBlob(m, name = 'relief') {
  const { pos, tri } = m;
  const head = '# Photo3D relief, units: millimeters\no ' + name + '\n';
  const vs = textParts(pos.length / 3, (i) => 'v ' + f4(pos[i * 3]) + ' ' + f4(pos[i * 3 + 1]) + ' ' + f4(pos[i * 3 + 2]) + '\n');
  const fs = textParts(tri.length / 3, (i) => 'f ' + (tri[i * 3] + 1) + ' ' + (tri[i * 3 + 1] + 1) + ' ' + (tri[i * 3 + 2] + 1) + '\n');
  return new Blob([head, ...vs, ...fs], { type: 'model/obj' });
}

// 3MF: a zip with the model as XML (millimeters). Slicers such as PrusaSlicer, Bambu Studio,
// Cura and OrcaSlicer open it with the size right.
export async function threeMfBlob(m, name = 'relief') {
  const { pos, tri } = m;
  const model = [
    '<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">\n',
    '<metadata name="Application">Photo3D</metadata>\n<resources>\n<object id="1" name="' + name.replace(/[<>&"]/g, '') + '" type="model">\n<mesh>\n<vertices>\n',
    ...textParts(pos.length / 3, (i) => '<vertex x="' + f4(pos[i * 3]) + '" y="' + f4(pos[i * 3 + 1]) + '" z="' + f4(pos[i * 3 + 2]) + '"/>\n'),
    '</vertices>\n<triangles>\n',
    ...textParts(tri.length / 3, (i) => '<triangle v1="' + tri[i * 3] + '" v2="' + tri[i * 3 + 1] + '" v3="' + tri[i * 3 + 2] + '"/>\n'),
    '</triangles>\n</mesh>\n</object>\n</resources>\n<build>\n<item objectid="1"/>\n</build>\n</model>\n',
  ];
  const types = '<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>\n';
  const rels = '<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>\n';
  const enc = new TextEncoder();
  return zip([
    ['[Content_Types].xml', enc.encode(types)],
    ['_rels/.rels', enc.encode(rels)],
    ['3D/3dmodel.model', new Uint8Array(await new Blob(model).arrayBuffer())],
  ], 'model/3mf');
}

// ---------- A small zip writer (deflate) ----------
const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(bytes) { let c = 0xffffffff; for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
async function deflateRaw(bytes) {
  const cs = new CompressionStream('deflate-raw');
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(cs)).arrayBuffer());
}
export async function zip(files, type = 'application/zip') {
  const enc = new TextEncoder(), parts = [], central = [];
  let off = 0;
  for (const [name, data] of files) {
    const nm = enc.encode(name), comp = await deflateRaw(data), crc = crc32(data);
    const lh = new Uint8Array(30 + nm.length), l = new DataView(lh.buffer);
    l.setUint32(0, 0x04034b50, true); l.setUint16(4, 20, true); l.setUint16(8, 8, true);
    l.setUint32(14, crc, true); l.setUint32(18, comp.length, true); l.setUint32(22, data.length, true); l.setUint16(26, nm.length, true);
    lh.set(nm, 30);
    const ch = new Uint8Array(46 + nm.length), c = new DataView(ch.buffer);
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(10, 8, true);
    c.setUint32(16, crc, true); c.setUint32(20, comp.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nm.length, true);
    c.setUint32(42, off, true); ch.set(nm, 46);
    parts.push(lh, comp); central.push(ch); off += lh.length + comp.length;
  }
  const size = central.reduce((a, x) => a + x.length, 0), end = new Uint8Array(22), e = new DataView(end.buffer);
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
  e.setUint32(12, size, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...central, end], { type });
}

// The matching reader: Map of name -> bytes. Checks every file, so damage is noticed.
export async function unzip(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), out = new Map();
  let e = bytes.length - 22;
  while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('not a zip file');
  let o = dv.getUint32(e + 16, true);
  for (let n = dv.getUint16(e + 10, true); n > 0; n--) {
    if (dv.getUint32(o, true) !== 0x02014b50) throw new Error('damaged zip file');
    const method = dv.getUint16(o + 10, true), crc = dv.getUint32(o + 16, true), len = dv.getUint32(o + 20, true);
    const nl = dv.getUint16(o + 28, true), xl = dv.getUint16(o + 30, true), cl = dv.getUint16(o + 32, true), at = dv.getUint32(o + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(o + 46, o + 46 + nl));
    const from = at + 30 + dv.getUint16(at + 26, true) + dv.getUint16(at + 28, true), comp = bytes.subarray(from, from + len);
    const data = method === 0 ? comp.slice() : new Uint8Array(await new Response(new Blob([comp]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    if (crc32(data) !== crc) throw new Error('damaged file: ' + name);
    out.set(name, data);
    o += 46 + nl + xl + cl;
  }
  return out;
}
