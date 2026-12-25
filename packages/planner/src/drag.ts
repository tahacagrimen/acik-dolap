import { cev } from '@acik-dolap/dil';
import { limitsOf, moduleDef, type ModuleType, type Vec2, type Vec3 } from '@acik-dolap/engine';
import { canYield } from './fit.ts';
import { itemProblems, mountZ, setWidth, snap, turn, uid, withCover } from './place.ts';
import { moveWall, movePoint } from './shape.ts';
import { FRONT_DEPTH, WALL_Z, angleOf, at, bounds, block, clip, columnBlock, freeWall, hasHob, inside, isFree, itemBlock, line, nearWalls, openSpans, range, subtract, toWall, wallLength, walls, type Column, type Item, type Leaf, type Opening, type Project, type Room, type Utility, type UtilityKind, type Wall } from './room.ts';
/**
 * SÜRÜKLEME. Plan ve 3D görünüm aynı kuralları kullanır: görünüm yalnız fare ışınını verir.
 * Her adım ilk duruma göre hesaplanır, bu yüzden fare geri gelince her şey eski yerine döner.
 */
export interface Ray { O: Vec3; V: Vec3 }
/** Seçimin anahtarı: dolap, kapı, kolon ve tesisatta id; duvarda w:3, köşede c:2 */
export type Ref = { kind: 'item'; v: Item } | { kind: 'opening'; v: Opening } | { kind: 'column'; v: Column } | { kind: 'utility'; v: Utility } | { kind: 'wall'; v: Wall } | { kind: 'corner'; v: number };
export function find(p: Project, key: string | undefined): Ref | undefined {
  if (!key) return undefined; const m = /^([wc]):(\d+)$/.exec(key), n = Number(m?.[2]); if (m) return n < p.room.pts.length ? { kind: m[1] === 'w' ? 'wall' : 'corner', v: n } : undefined;
  const i = p.items.find((q) => q.id === key); if (i) return { kind: 'item', v: i }; const o = p.room.openings.find((q) => q.id === key); if (o) return { kind: 'opening', v: o };
  const c = p.room.columns.find((q) => q.id === key); if (c) return { kind: 'column', v: c }; const u = p.room.utilities.find((q) => q.id === key); return u && { kind: 'utility', v: u };
}
/** Katalogdan sürüklenebilenler */
export type Fresh = { item: ModuleType } | { door: Leaf } | { window: number } | { column: true; pipe?: boolean } | { utility: UtilityKind };
type Edge3 = 'left' | 'right' | 'turn';
export interface Held { p: Project; key: string; ref: Ref; fresh: boolean; /** üstten bakış: ışın duvara çarpmaz */ flat: boolean; /** tutulan noktanın nesneye göre yeri */ dx: number; dy: number; dz: number; /** tutulan noktanın yerden yüksekliği */ zg: number; from: Vec2; edge?: Edge3; /** birlikte seçilenler: yerine oturtma, odada durabilme ve duvara dönebilme kuralı (group.ts) */ sit?: Sit; stand?: boolean; lean?: boolean }
type Sit = (v: Item, x: number, o: { off?: number | undefined; reach?: number; free?: boolean }) => { p: Project; bad?: string };
/** bad: buraya bırakılamaz, nedeni */
export interface Step { p: Project; key: string; bad?: string }

