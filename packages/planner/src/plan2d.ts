import { cev, sayi } from '@acik-dolap/dil';
import { aabb, apply, type Vec2 } from '@acik-dolap/engine';
import { paintedColors, yieldTo } from './fit.ts';
import { finish, splashOf } from './palette.ts';
import { splashArea, splashes } from './splash.ts';
import { cabinetIn, clearance, labels, plinthRuns, worktops, type Top } from './place.ts';
import { lights } from './production.ts';
import { UTILITY_NAMES, at, block, bounds, columnBlock, frontOf, isFree, itemBlock, outline, range, toWall, wallLetter, wallLength, wallName, walls, clip, columnShape, type Item, type Opening, type Project, type Room, type Wall } from './room.ts';

/** Ölçülü 2B çizim. Birim mm, y aşağı. Aynı çizim ekranda SVG, dosyada PDF olur. */
export type Prim =
  | { k: 'path'; pts: Vec2[]; close?: boolean; fill?: string; stroke?: string; w?: number; dash?: boolean }
  | { k: 'text'; at: Vec2; t: string; size: number; color?: string; bold?: boolean; align?: 'left' | 'center' | 'right'; /** saat yönünün tersine derece */ rot?: number; box?: string }
  | { k: 'dot'; at: Vec2; r: number; fill: string };
export interface Plan { title: string; prims: Prim[]; box: [number, number, number, number]; /** çizimin altındaki açıklamalar */ notes: string[] }
const LED = '#e8b100', INK = '#14181f', SOFT = '#5d6470', BLUE = '#1f3fd8', LIGHT = '#e6e8ec', UTIL = { water: '#2b7de0', drain: '#5d6470', power: '#c98a00', gas: '#c4281c' } as const;
const mm = (v: number) => sayi(v);

class Sheet {
  prims: Prim[] = []; box: Plan['box'] = [Infinity, Infinity, -Infinity, -Infinity];
  /** u: yazı ve çizgi birimi; çizimin büyüklüğüyle orantılı */
  constructor(readonly u: number) {}
  see(...p: Vec2[]) { for (const [x, y] of p) this.box = [Math.min(this.box[0], x), Math.min(this.box[1], y), Math.max(this.box[2], x), Math.max(this.box[3], y)]; }
  path(pts: Vec2[], o: Omit<Extract<Prim, { k: 'path' }>, 'k' | 'pts'>) { this.see(...pts); this.prims.push({ k: 'path', pts, ...o }); }
  rect(x0: number, y0: number, x1: number, y1: number, o: Omit<Extract<Prim, { k: 'path' }>, 'k' | 'pts'>) { this.path([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], { close: true, ...o }); }
  line(a: Vec2, b: Vec2, stroke = INK, w = 0.12, dash = false) { this.path([a, b], { stroke, w: w * this.u, ...(dash ? { dash } : {}) }); }
  text(at: Vec2, t: string, size = 1, o: Omit<Extract<Prim, { k: 'text' }>, 'k' | 'at' | 't' | 'size'> = {}) { const w = t.length * size * this.u * 0.6, h = size * this.u, l = o.align === 'left' ? 0 : o.align === 'right' ? w : w / 2; if (o.rot) { const a = (o.rot * Math.PI) / 180, X = (Math.abs(Math.cos(a)) * w) / 2 + h, Y = (Math.abs(Math.sin(a)) * w) / 2 + h * 0.3; this.see([at[0] - X, at[1] - Y], [at[0] + X, at[1] + Y]); } else this.see([at[0] - l, at[1] - h], [at[0] - l + w, at[1] + h * 0.3]); this.prims.push({ k: 'text', at, t, size: size * this.u, align: 'center', ...o }); }
  /** a–b arasında ölçü çizgisi; yazı çizginin ortasında ve ona paralel */
  dim(a: Vec2, b: Vec2, label = mm(Math.hypot(b[0] - a[0], b[1] - a[1])), color = INK) {
    const u = this.u, len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / len, dy = (b[1] - a[1]) / len, t = 0.45 * u, m: Vec2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], size = Math.min(1.5, Math.max(0.75, (len / u / Math.max(2, label.length)) * 1.5));
    let rot = Math.round((Math.atan2(-dy, dx) * 1800) / Math.PI) / 10; if (rot > 90) rot -= 180; if (rot <= -90) rot += 180; const r = (rot * Math.PI) / 180;
    this.line(a, b, color, 0.1); for (const p of [a, b]) this.line([p[0] - dy * t, p[1] + dx * t], [p[0] + dy * t, p[1] - dx * t], color, 0.14);
    this.text([m[0] - Math.sin(r) * 0.42 * u, m[1] - Math.cos(r) * 0.42 * u], label, size, { color, ...(rot ? { rot } : {}) });
  }
  chain(at: (v: number) => Vec2, cuts: number[], min = 8) { const c = [...new Set(cuts.map((v) => Math.round(v * 10) / 10))].sort((a, b) => a - b); c.slice(1).forEach((v, i) => { if (v - c[i]! >= min) this.dim(at(c[i]!), at(v), mm(v - c[i]!)); }); }
  done(title: string, notes: string[] = []): Plan { return { title, prims: this.prims, box: this.box, notes }; }
}

