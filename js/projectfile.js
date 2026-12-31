// Project files (P3D-041): one .photo3d file per piece of work.
// The file is a zip holding project.json (name, settings, touch-ups, faces, size),
// photo.jpg and depth.f32 (32-bit little-endian floats, row by row). Everything is
// exact, so opening and saving never wears the photo or the depth down.
// Older files must always open: add new fields with defaults, and raise FORMAT only
// when an older Photo3D could no longer read the file properly.
import { zip, unzip } from './mesh.js';
import { VERSION } from './config.js';

export const EXT = '.photo3d', MIME = 'application/x-photo3d';
const FORMAT = 1;

// Chrome and Edge (computers and Android) can write back to the file that was opened.
// Safari and Firefox can't, so there a file is opened and saved out by hand. The same goes
// for Photo3D inside another app's page, where browsers refuse the save window.
export const HAS_FS = window.parent === window && 'showSaveFilePicker' in window && 'showOpenFilePicker' in window;
const TYPES = [{ description: 'Photo3D', accept: { [MIME]: [EXT] } }];

export async function projectBlob(rec) {
  const { photo, depth, face, ...rest } = rec;
  delete rest.id; delete rest.handle;
  const json = {
    format: 'photo3d-project', formatVersion: FORMAT, app: VERSION, ...rest,
    face: face ? face.map((f) => Array.from(f)) : null,
    depth: depth ? { w: depth.w, h: depth.h } : null,
  };
  const files = [
    ['project.json', new TextEncoder().encode(JSON.stringify(json))],
    ['photo.jpg', new Uint8Array(await photo.arrayBuffer())],
  ];
  if (depth) {
    const d = depth.data instanceof Float32Array ? depth.data : Float32Array.from(depth.data);
    files.push(['depth.f32', new Uint8Array(d.buffer, d.byteOffset, d.byteLength)]);
  }
  return zip(files, MIME);
}

// Reads a project file back into the same record My projects uses.
// Throws an Error with code 'newer' or 'bad' when it can't.
export async function readProject(file) {
  const fail = (code, m) => Object.assign(new Error(m), { code });
  let z, j;
  try {
    z = await unzip(new Uint8Array(await file.arrayBuffer()));
    j = JSON.parse(new TextDecoder().decode(z.get('project.json')));
  } catch (err) {
    if (err && ['NotFoundError', 'NotAllowedError', 'NotReadableError'].includes(err.name)) throw err;
    throw fail('bad', 'not a Photo3D project: ' + (err && err.message || err));
  }
  if (!j || j.format !== 'photo3d-project') throw fail('bad', 'not a Photo3D project');
  if (j.formatVersion > FORMAT) throw fail('newer', 'made by a newer Photo3D');
  const photo = z.get('photo.jpg'), raw = z.get('depth.f32');
  if (!photo) throw fail('bad', 'the photo is missing');
  let depth = null;
  if (j.depth) {
    const { w, h } = j.depth;
    if (!raw || !(w > 0 && h > 0) || raw.length !== w * h * 4) throw fail('bad', 'the depth is damaged');
    depth = { w, h, data: new Float32Array(raw.slice().buffer) };
  }
  return { ...j, photo: new Blob([photo], { type: 'image/jpeg' }), depth };
}

export const baseName = (n) => String(n || '').replace(/\.(photo3d|zip)$/i, '') || 'Relief';
export const fileName = (n) => (String(n || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_').replace(/^[.\s]+|[.\s]+$/g, '').slice(0, 80) || 'Relief') + EXT;

// Both return null when the person closes the picker.
const quiet = (err) => { if (err && err.name === 'AbortError') return null; throw err; };
export const pickSave = (name) => window.showSaveFilePicker({ id: 'photo3d', startIn: 'documents', suggestedName: fileName(name), types: TYPES }).catch(quiet);
// Android's picker goes by file type, not by ending, and would grey our files out.
export const pickOpen = () => window.showOpenFilePicker({ id: 'photo3d', startIn: 'documents', ...(/Android/i.test(navigator.userAgent) ? {} : { types: TYPES }) }).then((l) => l[0] || null).catch(quiet);

// Writes the whole file. The browser swaps it in only once it is complete, so a
// failed save leaves the old file as it was. Returns the file as it now is.
export async function writeHandle(handle, blob) {
  const w = await handle.createWritable();
  try { await w.write(blob); await w.close(); }
  catch (err) { try { await w.abort(); } catch {} throw err; }
  const f = await handle.getFile();
  if (f.size !== blob.size) throw new Error('the file is not complete');
  return f;
}