export const vertical = ([x, y]: Vec2): Ray => ({ O: [x, y, 1e5], V: [0, 0, -1] });
const level = ({ O, V }: Ray, z: number): { P: Vec2; t: number } | undefined => { if (Math.abs(V[2]) < 1e-5) return undefined; const t = (z - O[2]) / V[2]; return t > 0 ? { P: [O[0] + V[0] * t, O[1] + V[1] * t], t } : undefined; };
/** Işının odadan çıktığı duvar */
export function wallHit(r: Room, { O, V }: Ray): { wall: Wall; x: number; z: number; t: number } | undefined {
  let best: { wall: Wall; x: number; z: number; t: number } | undefined;
  for (const w of walls(r)) { const l = line(r, w), vn = V[0] * l.n[0] + V[1] * l.n[1]; if (vn > -1e-6) continue; const t = -((O[0] - l.o[0]) * l.n[0] + (O[1] - l.o[1]) * l.n[1]) / vn, x = (O[0] + V[0] * t - l.o[0]) * l.u[0] + (O[1] + V[1] * t - l.o[1]) * l.u[1], z = O[2] + V[2] * t; if (t > 0 && x >= 0 && x <= l.L && z >= 0 && z <= r.h && (!best || t < best.t)) best = { wall: w, x, z, t }; }
  return best;
}
/** Işının, duvardan y kadar öndeki düzlemi kestiği yer */
function onWall(r: Room, w: Wall, { O, V }: Ray, y: number): { x: number; z: number } { const l = line(r, w), vn = V[0] * l.n[0] + V[1] * l.n[1], t = (y - (O[0] - l.o[0]) * l.n[0] - (O[1] - l.o[1]) * l.n[1]) / vn; return { x: (O[0] + V[0] * t - l.o[0]) * l.u[0] + (O[1] + V[1] * t - l.o[1]) * l.u[1], z: O[2] + V[2] * t }; }