/** Kapının kanatları: çizilecek menteşe noktaları ve yayları, odadaki yerleriyle */
export function leaves(r: Room, o: Opening): { hinge: Vec2; arc: Vec2[] }[] {
  if (o.kind !== 'door' || o.leaf === 'slide' || o.leaf === 'none') return []; const side = o.out ? -1 : 1, one = (h: number, d: 1 | -1, w: number) => ({ hinge: at(r, o.wall, h, 0), arc: Array.from({ length: 13 }, (_, i): Vec2 => { const q = (i / 12) * (Math.PI / 2); return at(r, o.wall, h + d * w * Math.cos(q), side * w * Math.sin(q)); }) });
  return o.leaf === 'double' ? [one(o.x, 1, o.w / 2), one(o.x + o.w, -1, o.w / 2)] : [o.hinge === 'right' ? one(o.x + o.w, -1, o.w) : one(o.x, 1, o.w)];
}
/** Üstten görünüş. simple: küçük önizleme, ölçü ve yazı yok */
export function topPlan(p: Project, simple: boolean | 'harf' = false): Plan {
  const r = p.room, b = bounds(r), u = Math.max(b.w, b.d) / 62, s = new Sheet(u), F = ([x, y]: Vec2): Vec2 => [x, -y], poly = (q: Vec2[], o: Parameters<Sheet['path']>[1]) => s.path(q.map(F), { close: true, ...o }), wall = simple ? 1.6 * u : Math.max(100, 1.6 * u), box = (w: Wall, x0: number, x1: number, y0: number, y1: number, o: Parameters<Sheet['path']>[1]) => poly(block(r, w, x0, x1, y0, y1, 0, 0).p, o), lab = labels(p);
  poly(outline(r, wall), { fill: '#c9cdd4' }); poly(r.pts, { fill: '#ffffff', stroke: INK, w: 0.2 * u });
  for (const o of r.openings) { box(o.wall, o.x, o.x + o.w, -wall, 0, { fill: o.kind === 'door' ? '#ffffff' : '#cfe2f1', stroke: INK, w: 0.12 * u }); if (!simple) for (const l of leaves(r, o)) s.path([l.hinge, ...l.arc.slice().reverse()].map(F), { stroke: SOFT, w: 0.1 * u, dash: true }); }
  const posts = () => { for (const c of r.columns) poly(columnShape(c), { fill: '#c9cdd4', stroke: INK, w: 0.12 * u }); };
  const low = p.items.filter((i) => i.spec.mount !== 'wall'), high = p.items.filter((i) => i.spec.mount === 'wall'), front = (i: Item) => finish(frontOf(p.style, i)).color, top = finish(p.style.worktop).color, tops = worktops(p);
  for (const t of tops) poly([at(r, t.wall, t.x0, t.y0), at(r, t.wall, t.x1, t.y0), at(r, t.wall, t.f1, t.y1), at(r, t.wall, t.f0, t.y1)], { fill: simple ? top : '#f1f2f4', stroke: SOFT, w: 0.1 * u });
  for (const i of low) box(i.wall, i.x, i.x + i.spec.W, i.off ?? 0, (i.off ?? 0) + i.spec.D, i.spec.mount === 'tall' ? { fill: simple ? front(i) : '#dfe3ea', stroke: INK, w: 0.16 * u } : { ...(simple ? {} : { fill: i.spec.space ? '#ffffff' : '#f1f2f4' }), stroke: INK, w: (simple ? 0.12 : 0.16) * u });
  // kolon dolabın üstünde çizilir: dolap onun önünde kısalır. Kesik çizgi gövdenin arkasıdır
  for (const i of simple || !r.columns.length ? [] : low) { const y = yieldTo(r, i).setback; if (y) s.path([at(r, i.wall, i.x, y), at(r, i.wall, i.x + i.spec.W, y)].map(F), { stroke: SOFT, w: 0.1 * u, dash: true }); }
  posts();
  if (simple === 'harf') for (const w of walls(r)) { const [x, y] = F(at(r, w, wallLength(r, w) / 2, -wall - 1.7 * u)); s.text([x, y + 0.8 * u], wallLetter(w), 2.3, { bold: true, color: SOFT }); }
  if (simple) return s.done(cev('Üstten'));
  for (const t of tops) for (const c of t.cuts) { const w = Math.min(560, c.W - 60) / 2; box(t.wall, t.x0 + c.x - w, t.x0 + c.x + w, t.y1 - 560, t.y1 - 90, { stroke: SOFT, w: 0.1 * u, fill: '#ffffff' }); }
  for (const i of high) box(i.wall, i.x, i.x + i.spec.W, 0, i.spec.D, { stroke: BLUE, w: 0.12 * u, dash: true });
  for (const q of lights(p)) s.path([at(r, q.wall, q.x0, q.y - 9), at(r, q.wall, q.x1, q.y - 9)].map(F), { stroke: LED, w: 0.34 * u });
  for (const q of r.utilities) s.prims.push({ k: 'dot', at: F(at(r, q.wall, q.x, 40)), r: 0.5 * u, fill: UTIL[q.kind] });
  const tag = (i: Item, y: number, color: string) => { const a = F(at(r, i.wall, i.x + i.spec.W / 2, y)); s.text([a[0], a[1] + 0.45 * u], lab.get(i.id)!, i.spec.W < 120 ? 0.85 : 1.35, { bold: true, color, box: '#ffffff' }); };
  for (const i of low) tag(i, (i.off ?? 0) + i.spec.D * (i.spec.mount === 'tall' ? 0.5 : 0.78), INK); for (const i of high) tag(i, Math.min(170, i.spec.D / 2), BLUE);
  const rect = r.pts.length === 4 && [1, 2, 3].every((k) => Math.abs(wallLength(r, k) - wallLength(r, (k + 2) % 4)) < 1);
  for (const w of walls(r)) {
    const out = (d: number) => (v: number): Vec2 => F(at(r, w, v, -d)), L = wallLength(r, w), row = low.filter((i) => i.wall === w && i.off === undefined), clear = wall + 1.8 * u, m = F(at(r, w, L / 2, -wall / 2));
    s.text([m[0], m[1] + 0.42 * u], wallLetter(w), 1.15, { bold: true, color: SOFT });
    if (row.length) s.chain(out(clear), [0, L, ...row.flatMap((i) => [i.x, i.x + i.spec.W])]);
    if (!rect || w < 2 || row.length || r.openings.some((o) => o.wall === w)) s.dim(out(clear + (row.length ? 2.8 * u : 0))(0), out(clear + (row.length ? 2.8 * u : 0))(L));
  }
  for (const [w, off] of isles(p)) {
    const row = low.filter((i) => i.wall === w && i.off !== undefined && Math.abs(i.off - off) < 1), e = (y: number) => (v: number): Vec2 => F(at(r, w, v, y)); s.chain(e(off + row[0]!.spec.D + 2.4 * u), row.flatMap((i) => [i.x, i.x + i.spec.W]));
    for (const g of around(p, row)) s.dim(F(g.a), F(g.b), mm(g.v), BLUE);
  }
  return s.done(cev('Üstten görünüş'), [cev('Düz çizgi yerdeki, mavi kesik çizgi duvara asılı dolaplar. Ölçüler mm. Harfler duvarları gösterir.'), ...(lights(p).length ? [cev('Sarı çizgi LED çıtası.')] : []), ...(low.some((i) => yieldTo(r, i).setback) ? [cev('Kolonun ya da borunun önündeki dolabın gövdesi gri kesik çizgide biter; ön yüzü sıradadır.')] : []), ...(r.utilities.length ? [cev('Noktalar: {a}.', { a: [...new Set(r.utilities.map((q) => q.kind))].map((q) => `${UTILITY_NAMES[q]} (${{ water: cev('mavi'), drain: cev('gri'), power: cev('sarı'), gas: cev('kırmızı') }[q]})`).join(', ') })] : [])]);
}
/** Ada sıraları: yön ve arka hattı */
export function isles(p: Project): [Wall, number][] { const o: [Wall, number][] = []; for (const i of p.items) if (i.off !== undefined && !o.some(([w, y]) => w === i.wall && Math.abs(y - i.off!) < 1)) o.push([i.wall, i.off]); return o; }
/** Ada sırasının sol ve arka duvara uzaklığı: yerini zemine işaretlemeye yeter */
function around(p: Project, row: Item[]): { a: Vec2; b: Vec2; v: number }[] {
  const f = row[0]!, off = f.off!, empty = { ...p, items: [] }, D = f.spec.D, left = clearance(empty, f.wall, 0, -1, f.x, off + D * 0.4, off + D * 0.6, 0, 1000), back = clearance(empty, f.wall, 1, -1, off, f.x + 40, f.x + 80, 0, 1000), o: { a: Vec2; b: Vec2; v: number }[] = [], y = off + D / 2;
  if (left > 1 && left < 20_000) o.push({ a: at(p.room, f.wall, f.x - left, y), b: at(p.room, f.wall, f.x, y), v: left }); if (back > 1 && back < 20_000) o.push({ a: at(p.room, f.wall, f.x + 60, off - back), b: at(p.room, f.wall, f.x + 60, off), v: back });
  return o;
}

