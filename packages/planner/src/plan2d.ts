import { aabb, type Vec2 } from '@acik-dolap/engine';
import { finish } from './palette.ts';
import { cabinetOf, labels, plinthRuns, worktops, type Top } from './place.ts';
import { UTILITY_NAMES, WALL_NAMES, itemBox, toWall, wallBox, wallLength, type Item, type Project, type Wall } from './room.ts';

/** Ölçülü 2B çizim. Birim mm, y aşağı. Aynı çizim ekranda SVG, dosyada PDF olur. */
export type Prim =
  | { k: 'path'; pts: Vec2[]; close?: boolean; fill?: string; stroke?: string; w?: number; dash?: boolean }
  | { k: 'text'; at: Vec2; t: string; size: number; color?: string; bold?: boolean; align?: 'left' | 'center' | 'right'; up?: boolean; box?: string }
  | { k: 'dot'; at: Vec2; r: number; fill: string };
export interface Plan { title: string; prims: Prim[]; box: [number, number, number, number]; /** çizimin altındaki açıklamalar */ notes: string[] }
const INK = '#14181f', SOFT = '#5d6470', BLUE = '#1f3fd8', LIGHT = '#e6e8ec', UTIL = { water: '#2b7de0', drain: '#5d6470', power: '#c98a00', gas: '#c4281c' } as const;
const mm = (v: number) => (Math.round(v * 10) / 10).toString().replace('.', ',');

class Sheet {
  prims: Prim[] = []; box: Plan['box'] = [Infinity, Infinity, -Infinity, -Infinity];
  /** u: yazı ve çizgi birimi; çizimin büyüklüğüyle orantılı */
  constructor(readonly u: number) {}
  see(...p: Vec2[]) { for (const [x, y] of p) this.box = [Math.min(this.box[0], x), Math.min(this.box[1], y), Math.max(this.box[2], x), Math.max(this.box[3], y)]; }
  path(pts: Vec2[], o: Omit<Extract<Prim, { k: 'path' }>, 'k' | 'pts'>) { this.see(...pts); this.prims.push({ k: 'path', pts, ...o }); }
  rect(x0: number, y0: number, x1: number, y1: number, o: Omit<Extract<Prim, { k: 'path' }>, 'k' | 'pts'>) { this.path([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], { close: true, ...o }); }
  line(a: Vec2, b: Vec2, stroke = INK, w = 0.12, dash = false) { this.path([a, b], { stroke, w: w * this.u, ...(dash ? { dash } : {}) }); }
  text(at: Vec2, t: string, size = 1, o: Omit<Extract<Prim, { k: 'text' }>, 'k' | 'at' | 't' | 'size'> = {}) { const w = t.length * size * this.u * 0.6, h = size * this.u, l = o.align === 'left' ? 0 : o.align === 'right' ? w : w / 2; if (o.up) this.see([at[0] - h, at[1] - w / 2], [at[0] + h * 0.3, at[1] + w / 2]); else this.see([at[0] - l, at[1] - h], [at[0] - l + w, at[1] + h * 0.3]); this.prims.push({ k: 'text', at, t, size: size * this.u, align: 'center', ...o }); }
  /** a–b arasında ölçü çizgisi; yazı çizginin ortasında, düşey çizgide dönük */
  dim(a: Vec2, b: Vec2, label = mm(Math.hypot(b[0] - a[0], b[1] - a[1])), color = INK) {
    const u = this.u, up = Math.abs(b[0] - a[0]) < Math.abs(b[1] - a[1]), t = 0.45 * u, m: Vec2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], len = Math.hypot(b[0] - a[0], b[1] - a[1]), size = Math.min(1.5, Math.max(0.75, (len / u / Math.max(2, label.length)) * 1.5));
    this.line(a, b, color, 0.1); for (const p of [a, b]) this.line(up ? [p[0] - t, p[1]] : [p[0], p[1] - t], up ? [p[0] + t, p[1]] : [p[0], p[1] + t], color, 0.14);
    this.text(up ? [m[0] - 0.4 * u, m[1]] : [m[0], m[1] - 0.45 * u], label, size, { color, ...(up ? { up: true } : {}) });
  }
  chain(at: (v: number) => Vec2, cuts: number[], min = 8) { const c = [...new Set(cuts.map((v) => Math.round(v * 10) / 10))].sort((a, b) => a - b); c.slice(1).forEach((v, i) => { if (v - c[i]! >= min) this.dim(at(c[i]!), at(v), mm(v - c[i]!)); }); }
  done(title: string, notes: string[] = []): Plan { return { title, prims: this.prims, box: this.box, notes }; }
}