export function hold(p: Project, key: string, ray: Ray, flat: boolean, hit?: Vec3, edge?: Edge3): Held | undefined {
  const ref = find(p, key); if (!ref) return undefined; const zg = hit?.[2] ?? 0, P: Vec2 = hit ? [hit[0], hit[1]] : level(ray, 0)?.P ?? [0, 0], h = { p, key, ref, fresh: false, flat, dx: 0, dy: 0, dz: 0, zg, from: P, ...(edge ? { edge } : {}) };
  if (ref.kind === 'item') { const i = ref.v, [x, y] = toWall(p.room, i.wall, P); return { ...h, dx: x - i.x, dy: y - (i.off ?? 0), dz: zg - i.z }; }
  if (ref.kind === 'opening') { const [x, y] = toWall(p.room, ref.v.wall, P); return { ...h, dx: x - ref.v.x, dy: flat ? 0 : y, dz: zg - ref.v.sill }; }
  if (ref.kind === 'utility') return { ...h, dx: toWall(p.room, ref.v.wall, P)[0] - ref.v.x, dz: zg - ref.v.z };
  if (ref.kind === 'column') return { ...h, dx: P[0] - ref.v.x, dy: P[1] - ref.v.y }; return h;
}
export const DOORS: Record<Leaf, [name: string, w: number]> = { swing: [cev('Tek kanat kapı'), 900], double: [cev('Çift kanat kapı'), 1500], slide: [cev('Sürgülü kapı'), 1600], none: [cev('Kapısız geçiş'), 1000] };
export const newOpening = (f: { door: Leaf } | { window: number }): Opening => ('door' in f ? { id: uid('k'), kind: 'door', wall: 0, x: 0, w: DOORS[f.door][1], h: 2100, sill: 0, leaf: f.door } : { id: uid('p'), kind: 'window', wall: 0, x: 0, w: f.window, h: 1100, sill: 1000 });
/** Katalogdan tutulan yeni nesne; ortasından tutulur */
export function take(p: Project, f: Fresh, flat: boolean): Held {
  const base = { p, fresh: true, flat, dx: 0, dy: 0, dz: 0, zg: 0, from: [0, 0] as Vec2 };
  if ('item' in f) { const spec = moduleDef(f.item).create(), i: Item = { id: uid(), wall: 0, x: 0, z: mountZ(spec, p.style), spec }; return { ...base, key: i.id, ref: { kind: 'item', v: i }, dx: spec.W / 2, dy: spec.D / 2, dz: spec.H / 2, zg: i.z + spec.H / 2 }; }
  if ('door' in f || 'window' in f) { const o = newOpening(f); return { ...base, key: o.id, ref: { kind: 'opening', v: o }, dx: o.w / 2, dz: o.h / 2 }; }
  if ('column' in f) { const n = f.pipe ? 110 : 300, c: Column = { id: uid('c'), x: 0, y: 0, w: n, d: n, ...(f.pipe ? { round: true } : {}) }; return { ...base, key: c.id, ref: { kind: 'column', v: c }, dx: n / 2, dy: n / 2 }; }
  const u: Utility = { id: uid('t'), kind: f.utility, wall: 0, x: 0, z: f.utility === 'power' ? 1100 : 500 }; return { ...base, key: u.id, ref: { kind: 'utility', v: u } };
}
/** free: yapışma kapalı (Alt). reach: yapışma uzaklığı, mm */
export function drag(h: Held, ray: Ray, free = false, reach = 60): Step | undefined {
  const { p, ref, key } = h, r = p.room;
  if (h.edge === 'turn' && ref.kind === 'item') return spin(h, ref.v, ray, free);
  if (h.edge && ref.kind === 'item') return stretch(h, ray, free, reach);
  if (ref.kind === 'item') return dragItem(h, ref.v, ray, free, reach);
  if (ref.kind === 'opening' || ref.kind === 'utility') {
    const hit = h.flat ? undefined : wallHit(r, ray), P = level(ray, 0)?.P, near = hit ? undefined : P && nearWalls(r, P)[0]; if (!hit && !near) return undefined; if (near && h.fresh && !h.flat && !inside(r.pts, P!)) return undefined; const wall = hit?.wall ?? near!.wall, at0 = hit && ref.kind === 'opening' && h.dy > 1 ? onWall(r, wall, ray, h.dy) : undefined, x = (at0?.x ?? hit?.x ?? toWall(r, wall, P!)[0]) - h.dx, z = hit && (at0?.z ?? hit.z) - h.dz;
    if (ref.kind === 'utility') { const u: Utility = { ...ref.v, wall, x: Math.max(0, Math.min(wallLength(r, wall), ten(x, free))), z: z === undefined ? ref.v.z : Math.max(0, Math.min(r.h, ten(z, free))) }; return { key, p: { ...p, room: { ...r, utilities: put(r.utilities, u) } } }; }
    const o = seat(r, ref.v, wall, x, z, free, reach); return { key, p: { ...p, room: { ...r, openings: put(r.openings, o ?? { ...ref.v, wall, x: Math.max(0, x) }) } }, ...(o ? {} : { bad: cev('Bu duvarda yer yok.') }) };
  }
  const f = level(ray, ref.kind === 'column' ? h.zg : 0)?.P; if (!f) return undefined;
  if (ref.kind === 'column') { const c = seatColumn(r, ref.v, f[0] - h.dx, f[1] - h.dy, free, reach); return { key, p: { ...p, room: { ...r, columns: put(r.columns, c) } } }; }
  if (ref.kind === 'wall') {
    const w = ref.v, l = line(r, w), raw = (f[0] - h.from[0]) * l.n[0] + (f[1] - h.from[1]) * l.n[1];
    // paralel duvarların hizası ve tam ölçüler
    const own = l.o[0] * l.n[0] + l.o[1] * l.n[1], hits = free ? [] : walls(r).filter((k) => k !== w && Math.abs(line(r, k).n[0] * l.n[0] + line(r, k).n[1] * l.n[1]) > 0.9999).map((k) => { const q = line(r, k).o; return q[0] * l.n[0] + q[1] * l.n[1] - own; }).filter((v) => Math.abs(v - raw) < reach);
    const d = hits.sort((a, b) => Math.abs(a - raw) - Math.abs(b - raw))[0] ?? ten(raw, free), n = moveWall(p, w, d); return n ? { key: n.room.pts.length === r.pts.length ? key : nearest(n, w, p, d), p: n } : undefined;
  }
  const n = movePoint(p, ref.v, snapPoint(r.pts.filter((_, i) => i !== ref.v), f, free, reach)); return n && { key, p: n };
}
/** Basamak oluşunca duvar numarası kayar; seçim aynı duvarda kalsın */
function nearest(n: Project, w: Wall, p: Project, d: number): string { const L = wallLength(p.room, w), c = at(p.room, w, L / 2, d); return `w:${nearWalls(n.room, c)[0]!.wall}`; }
const ten = (v: number, free: boolean) => (free ? Math.round(v) : Math.round(v / 10) * 10), put = <T extends { id: string }>(a: T[], v: T): T[] => (a.some((q) => q.id === v.id) ? a.map((q) => (q.id === v.id ? v : q)) : [...a, v]);
/** Köşe, öteki köşelerin yatay ve dikey hizasına yapışır */
export function snapPoint(pts: Vec2[], P: Vec2, free: boolean, reach: number): Vec2 { if (free) return [Math.round(P[0]), Math.round(P[1])]; const one = (k: 0 | 1) => pts.map((v) => v[k]).filter((v) => Math.abs(v - P[k]) < reach).sort((a, b) => Math.abs(a - P[k]) - Math.abs(b - P[k]))[0] ?? ten(P[k], false); return [one(0), one(1)]; }