/** Bir duvarın (ya da ada sırasının) karşıdan ölçülü görünüşü */
export function elevationPlan(p: Project, wall: Wall, off?: number, name = cev('Ada')): Plan {
  const r = p.room, row = p.items.filter((i) => i.wall === wall && (off === undefined ? i.off === undefined : i.off !== undefined && Math.abs(i.off - off) < 1)).sort((a, b) => a.x - b.x), X0 = off === undefined ? 0 : row[0]!.x - 150, X1 = off === undefined ? wallLength(r, wall) : Math.max(...row.map((i) => i.x + i.spec.W)) + 150, top = off === undefined ? r.h : 1200, u = Math.max(X1 - X0, top * 1.25) / 62, s = new Sheet(u), Z = (z: number) => top - z, lab = labels(p), rect = (x0: number, z0: number, x1: number, z1: number, o: Parameters<Sheet['rect']>[4]) => s.rect(x0, Z(z1), x1, Z(z0), o), ends0 = off === undefined ? [X0, X1] : [];
  rect(X0, 0, X1, top, { fill: '#ffffff', stroke: INK, w: 0.2 * u });
  if (off === undefined) {
    // yandaki duvarın bu görünüşe giren dolapları
    for (const i of p.items) if (i.wall !== wall && i.off === undefined) { const b = itemBlock(p, i), q = b.p.map((v) => toWall(r, wall, v)), [y0, y1] = range(q, 1), [a, c] = range(q, 0).map((v) => Math.max(X0, Math.min(X1, v))) as Vec2; if (y0 < 620 && y1 > 0 && c - a > 1) rect(a, Math.max(b.z0, i.spec.mount === 'wall' ? 0 : p.style.leg), c, b.z1, { fill: LIGHT, stroke: '#c3c8d0', w: 0.08 * u }); }
    for (const o of r.openings.filter((q) => q.wall === wall)) { rect(o.x, o.sill, o.x + o.w, o.sill + o.h, { fill: o.kind === 'door' ? '#f3f1ea' : '#e2eef7', stroke: SOFT, w: 0.12 * u }); s.text([o.x + o.w / 2, Z(o.sill + o.h) + 2.2 * u], `${o.kind === 'door' ? cev('Kapı') : cev('Pencere')} ${mm(o.w)} × ${mm(o.h)}`, 0.9, { color: SOFT }); }
  }
  // duvara yakın kolon ve borular dolapların arkasında kalır
  const posts = off !== undefined ? [] : r.columns.flatMap((c) => { const q = clip(clip(columnBlock(c, 1).p.map((v) => toWall(r, wall, v)), 1, -50, 620), 0, X0, X1); if (q.length < 3) return []; const [a, b] = range(q, 0), [, d] = range(q, 1); return b - a > 1 ? [{ a, b, d, round: !!c.round }] : []; });
  for (const q of posts) rect(q.a, 0, q.b, top, { fill: '#e3e5e9', stroke: SOFT, w: 0.12 * u });
  const paint = paintedColors(p), mine = (o: number | undefined) => (off === undefined ? o === undefined : o !== undefined && Math.abs(o - off) < 1);
  for (const q of plinthRuns(p).filter((k) => k.wall === wall && mine(k.off))) rect(q.f0, 3, q.f1, p.style.leg, { fill: '#eceae3', stroke: SOFT, w: 0.08 * u });
  const wet = off === undefined ? splashes(p).filter((q) => q.wall === wall) : []; for (const q of wet) rect(q.x0, q.z0, q.x1, q.z1, { fill: '#eef3ee', stroke: SOFT, w: 0.08 * u });
  const tags: (() => void)[] = [], open: number[][] = [];
  for (const i of row) {
    const c = cabinetIn(p, i, paint), size = new Map(c.parts.map((q) => [q.key, q.size])), ghosts = c.ghosts;
    if (!i.spec.space) rect(i.x, i.z, i.x + i.spec.W, i.z + i.spec.H, { fill: '#fbfbf9', stroke: INK, w: 0.16 * u });
    for (const g of ghosts) rect(i.x + g.at[0], i.z + g.at[2], i.x + g.at[0] + g.size[0], i.z + g.at[2] + g.size[2], { fill: '#eceef1', stroke: SOFT, w: 0.12 * u });
    for (const q of c.instances) if (['front', 'cover', 'shelf'].includes(q.group)) { const b = aabb(q.m, size.get(q.part)!); if (q.group === 'shelf' && c.spec.zones.some((z) => z.kind === 'door')) continue; rect(i.x + b.min[0], i.z + b.min[2], i.x + b.max[0], i.z + b.max[2], { fill: '#fbfbf9', stroke: INK, w: 0.1 * u }); }
    for (const q of c.instances) if (q.group === 'front') {
      // kapağın deseni ve camı, dışarıdan bakınca
      const part = c.parts.find((k) => k.key === q.part)!, [w, , T] = part.size, P = (x: number, y: number): Vec2 => { const v = apply(q.m, [w - x, y, T]); return [i.x + v[0], Z(i.z + v[2])]; }, box = (x: number, y: number, a: number, b: number, fill?: string) => s.path([P(x, y), P(x + a, y), P(x + a, y + b), P(x, y + b)], { close: true, stroke: SOFT, w: 0.07 * u, ...(fill ? { fill } : {}) });
      for (const f of part.face ?? []) if (f.kind === 'pocket') box(f.at[0], f.at[1], f.size[0], f.size[1]); else s.line(P(f.a[0], Math.max(0, f.a[1])), P(f.b[0], Math.min(part.size[1], f.b[1])), SOFT, 0.06);
      for (const o of part.ops) if (o.kind === 'cutout') box(w - o.at[0] - o.size[0], o.at[1], o.size[0], o.size[1], '#dcebf5');
    }
    // arkalıkta açılan yerler, kapağın arkasında kesik çizgiyle
    const back = c.instances.find((q) => q.id === 'arka'); if (back) for (const w of c.windows) { const a = apply(back.m, [w.x, w.z, 0]); open.push([i.x + a[0], i.z + a[2], w.w, w.h]); rect(i.x + a[0], i.z + a[2], i.x + a[0] + w.w, i.z + a[2] + w.h, { stroke: BLUE, w: 0.12 * u, dash: true }); }
    tags.push(() => s.text([i.x + i.spec.W / 2, Z(i.z + (i.spec.mount === 'base' ? i.spec.H - 1.9 * u : i.spec.H / 2)) + 0.6 * u], lab.get(i.id)!, i.spec.W < 120 ? 0.85 : 1.7, { bold: true, color: BLUE, box: '#ffffff' }));
  }
  for (const q of posts) tags.push(() => s.text([(q.a + q.b) / 2, Z(top) + 2.2 * u], q.round ? cev('Boru Ø{d}', { d: mm(q.b - q.a) }) : cev('Kolon {w} × {d}', { w: mm(q.b - q.a), d: mm(q.d) }), 0.9, { color: SOFT, box: '#ffffff' }));
  tags.forEach((f) => f()); const led = off === undefined ? lights(p).filter((q) => q.wall === wall) : []; for (const q of led) rect(q.x0, q.z - p.style.light, q.x1, q.z, { fill: '#fff3c9', stroke: INK, w: 0.12 * u });
  const tops = worktops(p).filter((t) => t.wall === wall && t.island === (off !== undefined) && (off === undefined || (t.y0 <= off + 1 && t.y1 > off))); for (const t of tops) rect(t.f0, t.z, t.f1, t.z + t.t, { fill: '#d8c7ab', stroke: INK, w: 0.14 * u });
  if (off === undefined) for (const q of r.utilities.filter((k) => k.wall === wall)) { s.prims.push({ k: 'dot', at: [q.x, Z(q.z)], r: 0.6 * u, fill: UTIL[q.kind] }); s.text([q.x + u, Z(q.z) + 0.35 * u], cev('{ad}: soldan {x}, yerden {z}', { ad: UTILITY_NAMES[q.kind], x: mm(q.x), z: mm(q.z) }), 0.85, { align: 'left', color: UTIL[q.kind], box: '#ffffff' }); }
  const floor = row.filter((i) => i.spec.mount !== 'wall'), up = row.filter((i) => i.spec.mount === 'wall'), ends = (v: Item[]) => v.flatMap((i) => [i.x, i.x + i.spec.W]);
  if (floor.length) s.chain((v) => [v, top + 2.6 * u], [...ends0, ...ends(floor)]); if (up.length) s.chain((v) => [v, -1.6 * u], [...ends0, ...ends(up)]); if (off === undefined) s.dim([X0, top + 5.6 * u], [X1, top + 5.6 * u]);
  const near = (v: number[]) => { const o: number[] = []; for (const q of [...new Set(v)].sort((a, b) => a - b)) if (!o.length || q - o.at(-1)! > 8) o.push(q); return o; }, zs = near([0, ...(off === undefined ? [r.h] : []), ...floor.filter((i) => i.spec.mount === 'base').flatMap((i) => [i.z, i.z + i.spec.H]), ...tops.map((t) => t.z + t.t), ...up.filter((i) => i.spec.space !== 'hood').flatMap((i) => [i.z, i.z + i.spec.H]), ...led.map((q) => q.z - p.style.light)]);
  s.chain((v) => [X0 - 2.2 * u, Z(v)], zs, 20); const tall = floor.filter((i) => i.spec.mount === 'tall'); if (tall.length) s.dim([X1 + 2.8 * u, Z(0)], [X1 + 2.8 * u, Z(Math.max(...tall.map((i) => i.z + i.spec.H)))]);
  return s.done(isFree(wall) ? name : wallName(wall), [off === undefined ? cev('Duvara karşıdan bakış. Ölçüler soldan sağa, yerden yukarı, mm.') : cev('Adanın önüne karşıdan bakış. Ölçüler soldan sağa, yerden yukarı, mm.'), ...(open.length ? [cev('Mavi kesik çizgi arkalıkta tesisat için açılan yerdir. Soldan ve yerden sol alt köşeleri: {a}.', { a: open.map(([x, z, w, h]) => `${mm(x!)} / ${mm(z!)} (${mm(w!)} × ${mm(h!)})`).join(', ') })] : []), ...(wet.length ? [cev('Tezgâh arası, {name}, soldan sağa: {a}. Toplam {a2} m².', { name: splashOf(p.style.splash!).name, a: wet.map((q) => `${mm(q.x1 - q.x0)} × ${mm(q.z1 - q.z0)}`).join(', '), a2: sayi(splashArea(wet), 2) })] : [])]);
}

