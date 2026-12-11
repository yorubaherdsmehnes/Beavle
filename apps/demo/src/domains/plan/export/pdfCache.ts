import type { PreviewSheet } from "./preview";

export const PDF_CACHE_VERSION = "lite-1";

const DB_NAME = "idraw-lite-export";
const STORE = "pdf";
const KEEP = 3;

interface Rec { key: string; data: ArrayBuffer; note: string | null; pages: number; sheets: PreviewSheet[]; savedAt: number }

export interface Built { pdf: Blob; note: string | null; pages: number; sheets: PreviewSheet[] }

export async function planKey(state: unknown): Promise<string> {
  const text = `${PDF_CACHE_VERSION}|${JSON.stringify(state)}`;
  try {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
  } catch {
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return `f${(h >>> 0).toString(16)}-${text.length}`;
  }
}

const open = () => new Promise<IDBDatabase>((res, rej) => {
  const r = indexedDB.open(DB_NAME, 1);
  r.onupgradeneeded = () => { r.result.createObjectStore(STORE, { keyPath: "key" }); };
  r.onsuccess = () => res(r.result);
  r.onerror = () => rej(r.error);
});

export async function cacheGet(key: string): Promise<Built | null> {
  try {
    const db = await open();
    try {
      const rec = await new Promise<Rec | undefined>((res, rej) => {
        const q = db.transaction(STORE).objectStore(STORE).get(key);
        q.onsuccess = () => res(q.result as Rec | undefined);
        q.onerror = () => rej(q.error);
      });
      if (!rec || !Array.isArray(rec.sheets)) return null;
      return { pdf: new Blob([rec.data], { type: "application/pdf" }), note: rec.note, pages: rec.pages, sheets: rec.sheets };
    } finally { db.close(); }
  } catch { return null; }
}

export async function cachePut(key: string, b: Built): Promise<void> {
  try {
    const data = await b.pdf.arrayBuffer();
    const db = await open();
    try {
      await new Promise<void>((res, rej) => {
        const tx = db.transaction(STORE, "readwrite");
        const st = tx.objectStore(STORE);
        st.put({ key, data, note: b.note, pages: b.pages, sheets: b.sheets, savedAt: Date.now() } satisfies Rec);
        const all = st.getAll();
        all.onsuccess = () => { (all.result as Rec[]).sort((a, b) => b.savedAt - a.savedAt).slice(KEEP).forEach((r) => st.delete(r.key)); };
        tx.oncomplete = () => res();
        tx.onerror = () => rej(tx.error);
        tx.onabort = () => rej(tx.error);
      });
    } finally { db.close(); }
  } catch { /* storage blocked */ }
}