/** Kapıyı ya da pencereyi duvarda boş yere oturtur; sığmazsa undefined */
export function seat(r: Room, o: Opening, wall: Wall, rawX: number, rawZ?: number, free = false, reach = 60): Opening | undefined {
  const L = wallLength(r, wall), rest = r.openings.filter((q) => q.id !== o.id), sills = free ? [] : [o.sill, ...rest.filter((q) => q.kind === 'window').flatMap((q) => [q.sill, q.sill + q.h - o.h])], z = rawZ === undefined || o.kind === 'door' ? o.sill : Math.max(0, Math.min(r.h - o.h, sills.filter((v) => Math.abs(v - rawZ) < reach).sort((a, b) => Math.abs(a - rawZ) - Math.abs(b - rawZ))[0] ?? ten(rawZ, free)));
  const spans = subtract([[0, L]], rest.filter((q) => q.wall === wall && q.sill < z + o.h && q.sill + q.h > z).map((q) => [q.x, q.x + q.w])).filter(([a, b]) => b - a >= o.w - 0.5); if (!spans.length) return undefined;
  const c = (L - o.w) / 2, want = !free && Math.abs(rawX - c) < reach / 2 ? c : ten(rawX, free), x = spans.map(([a, b]) => Math.max(a, Math.min(b - o.w, want))).sort((a, b) => Math.abs(a - want) - Math.abs(b - want))[0]!; return { ...o, wall, x: Math.round(x * 10) / 10, sill: z };
}
function seatColumn(r: Room, c: Column, x: number, y: number, free: boolean, reach: number): Column {
  const b = bounds(r), one = (v: number, w: number, k: 0 | 1) => { const s = free ? [] : r.pts.flatMap((q) => [q[k], q[k] - w]).filter((q) => Math.abs(q - v) < reach).sort((m, n) => Math.abs(m - v) - Math.abs(n - v)), lo = k ? b.y0 : b.x0, hi = (k ? b.y1 : b.x1) - w; return Math.max(lo, Math.min(hi, s[0] ?? ten(v, free))); }; return { ...c, x: one(x, c.w, 0), y: one(y, c.d, 1) };
}

