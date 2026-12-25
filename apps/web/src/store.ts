import { cev } from '@acik-dolap/dil';
import { copyTeam, evenWidths, find, finishUp, firstFree, itemProblems, labels, moveTeam, newOpening, place, resize, rowOf, sampleProject, seat, settle, turn, turnTeam, uid, wallLength, walls, withCover, type Fresh, type Item, type Project, type Side, type Vec2 } from '@acik-dolap/planner';
import { turnable, type CabinetSpec } from '@acik-dolap/engine';
import { create } from 'zustand';
import { dataKey, freshName, lastOpen, load, markOpen, newId, readJson, same, store, tidy, writeJson } from './library.ts';
import { projectHash, readRoute } from './route.ts';
import { fromHash } from './share.ts';

export type Drawer = 'oda' | 'dolap' | 'cihaz' | 'stil';
/** yeni: başlangıç sihirbazı, doldur: açık odaya otomatik yerleşim */
export type Dialog = 'yeni' | 'doldur' | 'yardim';
export type Mode = 'plan' | 'uc';
interface State {
  id: string; project: Project; past: Project[]; future: Project[]; screen: 'tasarim' | 'uretim'; inspect: string | undefined; toast: string | undefined; dialog: Dialog | undefined;
  /** Tarayıcı kaydetmeye izin vermiyor */
  unsaved: boolean;
  /** Seçilen dolap, kapı, kolon, tesisat, duvar (w:1) ya da köşe (c:2) */
  sel: string | undefined;
  /** Onunla birlikte seçilen öteki dolaplar */
  also: string[];
  /** Her tıklama seçime ekler ya da çıkarır; dokunmatikte Shift yerine */
  multi: boolean;
  /** Sürüklerken gösterilen hâl; bırakılınca projeye yazılır. bad: buraya bırakılamaz */
  live: Project | undefined; bad: string | undefined;
  /** Katalogdan tutulan nesne henüz odanın üstünde değil */
  carry: { x: number; y: number; label: string } | undefined;
  mode: Mode; drawer: Drawer | undefined; /** ayar paneli açık */ panel: boolean;
  /** Oda çiziliyor: konan köşeler */
  draw: Vec2[] | undefined;
  open: boolean; uppers: boolean; evening: boolean;
  /** sel değişince birlikte seçilenler de bırakılır */
  set: (s: Partial<State>) => void;
  /** Tıklanan nesneyi seçer; add: seçime ekler, zaten seçiliyse çıkarır */
  pick: (key: string, add?: boolean) => void;
  /** Dolapları birlikte seçer. İlki öncekilerin önüne geçer. */
  choose: (ids: string[]) => void;
  /** Seçilenlerin bitişik sıralarını da seçime katar */
  row: () => void;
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
  /** Seçilenleri birlikte kaydırır */
  nudge: (dx: number, dy: number) => void;
  even: () => void;
  replace: (i: Item | undefined, fail: string) => void;
  cover: (id: string, side: Side | 'back', on: boolean) => void;
  /** Döndür ya da yönünü çevir */
  spin: () => void;
  /** Aynı yükseklikte yan yana asılan dolapların LED çıtasını birlikte açar, kapatır */
  light: (id: string) => void;
  complete: () => void;
  duplicate: () => void; remove: () => void;
  begin: (p: Project, id?: string) => void;
  say: (t: string) => void;
}
interface Start { id: string; project: Project; screen?: 'uretim'; toast?: string; dialog?: Dialog; draw?: Vec2[] }
function initial(): Start {
  tidy(); const at = readRoute(location.hash), own = lastOpen(), fallback: Start = own ?? { id: newId(), project: sampleProject(), dialog: 'yeni' };
  if (at.kind === 'proje') { const project = load(at.id); if (project) { markOpen(at.id); return { id: at.id, project, ...(at.screen === 'uretim' ? { screen: at.screen } : {}), ...(at.draw ? { draw: [] } : {}) }; } }
  if (at.kind === 'baglanti') {
    let p: Project | undefined; try { p = fromHash(location.hash); } catch { /* aşağıda söylenir */ } if (!p) return { ...fallback, toast: cev('Bağlantı okunamadı. Bağlantının tamamını kopyaladığından emin ol.') };
    const old = same(p); if (old) { markOpen(old); return { id: old, project: load(old)!, toast: cev('Bu tasarım projelerinde zaten vardı, o açıldı.') }; }
    const id = newId(), project = { ...p, name: freshName(p.name) }; store(id, project); return { id, project, toast: cev('Bağlantıdaki tasarım ayrı bir proje olarak açıldı.') };
  }
  return fallback;
}
/** Adres çubuğu açık projeyi gösterir: yenileyince, yer imine ekleyince ya da geri tuşuyla aynı yere dönülür. Kaydedilemeyen projenin adresi yoktur. */
function address(id: string, screen: State['screen'], push = false) { const h = projectHash(id, screen); if (location.hash !== h) history[push ? 'pushState' : 'replaceState'](push ? { ic: true } : null, '', h); }
/** Seçili dolapların hepsi; ilki ayarları ve sürüklemeyi yönetir */
export const picked = (s: Pick<State, 'sel' | 'also'>): string[] => (s.sel ? [s.sel, ...s.also] : []);
/** Geri alınca artık var olmayanlar seçimden düşer */
const alive = (p: Project, s: Pick<State, 'sel' | 'also'>) => { const l = picked(s).filter((k) => find(p, k)); return { sel: l[0], also: l.slice(1) }; };
const start = initial(), VIEW = 'acik-dolap:gorunum', saved = readJson<{ mode: Mode; drawer: string; panel: boolean }>(VIEW, { mode: 'uc', drawer: innerWidth > 900 ? 'dolap' : '', panel: false });
let timer: ReturnType<typeof setTimeout> | undefined;
export const useStore = create<State>((set, get) => {
  const save = (project: Project) => { const ok = store(get().id, project); if (ok === get().unsaved) set({ unsaved: !ok }); if (ok) address(get().id, get().screen); }, item = (id: string) => get().project.items.find((k) => k.id === id)!, rest = { live: undefined, bad: undefined, carry: undefined, draw: undefined };
  const row = (i: Item) => get().project.items.filter((k) => k.wall === i.wall && Math.abs((k.off ?? 0) - (i.off ?? 0)) < 1 && (k.spec.mount === 'wall') === (i.spec.mount === 'wall')).sort((a, b) => a.x - b.x);
  return {
    id: start.id, project: start.project, past: [], future: [], screen: start.screen ?? 'tasarim', inspect: undefined, toast: start.toast, dialog: start.dialog, unsaved: !load(start.id) && !start.dialog, sel: undefined, also: [], multi: false, ...rest, draw: start.draw,
    mode: start.draw || saved.mode === 'plan' ? 'plan' : 'uc', drawer: start.draw ? undefined : (['oda', 'dolap', 'cihaz', 'stil'] as Drawer[]).find((d) => d === saved.drawer), panel: saved.panel, open: false, uppers: true, evening: false,
    set: (s) => { set('sel' in s && !('also' in s) && s.sel !== get().sel ? { ...s, also: [] } : s); if ('mode' in s || 'drawer' in s || 'panel' in s) { const { mode, drawer, panel } = get(); writeJson(VIEW, { mode, drawer: drawer ?? '', panel }); } },
    pick: (key, add) => {
      const { project: p, sel } = get(), all = picked(get()), item = (k: string | undefined) => find(p, k)?.kind === 'item'; if (!add || !item(key) || (sel && !item(sel))) return set({ sel: key, also: [] });
      if (!all.includes(key)) return set({ sel: key, also: all }); const left = all.filter((k) => k !== key); set({ sel: left[0], also: left.slice(1) });
    },
    choose: (ids) => set({ sel: ids[0], also: ids.slice(1) }),
    row: () => { const p = get().project, all = picked(get()); get().choose([...new Set([...all, ...all.flatMap((k) => rowOf(p, k))])]); },
    commit: (project) => { const { project: old, past } = get(); if (project === old || JSON.stringify(project) === JSON.stringify(old)) return; set({ project, past: [...past.slice(-99), old], future: [] }); save(project); },
    edit: (f) => { const p = structuredClone(get().project); f(p); get().commit(p); },
    apply: (p, fail) => { if (p) get().commit(p); else get().say(fail); },
    patch: (s) => { const project = { ...get().project, ...s }; set({ project }); save(project); },
    undo: () => { const { past, project, future } = get(), p = past.at(-1) && { ...past.at(-1)!, name: project.name }; if (p) { set({ toast: undefined, project: p, past: past.slice(0, -1), future: [project, ...future], ...alive(p, get()) }); save(p); } },
    redo: () => { const { past, project, future } = get(), p = future[0] && { ...future[0], name: project.name }; if (p) { set({ toast: undefined, project: p, past: [...past, project], future: future.slice(1), ...alive(p, get()) }); save(p); } },
    add: (f) => {
      const p = get().project, r = p.room, long = walls(r).sort((a, b) => wallLength(r, b) - wallLength(r, a)), on = /^w:(\d+)$/.exec(get().sel ?? ''), order = on ? [Number(on[1]), ...long] : long;
      if ('item' in f) { const i = firstFree(p, f.item); if (!i) return get().say(f.item === 'filler' ? cev('Dolguyla kapatılacak boşluk yok. Dolgu parçasını istediğin yere sürükleyebilirsin.') : cev('Bunun için boş yer kalmadı. Bir dolabı daralt ya da duvarı uzat.')); get().commit({ ...p, items: [...p.items, i] }); return get().set({ sel: i.id }); }
      if ('door' in f || 'window' in f) {
        const o = newOpening(f), busy = (w: number) => p.items.filter((i) => i.wall === w).length, list = on ? order : [...order].sort((a, b) => ('door' in f ? busy(a) - busy(b) : 0)); for (const w of list) { const q = seat(r, o, w, on && w === order[0] ? (wallLength(r, w) - o.w) / 2 : 'door' in f ? 100 : (wallLength(r, w) - o.w) / 2); if (q) { get().commit({ ...p, room: { ...r, openings: [...r.openings, q] } }); return get().set({ sel: q.id }); } } return get().say(cev('Hiçbir duvarda bu genişlikte yer yok.'));
      }
      if ('column' in f) { const [x, y] = r.pts[1]!, c = { id: uid('c'), x: Math.round(x - 300), y: Math.round(y - 300), w: 300, d: 300 }; get().commit({ ...p, room: { ...r, columns: [...r.columns, c] } }); return get().set({ sel: c.id }); }
      const u = { id: uid('t'), kind: f.utility, wall: order[0]!, x: Math.round(wallLength(r, order[0]!) / 2), z: f.utility === 'power' ? 1100 : 500 }; get().commit({ ...p, room: { ...r, utilities: [...r.utilities, u] } }); get().set({ sel: u.id });
    },
    updateSpec: (id, f) => { const p = get().project, i = item(id), spec = structuredClone(i.spec); f(spec); if (Math.abs(spec.W - i.spec.W) > 0.05) return get().setW(id, spec.W); get().commit({ ...p, items: p.items.map((k) => (k.id === id ? { ...i, spec } : k)) }); },
    // sağında komşu olan dolap sola doğru büyür; yer yoksa komşular itilir
    setW: (id, W) => { const p = get().project, i = item(id), near = row(i), right = near.some((k) => Math.abs(k.x - i.x - i.spec.W) < 1) && !near.some((k) => Math.abs(k.x + k.spec.W - i.x) < 1), q = resize(p, i, W, right ? 'right' : 'left', true), n = q.items.find((k) => k.id === id)!; get().commit(q); if (Math.abs(n.spec.W - W) > 1) get().say(cev('Buraya en çok {W} mm sığıyor.', { W: Math.round(n.spec.W) })); },
    moveItem: (id, x, off) => get().apply(place(get().project, item(id), Math.round(x * 10) / 10, off), cev('Burada yer yok.')),
    nudge: (dx, dy) => { const { project: p, sel } = get(); if (sel) get().apply(moveTeam(p, picked(get()), sel, dx, dy), cev('Burada yer yok.')); },
    even: () => { const q = evenWidths(get().project, picked(get())); if (typeof q === 'string') get().say(q); else { get().commit(q); get().say(cev('Genişlikler eşitlendi; sıranın uçları yerinde.')); } },
    replace: (i, fail) => { const p = get().project; get().apply(i && { ...p, items: p.items.map((k) => (k.id === i.id ? i : k)) }, fail); },
    cover: (id, side, on) => { const p = get().project; get().replace(withCover(p, item(id), side, on), cev('Panel için yer yok. Yanındaki dolabı 18 mm kaydır ya da daralt.')); },
    spin: () => {
      const { project: p, sel } = get(), q = find(p, sel); if (!q) return;
      if (q.kind === 'opening') return get().edit((k) => { const o = k.room.openings.find((v) => v.id === q.v.id)!; if (o.kind === 'door') o.hinge = o.hinge === 'right' ? 'left' : 'right'; });
      if (q.kind !== 'item') return; const i = q.v, all = picked(get());
      if (all.length > 1) {
        if (i.off !== undefined) return get().apply(turnTeam(p, all, i.id, 90), cev('Döndürünce sığmıyor. Önce biraz açığa çek.')); const to = i.spec.zones.find(turnable)?.hinge === 'right' ? 'left' : 'right';
        return get().edit((k) => { for (const v of k.items) if (all.includes(v.id) && !v.spec.blind) for (const z of v.spec.zones) if (turnable(z)) z.hinge = to; });
      }
      if (i.off !== undefined) { const n = turn(p.room, i, 90); return itemProblems(p, n).length ? get().say(cev('Döndürünce sığmıyor. Önce biraz açığa çek.')) : get().replace(n, ''); }
      if (i.spec.zones.some(turnable) && !i.spec.blind) get().updateSpec(i.id, (s) => { for (const z of s.zones) if (turnable(z)) z.hinge = z.hinge === 'right' ? 'left' : 'right'; });
    },
    light: (id) => {
      const p = get().project, i = item(id), all = row(i).filter((k) => Math.abs(k.z - i.z) < 1 && k.spec.space !== 'hood'), at = all.findIndex((k) => k.id === id); let a = at, b = at; while (a > 0 && all[a]!.x - all[a - 1]!.x - all[a - 1]!.spec.W < 80) a--; while (b < all.length - 1 && all[b + 1]!.x - all[b]!.x - all[b]!.spec.W < 80) b++;
      const ids = new Set(all.slice(a, b + 1).filter((k) => !k.spec.space).map((k) => k.id)), on = !i.spec.light; get().commit({ ...p, items: p.items.map((k) => (ids.has(k.id) ? { ...k, spec: { ...k.spec, light: on } } : k)) }); if (on) get().say(ids.size > 1 ? cev('Yan yana {n} dolabın altına LED çıtası eklendi.', { n: ids.size }) : cev('Dolabın altına LED çıtası eklendi.'));
    },
    complete: () => { const p = get().project, q = finishUp(p), n = q.items.length - p.items.length, c = q.items.filter((i) => JSON.stringify(i.spec.covers) !== JSON.stringify(p.items.find((k) => k.id === i.id)?.spec.covers) && i.spec.covers).length; get().commit(q); get().say(n || c ? cev('{a} eklendi.', { a: [n && cev('{n} dolgu parçası', { n }), c && cev('{n} dolaba görünen panel', { n: c })].filter(Boolean).join(cev(' ve ')) }) : cev('Tamamlanacak yer bulunamadı. Yer açmak için dolapları biraz kaydır.')); },
    duplicate: () => {
      const { project: p, sel } = get(), q = find(p, sel), all = picked(get()); if (!q) return;
      if (q.kind === 'item' && all.length > 1) { const c = copyTeam(p, all, q.v.id); if (!c) return get().say(cev('Kopya için yeterli yer yok.')); get().commit(c.p); get().choose(c.ids); if (c.ids.length < all.length) get().say(cev('Yalnız aynı duvardaki {n} dolap kopyalandı.', { n: c.ids.length })); return; }
      if (q.kind === 'item') { const s = settle(p, { ...structuredClone(q.v), id: uid() }, q.v.x + q.v.spec.W, { reach: 400 }), n = s.p.items.at(-1)!; if (s.bad) return get().say(cev('Yanında kopya için yer yok.')); get().commit(s.p); return get().set({ sel: n.id }); }
      if (q.kind === 'opening') { const o = seat(p.room, { ...q.v, id: uid(q.v.kind === 'door' ? 'k' : 'p') }, q.v.wall, q.v.x + q.v.w + 100); if (!o) return get().say(cev('Bu duvarda kopya için yer yok.')); get().edit((k) => k.room.openings.push(o)); return get().set({ sel: o.id }); }
      if (q.kind === 'column') { const c = { ...q.v, id: uid('c'), x: q.v.x - q.v.w - 300 }; get().edit((k) => k.room.columns.push(c)); get().set({ sel: c.id }); }
    },
    remove: () => {
      const { project: p, sel } = get(), q = find(p, sel); if (!q || q.kind === 'wall' || q.kind === 'corner') return; const all = picked(get()), id = q.v.id, not = <T extends { id: string }>(a: T[]) => a.filter((k) => !all.includes(k.id)), name = all.length > 1 ? cev('{n} dolap', { n: all.length }) : q.kind === 'item' ? labels(p).get(id) : q.kind === 'opening' ? (q.v.kind === 'door' ? cev('Kapı') : cev('Pencere')) : q.kind === 'column' ? cev('Kolon') : cev('Tesisat noktası');
      get().commit({ ...p, items: not(p.items), room: { ...p.room, openings: not(p.room.openings), columns: not(p.room.columns), utilities: not(p.room.utilities) } }); set({ sel: undefined, also: [], multi: false, inspect: undefined }); get().say(cev('{name} silindi. Geri al düğmesiyle dönebilirsin.', { name }));
    },
    begin: (p, old) => {
      const id = old ?? newId(), project = old ? p : { ...p, name: freshName(p.name) }; set({ id, project, past: [], future: [], sel: undefined, also: [], multi: false, inspect: undefined, ...rest, screen: 'tasarim', dialog: undefined });
      if (old) { markOpen(old); address(old, 'tasarim'); } else save(project);
    },
    say: (toast) => { clearTimeout(timer); set({ toast }); timer = setTimeout(() => set({ toast: undefined }), 5500); },
  };
});
/** Ekranda görünen hâl: sürüklerken geçici proje */
export const useShown = () => useStore((s) => s.live ?? s.project);
// aynı proje iki sekmede açıksa son yazılan her ikisinde de görünür; biri ötekinin üstüne eski hâlini yazmaz
addEventListener('storage', (e) => { const s = useStore.getState(); if (e.key !== dataKey(s.id) || !e.newValue) return; const p = load(s.id); if (p) s.set({ project: p, past: [...s.past, s.project], future: [], sel: undefined, live: undefined }); });
if (load(start.id)) address(start.id, start.screen ?? 'tasarim');
// Üretim ekranı geçmişe yazılır: tarayıcının geri tuşu siteden çıkmaz, tasarıma döner
useStore.subscribe((s, old) => { if (s.screen === old.screen || s.id !== old.id || !load(s.id)) return; if (s.screen === 'tasarim' && (history.state as { ic?: boolean } | null)?.ic && readRoute(location.hash).kind === 'proje') history.back(); else address(s.id, s.screen, s.screen === 'uretim'); });
addEventListener('popstate', () => { const at = readRoute(location.hash), s = useStore.getState(); if (at.kind !== 'proje') return; if (at.id !== s.id) { const p = load(at.id); if (!p) return; s.begin(p, at.id); address(at.id, at.screen); } if (at.screen !== useStore.getState().screen) useStore.setState({ screen: at.screen, sel: undefined, also: [] }); });
// kaydedilemeyen tasarım sekmeyle birlikte kaybolur; tarayıcı çıkmadan sorar
addEventListener('beforeunload', (e) => { if (useStore.getState().unsaved) e.preventDefault(); });
