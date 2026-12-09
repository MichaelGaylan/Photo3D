// Faces in the photo for Smooth skin (P3D-038): Google's MediaPipe Face Landmarker finds
// up to 8 faces and 478 points on each, on this device. Library: @mediapipe/tasks-vision
// (Apache 2.0). Model: Face Landmarker (BlazeFace + Face Mesh V2; Google's model cards say
// Apache 2.0). Both download once on first use, then the browser keeps them.
import { blur } from './relief.js';

const VISION = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

// Finds the faces in a canvas. Returns an array of faces, each a Float32Array of
// x, y pairs (0..1 of the picture). Empty when there is no face.
export async function findFaces(canvas) {
  const { FaceLandmarker, FilesetResolver } = await import(VISION + '/vision_bundle.mjs');
  const files = await FilesetResolver.forVisionTasks(VISION + '/wasm');
  const fl = await FaceLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: MODEL, delegate: 'CPU' }, runningMode: 'IMAGE', numFaces: 6,
  });
  try {
    // The whole photo, then four overlapping parts, so smaller faces in group photos are found too.
    const faces = [], W = canvas.width, H = canvas.height;
    const add = (res, x0, y0, sw, sh) => {
      for (const pts of res.faceLandmarks || []) {
        const a = new Float32Array(pts.length * 2);
        pts.forEach((p, i) => { a[i * 2] = (x0 + p.x * sw) / W; a[i * 2 + 1] = (y0 + p.y * sh) / H; });
        // Same face found twice: keep the first (nose tips close together).
        if (!faces.some((f) => Math.hypot(f[2] - a[2], (f[3] - a[3]) * H / W) < 0.04)) faces.push(a);
      }
    };
    add(fl.detect(canvas), 0, 0, W, H);
    const tw = Math.round(W * 0.6), th = Math.round(H * 0.6), part = document.createElement('canvas');
    part.width = tw; part.height = th;
    for (const [fx, fy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const x0 = Math.round((W - tw) * fx), y0 = Math.round((H - th) * fy);
      part.getContext('2d').drawImage(canvas, x0, y0, tw, th, 0, 0, tw, th);
      add(fl.detect(part), x0, y0, tw, th);
    }
    part.width = part.height = 0;
    return faces.slice(0, 8);
  } finally { fl.close(); }
}

// Face Mesh point numbers: the face outline in order, and the parts kept sharp.
const OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
const PARTS = [
  [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246],          // eye
  [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466],       // eye
  [70, 63, 105, 66, 107, 55, 65, 52, 53, 46],                                             // brow
  [300, 293, 334, 296, 336, 285, 295, 282, 283, 276],                                     // brow
  [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185], // mouth
  [4, 1, 19, 94, 2, 98, 327, 48, 278, 64, 294, 129, 358, 49, 279, 115, 344, 6, 197, 195, 5],   // nose
];

function hull(pts) { // convex hull (monotone chain) of [x, y] points
  pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of pts) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (const p of pts.reverse()) { while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

// Soft masks at w x h: skin (inside each face outline) and keep (eyes, brows, nose, mouth).
export function faceMasks(faces, w, h) {
  if (!faces || !faces.length) return { skin: null, keep: null };
  const c = new OffscreenCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true });
  const read = () => { const d = g.getImageData(0, 0, w, h).data, out = new Float32Array(w * h); for (let i = 0; i < out.length; i++) out[i] = d[i * 4 + 3] / 255; return out; };
  const P = (f, i) => [f[i * 2] * w, f[i * 2 + 1] * h];
  const poly = (pts) => { g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
  const size = (f) => Math.hypot(P(f, 234)[0] - P(f, 454)[0], P(f, 234)[1] - P(f, 454)[1]); // face width
  g.fillStyle = '#000';
  // Skin: inside each face outline. Keep: each part grown by a margin. Both feathered.
  let s = 0;
  for (const f of faces) { s = Math.max(s, size(f)); poly(OVAL.map((i) => P(f, i))); g.fill(); }
  const skin = blur(read(), w, h, Math.max(1, s * 0.03), 2);
  g.clearRect(0, 0, w, h);
  for (const f of faces) {
    g.lineJoin = 'round'; g.lineWidth = Math.max(2, size(f) * 0.05); g.strokeStyle = '#000';
    for (const part of PARTS) { poly(hull(part.map((i) => P(f, i)))); g.fill(); g.stroke(); }
  }
  const keep = blur(read(), w, h, Math.max(1, s * 0.02), 2);
  for (let i = 0; i < keep.length; i++) keep[i] = Math.min(1, keep[i] * 1.5);
  return { skin, keep };
}
