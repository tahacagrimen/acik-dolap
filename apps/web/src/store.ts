import { emptyProject, finishUp, firstFree, itemProblems, labels, sampleProject, snap, uid, withCover, type Item, type Project, type Side } from '@acik-dolap/planner';
import type { CabinetSpec, ModuleType } from '@acik-dolap/engine';
import { create } from 'zustand';
import { dataKey, discard, entries, lastOpen, load, newId, store } from './library.ts';
import { fromHash } from './share.ts';

export type Tab = 'oda' | 'dolaplar' | 'gorunum';
/** yeni: başlangıç sihirbazı, doldur: açık odaya otomatik yerleşim */
export type Dialog = 'yeni' | 'doldur' | 'projeler' | 'yardim';
interface State {
  id: string; project: Project; past: Project[]; future: Project[]; selected: string | undefined; tab: Tab; plan: boolean; open: boolean; screen: 'tasarim' | 'uretim'; inspect: string | undefined; toast: string | undefined; dialog: Dialog | undefined;
  /** Tarayıcı kaydetmeye izin vermiyor */
  unsaved: boolean;
  /** Sürüklenirken gösterilen dolap; bırakılınca projeye yazılır */
  preview: Item | undefined;
  set: (s: Partial<State>) => void;
  commit: (p: Project) => void;
  edit: (f: (p: Project) => void) => void;
  /** Proje adı ve fiyat geri alma geçmişine girmez: her harf bir adım olurdu. */
  patch: (s: Partial<Pick<Project, 'name' | 'prices'>>) => void;
  undo: () => void; redo: () => void;
  add: (t: ModuleType) => void;
  drop: () => void;
  replace: (i: Item | undefined, fail: string) => void;
  updateSpec: (id: string, f: (s: CabinetSpec) => void) => void;
  moveItem: (id: string, x: number, off?: number) => void;
  cover: (id: string, side: Side | 'back', on: boolean) => void;
  complete: () => void;
  duplicate: (id: string) => void; remove: (id: string) => void;
  begin: (p: Project, id?: string) => void;
  removeProject: (id: string) => void;
  say: (t: string) => void;
}
function initial(): { id: string; project: Project; toast?: string; dialog?: Dialog } {
  const own = lastOpen(), fallback = own ?? { id: newId(), project: sampleProject() }, first: { dialog?: Dialog } = own ? {} : { dialog: 'yeni' };
  if (location.hash.startsWith('#p=')) {
    const bad = { ...fallback, ...first, toast: 'Bağlantı okunamadı. Bağlantının tamamını kopyaladığından emin ol.' };
    try { const p = fromHash(location.hash); history.replaceState(null, '', location.pathname); if (!p) return bad; const id = newId(); store(id, p); return { id, project: p, toast: 'Bağlantıdaki tasarım ayrı bir proje olarak açıldı.' }; } catch { return bad; }
  }
  return { ...fallback, ...first };
}
const start = initial();
let timer: ReturnType<typeof setTimeout> | undefined;
export const useStore = create<State>((set, get) => {
  const save = (project: Project) => { const ok = store(get().id, project); if (ok === get().unsaved) set({ unsaved: !ok }); };
  return {
    id: start.id, project: start.project, past: [], future: [], selected: undefined, tab: 'dolaplar', plan: false, open: false, screen: 'tasarim', inspect: undefined, toast: start.toast, dialog: start.dialog, unsaved: false, preview: undefined,
    set: (s) => set(s),
    commit: (project) => { const { project: old, past } = get(); if (project === old || JSON.stringify(project) === JSON.stringify(old)) return; set({ project, past: [...past.slice(-99), old], future: [] }); save(project); },
    edit: (f) => { const p = structuredClone(get().project); f(p); get().commit(p); },
    patch: (s) => { const project = { ...get().project, ...s }; set({ project }); save(project); },
    undo: () => { const { past, project, future } = get(), p = past.at(-1) && { ...past.at(-1)!, name: project.name }; if (p) { set({ project: p, past: past.slice(0, -1), future: [project, ...future] }); save(p); } },
    redo: () => { const { past, project, future } = get(), p = future[0] && { ...future[0], name: project.name }; if (p) { set({ project: p, past: [...past, project], future: future.slice(1) }); save(p); } },
    add: (t) => { const i = firstFree(get().project, t); if (!i) return get().say(t === 'filler' ? 'Dolguyla kapatılacak boşluk yok. Dolgu parçasını istediğin yere sürükleyebilirsin.' : 'Bunun için boş yer kalmadı. Bir dolabı daralt ya da odayı büyüt.'); get().edit((p) => p.items.push(i)); set({ selected: i.id }); },
    drop: () => {
      const { preview, project } = get(); if (!preview) return; const has = project.items.some((i) => i.id === preview.id), bad = itemProblems(project, preview); set({ preview: undefined });
      if (bad.length) return get().say(`Buraya sığmıyor: ${bad[0]}`);
      get().edit((p) => { if (has) p.items = p.items.map((i) => (i.id === preview.id ? preview : i)); else p.items.push(preview); }); set({ selected: preview.id });
    },
    replace: (i, fail) => { if (!i) return get().say(fail); get().edit((p) => { p.items = p.items.map((k) => (k.id === i.id ? i : k)); }); },
    // sağında komşu olan dolap sola doğru büyür, küçülür
    updateSpec: (id, f) => get().edit((p) => { p.items = p.items.map((i) => { if (i.id !== id) return i; const spec = structuredClone(i.spec), x1 = i.x + i.spec.W, row = p.items.filter((k) => k.id !== id && k.wall === i.wall && (k.off ?? -1) === (i.off ?? -1) && (k.spec.mount === 'wall') === (i.spec.mount === 'wall')); f(spec); const right = row.some((k) => Math.abs(k.x - x1) < 1) && !row.some((k) => Math.abs(k.x + k.spec.W - i.x) < 1); return snap(p, { ...i, spec }, right ? x1 - spec.W : i.x, 5); }); }),
    moveItem: (id, x, off) => get().edit((p) => { p.items = p.items.map((i) => (i.id === id ? snap(p, i, x, 0, off) : i)); }),
    cover: (id, side, on) => { const p = get().project, i = p.items.find((k) => k.id === id)!; get().replace(withCover(p, i, side, on), 'Panel için yer yok. Yanındaki dolabı 18 mm kaydır ya da daralt.'); },
    complete: () => { const p = get().project, q = finishUp(p), n = q.items.length - p.items.length, c = q.items.filter((i) => JSON.stringify(i.spec.covers) !== JSON.stringify(p.items.find((k) => k.id === i.id)?.spec.covers) && i.spec.covers).length; get().commit(q); get().say(n || c ? `${[n && `${n} dolgu parçası`, c && `${c} dolaba görünen panel`].filter(Boolean).join(' ve ')} eklendi.` : 'Tamamlanacak yer bulunamadı. Yer açmak için dolapları biraz kaydır.'); },
    duplicate: (id) => { const p = get().project, i = p.items.find((k) => k.id === id)!, n = snap(p, { ...structuredClone(i), id: uid() }, i.x + i.spec.W, 100000); if (itemProblems(p, n).length) return get().say('Yanında kopya için yer yok.'); get().edit((q) => q.items.push(n)); set({ selected: n.id }); },
    remove: (id) => { const l = labels(get().project).get(id); get().edit((p) => { p.items = p.items.filter((i) => i.id !== id); }); set({ selected: undefined, inspect: undefined }); get().say(`${l} silindi. Geri al düğmesiyle dönebilirsin.`); },
    begin: (p, old) => {
      // yeni projeye listedekilerle karışmayan bir ad
      const id = old ?? newId(), names = new Set(entries().map((e) => e.name)), base = p.name.replace(/ \d+$/, ''); let name = p.name; for (let n = 2; !old && names.has(name); n++) name = `${base} ${n}`;
      const project = { ...p, name }; set({ id, project, past: [], future: [], selected: undefined, inspect: undefined, preview: undefined, screen: 'tasarim', dialog: undefined }); save(project);
    },
    removeProject: (id) => { discard(id); if (id !== get().id) return; const next = entries()[0], p = next && load(next.id); if (p) { get().begin(p, next.id); set({ dialog: 'projeler' }); } else { get().begin(emptyProject()); set({ dialog: 'yeni' }); } },
    say: (toast) => { clearTimeout(timer); set({ toast }); timer = setTimeout(() => set({ toast: undefined }), 5500); },
  };
});
// aynı proje iki sekmede açıksa son yazılan her ikisinde de görünür; biri ötekinin üstüne eski hâlini yazmaz
addEventListener('storage', (e) => { const s = useStore.getState(); if (e.key !== dataKey(s.id) || !e.newValue) return; const p = load(s.id); if (p) s.set({ project: p, past: [...s.past, s.project], future: [], selected: undefined, preview: undefined }); });
