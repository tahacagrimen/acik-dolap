import { emptyProject, find, finishUp, firstFree, itemProblems, labels, newOpening, place, resize, sampleProject, seat, settle, turn, uid, wallLength, walls, withCover, type Fresh, type Item, type Project, type Side, type Vec2 } from '@acik-dolap/planner';
import type { CabinetSpec } from '@acik-dolap/engine';
import { create } from 'zustand';
import { dataKey, discard, entries, lastOpen, load, newId, readJson, store, writeJson } from './library.ts';
import { fromHash } from './share.ts';

export type Drawer = 'oda' | 'dolap' | 'cihaz' | 'stil';
/** yeni: başlangıç sihirbazı, doldur: açık odaya otomatik yerleşim */
export type Dialog = 'yeni' | 'doldur' | 'projeler' | 'yardim';
export type Mode = 'plan' | 'uc';
interface State {
  id: string; project: Project; past: Project[]; future: Project[]; screen: 'tasarim' | 'uretim'; inspect: string | undefined; toast: string | undefined; dialog: Dialog | undefined;
  /** Tarayıcı kaydetmeye izin vermiyor */
  unsaved: boolean;
  /** Seçilen dolap, kapı, kolon, tesisat, duvar (w:1) ya da köşe (c:2) */
  sel: string | undefined;
  /** Sürüklerken gösterilen hâl; bırakılınca projeye yazılır. bad: buraya bırakılamaz */
  live: Project | undefined; bad: string | undefined;
  /** Katalogdan tutulan nesne henüz odanın üstünde değil */
  carry: { x: number; y: number; label: string } | undefined;
  mode: Mode; drawer: Drawer | undefined; /** ayar paneli açık */ panel: boolean;
  /** Oda çiziliyor: konan köşeler */
  draw: Vec2[] | undefined;
  open: boolean; uppers: boolean; evening: boolean;
  set: (s: Partial<State>) => void;
  commit: (p: Project) => void;
  edit: (f: (p: Project) => void) => void;
  /** Sonuç yoksa nedenini söyler */
  apply: (p: Project | undefined, fail: string) => void;
  /** Proje adı ve fiyat geri alma geçmişine girmez: her harf bir adım olurdu. */
  patch: (s: Partial<Pick<Project, 'name' | 'prices'>>) => void;
  undo: () => void; redo: () => void;
  add: (f: Fresh) => void;
  updateSpec: (id: string, f: (s: CabinetSpec) => void) => void;
  setW: (id: string, W: number) => void;
  moveItem: (id: string, x: number, off?: number) => void;
  replace: (i: Item | undefined, fail: string) => void;
  cover: (id: string, side: Side | 'back', on: boolean) => void;
  /** Döndür ya da yönünü çevir */
  spin: () => void;
  /** Aynı yükseklikte yan yana asılan dolapların LED çıtasını birlikte açar, kapatır */
  light: (id: string) => void;
  complete: () => void;
  duplicate: () => void; remove: () => void;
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
const start = initial(), VIEW = 'acik-dolap:gorunum', saved = readJson<{ mode: Mode; drawer: string; panel: boolean }>(VIEW, { mode: 'uc', drawer: innerWidth > 900 ? 'dolap' : '', panel: false });
let timer: ReturnType<typeof setTimeout> | undefined;
export const useStore = create<State>((set, get) => {
  const save = (project: Project) => { const ok = store(get().id, project); if (ok === get().unsaved) set({ unsaved: !ok }); }, item = (id: string) => get().project.items.find((k) => k.id === id)!, rest = { live: undefined, bad: undefined, carry: undefined, draw: undefined };
  const row = (i: Item) => get().project.items.filter((k) => k.wall === i.wall && Math.abs((k.off ?? 0) - (i.off ?? 0)) < 1 && (k.spec.mount === 'wall') === (i.spec.mount === 'wall')).sort((a, b) => a.x - b.x);
  return {
    id: start.id, project: start.project, past: [], future: [], screen: 'tasarim', inspect: undefined, toast: start.toast, dialog: start.dialog, unsaved: false, sel: undefined, ...rest,
    mode: saved.mode === 'plan' ? 'plan' : 'uc', drawer: (['oda', 'dolap', 'cihaz', 'stil'] as Drawer[]).find((d) => d === saved.drawer), panel: saved.panel, open: false, uppers: true, evening: false,
    set: (s) => { set(s); if ('mode' in s || 'drawer' in s || 'panel' in s) { const { mode, drawer, panel } = get(); writeJson(VIEW, { mode, drawer: drawer ?? '', panel }); } },
    commit: (project) => { const { project: old, past } = get(); if (project === old || JSON.stringify(project) === JSON.stringify(old)) return; set({ project, past: [...past.slice(-99), old], future: [] }); save(project); },
    edit: (f) => { const p = structuredClone(get().project); f(p); get().commit(p); },
    apply: (p, fail) => { if (p) get().commit(p); else get().say(fail); },
    patch: (s) => { const project = { ...get().project, ...s }; set({ project }); save(project); },
    undo: () => { const { past, project, future } = get(), p = past.at(-1) && { ...past.at(-1)!, name: project.name }; if (p) { set({ toast: undefined, project: p, past: past.slice(0, -1), future: [project, ...future], ...(find(p, get().sel) ? {} : { sel: undefined }) }); save(p); } },
    redo: () => { const { past, project, future } = get(), p = future[0] && { ...future[0], name: project.name }; if (p) { set({ toast: undefined, project: p, past: [...past, project], future: future.slice(1), ...(find(p, get().sel) ? {} : { sel: undefined }) }); save(p); } },
    add: (f) => {
      const p = get().project, r = p.room, long = walls(r).sort((a, b) => wallLength(r, b) - wallLength(r, a)), on = /^w:(\d+)$/.exec(get().sel ?? ''), order = on ? [Number(on[1]), ...long] : long;
      if ('item' in f) { const i = firstFree(p, f.item); if (!i) return get().say(f.item === 'filler' ? 'Dolguyla kapatılacak boşluk yok. Dolgu parçasını istediğin yere sürükleyebilirsin.' : 'Bunun için boş yer kalmadı. Bir dolabı daralt ya da duvarı uzat.'); get().commit({ ...p, items: [...p.items, i] }); return set({ sel: i.id }); }
      if ('door' in f || 'window' in f) {
        const o = newOpening(f), busy = (w: number) => p.items.filter((i) => i.wall === w).length, list = on ? order : [...order].sort((a, b) => ('door' in f ? busy(a) - busy(b) : 0)); for (const w of list) { const q = seat(r, o, w, on && w === order[0] ? (wallLength(r, w) - o.w) / 2 : 'door' in f ? 100 : (wallLength(r, w) - o.w) / 2); if (q) { get().commit({ ...p, room: { ...r, openings: [...r.openings, q] } }); return set({ sel: q.id }); } } return get().say('Hiçbir duvarda bu genişlikte yer yok.');
      }
      if ('column' in f) { const [x, y] = r.pts[1]!, c = { id: uid('c'), x: Math.round(x - 300), y: Math.round(y - 300), w: 300, d: 300 }; get().commit({ ...p, room: { ...r, columns: [...r.columns, c] } }); return set({ sel: c.id }); }
      const u = { id: uid('t'), kind: f.utility, wall: order[0]!, x: Math.round(wallLength(r, order[0]!) / 2), z: f.utility === 'power' ? 1100 : 500 }; get().commit({ ...p, room: { ...r, utilities: [...r.utilities, u] } }); set({ sel: u.id });
    },
    updateSpec: (id, f) => { const p = get().project, i = item(id), spec = structuredClone(i.spec); f(spec); if (Math.abs(spec.W - i.spec.W) > 0.05) return get().setW(id, spec.W); get().commit({ ...p, items: p.items.map((k) => (k.id === id ? { ...i, spec } : k)) }); },
    // sağında komşu olan dolap sola doğru büyür; yer yoksa komşular itilir
    setW: (id, W) => { const p = get().project, i = item(id), near = row(i), right = near.some((k) => Math.abs(k.x - i.x - i.spec.W) < 1) && !near.some((k) => Math.abs(k.x + k.spec.W - i.x) < 1), q = resize(p, i, W, right ? 'right' : 'left', true), n = q.items.find((k) => k.id === id)!; get().commit(q); if (Math.abs(n.spec.W - W) > 1) get().say(`Buraya en çok ${Math.round(n.spec.W)} mm sığıyor.`); },
    moveItem: (id, x, off) => get().apply(place(get().project, item(id), Math.round(x * 10) / 10, off), 'Burada yer yok.'),
    replace: (i, fail) => { const p = get().project; get().apply(i && { ...p, items: p.items.map((k) => (k.id === i.id ? i : k)) }, fail); },
    cover: (id, side, on) => { const p = get().project; get().replace(withCover(p, item(id), side, on), 'Panel için yer yok. Yanındaki dolabı 18 mm kaydır ya da daralt.'); },
    spin: () => {
      const { project: p, sel } = get(), q = find(p, sel); if (!q) return;
      if (q.kind === 'opening') return get().edit((k) => { const o = k.room.openings.find((v) => v.id === q.v.id)!; if (o.kind === 'door') o.hinge = o.hinge === 'right' ? 'left' : 'right'; });
      if (q.kind !== 'item') return; const i = q.v;
      if (i.off !== undefined) { const n = turn(p.room, i, 90); return itemProblems(p, n).length ? get().say('Döndürünce sığmıyor. Önce biraz açığa çek.') : get().replace(n, ''); }
      if (i.spec.zones.some((z) => z.kind === 'door' && (z.doors ?? 1) === 1) && !i.spec.blind) get().updateSpec(i.id, (s) => { for (const z of s.zones) if (z.kind === 'door') z.hinge = z.hinge === 'right' ? 'left' : 'right'; });
    },
    light: (id) => {
      const p = get().project, i = item(id), all = row(i).filter((k) => Math.abs(k.z - i.z) < 1 && k.spec.space !== 'hood'), at = all.findIndex((k) => k.id === id); let a = at, b = at; while (a > 0 && all[a]!.x - all[a - 1]!.x - all[a - 1]!.spec.W < 80) a--; while (b < all.length - 1 && all[b + 1]!.x - all[b]!.x - all[b]!.spec.W < 80) b++;
      const ids = new Set(all.slice(a, b + 1).filter((k) => !k.spec.space).map((k) => k.id)), on = !i.spec.light; get().commit({ ...p, items: p.items.map((k) => (ids.has(k.id) ? { ...k, spec: { ...k.spec, light: on } } : k)) }); if (on) get().say(`${ids.size > 1 ? `Yan yana ${ids.size} dolabın` : 'Dolabın'} altına LED çıtası eklendi.`);
    },
    complete: () => { const p = get().project, q = finishUp(p), n = q.items.length - p.items.length, c = q.items.filter((i) => JSON.stringify(i.spec.covers) !== JSON.stringify(p.items.find((k) => k.id === i.id)?.spec.covers) && i.spec.covers).length; get().commit(q); get().say(n || c ? `${[n && `${n} dolgu parçası`, c && `${c} dolaba görünen panel`].filter(Boolean).join(' ve ')} eklendi.` : 'Tamamlanacak yer bulunamadı. Yer açmak için dolapları biraz kaydır.'); },
    duplicate: () => {
      const { project: p, sel } = get(), q = find(p, sel); if (!q) return;
      if (q.kind === 'item') { const s = settle(p, { ...structuredClone(q.v), id: uid() }, q.v.x + q.v.spec.W, { reach: 400 }), n = s.p.items.at(-1)!; if (s.bad) return get().say('Yanında kopya için yer yok.'); get().commit(s.p); return set({ sel: n.id }); }
      if (q.kind === 'opening') { const o = seat(p.room, { ...q.v, id: uid(q.v.kind === 'door' ? 'k' : 'p') }, q.v.wall, q.v.x + q.v.w + 100); if (!o) return get().say('Bu duvarda kopya için yer yok.'); get().edit((k) => k.room.openings.push(o)); return set({ sel: o.id }); }
      if (q.kind === 'column') { const c = { ...q.v, id: uid('c'), x: q.v.x - q.v.w - 300 }; get().edit((k) => k.room.columns.push(c)); set({ sel: c.id }); }
    },
    remove: () => {
      const { project: p, sel } = get(), q = find(p, sel); if (!q || q.kind === 'wall' || q.kind === 'corner') return; const id = q.v.id, not = <T extends { id: string }>(a: T[]) => a.filter((k) => k.id !== id), name = q.kind === 'item' ? labels(p).get(id) : q.kind === 'opening' ? (q.v.kind === 'door' ? 'Kapı' : 'Pencere') : q.kind === 'column' ? 'Kolon' : 'Tesisat noktası';
      get().commit({ ...p, items: not(p.items), room: { ...p.room, openings: not(p.room.openings), columns: not(p.room.columns), utilities: not(p.room.utilities) } }); set({ sel: undefined, inspect: undefined }); get().say(`${name} silindi. Geri al düğmesiyle dönebilirsin.`);
    },
    begin: (p, old) => {
      // yeni projeye listedekilerle karışmayan bir ad
      const id = old ?? newId(), names = new Set(entries().map((e) => e.name)), base = p.name.replace(/ \d+$/, ''); let name = p.name; for (let n = 2; !old && names.has(name); n++) name = `${base} ${n}`;
      const project = { ...p, name }; set({ id, project, past: [], future: [], sel: undefined, inspect: undefined, ...rest, screen: 'tasarim', dialog: undefined }); save(project);
    },
    removeProject: (id) => { discard(id); if (id !== get().id) return; const next = entries()[0], p = next && load(next.id); if (p) { get().begin(p, next.id); set({ dialog: 'projeler' }); } else { get().begin(emptyProject()); set({ dialog: 'yeni' }); } },
    say: (toast) => { clearTimeout(timer); set({ toast }); timer = setTimeout(() => set({ toast: undefined }), 5500); },
  };
});
/** Ekranda görünen hâl: sürüklerken geçici proje */
export const useShown = () => useStore((s) => s.live ?? s.project);
// aynı proje iki sekmede açıksa son yazılan her ikisinde de görünür; biri ötekinin üstüne eski hâlini yazmaz
addEventListener('storage', (e) => { const s = useStore.getState(); if (e.key !== dataKey(s.id) || !e.newValue) return; const p = load(s.id); if (p) s.set({ project: p, past: [...s.past, s.project], future: [], sel: undefined, live: undefined }); });