/** Tezgâhçıya verilecek ölçülü tezgâh */
export function worktopPlan(t: Top, name: string): Plan {
  const o = Math.min(t.x0, t.f0), L = Math.max(t.x1, t.f1) - o, D = t.y1 - t.y0, u = Math.max(L, D * 2.6) / 62, s = new Sheet(u), slant = Math.abs(t.x0 - t.f0) > 1 || Math.abs(t.x1 - t.f1) > 1, sh = t.x0 - o; s.path([[t.x0 - o, 0], [t.x1 - o, 0], [t.f1 - o, D], [t.f0 - o, D]], { close: true, fill: '#f1ece2', stroke: INK, w: 0.22 * u });
  for (const q of t.cuts) { const c = { ...q, x: q.x + sh }, w = Math.min(560, c.W - 60) / 2, y0 = Math.max(60, D - 560), y1 = D - 90; s.rect(c.x - w, y0, c.x + w, y1, { fill: '#ffffff', stroke: SOFT, w: 0.12 * u, dash: true }); s.line([c.x, -1.2 * u], [c.x, D + u], BLUE, 0.1, true); s.text([c.x, (y0 + y1) / 2 + 0.4 * u], c.kind === 'sink' ? cev('Evye') : cev('Ocak'), 1.2, { bold: true }); }
  for (const c of t.columns) { const a = c.x0 + sh, b = c.x1 + sh; s.rect(a, c.y0, b, c.y1, { fill: '#e3e5e9', stroke: '#c4281c', w: 0.16 * u }); s.text([(a + b) / 2, c.y1 + 1.5 * u], cev('{ad}: soldan {x}, {w} × {d}', { ad: c.round ? cev('Boru') : cev('Kolon'), x: mm(c.x0), w: mm(b - a), d: mm(c.y1) }), 0.95, { color: '#c4281c', box: '#ffffff' }); }
  const cuts = [...t.cuts].sort((a, b) => a.x - b.x); cuts.forEach((c, i) => s.dim([sh, D + (2.6 + i * 2.6) * u], [sh + c.x, D + (2.6 + i * 2.6) * u], mm(c.x), BLUE));
  const low = D + (2.6 + cuts.length * 2.6) * u; s.dim([t.f0 - o, low], [t.f1 - o, low]); if (slant) s.dim([t.x0 - o, -2.6 * u], [t.x1 - o, -2.6 * u]); s.dim([-1.8 * u, 0], [-1.8 * u, D]);
  for (const [on, x, f, right] of [[t.joint.left, t.x0 - o, t.f0 - o, false], [t.joint.right, t.x1 - o, t.f1 - o, true]] as const) if (on) { s.line([x, 0], [f, D], '#c4281c', 0.5); s.text([(right ? Math.min(x, f) - 0.8 * u : Math.max(x, f) + 0.8 * u), 1.6 * u], cev('Köşe birleşimi'), 0.95, { color: '#c4281c', align: right ? 'right' : 'left' }); }
  return s.done(`${name}: ${mm(L)} × ${mm(D)} × ${mm(t.t)} mm`, [t.island ? cev('Alt kenar dolap önüdür; iki uzun kenar da görünür.') : cev('Üst kenar duvara, alt kenar odaya bakar.'), ...(t.cuts.length ? [cev('Mavi ölçü, cihazın merkezini sol arka uçtan verir. Kesik çizgi temsilidir: deliği cihazın kendi şablonuna göre açtır.')] : []), ...(t.columns.length ? [cev('Kırmızı alan tezgâhın içinden geçen kolon ya da borudur. Yerinde ölçüp her yandan 3 mm pay bırakarak kestir, arasını silikonla kapat.')] : []), ...(slant ? [cev('Eğik uç, duvar açısına göre kesilir. Tezgâhçı kesmeden önce köşenin açısını yerinde ölçsün.')] : []), ...(L > 4100 ? [cev('4100 mm’den uzun: tek parça levha bulunmayabilir, ek yerini tezgâhçıyla kararlaştır.')] : [])]);
}
/** Kurulum için gereken bütün 2B çizimler */
export function layoutPlans(p: Project): { views: Plan[]; tops: Plan[] } {
  const views = [topPlan(p)];
  for (const w of walls(p.room)) if (p.items.some((i) => i.wall === w)) views.push(elevationPlan(p, w));
  const lab = labels(p), rows = isles(p); rows.forEach(([w, off], k) => views.push(elevationPlan(p, w, off, rows.length > 1 ? cev('Ada {a}: {a2}', { a: k + 1, a2: p.items.filter((i) => i.wall === w && Math.abs(i.off! - off) < 1).sort((a, b) => a.x - b.x).map((i) => lab.get(i.id)).join(', ') }) : cev('Ada'))));
  return { views, tops: worktops(p).map((t, i) => worktopPlan(t, cev('Tezgâh {a}, {a2}', { a: i + 1, a2: t.island ? cev('ada') : wallName(t.wall) }))) };
}
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!), n1 = (v: number) => (Math.round(v * 10) / 10).toString();
export function planSvg(d: Plan, pad = 40): string {
  const [x0, y0, x1, y1] = d.box, o = d.prims.map((q) => {
    if (q.k === 'dot') return `<circle cx="${n1(q.at[0])}" cy="${n1(q.at[1])}" r="${n1(q.r)}" fill="${q.fill}"/>`;
    if (q.k === 'path') return `<path d="M${q.pts.map((p) => p.map(n1).join(' ')).join('L')}${q.close ? 'Z' : ''}" fill="${q.fill ?? 'none'}"${q.stroke ? ` stroke="${q.stroke}" stroke-width="${n1(q.w ?? 4)}"${q.dash ? ` stroke-dasharray="${n1((q.w ?? 4) * 5)} ${n1((q.w ?? 4) * 4)}"` : ''}` : ''}/>`;
    const a = q.align === 'left' ? 'start' : q.align === 'right' ? 'end' : 'middle';
    return `<text x="${n1(q.at[0])}" y="${n1(q.at[1])}" font-size="${n1(q.size)}" text-anchor="${a}" fill="${q.color ?? INK}"${q.bold ? ' font-weight="700"' : ''}${q.rot ? ` transform="rotate(${-q.rot} ${n1(q.at[0])} ${n1(q.at[1])})"` : ''}${q.box ? ` stroke="${q.box}" stroke-width="${n1(q.size / 4)}" paint-order="stroke"` : ''}>${esc(q.t)}</text>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n1(x0 - pad)} ${n1(y0 - pad)} ${n1(x1 - x0 + 2 * pad)} ${n1(y1 - y0 + 2 * pad)}" font-family="inherit" role="img" aria-label="${esc(d.title)}">${o.join('')}</svg>`;
}
