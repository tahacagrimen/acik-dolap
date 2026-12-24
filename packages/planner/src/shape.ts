import type { Vec2 } from '@acik-dolap/engine';
import { itemProblems, snap } from './place.ts';
import { angleOf, area, at, bounds, corner, fits, isFree, line, nearWalls, next, prev, toWall, validShape, wallLength, walls, type Item, type Opening, type Project, type Room, type Utility, type Wall } from './room.ts';
/** Oda biçimini değiştiren işlemler. Hepsi yeni proje döndürür; biçim geçersizse undefined. Kapı, pencere ve dolaplar yerini korur. */

const same = (a: Vec2, b: Vec2, e = 1) => Math.hypot(a[0] - b[0], a[1] - b[1]) < e, tenth = (v: number) => Math.round(v * 10) / 10;
/** Sıradaki dolaplar yeni duvar boyuna sığacak kadar, birbirini iterek kayar */
function fitRow(row: Item[], L: number, from = 0): Item[] {
  const s = [...row].sort((a, b) => a.x - b.x).map((i) => ({ ...i })); let hi = L; for (const i of [...s].reverse()) { if (i.x + i.spec.W > hi) i.x = hi - i.spec.W; hi = i.x; }
  let lo = from; for (const i of s) { if (i.x < lo) i.x = lo; lo = i.x + i.spec.W; } return s;
}
/** Bir duvarın bütün dolapları: önce yerdekiler, sonra asılılar. Asılılar boy dolaplarının arasında kalan yerlere sığdırılır. */
function fitWall(all: Item[], L: number): Item[] {
  const floor = fitRow(all.filter((i) => i.spec.mount !== 'wall'), L), talls = floor.filter((i) => i.spec.mount === 'tall').sort((a, b) => a.x - b.x), bays: { a: number; b: number; in: Item[] }[] = []; let a = 0; for (const t of talls) { bays.push({ a, b: t.x, in: [] }); a = t.x + t.spec.W; } bays.push({ a, b: L, in: [] });
  for (const i of all) if (i.spec.mount === 'wall') { const c = i.x + i.spec.W / 2, far = (q: { a: number; b: number }) => (q.b - q.a < i.spec.W ? 1e5 : 0) + Math.max(0, q.a - c, c - q.b); bays.reduce((m, q) => (far(q) < far(m) ? q : m)).in.push(i); }
  return [...floor, ...bays.flatMap((q) => fitRow(q.in, q.b, q.a))];
}
/** Yan yana ya da alt alta duran öbekler. Üst dolap, altındaki sırayla birlikte kayar. */
function groups(row: Item[]): Item[][] { const o: Item[][] = []; let end = -Infinity; for (const i of [...row].sort((a, b) => a.x - b.x)) { if (i.x - end < 80) o.at(-1)!.push(i); else o.push([i]); end = Math.max(end, i.x + i.spec.W); } return o; }
/**
 * Yeni köşelerle odayı kurar. from[i]: yeni i. duvarın eski numarası (yeni duvarsa −1).
 * follow: köşeye dayalı dolaplar köşeyle birlikte kayar.
 */
