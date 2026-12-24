import { parseProject, type Project } from '@acik-dolap/planner';
/** Projeler bu tarayıcıda durur: her proje ayrı anahtarda, liste ayrı bir dizinde. */
export interface Entry { id: string; name: string; at: number; count: number }
const INDEX = 'acik-dolap:projeler', OPEN = 'acik-dolap:acik', DATA = 'acik-dolap:p:', OLD = ['acik-dolap:proje', 'acik-dolap:onceki'];
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const read = (k: string): Project | undefined => { const s = get(k); if (!s) return undefined; try { return parseProject(JSON.parse(s)); } catch { return undefined; } };
export const dataKey = (id: string) => DATA + id;
export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export function entries(): Entry[] { try { const v: unknown = JSON.parse(get(INDEX) ?? '[]'); return Array.isArray(v) ? (v as Entry[]).filter((e) => e && typeof e.id === 'string').sort((a, b) => b.at - a.at) : []; } catch { return []; } }
export const load = (id: string) => read(dataKey(id));
/** false: tarayıcı yazmaya izin vermedi (gizli pencere ya da dolu depolama) */
export function store(id: string, p: Project): boolean {
  try { localStorage.setItem(dataKey(id), JSON.stringify(p)); localStorage.setItem(INDEX, JSON.stringify([{ id, name: p.name, at: Date.now(), count: p.items.length }, ...entries().filter((e) => e.id !== id)])); localStorage.setItem(OPEN, id); return true; } catch { return false; }
}
export function discard(id: string) { try { localStorage.removeItem(dataKey(id)); localStorage.setItem(INDEX, JSON.stringify(entries().filter((e) => e.id !== id))); } catch { /* yazılamıyorsa silinecek bir şey de yok */ } }
/** Son açık proje. İlk sürümün tek projelik kaydı varsa listeye taşınır. */
export function lastOpen(): { id: string; project: Project } | undefined {
  for (const k of [...OLD].reverse()) { const p = read(k); if (p && store(newId(), p)) { try { localStorage.removeItem(k); } catch { /* yok */ } } }
  const ids = [get(OPEN), ...entries().map((e) => e.id)]; for (const id of ids) { const project = id ? load(id) : undefined; if (id && project) return { id, project }; }
  return undefined;
}
export function readJson<T extends object>(k: string, d: T): T { try { const v: unknown = JSON.parse(get(k) ?? 'null'); if (Array.isArray(d)) return Array.isArray(v) ? (v as T) : d; return v && typeof v === 'object' ? { ...d, ...v } : d; } catch { return d; } }
export function writeJson(k: string, v: object) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ayar yalnız bu oturumda geçerli olur */ } }