/** Üstten görünüş. simple: küçük önizleme, ölçü ve yazı yok */
export function topPlan(p: Project, simple = false): Plan {
  const r = p.room, u = Math.max(r.w, r.d) / 62, s = new Sheet(u), Y = (y: number) => r.d - y, lab = labels(p), wall = 1.6 * u, box = (b: { min: number[]; max: number[] }, o: Parameters<Sheet['rect']>[4]) => s.rect(b.min[0]!, Y(b.max[1]!), b.max[0]!, Y(b.min[1]!), o);
  s.rect(-wall, -wall, r.w + wall, r.d + wall, { fill: '#c9cdd4' }); s.rect(0, 0, r.w, r.d, { fill: '#ffffff', stroke: INK, w: 0.2 * u });
  for (const o of r.openings) { box(wallBox(r, o.wall, o.x, o.x + o.w, -wall, 0, 0, 1), { fill: o.kind === 'door' ? '#ffffff' : '#cfe2f1', stroke: INK, w: 0.12 * u }); if (!simple && o.kind === 'door') { const a = wallBox(r, o.wall, o.x, o.x, 0, 0, 0, 0).min, arc = Array.from({ length: 13 }, (_, i): Vec2 => { const q = (i / 12) * (Math.PI / 2), b = wallBox(r, o.wall, o.x + o.w * Math.cos(q), o.x + o.w * Math.cos(q), o.w * Math.sin(q), o.w * Math.sin(q), 0, 0).min; return [b[0], Y(b[1])]; }); s.path([[a[0], Y(a[1])], ...arc.slice().reverse()], { stroke: SOFT, w: 0.1 * u, dash: true }); } }
  for (const c of r.columns) s.rect(c.x, Y(c.y + c.d), c.x + c.w, Y(c.y), { fill: '#c9cdd4', stroke: INK, w: 0.12 * u });
  const low = p.items.filter((i) => i.spec.mount !== 'wall'), high = p.items.filter((i) => i.spec.mount === 'wall'), front = finish(p.style.front).color, top = finish(p.style.worktop).color;
  for (const t of worktops(p)) box(wallBox(r, t.wall, t.x0, t.x1, t.y0, t.y1, 0, 0), { fill: simple ? top : '#f1f2f4', stroke: SOFT, w: 0.1 * u });
  for (const i of low) box(wallBox(r, i.wall, i.x, i.x + i.spec.W, i.off ?? 0, (i.off ?? 0) + i.spec.D, 0, 0), i.spec.mount === 'tall' ? { fill: simple ? front : '#dfe3ea', stroke: INK, w: 0.16 * u } : { ...(simple ? {} : { fill: i.spec.space ? '#ffffff' : '#f1f2f4' }), stroke: INK, w: (simple ? 0.12 : 0.16) * u });
  if (simple) return s.done('Üstten');
  for (const t of worktops(p)) for (const c of t.cuts) { const w = Math.min(560, c.W - 60) / 2; box(wallBox(r, t.wall, t.x0 + c.x - w, t.x0 + c.x + w, t.y1 - 560, t.y1 - 90, 0, 0), { stroke: SOFT, w: 0.1 * u, fill: '#ffffff' }); }
  for (const i of high) box(wallBox(r, i.wall, i.x, i.x + i.spec.W, 0, i.spec.D, 0, 0), { stroke: BLUE, w: 0.12 * u, dash: true });
  for (const q of r.utilities) { const a = wallBox(r, q.wall, q.x, q.x, 40, 40, 0, 0).min; s.prims.push({ k: 'dot', at: [a[0], Y(a[1])], r: 0.5 * u, fill: UTIL[q.kind] }); }
  const tag = (i: Item, y: number, color: string) => { const a = wallBox(r, i.wall, i.x + i.spec.W / 2, i.x + i.spec.W / 2, y, y, 0, 0).min; s.text([a[0], Y(a[1]) + 0.45 * u], lab.get(i.id)!, i.spec.W < 120 ? 0.85 : 1.35, { bold: true, color, box: '#ffffff' }); };
  for (const i of low) tag(i, (i.off ?? 0) + i.spec.D * (i.spec.mount === 'tall' ? 0.5 : 0.78), INK); for (const i of high) tag(i, Math.min(170, i.spec.D / 2), BLUE);
  for (const w of [0, 1, 2, 3] as Wall[]) {
    const out = (d: number) => (v: number): Vec2 => { const a = wallBox(r, w, v, v, -d, -d, 0, 0).min; return [a[0], Y(a[1])]; }, L = wallLength(r, w), row = low.filter((i) => i.wall === w && !i.off);
    if (row.length) s.chain(out(3.6 * u), [0, L, ...row.flatMap((i) => [i.x, i.x + i.spec.W])]);
    if (w < 2 || row.length || r.openings.some((o) => o.wall === w)) s.dim(out(6.4 * u)(0), out(6.4 * u)(L));
  }
  for (const w of [0, 1, 2, 3] as Wall[]) for (const off of new Set(low.filter((i) => i.off && i.wall === w).map((i) => i.off!))) {
    const row = low.filter((i) => i.wall === w && i.off === off), at = (y: number) => (v: number): Vec2 => { const a = wallBox(r, w, v, v, y, y, 0, 0).min; return [a[0], Y(a[1])]; }, d = off + row[0]!.spec.D + 2.4 * u;
    s.chain(at(d), [0, wallLength(r, w), ...row.flatMap((i) => [i.x, i.x + i.spec.W])]); const x = row[0]!.x + 60, a = at(0)(x), b = at(off)(x); s.dim(a, b, mm(off));
  }
  return s.done('Üstten görünüş', ['Düz çizgi yerdeki, mavi kesik çizgi duvara asılı dolaplar. Ölçüler mm.', ...(r.utilities.length ? [`Noktalar: ${[...new Set(r.utilities.map((q) => q.kind))].map((q) => `${UTILITY_NAMES[q]} (${{ water: 'mavi', drain: 'gri', power: 'sarı', gas: 'kırmızı' }[q]})`).join(', ')}.`] : [])]);
}

