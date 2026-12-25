import { cev } from '@acik-dolap/dil';
import { limitsOf, type Vec2, type Vec3 } from '@acik-dolap/engine';
import { bays, canStand, hold, hoods, mates, type Held, type Ray } from './drag.ts';
import { cabinetIn, detach, gapsAround, itemProblems, orient, setWidth, snap, stopsOf, uid, withCover } from './place.ts';
import { angleOf, at, freeWall, itemBlock, line, toWall, wallLength, walls, type Item, type Project } from './room.ts';
/**
 * BİRLİKTE SEÇİLEN DOLAPLAR. Aralarındaki yer hiç değişmeden tek parça gibi kayar, döner, çoğalır.
 * Duvardaki sıra yer açmak için komşularını iter; odanın ortasındaki ada bütün yönleriyle birlikte gider.
 */
const high = (i: Item) => i.spec.mount === 'wall', round = (v: number) => Math.round(v * 10) / 10, right = (i: Item) => i.x + i.spec.W;
const without = (p: Project, m: readonly Item[]): Project => { const ids = new Set(m.map((k) => k.id)); return { ...p, items: p.items.filter((k) => !ids.has(k.id)) }; };
/** Yerindekileri değiştirir, yenileri sona ekler */
const merge = (p: Project, m: readonly Item[]): Project => { const n = new Map(m.map((k) => [k.id, k])), items = p.items.map((k) => { const v = n.get(k.id); n.delete(k.id); return v ?? k; }); return { ...p, items: [...items, ...n.values()] }; };
const trouble = (rest: Project, m: readonly Item[]) => { for (const k of m) { const t = itemProblems(rest, k)[0]; if (t) return t; } return undefined; };
/** Adada cihaz yeri de komşusunun arka paneli kadar derinleşir: önler ve arkalar aynı hizada kalır, tezgâhta basamak olmaz */
const back = (p: Project, i: Item, on: boolean): Item => (!!i.spec.covers?.back !== on ? withCover(p, i, 'back', on)! : i);
export type Seat = { p: Project; bad?: string };

/** Tutulan dolapla birlikte gidenler: aynı duvardakiler, tutulan adadaysa bütün ada parçaları */
export function team(p: Project, ids: readonly string[], key: string): Item[] {
  const i = p.items.find((k) => k.id === key); return i ? [i, ...p.items.filter((k) => k.id !== key && ids.includes(k.id) && (i.off === undefined ? k.wall === i.wall && k.off === undefined : k.off !== undefined))] : [];
}
/** Dolabın bitişik sırası; alt ve boy dolaplar bir sıra, üst dolaplar ayrı sıradır */
export function rowOf(p: Project, key: string): string[] {
  const i = p.items.find((k) => k.id === key); if (!i) return []; const all = [i, ...p.items.filter((k) => mates(k, i))].sort((a, b) => a.x - b.x); let a = all.indexOf(i), b = a; while (a > 0 && all[a]!.x - right(all[a - 1]!) < 5) a--; while (b < all.length - 1 && all[b + 1]!.x - right(all[b]!) < 5) b++; return all.slice(a, b + 1).map((k) => k.id);
}
/** Sıranın iki yanındaki boşluk ve toplam genişlik; yer: sıranın uçları */
export interface Span { wall: number; x0: number; x1: number; left: number; right: number; off: number; D: number; z0: number; z1: number }
export function spanOf(p: Project, m: readonly Item[]): Span | undefined {
  const i = m[0]; if (!i || m.some((k) => k.wall !== i.wall || Math.abs((k.off ?? 0) - (i.off ?? 0)) > 1)) return undefined;
  // duvara tam değen dolabın yanında engel bulunmaz: boşluk sıfırdır
  const near = (v: number) => (Number.isFinite(v) ? v : 0), rest = without(p, m), x0 = Math.min(...m.map((k) => k.x)), x1 = Math.max(...m.map(right)), g = m.map((k) => ({ k, g: gapsAround({ ...rest, items: [...rest.items, k] }, k) }));
  return { wall: i.wall, x0, x1, left: Math.min(...g.map(({ g: q }) => near(q.left))), right: Math.min(...g.map(({ g: q }) => near(q.right))), off: i.off ?? 0, D: Math.max(...m.map((k) => k.spec.D)), z0: Math.min(...m.map((k) => k.z)), z1: Math.max(...m.map((k) => k.z + k.spec.H)) };
}