function rebuild(p: Project, pts: Vec2[], from: number[], follow = true): Project | undefined {
  const clean = pts.map(([x, y]): Vec2 => [tenth(x), tenth(y)]); if (!validShape(clean)) return undefined;
  const r = p.room, q: Room = { ...r, pts: clean }, to = (w: Wall, x: number): Wall => { const P = at(r, w, x, 0), all = nearWalls(q, P); return (all.find((k) => from[k.wall] === w) ?? all.find((k) => Math.abs(((angleOf(q, k.wall) - angleOf(r, w) + 540) % 360) - 180) < 30) ?? all[0]!).wall; };
  const slide = <T extends { wall: Wall; x: number; w: number }>(o: T): T => { const wall = to(o.wall, o.x + o.w / 2), L = wallLength(q, wall), w = o.w, c = toWall(q, wall, at(r, o.wall, o.x + o.w / 2, 0))[0]; return { ...o, wall, w, x: tenth(Math.max(0, Math.min(L - w, c - w / 2))) }; };
  // kapının ya da pencerenin sığmadığı duvar kadar kısalmaz
  if (r.openings.some((o) => wallLength(q, to(o.wall, o.x + o.w / 2)) < o.w)) return undefined;
  const moved: Item[] = []; for (const w of walls(r)) {
    const L0 = wallLength(r, w); for (const g of groups(p.items.filter((i) => i.wall === w && i.off === undefined))) {
      const a = g[0]!, b = g.reduce((m, i) => (i.x + i.spec.W > m.x + m.spec.W ? i : m)), one = from.filter((k) => k === w).length === 1, wall0 = to(w, (a.x + b.x + b.spec.W) / 2), left = a.x < 720, right = L0 - b.x - b.spec.W < 720, dx = follow && one && left !== right ? (left ? 0 : wallLength(q, wall0) - L0) : undefined;
      for (const i of g) { const wall = one ? wall0 : to(w, i.x + i.spec.W / 2); moved.push({ ...i, wall, x: dx === undefined ? toWall(q, wall, at(r, w, i.x + i.spec.W / 2, 0))[0] - i.spec.W / 2 : i.x + dx }); }
    }
  }
  const items = p.items.map((i) => moved.find((k) => k.id === i.id) ?? i), done = new Map<string, Item>();
  for (const w of walls(q)) for (const i of fitWall(items.filter((k) => k.wall === w && k.off === undefined), wallLength(q, w))) done.set(i.id, { ...i, x: tenth(i.x) });
  return { ...p, items: items.map((i) => done.get(i.id) ?? i), room: { ...q, openings: r.openings.map((o): Opening => slide(o)), utilities: r.utilities.map((u): Utility => { const { w: _, ...n } = slide({ ...u, w: 0 }); return n as Utility; }) } };
}
/** Kaydırma sonunda boyu sıfıra inen duvarı yok eder; iki yanı aynı doğrultuya geldiyse tek duvar olur */
function prune(pts: Vec2[], from: number[]): { pts: Vec2[]; from: number[] } {
  const P = [...pts], F = [...from];
  for (let k = 0; k < P.length && P.length > 4; k++) {
    const n = (k + 1) % P.length; if (!same(P[k]!, P[n]!, 20)) continue;
    // k duvarı kayboldu: önceki duvar n köşesine bağlanır
    P.splice(k, 1); F.splice(k, 1); const j = k % P.length, b = (j + P.length - 1) % P.length;
    if (P.length > 3 && Math.abs(corner({ pts: [...P] }, j) - 180) < 1) { if (F[b]! < 0) F[b] = F[j]!; P.splice(j, 1); F.splice(j, 1); } k = -1;
  }
  return { pts: P, from: F };
}
/** Duvarı kendine dik yönde kaydırır (d > 0 oda içine). Komşu duvarlar yönünü korur; aynı doğrultudaki komşuyla arada basamak oluşur. */
export function moveWall(p: Project, w: Wall, d: number): Project | undefined {
  if (Math.abs(d) < 0.05) return p; const r = p.room, l = line(r, w), n = r.pts.length, a = r.pts[w]!, b = r.pts[next(r, w)]!, mv = (v: Vec2): Vec2 => [v[0] + l.n[0] * d, v[1] + l.n[1] * d];
  const end = (P: Vec2, k: Wall): Vec2 | undefined => { const u = line(r, k).u, s = u[0] * l.n[0] + u[1] * l.n[1]; return Math.abs(s) < 0.15 ? undefined : [P[0] + (u[0] * d) / s, P[1] + (u[1] * d) / s]; };
  const A = end(a, prev(r, w)), B = end(b, next(r, w)), pts: Vec2[] = [], from: number[] = [];
  for (let i = 0; i < n; i++) {
    const v = r.pts[i]!; if (i === w) { if (A) { pts.push(A); from.push(w); } else { pts.push(a, mv(a)); from.push(-1, w); } if (!B) { pts.push(mv(b)); from.push(-1); } } else { pts.push(i === next(r, w) && B ? B : v); from.push(i); }
  }
  // komşu duvar tersine dönmesin
  for (const [k, P] of [[prev(r, w), A], [next(r, w), B]] as const) if (P) { const m = line(r, k), other = k === prev(r, w) ? r.pts[k]! : r.pts[next(r, k)]!, s = (P[0] - other[0]) * m.u[0] + (P[1] - other[1]) * m.u[1]; if (k === prev(r, w) ? s < -20 : s > 20) return undefined; }
  const c = prune(pts, from); return rebuild(p, c.pts, c.from);
}
export function movePoint(p: Project, k: number, P: Vec2): Project | undefined { return rebuild(p, p.room.pts.map((v, i) => (i === k ? P : v)), walls(p.room)); }
/** Duvarı x noktasından ikiye böler; iki parça ayrı ayrı kaydırılabilir */
export function splitWall(p: Project, w: Wall, x = wallLength(p.room, w) / 2): Project | undefined {
  const pts = [...p.room.pts], from = walls(p.room); pts.splice(w + 1, 0, at(p.room, w, x, 0)); from.splice(w + 1, 0, w); return rebuild(p, pts, from, false);
}
/** Köşeyi kaldırır; iki yanındaki duvar tek duvar olur */
export function removePoint(p: Project, k: number): Project | undefined { if (p.room.pts.length < 4) return undefined; const pts = p.room.pts.filter((_, i) => i !== k), from = walls(p.room).filter((i) => i !== k); return rebuild(p, pts, from, false); }
/** Köşeyi pahlar: köşenin yerine kısa eğik bir duvar gelir */
export function cutCorner(p: Project, k: number, d = 600): Project | undefined {
  const r = p.room, b = prev(r, k), m = Math.min(d, wallLength(r, b) * 0.45, wallLength(r, k) * 0.45), pts = [...r.pts], from = walls(r); pts.splice(k, 1, at(r, b, wallLength(r, b) - m, 0), at(r, k, m, 0)); from.splice(k, 0, -1); return rebuild(p, pts, from);
}
/** Duvarın boyunu değiştirir: başı yerinde kalır, sonraki duvar yönünü koruyarak kayar */
export function setWallLength(p: Project, w: Wall, L: number): Project | undefined {
  const r = p.room, k = next(r, w), u = line(r, w).u, n = line(r, k).n, s = u[0] * n[0] + u[1] * n[1], d = L - wallLength(r, w); if (Math.abs(d) < 0.05) return p;
  return Math.abs(s) < 0.15 ? movePoint(p, k, at(r, w, L, 0)) : moveWall(p, k, d * s);
}
/** Çizilen köşeleri düzene sokar: saat yönü, gereksiz köşe yok, ilk duvar en arkadaki */
export function tidyShape(raw: Vec2[]): Vec2[] | undefined {
  let pts = raw.filter((v, i) => !same(v, raw[(i + 1) % raw.length]!, 20)); if (pts.length < 3) return undefined; if (area(pts) > 0) pts.reverse();
  for (let k = 0; k < pts.length && pts.length > 3; k++) if (Math.abs(corner({ pts: [...pts] }, k) - 180) < 0.3) { pts.splice(k, 1); k = -1; }
  if (!validShape(pts)) return undefined; const mid = (i: number) => pts[i]![1] + pts[(i + 1) % pts.length]![1], fixed = [...pts], back = pts.map((_, i) => i).filter((i) => line({ pts: fixed }, i).u[0] > 0.3).sort((a, b) => mid(b) - mid(a))[0] ?? 0;
  pts = [...pts.slice(back), ...pts.slice(0, back)]; return pts.map(([x, y]): Vec2 => [tenth(x), tenth(y)]);
}
/** Kapı, pencere ve dolapları yeni biçimin en yakın, aynı yöne bakan duvarına taşır; sığmayan çıkar */
function refit(p: Project, pts: Vec2[]): { p: Project; lost: number } {
  const r = p.room, q: Room = { ...r, pts, openings: [], columns: [], utilities: [] }, near = (w: Wall, x: number) => { const P = at(r, w, x, 0), k = nearWalls(q, P)[0]!; return k.dist < 400 && Math.abs(((angleOf(q, k.wall) - angleOf(r, w) + 540) % 360) - 180) < 20 ? k : undefined; };
  for (const o of r.openings) { const k = near(o.wall, o.x + o.w / 2); if (k && wallLength(q, k.wall) >= o.w) q.openings.push({ ...o, wall: k.wall, x: tenth(Math.max(0, Math.min(wallLength(q, k.wall) - o.w, k.x - o.w / 2))) }); }
  for (const u of r.utilities) { const k = near(u.wall, u.x); if (k) q.utilities.push({ ...u, wall: k.wall, x: tenth(k.x) }); }
  q.columns = r.columns.filter((c) => fits(q, [[c.x, c.y], [c.x + c.w, c.y], [c.x + c.w, c.y + c.d], [c.x, c.y + c.d]]));
  let n: Project = { ...p, room: q, items: [] }; for (const i of [...p.items].sort((a, b) => a.wall - b.wall || a.x - b.x)) { const k = isFree(i.wall) ? undefined : near(i.wall, i.x + i.spec.W / 2), c = isFree(i.wall) ? i : k && snap(n, { ...i, wall: k.wall }, k.x - i.spec.W / 2, 60); if (c && !itemProblems(n, c).length) n = { ...n, items: [...n.items, c] }; }
  return { p: n, lost: p.items.length - n.items.length };
}
/** Odayı yeni biçimle değiştirir. Biçimin çizildiği yer önemsizdir: eski odanın köşelerine de oturtulur, en çok nesnenin kaldığı yer seçilir. */
export function redraw(p: Project, pts: Vec2[]): { p: Project; lost: number } {
  const a = bounds(p.room), b = bounds({ ...p.room, pts }), X = [a.x0 - b.x0, a.x1 - b.x1], Y = [a.y1 - b.y1, a.y0 - b.y0], moves: Vec2[] = [[0, 0], ...Y.flatMap((y) => X.map((x): Vec2 => [x, y]))], score = (q: Project) => p.items.length - q.items.length + (p.room.openings.length - q.room.openings.length) * 0.6 + (p.room.utilities.length - q.room.utilities.length) * 0.3;
  return moves.map(([x, y]) => refit(p, pts.map(([u, v]): Vec2 => [tenth(u + x), tenth(v + y)]))).reduce((m, q) => (score(q.p) < score(m.p) - 0.01 ? q : m));
}
/** Hazır oda biçimleri; w ve d dış ölçü */
export type RoomForm = 'rect' | 'L' | 'cut' | 'T';
export function roomForm(f: RoomForm, w: number, d: number): Vec2[] {
  const a = Math.round((w * 0.42) / 50) * 50, b = Math.round((d * 0.42) / 50) * 50, c = Math.min(900, a, b), t = Math.round((w * 0.27) / 50) * 50;
  return f === 'L' ? [[0, d], [w, d], [w, b], [w - a, b], [w - a, 0], [0, 0]] : f === 'cut' ? [[0, d], [w - c, d], [w, d - c], [w, 0], [0, 0]] : f === 'T' ? [[0, d], [w, d], [w, b], [w - t, b], [w - t, 0], [t, 0], [t, b], [0, b]] : [[0, d], [w, d], [w, 0], [0, 0]];
}
/**
 * Oda çizerken farenin gösterdiği köşe: 45 derecenin katlarına ve ilk köşenin hizasına yapışır.
 * len: elle yazılan duvar boyu
 */
