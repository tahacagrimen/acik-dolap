/** Projelerin küçük resmi ve özeti. Yeniden çıkarılabilir bilgi olduğundan proje deposunun yerini kaplamasın diye IndexedDB'de durur. */
export interface Look { id: string; /** hangi kayda ait: proje değişince yenilenir */ at: string; jpg?: Blob; area: number; bodies: number; errors: number }
const db = (() => { let p: Promise<IDBDatabase> | undefined; return () => (p ??= new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open('acik-dolap', 1); r.onupgradeneeded = () => r.result.createObjectStore('resim', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); })); })();
const run = async <T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> => { try { const s = (await db()).transaction('resim', mode).objectStore('resim'); return await new Promise((ok, no) => { const r = f(s); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); } catch { return undefined; } };
export const allLooks = async () => new Map(((await run('readonly', (s) => s.getAll() as IDBRequest<Look[]>)) ?? []).map((l) => [l.id, l]));
export const putLook = (l: Look) => run('readwrite', (s) => s.put(l));
export const dropLook = (id: string) => run('readwrite', (s) => s.delete(id));
