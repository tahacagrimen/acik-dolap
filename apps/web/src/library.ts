import { cev } from '@acik-dolap/dil';
import { parseProject, type Project } from '@acik-dolap/planner';
/** Projeler bu tarayıcıda durur: her proje ayrı anahtarda, liste ayrı bir dizinde. del: çöp kutusuna atıldığı an */
export interface Entry { id: string; name: string; at: number; count: number; del?: number }
const INDEX = 'acik-dolap:projeler', OPEN = 'acik-dolap:acik', DATA = 'acik-dolap:p:', OLD = ['acik-dolap:proje', 'acik-dolap:onceki'];
/** Silinen proje bu kadar gün geri alınabilir */
export const KEEP_DAYS = 30;
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const drop = (k: string) => { try { localStorage.removeItem(k); } catch { /* yazılamıyorsa silinecek bir şey de yok */ } };
const read = (k: string): Project | undefined => { const s = get(k); if (!s) return undefined; try { return parseProject(JSON.parse(s)); } catch { return undefined; } };
export const dataKey = (id: string) => DATA + id;
export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const index = (): Entry[] => { try { const v: unknown = JSON.parse(get(INDEX) ?? '[]'); return Array.isArray(v) ? (v as Entry[]).filter((e) => e && typeof e.id === 'string') : []; } catch { return []; } };
const write = (l: Entry[]) => { try { localStorage.setItem(INDEX, JSON.stringify(l)); return true; } catch { return false; } };
/** Projeler, son değişen önce */
export const entries = (): Entry[] => index().filter((e) => !e.del).sort((a, b) => b.at - a.at);
/** Çöp kutusu, son silinen önce */
export const binned = (): Entry[] => index().filter((e) => e.del).sort((a, b) => b.del! - a.del!);
export const load = (id: string) => read(dataKey(id));
/** Okunamayan proje de kaybolmasın: olduğu gibi indirilebilir */
export const rawOf = (id: string) => get(dataKey(id));
/** Tarayıcı yazmaya izin veriyor mu: gizli pencerede ya da dolu depolamada hayır */
export function canStore(): boolean { const k = 'acik-dolap:deneme'; try { localStorage.setItem(k, '1'); localStorage.removeItem(k); return true; } catch { return false; } }
export const markOpen = (id: string) => { try { localStorage.setItem(OPEN, id); } catch { /* yalnız kolaylık */ } };
/** false: tarayıcı yazmaya izin vermedi */
export function store(id: string, p: Project, open = true): boolean {
  try { localStorage.setItem(dataKey(id), JSON.stringify(p)); } catch { return false; }
  if (!write([{ id, name: p.name, at: Date.now(), count: p.items.length }, ...index().filter((e) => e.id !== id)])) return false; if (open) markOpen(id); return true;
}
/** Listedeki bir başka projeyle karışmayan ad */
export function freshName(name: string): string { const names = new Set(entries().map((e) => e.name)), base = name.replace(/ \d+$/, ''); let n = name; for (let k = 2; names.has(n); k++) n = `${base} ${k}`; return n; }
export function rename(id: string, name: string): boolean { const p = load(id), t = name.trim().slice(0, 80); return !!p && !!t && (t === p.name || store(id, { ...p, name: t }, false)); }
export function duplicate(id: string): string | undefined { const p = load(id), n = newId(); return p && store(n, { ...p, name: freshName(cev('{name} kopyası', { name: p.name }).slice(0, 76)) }, false) ? n : undefined; }
const change = (id: string, f: (e: Entry) => Entry) => write(index().map((e) => (e.id === id ? f(e) : e)));
/** Çöp kutusuna atar; proje KEEP_DAYS gün daha durur */
export function discard(id: string) { change(id, (e) => ({ ...e, del: Date.now() })); if (get(OPEN) === id) drop(OPEN); }
export const restore = (id: string) => change(id, ({ del: _, ...e }) => e);
/** Geri dönüşü yoktur */
export function purge(id: string) { drop(dataKey(id)); write(index().filter((e) => e.id !== id)); }
/** Açılışta bir kez: süresi dolan silinenler temizlenir, listeden düşmüş proje geri konur, ilk sürümün tek projelik kaydı taşınır */
export function tidy(now = Date.now()) {
  for (const k of [...OLD].reverse()) { const p = read(k); if (p && store(newId(), p)) drop(k); }
  for (const e of index()) if (e.del && now - e.del > KEEP_DAYS * 864e5) purge(e.id);
  const known = new Set(index().map((e) => e.id)), lost: string[] = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.startsWith(DATA) && !known.has(k.slice(DATA.length))) lost.push(k.slice(DATA.length)); } } catch { return; }
  for (const id of lost) { const p = load(id); if (p) store(id, p, false); }
}
/** Son açık proje */
export function lastOpen(): { id: string; project: Project } | undefined {
  const all = entries(), open = all.find((e) => e.id === get(OPEN)); for (const e of [...(open ? [open] : []), ...all]) { const project = load(e.id); if (project) return { id: e.id, project }; }
  return undefined;
}
/** Bağlantı ikinci kez açılınca yeni kopya çıkmasın */
export function same(p: Project): string | undefined { const bare = (q: Project) => JSON.stringify({ ...q, name: '', prices: undefined }), want = bare(p); return entries().find((e) => { const q = load(e.id); return q && bare(q) === want; })?.id; }

export interface Backup { acikDolapYedek: 1; at: string; projects: Project[] }
/** Bütün projeler tek dosyada; silinenler girmez */
export const backup = (): Backup => ({ acikDolapYedek: 1, at: new Date().toISOString(), projects: entries().flatMap((e) => load(e.id) ?? []) });
/** Dosyadan okunan proje ya da yedek. Bozuk olanlar atlanır, hiçbiri okunamıyorsa hata verir. */
export function readFile(text: string): { projects: Project[]; bad: number } {
  let x: unknown; try { x = JSON.parse(text); } catch { throw new Error(cev('Bu dosya bir proje dosyası değil.')); }
  const list = x && typeof x === 'object' && 'acikDolapYedek' in x ? (x as Backup).projects : undefined; if (!list) return { projects: [parseProject(x)], bad: 0 };
  if (!Array.isArray(list) || !list.length) throw new Error(cev('Yedek dosyasında proje yok.')); const projects: Project[] = []; for (const q of list.slice(0, 500)) try { projects.push(parseProject(q)); } catch { /* sayılır */ }
  if (!projects.length) throw new Error(cev('Yedekteki projeler okunamadı.')); return { projects, bad: list.length - projects.length };
}
/** Okunanları ayrı projeler olarak ekler; yazılabilenlerin kimliği döner */
export const addAll = (list: Project[]): string[] => list.flatMap((p) => { const id = newId(); return store(id, { ...p, name: freshName(p.name || cev('Adsız')) }, false) ? [id] : []; });

export function readJson<T extends object>(k: string, d: T): T { try { const v: unknown = JSON.parse(get(k) ?? 'null'); if (Array.isArray(d)) return Array.isArray(v) ? (v as T) : d; return v && typeof v === 'object' ? { ...d, ...v } : d; } catch { return d; } }
export function writeJson(k: string, v: object) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ayar yalnız bu oturumda geçerli olur */ } }