export function drawTo(pts: Vec2[], P: Vec2, o: { free?: boolean; reach?: number; step?: number; len?: number } = {}): Vec2 {
  const a = pts.at(-1), reach = o.reach ?? 80, step = o.free ? 1 : o.step ?? 10, r = (v: number) => Math.round(v / step) * step; if (!a) return [r(P[0]), r(P[1])];
  let dx = P[0] - a[0], dy = P[1] - a[1], L = Math.hypot(dx, dy); if (L < 1) return [...a]; let deg = (Math.atan2(dy, dx) * 180) / Math.PI; const near = Math.round(deg / 45) * 45, straight = !o.free && Math.abs(deg - near) < (near % 90 ? 5 : 9); if (straight) { L *= Math.cos(((deg - near) * Math.PI) / 180); deg = near; }
  const u: Vec2 = [tidyUnit(Math.cos((deg * Math.PI) / 180)), tidyUnit(Math.sin((deg * Math.PI) / 180))]; if (o.len) return [tenth(a[0] + u[0] * o.len), tenth(a[1] + u[1] * o.len)];
  let len = r(L); const f = pts[0]!; if (!o.free && pts.length > 1) for (const k of [0, 1] as const) if (Math.abs(u[k]) > 0.3) { const t = (f[k] - a[k]) / u[k]; if (t > 50 && Math.abs(t - L) < reach) { len = t; break; } }
  if (straight) return [tenth(a[0] + u[0] * len), tenth(a[1] + u[1] * len)]; dx = P[0]; dy = P[1]; return [r(dx), r(dy)];
}
const tidyUnit = (v: number) => (Math.abs(v) < 1e-9 ? 0 : v);