// ---------------------------------------------------------------- dolap
const high = (i: Item) => i.spec.mount === 'wall';
/** Aynı sırada duran iki dolap */
export const mates = (a: Item, b: Item) => a.id !== b.id && a.wall === b.wall && Math.abs((a.off ?? 0) - (b.off ?? 0)) < 1 && high(a) === high(b);
/** Dolabın sırasında, komşuları sayılmadan kullanılabilecek aralıklar: kapı, kolon, köşedeki dolap ve pencere düşülür */
export function bays(p: Project, i: Item): [number, number][] {
  const r = p.room; if (i.off !== undefined) return [[-1e6, 1e6]]; const me = itemBlock(p, i), cut: [number, number][] = [], cross = (z0: number, z1: number) => z0 < me.z1 - 1 && z1 > me.z0 + 1, into = (q: Vec2[], d: number) => { const v = clip(q.map((k) => toWall(r, i.wall, k)), 1, 1, d); if (v.length > 2) cut.push(range(v, 0)); };
  for (const o of r.openings) { if (!cross(o.sill, o.sill + o.h)) continue; if (o.wall === i.wall) cut.push([o.x, o.x + o.w]); else into(block(r, o.wall, o.x, o.x + o.w, 0, o.kind === 'door' ? 600 : 200, 0, 1).p, i.spec.D + FRONT_DEPTH); }
  for (const c of r.columns) if (!canYield(r, i, c)) into(columnBlock(c, 1).p, i.spec.D + FRONT_DEPTH);
  for (const k of p.items) if (k.id !== i.id && !mates(k, i)) { const b = itemBlock(p, k); if (!cross(b.z0, b.z1)) continue; if (k.wall === i.wall) cut.push([k.x, k.x + k.spec.W]); else { const o = k.off ?? 0; into(block(r, k.wall, k.x, k.x + k.spec.W, o, o + k.spec.D + FRONT_DEPTH + (i.spec.space === 'filler' ? 0 : 50), 0, 1).p, i.spec.D + 69); } }
  return subtract(openSpans(r, i.wall, i.spec.D), cut);
}
/** Dolabı istenen yere koyar, sıradaki komşuları gerektiği kadar iki yana iter. Sığmazsa undefined. */
export function shove(p: Project, i: Item): Project | undefined {
  const W = i.spec.W, c = i.x + W / 2, away = ([a, b]: [number, number]) => Math.max(a - c, c - b, 0), s = bays(p, i).filter(([a, b]) => b - a >= W - 0.5).sort((a, b) => away(a) - away(b))[0]; if (!s) return undefined;
  const mid = (k: Item) => k.x + k.spec.W / 2, row = p.items.filter((k) => mates(k, i) && mid(k) > s[0] && mid(k) < s[1]).sort((a, b) => a.x - b.x), L = row.filter((k) => mid(k) < c).reverse(), R = row.filter((k) => mid(k) >= c), sum = (q: Item[]) => q.reduce((a, k) => a + k.spec.W, 0), lo = s[0] + sum(L), hi = s[1] - sum(R) - W; if (lo > hi + 0.5) return undefined;
  const x = Math.max(lo, Math.min(hi, i.x)), at = new Map([[i.id, x]]); let e = x; for (const k of L) { if (k.x + k.spec.W <= e + 0.05) break; e -= k.spec.W; at.set(k.id, e); } e = x + W; for (const k of R) { if (k.x >= e - 0.05) break; at.set(k.id, e); e += k.spec.W; }
  const all = p.items.some((k) => k.id === i.id) ? p.items.map((k) => (k.id === i.id ? i : k)) : [...p.items, i], q = { ...p, items: all.map((k) => (at.has(k.id) ? { ...k, x: Math.round(at.get(k.id)! * 10) / 10 } : k)) };
  return q.items.some((k) => at.has(k.id) && itemProblems(q, k).length > 0) ? undefined : q;
}
/** Dolabı istenen yere oturtur: boşsa yapışır, doluysa komşuları iter, o da olmazsa yakındaki boş yere gider */
export function settle(p: Project, i: Item, rawX: number, o: { off?: number | undefined; reach?: number; free?: boolean } = {}): { p: Project; bad?: string } {
  const rest = { ...p, items: p.items.filter((k) => k.id !== i.id) }, reach = o.reach ?? 60, add = (k: Item): Project => ({ ...p, items: put(p.items, k) });
  if (i.off !== undefined) {
    const off = o.off ?? i.off, a = o.free ? { ...i, x: Math.round(rawX), off: Math.round(off) } : snap(rest, i, rawX, reach, off); if (!itemProblems(rest, a).length) return { p: add(a) };
    // çakıştığı dolabın dört yanından en yakın boş yer
    const near = rest.items.filter((k) => !high(k)).flatMap((k): Item[] => { const [X0, X1] = range(itemBlock(p, k).p.map((v) => toWall(p.room, i.wall, v)), 0), [Y0, Y1] = range(itemBlock(p, k).p.map((v) => toWall(p.room, i.wall, v)), 1); return [{ ...i, x: X1, off }, { ...i, x: X0 - i.spec.W, off }, { ...i, x: rawX, off: Y1 }, { ...i, x: rawX, off: Y0 - i.spec.D - FRONT_DEPTH }].map((q) => ({ ...q, x: Math.round(q.x), off: Math.round(q.off) })); });
    const far = (k: Item) => Math.hypot(k.x - rawX, k.off! - off), b = near.filter((k) => far(k) < 450 && !itemProblems(rest, k).length).sort((m, n) => far(m) - far(n))[0]; return b ? { p: add(b) } : { p: add(a), bad: itemProblems(rest, a)[0]! };
  }
  const L = wallLength(p.room, i.wall), raw = Math.max(0, Math.min(L - i.spec.W, rawX)); if (o.free) { const a = { ...i, x: Math.round(raw) }, bad = itemProblems(rest, a)[0]; if (!bad) return { p: add(a) }; }
  // tutulup az oynatılan dolap kendi yerinde kalır
  const home = p.items.find((k) => k.id === i.id && k.wall === i.wall && k.off === undefined && Math.abs(k.x - raw) < reach / 2), stay = home && { ...i, x: home.x }, a = stay && !itemProblems(rest, stay).length ? stay : snap(rest, i, raw, reach), okA = !itemProblems(rest, a).length, costA = okA ? Math.abs(a.x - raw) : Infinity, b = costA > reach ? shove(add({ ...i, x: raw }), { ...i, x: raw }) : undefined;
  const costB = b ? b.items.reduce((s, k) => { const old = k.id === i.id ? raw : p.items.find((q) => q.id === k.id)!.x; return s + Math.abs(k.x - old) * (k.id === i.id ? 1 : 0.15); }, 0) : Infinity;
  if (b && costB < costA) return { p: b }; if (okA && costA < Math.max(900, i.spec.W * 1.5)) return { p: add(a) }; const n = { ...i, x: Math.round(raw / 10) * 10 }; return { p: add(n), bad: itemProblems(rest, n)[0] ?? cev('Bu duvarda yer yok.') };
}
/** Ocağın üstündeki davlumbaz ocakla birlikte kayar */
export function hoods(old: Project, p: Project): Project {
  let q = p; for (const h of old.items.filter((k) => k.spec.space === 'hood')) {
    const mid = (k: Item) => k.x + k.spec.W / 2, a = old.items.find((k) => hasHob(k.spec) && k.wall === h.wall && k.off === undefined && Math.abs(mid(k) - mid(h)) < 40), b = a && q.items.find((k) => k.id === a.id), now = q.items.find((k) => k.id === h.id); if (!a || !b || !now || b.off !== undefined || (b.wall === a.wall && Math.abs(mid(a) - mid(b)) < 0.5)) continue;
    const n: Item = { ...now, wall: b.wall, x: Math.round((mid(b) - h.spec.W / 2) * 10) / 10 }; if (!itemProblems(q, n).length) q = { ...q, items: put(q.items, n) }; else { const s = shove({ ...q, items: put(q.items, n) }, n); if (s && Math.abs(mid(s.items.find((k) => k.id === h.id)!) - mid(b)) < 1) q = s; }
  }
  return q;
}
/** Duvardan bağımsız durabilen dolap */
export const canStand = (i: Item) => i.spec.mount === 'base' && !i.spec.blind && i.spec.space !== 'filler';
const back = (p: Project, i: Item, on: boolean): Item => (!!i.spec.covers?.back !== on ? withCover(p, i, 'back', on)! : i);
const turnBy = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);
function dragItem(h: Held, i: Item, ray: Ray, free: boolean, reach: number): Step | undefined {
  const { p, key } = h, r = p.room, W = i.spec.W, D = i.spec.D, hit = h.flat ? undefined : wallHit(r, ray), f = level(ray, h.zg), sit: Sit = h.sit ?? ((v, x, o) => settle(p, v, x, o)), lean = h.lean !== false, end = (q: { p: Project; bad?: string }): Step => ({ key, p: q.bad ? q.p : hoods(p, q.p), ...(q.bad ? { bad: q.bad } : {}) });
  const wallAt = (wall: Wall, x: number, z?: number) => { const { off: _, ...n } = back(p, i, false), v: Item = { ...n, wall, z: z ?? i.z }; return end(sit(v, x, { reach, free })); };
  const lift = (z: number) => { if (!high(i) || i.spec.space === 'hood') return i.z; const s = free ? [] : [i.z, WALL_Z, ...p.items.filter((k) => k.id !== i.id && k.spec.space !== 'hood' && k.spec.mount !== 'base').flatMap((k) => (high(k) ? [k.z, k.z + k.spec.H - i.spec.H] : [k.z + k.spec.H - i.spec.H]))], m = h.fresh ? 220 : reach; return Math.max(900, Math.min(r.h - i.spec.H, s.filter((v) => Math.abs(v - z) < m).sort((a, b) => Math.abs(a - z) - Math.abs(b - z))[0] ?? ten(z, free))); };
  if (!(h.stand ?? canStand(i))) {
    if (hit && (!f || high(i) || hit.t < f.t)) { const q = onWall(r, hit.wall, ray, Math.max(0, h.fresh ? 0 : h.dy)); return wallAt(hit.wall, q.x - h.dx, lift(q.z - h.dz)); }
    const P = f?.P; if (!P) return undefined; const l = line(r, i.wall), C: Vec2 = h.fresh ? P : [P[0] + l.u[0] * (W / 2 - h.dx) + l.n[0] * (D / 2 - h.dy), P[1] + l.u[1] * (W / 2 - h.dx) + l.n[1] * (D / 2 - h.dy)], near = nearWalls(r, C), own = h.fresh ? undefined : near.find((k) => k.wall === i.wall);
    // kendi duvarından uzaklaşınca ya da ötekine iyice bastırınca duvar değişir
    const k = own && own.dist < D / 2 + (h.flat ? 350 : 700) && inside(r.pts, C) && !(near[0]!.dist < Math.min(D, W) / 2 - 80) ? own : near[0]!; if (h.fresh && k.dist > (h.flat ? 900 : 3000)) return { key, p, bad: cev('Dolabı bir duvara yaklaştır.') }; return wallAt(k.wall, turnBy(angleOf(r, k.wall), angleOf(r, i.wall)) < 45 && !h.fresh ? toWall(r, k.wall, P)[0] - h.dx : k.x - W / 2);
  }
  if (lean && hit && (!f || hit.t < f.t)) return wallAt(hit.wall, hit.x - h.dx); if (!f) return undefined;
  const P = f.P, deg = h.fresh ? angleOf(r, nearWalls(r, P)[0]!.wall) : angleOf(r, i.wall), fw = freeWall(deg), l = line(r, fw), C: Vec2 = [P[0] + l.u[0] * (W / 2 - h.dx) + l.n[0] * (D / 2 - h.dy), P[1] + l.u[1] * (W / 2 - h.dx) + l.n[1] * (D / 2 - h.dy)], out = !inside(r.pts, C);
  if (lean) for (const k of nearWalls(r, C)) { const along = turnBy(angleOf(r, k.wall), deg) < 45, gap = k.dist - D / 2, lim = h.fresh ? 500 : k.wall === i.wall ? 420 : 250; if (out || (along ? gap < lim : k.dist < Math.min(D, W) / 2 - 80)) return wallAt(k.wall, along ? toWall(r, k.wall, P)[0] - h.dx : k.x - W / 2); }
  // cihaz yeri, arkası panelli bir adanın yanında onunla aynı derinliği alır: önler, arkalar ve tezgâh tek hizada kalır
  const deep = !i.spec.space || p.items.some((k) => k.id !== i.id && k.off !== undefined && k.spec.covers?.back), n = isFree(i.wall) ? (i.spec.space && deep ? back(p, i, true) : i) : back(p, { ...i, wall: fw, x: 0, off: 0 }, deep), [x, y] = toWall(r, fw, C), q = sit({ ...n, wall: fw, off: 0 }, x - W / 2, { off: y - D / 2, reach, free });
  // uzun sıra duvara dik dururken odadan taşar: ortası duvara yaklaşınca o duvara döner
  if (q.bad && h.sit && lean) for (const k of nearWalls(r, C)) if (k.dist < D) { const s = wallAt(k.wall, k.x - W / 2); if (!s.bad) return s; } return end(q);
}
/** Dolabı ortasının çevresinde döndürür; 15 dereceye yapışır */
function spin(h: Held, i: Item, ray: Ray, free: boolean): Step | undefined {
  const { p, key } = h, f = level(ray, h.zg)?.P; if (!f) return undefined; const c = at(p.room, i.wall, i.x + i.spec.W / 2, (i.off ?? 0) + i.spec.D / 2), ang = (v: Vec2) => (Math.atan2(v[1] - c[1], v[0] - c[0]) * 180) / Math.PI, d = ang(f) - ang(h.from), a0 = angleOf(p.room, i.wall), a = free ? Math.round(a0 + d) : Math.round((a0 + d) / 15) * 15; if (Math.abs(a - a0) < 0.01) return { key, p };
  const n = turn(p.room, i, a - a0), q = { ...p, items: put(p.items, n) }, bad = itemProblems(q, n)[0]; return { key, p: q, ...(bad ? { bad } : {}) };
}
/** Genişliği kenarından değiştirir: standart ölçülere yapışır, komşuları iter, yer bitince durur */
function stretch(h: Held, ray: Ray, free: boolean, reach: number): Step | undefined {
  const { p, key } = h, i = h.ref.v as Item, r = p.room, hit = h.flat ? undefined : wallHit(r, ray), f = level(ray, h.zg), x = i.off === undefined && !h.flat && (hit || f) ? onWall(r, i.wall, ray, Math.max(0, h.dy)).x : f && toWall(r, i.wall, f.P)[0]; if (x === undefined || !Number.isFinite(x)) return undefined;
  const right = h.edge === 'right', raw = right ? x - i.x - (h.dx - i.spec.W) : i.x + i.spec.W - (x - h.dx); return { key, p: resize(p, i, raw, right ? 'left' : 'right', free, reach) };
}
/** keep: yerinde kalan kenar */
export function resize(p: Project, i: Item, raw: number, keep: 'left' | 'right' = 'left', free = false, reach = 40): Project {
  const tF = p.style.tFront, pad = (i.spec.covers?.left ? tF : 0) + (i.spec.covers?.right ? tF : 0), lim = limitsOf(i.spec).W, x1 = i.x + i.spec.W, near = p.items.filter((k) => mates(k, i)), w = moduleDef(i.spec.type).widths.map((v) => v + pad).filter((v) => !free && Math.abs(v - raw) < Math.min(reach, 40)).sort((a, b) => Math.abs(a - raw) - Math.abs(b - raw))[0] ?? ten(raw, free);
  // komşular da kaydıktan sonra kalan en geniş yer
  const s = bays(p, i).find(([a, b]) => a <= i.x + 1 && b >= x1 - 1), room = s ? (keep === 'left' ? s[1] - i.x - near.filter((k) => k.x >= x1 - 1 && k.x < s[1]).reduce((a, k) => a + k.spec.W, 0) : x1 - s[0] - near.filter((k) => k.x + k.spec.W <= i.x + 1 && k.x + k.spec.W > s[0]).reduce((a, k) => a + k.spec.W, 0)) : Infinity;
  const W = Math.round(Math.max(lim[0] + pad, Math.min(lim[1] + pad, Math.max(i.spec.W, room), w)) * 10) / 10, spec = structuredClone(i.spec); setWidth(spec, W, tF); const n: Item = { ...i, spec, x: keep === 'left' ? i.x : x1 - W }, q = { ...p, items: put(p.items, n) }; if (!itemProblems(q, n).length) return hoods(p, q); const v = shove(q, n); return v ? hoods(p, v) : W < i.spec.W ? q : p;
}
/** Ok tuşları ve ölçü kutuları: tam istenen yere, gerekirse komşuları iterek */
export function place(p: Project, i: Item, x: number, off?: number): Project | undefined {
  const n: Item = { ...i, x, ...(off === undefined ? {} : { off }) }, q = { ...p, items: put(p.items, n) }; if (!itemProblems(q, n).length) return hoods(p, q); const v = i.off === undefined ? shove(q, n) : undefined; return v && hoods(p, v);
}
