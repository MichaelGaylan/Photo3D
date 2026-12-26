// My projects (P3D-034): saved on this device only, in IndexedDB (database "photo3d").
// Since P3D-041 a project is normally a .photo3d file (js/projectfile.js). For those the
// store keeps only the name, thumbnail and a link (handle) to the file, not a second copy.
// Version 2 adds the "projects" store next to the "kv" store (last photo, session).
export function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('photo3d', 2);
    r.onupgradeneeded = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      if (!db.objectStoreNames.contains('projects')) db.createObjectStore('projects', { keyPath: 'id' });
    };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function run(mode, fn) {
  const db = await idb();
  return new Promise((res, rej) => {
    const tx = db.transaction('projects', mode), r = fn(tx.objectStore('projects'));
    tx.oncomplete = () => res(r && r.result); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error);
  });
}
// The list for the screen: name, date and thumbnail only, newest first.
export async function listProjects() {
  const db = await idb();
  return new Promise((res, rej) => {
    const out = [], tx = db.transaction('projects', 'readonly'), c = tx.objectStore('projects').openCursor();
    c.onsuccess = () => { const cur = c.result; if (cur) { const v = cur.value; out.push({ id: v.id, name: v.name, t: v.t, thumb: v.thumb, handle: v.handle || null }); cur.continue(); } };
    tx.oncomplete = () => res(out.sort((a, b) => b.t - a.t)); tx.onerror = () => rej(tx.error);
  });
}
export const getProject = (id) => run('readonly', (st) => st.get(id));
export const putProject = (rec) => run('readwrite', (st) => st.put(rec));
export const deleteProject = (id) => run('readwrite', (st) => st.delete(id));
// The entry already in the list for this file, if any.
export async function findByHandle(handle) {
  for (const p of await listProjects()) if (p.handle && await handle.isSameEntry(p.handle).catch(() => false)) return p;
  return null;
}
