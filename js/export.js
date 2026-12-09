// File exports: 16-bit grayscale PNG and TIFF, dithered 8-bit PNG, color print PNG,
// and 3D files (STL, OBJ, 3MF) from a mesh made in mesh.js (P3D-033).

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(bytes) { let c = 0xffffffff; for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

function chunk(type, data) {
  const out = new Uint8Array(12 + data.length), dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

async function zlib(bytes) {
  const cs = new CompressionStream('deflate'); // "deflate" = zlib format, which PNG needs
  const buf = await new Response(new Blob([bytes]).stream().pipeThrough(cs)).arrayBuffer();
  return new Uint8Array(buf);
}

// Heightmap (0..1 floats) -> 16-bit grayscale PNG Blob. pxPerMm sets the print size (pHYs).
export async function png16(hm, w, h, pxPerMm) {
  const raw = new Uint8Array(h * (1 + w * 2));
  for (let y = 0; y < h; y++) {
    const row = y * (1 + w * 2);
    raw[row] = 0; // filter: none
    for (let x = 0; x < w; x++) {
      const v = Math.round(Math.min(1, Math.max(0, hm[y * w + x])) * 65535);
      raw[row + 1 + x * 2] = v >> 8; raw[row + 2 + x * 2] = v & 255;
    }
  }
  const ihdr = new Uint8Array(13), dv = new DataView(ihdr.buffer);
  dv.setUint32(0, w); dv.setUint32(4, h); ihdr[8] = 16; ihdr[9] = 0; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const phys = new Uint8Array(9), pv = new DataView(phys.buffer);
  const ppm = Math.round(pxPerMm * 1000); pv.setUint32(0, ppm); pv.setUint32(4, ppm); phys[8] = 1;
  const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  return new Blob([sig, chunk('IHDR', ihdr), chunk('pHYs', phys), chunk('IDAT', await zlib(raw)), chunk('IEND', new Uint8Array(0))], { type: 'image/png' });
}

// 8-bit grayscale PNG with the print size set. dither: Floyd-Steinberg error diffusion,
// so smooth slopes don't carve as visible steps (banding). mask (optional, 0..1 per pixel):
// pixels outside the outline are transparent, which laser software skips.
export async function png8(hm, w, h, pxPerMm, dither = true, mask = null) {
  const ch = mask ? 2 : 1, raw = new Uint8Array(h * (1 + w * ch));
  let err = dither ? new Float32Array(w + 2) : null, nxt = dither ? new Float32Array(w + 2) : null;
  for (let y = 0; y < h; y++) {
    const row = y * (1 + w * ch);
    raw[row] = 0;
    // Serpentine order spreads the error evenly.
    const ltr = (y & 1) === 0;
    if (dither) nxt.fill(0);
    for (let k = 0; k < w; k++) {
      const x = ltr ? k : w - 1 - k, want = Math.min(1, Math.max(0, hm[y * w + x])) * 255;
      let v;
      if (dither) {
        const t = want + err[x + 1];
        v = Math.min(255, Math.max(0, Math.round(t)));
        const e = t - v, d = ltr ? 1 : -1;
        err[x + 1 + d] += e * 7 / 16; nxt[x + 1 - d] += e * 3 / 16; nxt[x + 1] += e * 5 / 16; nxt[x + 1 + d] += e * 1 / 16;
      } else v = Math.round(want);
      raw[row + 1 + x * ch] = v;
      if (mask) raw[row + 2 + x * ch] = mask[y * w + x] >= 0.5 ? 255 : 0;
    }
    if (dither) { const t = err; err = nxt; nxt = t; }
  }
  return pngBlob(raw, w, h, 8, mask ? 4 : 0, pxPerMm);
}

async function pngBlob(raw, w, h, depth, colorType, pxPerMm) {
  const ihdr = new Uint8Array(13), dv = new DataView(ihdr.buffer);
  dv.setUint32(0, w); dv.setUint32(4, h); ihdr[8] = depth; ihdr[9] = colorType;
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr)];
  if (pxPerMm) parts.push(physChunk(pxPerMm));
  parts.push(chunk('IDAT', await zlib(raw)), chunk('IEND', new Uint8Array(0)));
  return new Blob(parts, { type: 'image/png' });
}
function physChunk(pxPerMm) {
  const phys = new Uint8Array(9), pv = new DataView(phys.buffer), ppm = Math.round(pxPerMm * 1000);
  pv.setUint32(0, ppm); pv.setUint32(4, ppm); phys[8] = 1;
  return chunk('pHYs', phys);
}

// Color photo as a PNG with its print size set (lithophane color print, P3D-037).
export async function photoPng(canvas, w, h, pxPerMm) {
  const c = new OffscreenCanvas(w, h), g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(canvas, 0, 0, w, h);
  const px = g.getImageData(0, 0, w, h).data, raw = new Uint8Array(h * (1 + w * 3));
  for (let y = 0; y < h; y++) {
    const row = y * (1 + w * 3);
    for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, o = row + 1 + x * 3; raw[o] = px[i]; raw[o + 1] = px[i + 1]; raw[o + 2] = px[i + 2]; }
  }
  return pngBlob(raw, w, h, 8, 2, pxPerMm);
}

// 16-bit grayscale TIFF (uncompressed, one strip) with the print size set.
export function tiff16(hm, w, h, pxPerMm) {
  const n = 12, ifd = 8, ifdLen = 2 + n * 12 + 4, res = ifd + ifdLen, data = res + 16;
  const buf = new ArrayBuffer(data + w * h * 2), dv = new DataView(buf);
  dv.setUint16(0, 0x4949); dv.setUint16(2, 42, true); dv.setUint32(4, ifd, true);
  dv.setUint16(ifd, n, true);
  let o = ifd + 2;
  const tag = (id, type, count, value) => {
    dv.setUint16(o, id, true); dv.setUint16(o + 2, type, true); dv.setUint32(o + 4, count, true);
    if (type === 3 && count === 1) dv.setUint16(o + 8, value, true); else dv.setUint32(o + 8, value, true);
    o += 12;
  };
  tag(256, 4, 1, w); tag(257, 4, 1, h); tag(258, 3, 1, 16); tag(259, 3, 1, 1); tag(262, 3, 1, 1);
  tag(273, 4, 1, data); tag(277, 3, 1, 1); tag(278, 4, 1, h); tag(279, 4, 1, w * h * 2);
  tag(282, 5, 1, res); tag(283, 5, 1, res + 8); tag(296, 3, 1, 3); // resolution in pixels per centimeter
  dv.setUint32(o, 0, true); // no next IFD
  const ppcm = Math.round(pxPerMm * 10 * 1000);
  dv.setUint32(res, ppcm, true); dv.setUint32(res + 4, 1000, true); dv.setUint32(res + 8, ppcm, true); dv.setUint32(res + 12, 1000, true);
  for (let i = 0; i < w * h; i++) dv.setUint16(data + i * 2, Math.round(Math.min(1, Math.max(0, hm[i])) * 65535), true);
  return new Blob([buf], { type: 'image/tiff' });
}

export function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