/** Bir duvarın (ya da ada sırasının) karşıdan ölçülü görünüşü */
export function elevationPlan(p: Project, wall: Wall, off?: number): Plan {
  const r = p.room, L = wallLength(r, wall), u = Math.max(L, r.h * 1.25) / 62, s = new Sheet(u), Z = (z: number) => r.h - z, lab = labels(p), row = p.items.filter((i) => i.wall === wall && i.off === off).sort((a, b) => a.x - b.x), rect = (x0: number, z0: number, x1: number, z1: number, o: Parameters<Sheet['rect']>[4]) => s.rect(x0, Z(z1), x1, Z(z0), o);
  rect(0, 0, L, r.h, { fill: '#ffffff', stroke: INK, w: 0.2 * u });
  if (off === undefined) {
    // yandaki duvarın bu görünüşe giren dolapları
    for (const i of p.items) if (i.wall !== wall && !i.off) { const b = itemBox(p, i), q = toWall(r, wall, b); if (q.y0 < 620) rect(q.x0, Math.max(b.min[2], i.spec.mount === 'wall' ? 0 : p.style.leg), q.x1, b.max[2], { fill: LIGHT, stroke: '#c3c8d0', w: 0.08 * u }); }
    for (const o of r.openings.filter((q) => q.wall === wall)) { rect(o.x, o.sill, o.x + o.w, o.sill + o.h, { fill: o.kind === 'door' ? '#f3f1ea' : '#e2eef7', stroke: SOFT, w: 0.12 * u }); s.text([o.x + o.w / 2, Z(o.sill + o.h) + 2.2 * u], `${o.kind === 'door' ? 'Kapı' : 'Pencere'} ${mm(o.w)} × ${mm(o.h)}`, 0.9, { color: SOFT }); }
  }
  for (const q of plinthRuns(p).filter((k) => k.wall === wall && (k.off || undefined) === off)) rect(q.x0, 3, q.x1, p.style.leg, { fill: '#eceae3', stroke: SOFT, w: 0.08 * u });
  const tags: (() => void)[] = [];
  for (const i of row) {
    const c = cabinetOf(p, i.spec), size = new Map(c.parts.map((q) => [q.key, q.size])), ghosts = c.ghosts;
    if (!i.spec.space) rect(i.x, i.z, i.x + i.spec.W, i.z + i.spec.H, { fill: '#fbfbf9', stroke: INK, w: 0.16 * u });
    for (const g of ghosts) rect(i.x + g.at[0], i.z + g.at[2], i.x + g.at[0] + g.size[0], i.z + g.at[2] + g.size[2], { fill: '#eceef1', stroke: SOFT, w: 0.12 * u });
    for (const q of c.instances) if (['front', 'cover', 'shelf'].includes(q.group)) { const b = aabb(q.m, size.get(q.part)!); if (q.group === 'shelf' && c.spec.zones.some((z) => z.kind === 'door')) continue; rect(i.x + b.min[0], i.z + b.min[2], i.x + b.max[0], i.z + b.max[2], { fill: '#fbfbf9', stroke: INK, w: 0.1 * u }); }
    tags.push(() => s.text([i.x + i.spec.W / 2, Z(i.z + (i.spec.mount === 'base' ? i.spec.H - 1.9 * u : i.spec.H / 2)) + 0.6 * u], lab.get(i.id)!, i.spec.W < 120 ? 0.85 : 1.7, { bold: true, color: BLUE, box: '#ffffff' }));
  }
  tags.forEach((f) => f());
  const tops = worktops(p).filter((t) => t.wall === wall && t.island === (off !== undefined) && (off === undefined || (t.y0 <= off && t.y1 > off))); for (const t of tops) rect(t.x0, t.z, t.x1, t.z + t.t, { fill: '#d8c7ab', stroke: INK, w: 0.14 * u });
  if (off === undefined) for (const q of r.utilities.filter((k) => k.wall === wall)) { s.prims.push({ k: 'dot', at: [q.x, Z(q.z)], r: 0.6 * u, fill: UTIL[q.kind] }); s.text([q.x + u, Z(q.z) + 0.35 * u], `${UTILITY_NAMES[q.kind]}: soldan ${mm(q.x)}, yerden ${mm(q.z)}`, 0.85, { align: 'left', color: UTIL[q.kind], box: '#ffffff' }); }
  const floor = row.filter((i) => i.spec.mount !== 'wall'), up = row.filter((i) => i.spec.mount === 'wall'), ends = (v: Item[]) => v.flatMap((i) => [i.x, i.x + i.spec.W]);
  if (floor.length) s.chain((v) => [v, r.h + 2.6 * u], [0, L, ...ends(floor)]); if (up.length) s.chain((v) => [v, -1.6 * u], [0, L, ...ends(up)]); s.dim([0, r.h + 5.6 * u], [L, r.h + 5.6 * u]);
  const near = (v: number[]) => { const o: number[] = []; for (const q of [...new Set(v)].sort((a, b) => a - b)) if (!o.length || q - o.at(-1)! > 8) o.push(q); return o; }, zs = near([0, r.h, ...floor.filter((i) => i.spec.mount === 'base').flatMap((i) => [i.z, i.z + i.spec.H]), ...tops.map((t) => t.z + t.t), ...up.filter((i) => i.spec.space !== 'hood').flatMap((i) => [i.z, i.z + i.spec.H])]);
  s.chain((v) => [-2.2 * u, Z(v)], zs, 20); const tall = floor.filter((i) => i.spec.mount === 'tall'); if (tall.length) s.dim([L + 2.8 * u, Z(0)], [L + 2.8 * u, Z(Math.max(...tall.map((i) => i.z + i.spec.H)))]);
  return s.done(off === undefined ? WALL_NAMES[wall] : 'Ada', ['Duvara karşıdan bakış. Ölçüler soldan sağa, yerden yukarı, mm.']);
}