// ---------------------------------------------------------------- yer bulma
/** Sıradaki komşuları iki yana iterek yer açar. m: x’leri tutulan dolaba göre */
function shoveTeam(p: Project, rest: Project, m: readonly Item[], raw: number): Project | undefined {
  const rows = [m.filter((k) => !high(k)), m.filter(high)].filter((q) => q.length).map((q) => {
    const a = Math.min(...q.map((k) => k.x)), W = Math.max(...q.map(right)) - a, z = Math.min(...q.map((k) => k.z)), { blind: _b, space: _s, covers: _c, ...spec } = q[0]!.spec, v: Item = { ...q[0]!, id: 'sira', x: raw + a, z, spec: { ...spec, W, D: Math.max(...q.map((k) => k.spec.D)), H: Math.max(...q.map((k) => k.z + k.spec.H)) - z, ...(q.every((k) => k.spec.space === 'filler') ? { space: 'filler' as const } : {}) } }, c = v.x + W / 2;
    const away = ([s, e]: [number, number]) => Math.max(s - c, c - e, 0), bay = bays(rest, v).filter(([s, e]) => e - s >= W - 0.5).sort((s, e) => away(s) - away(e))[0]; if (!bay) return undefined;
    const mid = (k: Item) => k.x + k.spec.W / 2, near = rest.items.filter((k) => mates(k, v) && mid(k) > bay[0] && mid(k) < bay[1]).sort((s, e) => s.x - e.x), L = near.filter((k) => mid(k) < c).reverse(), R = near.filter((k) => mid(k) >= c), sum = (l: Item[]) => l.reduce((s, k) => s + k.spec.W, 0); return { a, W, L, R, lo: bay[0] + sum(L) - a, hi: bay[1] - sum(R) - W - a };
  });
  if (rows.some((q) => !q)) return undefined; const all = rows.map((q) => q!), lo = Math.max(...all.map((q) => q.lo)), hi = Math.min(...all.map((q) => q.hi)); if (lo > hi + 0.5) return undefined;
  const X = Math.max(lo, Math.min(hi, raw)), pos = new Map<string, number>(); for (const q of all) { let e = X + q.a; for (const k of q.L) { if (right(k) <= e + 0.05) break; e -= k.spec.W; pos.set(k.id, e); } e = X + q.a + q.W; for (const k of q.R) { if (k.x >= e - 0.05) break; pos.set(k.id, e); e += k.spec.W; } }
  const moved = m.map((k) => orient(p.room, { ...k, x: round(X + k.x) })), n = merge(p, [...moved, ...rest.items.filter((k) => pos.has(k.id)).map((k) => ({ ...k, x: round(pos.get(k.id)!) }))]);
  return n.items.some((k) => (pos.has(k.id) || moved.some((q) => q.id === k.id)) && itemProblems(n, k).length) ? undefined : n;
}
interface Options { off?: number | undefined; reach?: number; free?: boolean }
/** v: tutulan dolabın istenen duvardaki hâli, m[0]: şimdiki hâli. Bütün takım, tutulan dolapla birlikte oturur. */
export function settleTeam(p: Project, m: readonly Item[], v: Item, rawX: number, o: Options = {}): Seat {
  const r = p.room, i = m[0]!, rest = without(p, m), reach = o.reach ?? 60;
  if (v.off !== undefined) {
    const mixed = m.some((k) => !k.spec.space), free = m.map((k) => (k.off === undefined ? back(p, detach(r, k), mixed || !!k.spec.covers?.back) : k)), g = free[0]!, off = o.off ?? v.off, shift = (x: number, y: number) => { const A = at(r, v.wall, x, y), B = at(r, g.wall, g.x, g.off!), d: Vec2 = [A[0] - B[0], A[1] - B[1]]; return free.map((k) => { const l = line(r, k.wall); return { ...k, x: round(k.x + d[0] * l.u[0] + d[1] * l.u[1]), off: round(k.off! + d[0] * l.n[0] + d[1] * l.n[1]) }; }); };
    const raw = shift(rawX, off); if (!o.free) { const s = snap(rest, v, rawX, reach, off), n = shift(s.x, s.off!); if (!trouble(rest, n)) return { p: merge(p, n) }; } const bad = trouble(rest, raw); return { p: merge(p, raw), ...(bad ? { bad } : {}) };
  }
  const dz = m.every(high) ? v.z - i.z : 0, rel = m.map((k, n): Item => { if (!n) return { ...v, x: 0 }; const { off: _, ...q } = back(p, k, false); return { ...q, wall: v.wall, x: k.x - i.x, z: k.z + dz }; });
  const L = wallLength(r, v.wall), lo = -Math.min(...rel.map((k) => k.x)), hi = L - Math.max(...rel.map(right)), put = (X: number) => rel.map((k) => orient(r, { ...k, x: round(X + k.x) })), test = (X: number) => trouble(rest, put(X)), raw = Math.max(lo, Math.min(Math.max(lo, hi), rawX));
  if (hi < lo - 0.5) return { p: merge(p, put(raw)), bad: cev('Bu duvar seçilen sıra için kısa.') };
  if (o.free && !test(Math.round(raw))) return { p: merge(p, put(Math.round(raw))) };
  const by = (a: number, b: number) => Math.abs(a - raw) - Math.abs(b - raw), stops = rel.map((k) => { const s = stopsOf(rest, k); return { hard: s.hard.map((q) => q - k.x), soft: s.soft.map((q) => q - k.x) }; }), inside = (X: number) => X >= lo - 0.5 && X <= hi + 0.5, hard = [lo, hi, ...stops.flatMap((s) => s.hard)].filter(inside).sort(by), soft = stops.flatMap((s) => s.soft).filter(inside).sort(by), grid = Math.max(lo, Math.min(hi, Math.round(raw / 10) * 10));
  // tutulup az oynatılan sıra kendi yerinde kalır
  const same = v.wall === i.wall && i.off === undefined, home = same && Math.abs(i.x - raw) < reach / 2 && !test(i.x) ? i.x : undefined, X = home ?? hard.find((q) => Math.abs(q - raw) <= reach && !test(q)) ?? soft.find((q) => Math.abs(q - raw) <= reach / 2 && !test(q)) ?? (test(grid) ? hard.find((q) => !test(q)) : grid), costA = X === undefined ? Infinity : Math.abs(X - raw);
  if (costA > reach) { const b = shoveTeam(p, rest, rel, raw); if (b) { const cost = b.items.reduce((s, k) => { const old = k.id === i.id ? raw : p.items.find((q) => q.id === k.id)?.x; return old === undefined || (k.id !== i.id && m.some((q) => q.id === k.id)) ? s : s + Math.abs(k.x - old) * (k.id === i.id ? 1 : 0.15); }, 0); if (cost < costA) return { p: b }; } }
  if (X !== undefined && costA < 900) return { p: merge(p, put(X)) }; return { p: merge(p, put(grid)), bad: test(grid) ?? cev('Bu duvarda yer yok.') };
}
/** Birlikte seçilenleri tutar; sürükleme kuralları tek dolapla aynıdır */
export function holdTeam(p: Project, ids: readonly string[], key: string, ray: Ray, flat: boolean, hit?: Vec3): Held | undefined {
  const h = hold(p, key, ray, flat, hit), m = team(p, ids, key); if (!h || m.length < 2) return h; const i = m[0]!, lined = m.every((k) => k.wall === i.wall && Math.abs((k.off ?? 0) - (i.off ?? 0)) < 1);
  return { ...h, stand: m.every(canStand) && (lined || i.off !== undefined), lean: lined, sit: (v, x, o) => settleTeam(p, m, v, x, o) };
}
/** Ok tuşları ve ölçü kutuları: birlikte tam bu kadar kayar, gerekirse komşuları iter */
export function moveTeam(p: Project, ids: readonly string[], key: string, dx: number, dy = 0): Project | undefined {
  const m = team(p, ids, key), i = m[0]; if (!i) return undefined; const rest = without(p, m);
  if (i.off !== undefined) { const q = settleTeam(p, m, i, i.x + dx, { off: i.off + dy, free: true }); return q.bad ? undefined : q.p; }
  const n = m.map((k) => orient(p.room, { ...k, x: round(k.x + dx) })), q = trouble(rest, n) ? shoveTeam(p, rest, m.map((k) => ({ ...k, x: k.x - i.x })), i.x + dx) : merge(p, n); return q && hoods(p, q);
}
/** Adayı bir bütün olarak döndürür */
export function turnTeam(p: Project, ids: readonly string[], key: string, deg: number): Project | undefined {
  const m = team(p, ids, key), r = p.room; if (!m[0] || m[0].off === undefined) return undefined;
  const box = m.map((k) => itemBlock(p, k).box), C: Vec2 = [(Math.min(...box.map((b) => b[0])) + Math.max(...box.map((b) => b[2]))) / 2, (Math.min(...box.map((b) => b[1])) + Math.max(...box.map((b) => b[3]))) / 2], a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  const n = m.map((k): Item => { const [X, Y] = at(r, k.wall, k.x + k.spec.W / 2, k.off! + k.spec.D / 2), dx = X - C[0], dy = Y - C[1], wall = freeWall(angleOf(r, k.wall) + deg), [x, y] = toWall(r, wall, [C[0] + dx * c - dy * s, C[1] + dx * s + dy * c]); return { ...k, wall, x: round(x - k.spec.W / 2), off: round(y - k.spec.D / 2) }; });
  return trouble(without(p, m), n) ? undefined : merge(p, n);
}
/** Seçilenlerin kopyasını yanına, olmazsa sığdığı ilk duvara koyar. Kopyaların kimlikleri de döner. */
export function copyTeam(p: Project, ids: readonly string[], key: string): { p: Project; ids: string[] } | undefined {
  const m = team(p, ids, key), i = m[0]; if (!i) return undefined; const c = m.map((k): Item => ({ ...structuredClone(k), id: uid() })), v = c[0]!, done = (q: Seat) => (q.bad ? undefined : { p: q.p, ids: c.map((k) => k.id) });
  if (i.off !== undefined) {
    const b = m.map((k) => itemBlock(p, k).p.map((q) => toWall(p.room, i.wall, q))).flat(), X = b.map((q) => q[0]), Y = b.map((q) => q[1]), W = Math.max(...X) - Math.min(...X), D = Math.max(...Y) - Math.min(...Y);
    for (const [dx, dy] of [[W, 0], [-W, 0], [0, D + 900], [0, -D - 900]] as const) { const q = done(settleTeam(p, c, v, i.x + dx, { off: i.off + dy, free: true })); if (q) return q; } return undefined;
  }
  const x0 = Math.min(...m.map((k) => k.x)), W = Math.max(...m.map(right)) - x0; for (const dx of [W, -W]) { const q = settleTeam(p, c, v, i.x + dx, { reach: 400 }); if (!q.bad) return done(q); }
  for (const wall of walls(p.room).filter((w) => w !== i.wall).sort((a, b) => wallLength(p.room, b) - wallLength(p.room, a))) { const q = done(settleTeam(p, c, { ...v, wall }, (wallLength(p.room, wall) - W) / 2 + i.x - x0, { reach: 1e5 })); if (q) return q; }
  return undefined;
}
const FIXED = new Set(['oven', 'tallOven', 'fridge']);
/** Yan yana duran dolapların gövde genişliğini eşitler; sıranın iki ucu yerinde kalır. Olmuyorsa nedeni döner. */
export function evenWidths(p: Project, ids: readonly string[]): Project | string {
  const m = p.items.filter((k) => ids.includes(k.id)).sort((a, b) => a.x - b.x), i = m[0], tF = p.style.tFront; if (!i || m.length < 2) return cev('En az iki dolap seç.');
  if (m.some((k) => k !== i && !mates(k, i))) return cev('Yalnız aynı sıradaki dolaplar eşitlenir.'); if (m.some((k) => k.spec.space || k.spec.blind || FIXED.has(k.spec.type))) return cev('Cihaz ve köşe dolaplarının genişliği eşitlenmez.'); if (m.some((k, n) => n && k.x - right(m[n - 1]!) > 5)) return cev('Dolaplar yan yana ve bitişik olmalı.');
  const pad = (k: Item) => (k.spec.covers?.left ? tF : 0) + (k.spec.covers?.right ? tF : 0), body = Math.floor(((right(m.at(-1)!) - i.x - m.reduce((s, k) => s + pad(k), 0)) / m.length) * 10 + 1e-6) / 10; if (m.some((k) => { const l = limitsOf(k.spec).W; return body < l[0] || body > l[1]; })) return cev('Her birine {body} mm düşüyor; bu ölçü sınırın dışında.', { body: Math.round(body) });
  let x = i.x; const n = m.map((k): Item => { const spec = structuredClone(k.spec); setWidth(spec, round(body + pad(k)), tF); const q = { ...k, spec, x: round(x) }; x += spec.W; return q; }), q = merge(p, n);
  const err = n.map((k) => cabinetIn(p, k).notices.find((t) => t.level === 'error')?.text).find(Boolean); return err ?? hoods(p, q);
}
