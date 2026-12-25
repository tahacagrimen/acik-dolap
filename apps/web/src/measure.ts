import { cev } from '@acik-dolap/dil';
import { FRONT_DEPTH, at, clearance, find, gapsAround, itemBlock, line, setWallLength, spanOf, team, wallLength, walls, type Project, type Vec2, type Vec3, type Wall } from '@acik-dolap/planner';
import { useStore, type Mode } from './store.ts';
/** Seçime göre gösterilen ölçüler. a–b ölçü çizgisi, at yazının yeri. set varsa yazıya tıklayıp yeni değer girilir. */
export interface Measure { k: string; a?: Vec3; b?: Vec3; at: Vec3; v: number; name: string; kind: 'bosluk' | 'en' | 'duvar' | 'sade'; kay?: [number, number]; set?: (v: number) => void }
const st = () => useStore.getState(), up = ([x, y]: Vec2, z: number): Vec3 => [x, y, z];
export function measures(p: Project, sel: string | undefined, mode: Mode, busy: boolean, also: readonly string[] = []): Measure[] {
  const r = p.room, q = find(p, sel), o: Measure[] = [], flat = mode === 'plan', P = (w: Wall, x: number, y: number, z: number): Vec3 => up(at(r, w, x, y), z), out = (w: Wall, px: number): [number, number] => { const { n } = line(r, w); return [-n[0] * px * 1.7, n[1] * px]; };
  const gap = (k: string, name: string, w: Wall, a: Vec2, b: Vec2, z: number, set?: (v: number) => void) => { const v = Math.hypot(b[0] - a[0], b[1] - a[1]); if (v < 4 || v > 30_000) return; const m: Vec2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; o.push({ k, name, kind: 'bosluk', a: P(w, a[0], a[1], z), b: P(w, b[0], b[1], z), at: P(w, m[0], m[1], z), v, ...(set && !busy ? { set } : {}) }); };
  if (q?.kind === 'item' && also.length) {
    // birlikte seçilen sıranın iki yanındaki boşluk ve toplam eni
    const s = spanOf(p, team(p, [q.v.id, ...also], q.v.id)); if (!s) return o; const y = flat ? s.off + s.D * 0.55 : s.off + s.D, z = flat ? 0 : (s.z0 + s.z1) / 2, W = s.x1 - s.x0;
    gap('sol', cev('Soldaki boşluk'), s.wall, [s.x0 - s.left, y], [s.x0, y], z, (v) => st().nudge(v - s.left, 0)); gap('sag', cev('Sağdaki boşluk'), s.wall, [s.x1, y], [s.x1 + s.right, y], z, (v) => st().nudge(s.right - v, 0));
    o.push({ k: 'en', name: cev('Toplam genişlik'), kind: 'en', at: P(s.wall, s.x0 + W / 2, flat ? s.off + s.D + FRONT_DEPTH : s.off + s.D, flat ? 0 : s.z1 - 60), v: W, ...(flat ? { kay: out(s.wall, -15) } : {}) });
  } else if (q?.kind === 'item') {
    const i = q.v, s = i.spec, w = i.wall, y0 = i.off ?? 0, y = y0 + s.D, g = gapsAround(p, i), z = flat ? 0 : i.z + s.H / 2, mv = (x: number, off?: number) => st().moveItem(i.id, x, off), free = i.off !== undefined, yl = flat ? y0 + s.D * 0.55 : y;
    gap('sol', cev('Soldaki boşluk'), w, [i.x - g.left, yl], [i.x, yl], z, (v) => mv(i.x - g.left + v)); gap('sag', cev('Sağdaki boşluk'), w, [i.x + s.W, yl], [i.x + s.W + g.right, yl], z, (v) => mv(i.x + g.right - v));
    if (s.mount !== 'wall' && (flat || free)) { const f = clearance({ ...p, items: p.items.filter((k) => k.spec.mount !== 'wall') }, w, 1, 1, y + FRONT_DEPTH, i.x + 5, i.x + s.W - 5, 0, r.h, i.id); gap('on', cev('Önündeki boşluk'), w, [i.x + s.W / 2, y + FRONT_DEPTH], [i.x + s.W / 2, y + FRONT_DEPTH + f], 0, free ? (v) => mv(i.x, y0 + f - v) : undefined); }
    if (free) gap('arka', cev('Arkasındaki boşluk'), w, [i.x + s.W / 2, y0 - g.back], [i.x + s.W / 2, y0], 0, (v) => mv(i.x, y0 - g.back + v));
    o.push({ k: 'en', name: cev('Genişlik'), kind: 'en', at: P(w, i.x + s.W / 2, flat ? y + FRONT_DEPTH : y, flat ? 0 : i.z + s.H - Math.min(60, s.H / 2)), v: s.W, ...(flat ? { kay: out(w, -15) } : {}), ...(busy ? {} : { set: (v: number) => st().setW(i.id, v) }) });
    if (!flat && s.mount === 'wall') { const c = i.x + s.W / 2, low = Math.max(0, ...p.items.filter((k) => k.id !== i.id && k.wall === w && k.x < c && k.x + k.spec.W > c && k.z < i.z).map((k) => itemBlock(p, k).z1)); o.push({ k: 'alt', name: low ? cev('Tezgâha uzaklık') : cev('Yerden yükseklik'), kind: 'bosluk', a: P(w, c, y, low), b: P(w, c, y, i.z), at: P(w, c, y, (low + i.z) / 2), v: i.z - low, ...(busy ? {} : { set: (v: number) => st().edit((n) => { n.items.find((k) => k.id === i.id)!.z = Math.max(0, Math.min(r.h - s.H, low + v)); }) }) }); }
  } else if (q?.kind === 'opening') {
    const v = q.v, w = v.wall, near = r.openings.filter((k) => k.id !== v.id && k.wall === w && k.sill < v.sill + v.h && k.sill + k.h > v.sill), L = wallLength(r, w), x0 = Math.max(0, ...near.filter((k) => k.x < v.x).map((k) => k.x + k.w)), x1 = Math.min(L, ...near.filter((k) => k.x > v.x).map((k) => k.x)), y = flat ? 130 : 5, z = flat ? 0 : v.sill + v.h / 2, put = (f: (k: typeof v) => void) => st().edit((n) => f(n.room.openings.find((k) => k.id === v.id)!)), lim = (x: number) => Math.max(x0, Math.min(x1 - v.w, x));
    gap('sol', cev('Sola uzaklık'), w, [x0, y], [v.x, y], z, (n) => put((k) => { k.x = lim(x0 + n); })); gap('sag', cev('Sağa uzaklık'), w, [v.x + v.w, y], [x1, y], z, (n) => put((k) => { k.x = lim(x1 - n - v.w); }));
    o.push({ k: 'en', name: cev('Genişlik'), kind: 'en', at: P(w, v.x + v.w / 2, 0, flat ? 0 : v.sill + v.h - 80), v: v.w, ...(flat ? { kay: out(w, -26) } : {}), ...(busy ? {} : { set: (n: number) => put((k) => { k.w = Math.max(300, Math.min(x1 - x0, n)); k.x = Math.max(x0, Math.min(x1 - k.w, k.x)); }) }) });
    if (!flat && v.sill > 0) o.push({ k: 'alt', name: cev('Yerden yükseklik'), kind: 'bosluk', a: P(w, v.x + v.w / 2, 5, 0), b: P(w, v.x + v.w / 2, 5, v.sill), at: P(w, v.x + v.w / 2, 5, v.sill / 2), v: v.sill, ...(busy ? {} : { set: (n: number) => put((k) => { k.sill = Math.max(0, Math.min(r.h - k.h, n)); }) }) });
  } else if (q?.kind === 'utility') {
    const v = q.v, z = flat ? 0 : v.z, y = flat ? 130 : 5; gap('sol', cev('Sola uzaklık'), v.wall, [0, y], [v.x, y], z, (n) => st().edit((k) => { k.room.utilities.find((c) => c.id === v.id)!.x = Math.min(wallLength(r, v.wall), n); }));
    if (!flat) o.push({ k: 'alt', name: cev('Yerden yükseklik'), kind: 'bosluk', a: P(v.wall, v.x, 5, 0), b: P(v.wall, v.x, 5, v.z), at: P(v.wall, v.x, 5, v.z / 2), v: v.z, ...(busy ? {} : { set: (n: number) => st().edit((k) => { k.room.utilities.find((c) => c.id === v.id)!.z = Math.min(r.h, n); }) }) });
  }
  // telefonda dolap enleri yazılmaz: duvar ölçüleri ekrana sığsın
  const tight = innerWidth < 700; if (flat && (!q || q.kind === 'wall' || q.kind === 'corner')) for (const w of walls(r)) {
    const L = wallLength(r, w), low = p.items.filter((i) => i.wall === w && i.off === undefined && i.spec.mount !== 'wall').sort((a, b) => a.x - b.x); if (!q && !tight) for (const i of low) o.push({ k: `s${i.id}`, name: '', kind: 'sade', at: P(w, i.x + i.spec.W / 2, -120, 0), kay: out(w, 13), v: i.spec.W });
    o.push({ k: `d${w}`, name: cev('Duvar boyu'), kind: 'duvar', at: P(w, L / 2, -120, 0), kay: out(w, low.length && !q && !tight ? 38 : 20), v: L, ...(busy ? {} : { set: (v: number) => st().apply(setWallLength(p, w, v), cev('Duvar bu boya getirilemiyor. Üstündeki kapı, pencere ya da komşu duvar engelliyor.')) }) });
  }
  return o;
}