/** Tezgâhçıya verilecek ölçülü tezgâh */
export function worktopPlan(t: Top, name: string): Plan {
  const L = t.x1 - t.x0, D = t.y1 - t.y0, u = Math.max(L, D * 2.6) / 62, s = new Sheet(u); s.rect(0, 0, L, D, { fill: '#f1ece2', stroke: INK, w: 0.22 * u });
  for (const c of t.cuts) { const w = Math.min(560, c.W - 60) / 2, y0 = Math.max(60, D - 560), y1 = D - 90; s.rect(c.x - w, y0, c.x + w, y1, { fill: '#ffffff', stroke: SOFT, w: 0.12 * u, dash: true }); s.line([c.x, -1.2 * u], [c.x, D + u], BLUE, 0.1, true); s.text([c.x, (y0 + y1) / 2 + 0.4 * u], c.kind === 'sink' ? 'Evye' : 'Ocak', 1.2, { bold: true }); }
  const cuts = [...t.cuts].sort((a, b) => a.x - b.x); cuts.forEach((c, i) => s.dim([0, D + (2.6 + i * 2.6) * u], [c.x, D + (2.6 + i * 2.6) * u], mm(c.x), BLUE));
  s.dim([0, D + (2.6 + cuts.length * 2.6) * u], [L, D + (2.6 + cuts.length * 2.6) * u]); s.dim([-1.8 * u, 0], [-1.8 * u, D]);
  for (const [on, x] of [[t.joint.left, 0], [t.joint.right, L]] as const) if (on) { s.line([x, 0], [x, D], '#c4281c', 0.5); s.text([x + (x ? -0.8 : 0.8) * u, 1.6 * u], 'Köşe birleşimi', 0.95, { color: '#c4281c', align: x ? 'right' : 'left' }); }
  return s.done(`${name}: ${mm(L)} × ${mm(D)} × ${mm(t.t)} mm`, [t.island ? 'Alt kenar dolap önüdür; iki uzun kenar da görünür.' : 'Üst kenar duvara, alt kenar odaya bakar.', ...(t.cuts.length ? ['Mavi ölçü, cihazın merkezini sol uçtan verir. Kesik çizgi temsilidir: deliği cihazın kendi şablonuna göre açtır.'] : []), ...(L > 4100 ? ['4100 mm’den uzun: tek parça levha bulunmayabilir, ek yerini tezgâhçıyla kararlaştır.'] : [])]);
}
/** Kurulum için gereken bütün 2B çizimler */
export function layoutPlans(p: Project): { views: Plan[]; tops: Plan[] } {
  const views = [topPlan(p)];
  for (const w of [0, 1, 2, 3] as Wall[]) if (p.items.some((i) => i.wall === w && i.off === undefined)) views.push(elevationPlan(p, w));
  for (const w of [0, 1, 2, 3] as Wall[]) for (const off of new Set(p.items.filter((i) => i.wall === w && i.off !== undefined).map((i) => i.off!))) views.push(elevationPlan(p, w, off));
  return { views, tops: worktops(p).map((t, i) => worktopPlan(t, `Tezgâh ${i + 1}, ${t.island ? 'ada' : WALL_NAMES[t.wall].toLocaleLowerCase('tr')}`)) };
}
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!), n1 = (v: number) => (Math.round(v * 10) / 10).toString();
export function planSvg(d: Plan, pad = 40): string {
  const [x0, y0, x1, y1] = d.box, o = d.prims.map((q) => {
    if (q.k === 'dot') return `<circle cx="${n1(q.at[0])}" cy="${n1(q.at[1])}" r="${n1(q.r)}" fill="${q.fill}"/>`;
    if (q.k === 'path') return `<path d="M${q.pts.map((p) => p.map(n1).join(' ')).join('L')}${q.close ? 'Z' : ''}" fill="${q.fill ?? 'none'}"${q.stroke ? ` stroke="${q.stroke}" stroke-width="${n1(q.w ?? 4)}"${q.dash ? ` stroke-dasharray="${n1((q.w ?? 4) * 5)} ${n1((q.w ?? 4) * 4)}"` : ''}` : ''}/>`;
    const a = q.align === 'left' ? 'start' : q.align === 'right' ? 'end' : 'middle';
    return `<text x="${n1(q.at[0])}" y="${n1(q.at[1])}" font-size="${n1(q.size)}" text-anchor="${a}" fill="${q.color ?? INK}"${q.bold ? ' font-weight="700"' : ''}${q.up ? ` transform="rotate(-90 ${n1(q.at[0])} ${n1(q.at[1])})"` : ''}${q.box ? ` stroke="${q.box}" stroke-width="${n1(q.size / 4)}" paint-order="stroke"` : ''}>${esc(q.t)}</text>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n1(x0 - pad)} ${n1(y0 - pad)} ${n1(x1 - x0 + 2 * pad)} ${n1(y1 - y0 + 2 * pad)}" font-family="inherit" role="img" aria-label="${esc(d.title)}">${o.join('')}</svg>`;
}
