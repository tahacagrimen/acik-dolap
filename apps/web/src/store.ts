import { emptyProject, firstFree, itemProblems, labels, parseProject, sampleProject, snap, uid, type Item, type Project } from '@acik-dolap/planner';
import type { CabinetSpec, ModuleType } from '@acik-dolap/engine';
import { create } from 'zustand';
import { fromHash } from './share.ts';

const KEY = 'acik-dolap:proje', BACKUP = 'acik-dolap:onceki';
export type Tab = 'oda' | 'dolaplar' | 'gorunum';
interface State {
  project: Project; past: Project[]; future: Project[]; selected: string | undefined; tab: Tab; plan: boolean; open: boolean; screen: 'tasarim' | 'uretim'; inspect: string | undefined; toast: string | undefined;
  /** Sürüklenirken gösterilen dolap; bırakılınca projeye yazılır */
  preview: Item | undefined;
  set: (s: Partial<State>) => void;
  commit: (p: Project) => void;
  edit: (f: (p: Project) => void) => void;
  /** Proje adı geri alma geçmişine girmez: her harf bir adım olurdu. */
  rename: (name: string) => void;
  undo: () => void; redo: () => void;
  add: (t: ModuleType) => void;
  drop: () => void;
  updateSpec: (id: string, f: (s: CabinetSpec) => void) => void;
  moveItem: (id: string, x: number) => void;
  duplicate: (id: string) => void; remove: (id: string) => void;
  say: (t: string) => void;
}
const save = (k: string, p: Project) => { try { localStorage.setItem(k, JSON.stringify(p)); } catch { /* depolama kapalıysa oturum yine çalışır */ } };
const load = (k: string) => { try { const s = localStorage.getItem(k); return s ? parseProject(JSON.parse(s)) : undefined; } catch { return undefined; } };
function initial(): { project: Project; toast?: string } {
  const own = load(KEY);
  if (location.hash.startsWith('#p=')) {
    try { const p = fromHash(location.hash); history.replaceState(null, '', location.pathname); if (p) { if (own) save(BACKUP, own); return { project: p, toast: 'Bağlantıdaki tasarım açıldı.' }; } } catch { return { project: own ?? sampleProject(), toast: 'Bağlantı okunamadı. Bağlantının tamamını kopyaladığından emin ol.' }; }
  }
  return { project: own ?? sampleProject() };
}
const start = initial();
let timer: ReturnType<typeof setTimeout> | undefined;
export const useStore = create<State>((set, get) => ({
  project: start.project, past: [], future: [], selected: undefined, tab: 'dolaplar', plan: false, open: false, screen: 'tasarim', inspect: undefined, toast: start.toast, preview: undefined,
  set: (s) => set(s),
  commit: (project) => { const { project: old, past } = get(); if (project === old || JSON.stringify(project) === JSON.stringify(old)) return; set({ project, past: [...past.slice(-99), old], future: [] }); save(KEY, project); },
  edit: (f) => { const p = structuredClone(get().project); f(p); get().commit(p); },
  rename: (name) => { const project = { ...get().project, name }; set({ project }); save(KEY, project); },
  undo: () => { const { past, project, future } = get(), p = past.at(-1) && { ...past.at(-1)!, name: project.name }; if (p) { set({ project: p, past: past.slice(0, -1), future: [project, ...future] }); save(KEY, p); } },
  redo: () => { const { past, project, future } = get(), p = future[0]; if (p) { set({ project: p, past: [...past, project], future: future.slice(1) }); save(KEY, p); } },
  add: (t) => { const i = firstFree(get().project, t); if (!i) return get().say('Bu dolap için boş yer kalmadı. Bir dolabı daralt ya da odayı büyüt.'); get().edit((p) => p.items.push(i)); set({ selected: i.id }); },
  drop: () => { const { preview, project } = get(); if (!preview) return; const has = project.items.some((i) => i.id === preview.id), bad = itemProblems(project, preview); set({ preview: undefined });
    if (bad.length) return get().say(`Buraya sığmıyor: ${bad[0]}`);
    get().edit((p) => { if (has) p.items = p.items.map((i) => (i.id === preview.id ? preview : i)); else p.items.push(preview); }); set({ selected: preview.id }); },
  updateSpec: (id, f) => get().edit((p) => { p.items = p.items.map((i) => { if (i.id !== id) return i; const spec = structuredClone(i.spec), x1 = i.x + i.spec.W; f(spec); const right = p.items.some((k) => k.id !== id && k.wall === i.wall && Math.abs(k.x - x1) < 1) && !p.items.some((k) => k.id !== id && k.wall === i.wall && Math.abs(k.x + k.spec.W - i.x) < 1); return snap(p, { ...i, spec }, right ? x1 - spec.W : i.x, 5); }); }),
  moveItem: (id, x) => get().edit((p) => { p.items = p.items.map((i) => (i.id === id ? snap(p, i, x, 0) : i)); }),
  duplicate: (id) => { const p = get().project, i = p.items.find((k) => k.id === id)!, n = snap(p, { ...structuredClone(i), id: uid() }, i.x + i.spec.W, 100000); if (itemProblems(p, n).length) return get().say('Bu duvarda kopya için yer yok.'); get().edit((q) => q.items.push(n)); set({ selected: n.id }); },
  remove: (id) => { const l = labels(get().project).get(id); get().edit((p) => { p.items = p.items.filter((i) => i.id !== id); }); set({ selected: undefined, inspect: undefined }); get().say(`${l} silindi.`); },
  say: (toast) => { clearTimeout(timer); set({ toast }); timer = setTimeout(() => set({ toast: undefined }), 5000); },
}));
export const restoreBackup = () => load(BACKUP);
export const newProject = (sample: boolean) => { const s = useStore.getState(); s.commit(sample ? sampleProject() : emptyProject()); s.set({ selected: undefined }); };
