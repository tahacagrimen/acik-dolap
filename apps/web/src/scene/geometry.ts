import { GLASS, apply, axis, bodyOf, pocketPath, type Cabinet, type Instance, type Mat, type Part, type Vec2, type Vec3 } from '@acik-dolap/engine';
import { BufferAttribute, BufferGeometry, CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

/** Kutuları tek geometride birleştirir: dolap başına birkaç çizim çağrısı yeter. */
export class Boxes {
  pos: number[] = []; nrm: number[] = []; uv: number[] = []; edge: number[] = []; /** köşenin gölgesi, 1 = gölgesiz; yalnız desenli kapaklarda dolar */ tone: number[] = [];
  /** Bir parçanın yüzünü ekler; desen parçanın su yönünde akar */
  private quads(m: Mat, grain: 'x' | 'y') {
    const ax = [axis(m, 0), axis(m, 1), axis(m, 2)] as const, dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    return { ax, quad: (a: Vec3, b: Vec3, c: Vec3, d: Vec3, n: Vec3, skip: number, tone?: readonly number[]) => {
      const g = skip === (grain === 'x' ? 0 : 1) ? ax[(skip + 1) % 3]! : ax[grain === 'x' ? 0 : 1], o = ax.find((v, i) => i !== skip && v !== g)!;
      for (const v of [a, b, c, a, c, d]) { this.pos.push(...v); this.nrm.push(...n); this.uv.push(dot(v, o) / 600, dot(v, g) / 1200); }
      if (tone) { while (this.tone.length < this.pos.length / 3 - 6) this.tone.push(1); const [p, q, r, s] = tone as [number, number, number, number]; this.tone.push(p, q, r, p, r, s); }
    } };
  }
  /**
   * Dış yüzünden (z=0) oyulmuş levha: d derinlik, kalınlığa eşitse boydan boya. Tesisat penceresi, cam boşluğu ve kapak deseni.
   * Birkaç mm'lik basamağı sahnenin gölge haritası göremez; gölge köşe rengine işlenir: ışık sol üstten gelir, dar olukların dibi koyudur.
   */
  plate(m: Mat, [w, h, t]: Vec3, holes: { x: number; y: number; w: number; h: number; d: number; arch?: number }[], grain: 'x' | 'y' = 'y') {
    const { ax, quad } = this.quads(m, grain), P = (x: number, y: number, z: number) => apply(m, [x, y, z]), neg = (v: Vec3): Vec3 => [-v[0], -v[1], -v[2]], lim = (v: number, q: number) => Math.max(0, Math.min(q, v)), H = holes.map((q) => ({ x0: lim(q.x, w), x1: lim(q.x + q.w, w), y0: lim(q.y, h), y1: lim(q.y + q.h, h), d: Math.min(t, q.d), arch: q.arch }));
    const at = (x: number, y: number) => H.reduce<(typeof H)[number] | undefined>((z, q) => (x > q.x0 && x < q.x1 && y > q.y0 && y < q.y1 && q.d > (z?.d ?? 0) ? q : z), undefined), wide = (q: (typeof H)[number]) => q.d < t && Math.min(q.x1 - q.x0, q.y1 - q.y0) > 40, soft = new Map(H.filter(wide).map((q) => [q, 2.6 * (q.d - (at(q.x0 - 1, (q.y0 + q.y1) / 2)?.d ?? 0))] as const));
    const cut = (v: number[]) => [...new Set(v)].sort((a, b) => a - b), X = cut([0, w, ...H.flatMap((q) => [q.x0, q.x1, ...(soft.has(q) ? [q.x1 - soft.get(q)!] : [])])]), Y = cut([0, h, ...H.flatMap((q) => [q.y0, q.y1, ...(soft.has(q) ? [q.y1 - (q.arch ?? 0) - soft.get(q)!] : [])])]);
    // dışarıdan bakanın solu yerelde büyük x tarafıdır
    const shade = (q: (typeof H)[number], x: number, y: number, roof = q.y1) => { const s = soft.get(q); if (s === undefined) return q.x1 - q.x0 < 6 || q.y1 - q.y0 < 6 ? 0.6 : 0.74; const u = Math.min(1, (roof - y) / s), v = Math.min(1, (q.x1 - x) / s); return 0.96 * (0.7 + 0.3 * u) * (0.82 + 0.18 * v); }, wall = { roof: 0.62, left: 0.74, right: 1.05, sill: 1.1 }, top = (i: number, j: number) => { if (i < 0 || j < 0 || i > X.length - 2 || j > Y.length - 2) return t; const x = (X[i]! + X[i + 1]!) / 2, y = (Y[j]! + Y[j + 1]!) / 2; return H.reduce((z, q) => (x > q.x0 && x < q.x1 && y > q.y0 && y < q.y1 ? Math.max(z, q.d) : z), 0); };
    const tint = (v: number) => [v, v, v, v];
    for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < Y.length - 1; j++) {
      const z = top(i, j); if (z >= t) continue; const a = X[i]!, b = X[i + 1]!, c = Y[j]!, d = Y[j + 1]!, q = at((a + b) / 2, (c + d) / 2), f = (x: number, y: number) => (q ? shade(q, x, y) : 1), L = top(i - 1, j), R = top(i + 1, j), B = top(i, j - 1), U = top(i, j + 1);
      quad(P(a, c, t), P(b, c, t), P(b, d, t), P(a, d, t), ax[2], 2); if (!q?.arch || !soft.has(q) || (c + d) / 2 < q.y1 - q.arch - soft.get(q)!) quad(P(a, d, z), P(b, d, z), P(b, c, z), P(a, c, z), neg(ax[2]), 2, q ? [f(a, d), f(b, d), f(b, c), f(a, c)] : undefined);
      if (B > z) quad(P(a, c, z), P(b, c, z), P(b, c, B), P(a, c, B), neg(ax[1]), 1, z || B < t ? tint(wall.roof) : undefined); if (U > z) quad(P(b, d, z), P(a, d, z), P(a, d, U), P(b, d, U), ax[1], 1, z || U < t ? tint(wall.sill) : undefined);
      if (R > z) quad(P(b, c, z), P(b, d, z), P(b, d, R), P(b, c, R), ax[0], 0, z || R < t ? tint(wall.right) : undefined); if (L > z) quad(P(a, d, z), P(a, c, z), P(a, c, L), P(a, d, L), neg(ax[0]), 0, z || L < t ? tint(wall.left) : undefined);
    }
    const ring = (x0: number, y0: number, x1: number, y1: number, z: number) => { const c = [P(x0, y0, z), P(x1, y0, z), P(x1, y1, z), P(x0, y1, z)]; c.forEach((v, k) => this.edge.push(...v, ...c[(k + 1) % 4]!)); };
    ring(0, 0, w, h, 0); ring(0, 0, w, h, t); for (const [x, y] of [[0, 0], [w, 0], [w, h], [0, h]] as const) this.edge.push(...P(x, y, 0), ...P(x, y, t));
    // kemer: dikdörtgen cebin iki üst köşesi dış yüz hizasında doldurulur, altına yay boyunca duvar döner
    for (const q of H) if (q.arch) {
      const p = pocketPath({ at: [q.x0, q.y0], size: [q.x1 - q.x0, q.y1 - q.y0], arch: q.arch }, 0, 14), arc = p.slice(2), mid = (q.x0 + q.x1) / 2, R = (q.x1 - q.x0) ** 2 / 8 / q.arch + q.arch / 2, cy = q.y1 - R, N = ([x, y]: Vec2): Vec3 => { const a = (mid - x) / R, b = (cy - y) / R; return [0, 1, 2].map((k) => ax[0][k]! * a + ax[1][k]! * b) as Vec3; };
      arc.slice(1).forEach((b, i) => { const a = arc[i]!, m = (a[0] + b[0]) / 2, c = m > mid ? q.x1 : q.x0; quad(P(a[0], a[1], 0), P(b[0], b[1], 0), P(c, q.y1, 0), P(c, q.y1, 0), neg(ax[2]), 2); quad(P(b[0], b[1], 0), P(a[0], a[1], 0), P(a[0], a[1], q.d), P(b[0], b[1], q.d), N([m, (a[1] + b[1]) / 2]), 1, tint(wall.roof)); const s = soft.get(q); if (s === undefined) return; const y = q.y1 - q.arch! - s, f = (v: Vec2, k: number) => shade(q, v[0], v[1] - k, v[1]), bed = (v: Vec2, k: number) => P(v[0], v[1] - k, q.d), low = (v: Vec2) => P(v[0], y, q.d); quad(bed(b, 0), bed(a, 0), bed(a, s), bed(b, s), neg(ax[2]), 2, [f(b, 0), f(a, 0), f(a, s), f(b, s)]); quad(bed(b, s), bed(a, s), low(a), low(b), neg(ax[2]), 2, [f(b, s), f(a, s), f(a, s), f(b, s)]); });
      for (const z of [0, q.d]) p.forEach((v, k) => { const u = p[(k + 1) % p.length]!; this.edge.push(...P(v[0], v[1], z), ...P(u[0], u[1], z)); });
    }
    // çıta aralarını gölge gösterir; onlarca çizgi uzaktan leke gibi görünür
    for (const q of H) if (!q.arch && (q.d >= t || soft.has(q) || Math.min(q.x1 - q.x0, q.y1 - q.y0) < 6)) { ring(q.x0, q.y0, q.x1, q.y1, 0); if (q.d >= t || Math.min(q.x1 - q.x0, q.y1 - q.y0) > 20) ring(q.x0, q.y0, q.x1, q.y1, q.d); }
    return this;
  }
  add(m: Mat, [w, h, t]: Vec3, grain: 'x' | 'y' = 'y') {
    const p = (x: number, y: number, z: number) => apply(m, [x, y, z]), { ax, quad } = this.quads(m, grain);
    const neg = (v: Vec3): Vec3 => [-v[0], -v[1], -v[2]], c = [p(0, 0, 0), p(w, 0, 0), p(w, h, 0), p(0, h, 0), p(0, 0, t), p(w, 0, t), p(w, h, t), p(0, h, t)] as const;
    quad(c[4], c[5], c[6], c[7], ax[2], 2); quad(c[3], c[2], c[1], c[0], neg(ax[2]), 2); quad(c[0], c[1], c[5], c[4], neg(ax[1]), 1); quad(c[2], c[3], c[7], c[6], ax[1], 1); quad(c[1], c[2], c[6], c[5], ax[0], 0); quad(c[3], c[0], c[4], c[7], neg(ax[0]), 0);
    for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]] as const) this.edge.push(...c[a], ...c[b]);
    return this;
  }
  box(min: Vec3, max: Vec3) { return this.add([1, 0, 0, min[0], 0, 1, 0, min[1], 0, 0, 1, min[2]], [max[0] - min[0], max[1] - min[1], max[2] - min[2]]); }
  /** Tabanı p olan dik cisim. u: desenin aktığı yön */
  prism(p: Vec2[], z0: number, z1: number, u: Vec2 = [1, 0]) {
    const turn = p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]!; return s + a[0] * b[1] - a[1] * b[0]; }, 0) > 0, q = turn ? p : [...p].reverse(), put = (v: Vec3, n: Vec3, a: number, b: number) => { this.pos.push(...v); this.nrm.push(...n); this.uv.push(a / 600, b / 1200); }, fl = (v: Vec2, z: number, n: number) => put([v[0], v[1], z], [0, 0, n], -v[0] * u[1] + v[1] * u[0], v[0] * u[0] + v[1] * u[1]);
    for (let i = 1; i < q.length - 1; i++) { fl(q[0]!, z1, 1); fl(q[i]!, z1, 1); fl(q[i + 1]!, z1, 1); fl(q[0]!, z0, -1); fl(q[i + 1]!, z0, -1); fl(q[i]!, z0, -1); }
    const side = q.map((a, i): Vec3 => { const b = q[(i + 1) % q.length]!, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / L, (a[0] - b[0]) / L, 0]; });
    // boru gibi yuvarlak yüzde köşe yumuşaktır: ışık kırılmaz, köşesine çizgi çekilmez
    const corner = (i: number, own: Vec3): { soft: boolean; n: Vec3 } => { const a = side[(i + q.length - 1) % q.length]!, b = side[i % q.length]!, x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y); return a[0] * b[0] + a[1] * b[1] > 0.86 && l > 0 ? { soft: true, n: [x / l, y / l, 0] } : { soft: false, n: own }; };
    q.forEach((a, i) => { const b = q[(i + 1) % q.length]!, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = side[i]!, ca = corner(i, n), cb = corner(i + 1, n); for (const [v, z, s] of [[a, z0, 0], [b, z0, L], [b, z1, L], [a, z0, 0], [b, z1, L], [a, z1, 0]] as const) put([v[0], v[1], z], v === a ? ca.n : cb.n, z, s); this.edge.push(a[0], a[1], z0, b[0], b[1], z0, a[0], a[1], z1, b[0], b[1], z1); if (!ca.soft) this.edge.push(a[0], a[1], z0, a[0], a[1], z1); });
    return this;
  }
  /** Dört köşeli yüzey; n yönüne bakar */
  face(a: Vec3, b: Vec3, c: Vec3, d: Vec3, n: Vec3) { for (const v of [a, b, c, a, c, d]) { this.pos.push(...v); this.nrm.push(...n); this.uv.push(0, 0); } return this; }
  build() { const g = new BufferGeometry(); if (this.tone.length) g.setAttribute('color', new BufferAttribute(Float32Array.from({ length: this.pos.length }, (_, i) => this.tone[Math.floor(i / 3)] ?? 1), 3)); g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nrm), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv), 2)); g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
  lines() { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.edge), 3)); g.computeBoundingSphere(); return g; }
}
export interface CabinetGeo { body: BufferGeometry; bodyLines: BufferGeometry; front: BufferGeometry; frontLines: BufferGeometry; metal: BufferGeometry; dark: BufferGeometry; /** kapak renginde, kapaklar gizlenince de duran paneller */ cover: BufferGeometry; coverLines: BufferGeometry; /** beyaz eşya gövdesi */ light: BufferGeometry; lightLines: BufferGeometry; /** kapak camı */ pane?: BufferGeometry }
const cache = new WeakMap<Cabinet, CabinetGeo>();
/** Kulp, kapaktaki delik yerlerinden üretilir: görünen kulp, delinecek yerdedir. */
function handles(b: Boxes, c: Cabinet, parts: Map<string, Part>) {
  for (const i of c.instances) if (i.group === 'front') {
    const p = parts.get(i.part)!, h = p.ops.filter((o) => o.kind === 'hole' && o.name === 'Kulp deliği').map((o) => apply(i.m, [(o as { at: [number, number] }).at[0], (o as { at: [number, number] }).at[1], 0])); if (!h.length) continue;
    const q0 = p.ops.find((o) => o.kind === 'hole' && o.name === 'Kulp deliği') as { at: Vec2 }, bed = (p.face ?? []).reduce((d, o) => { const x = p.size[0] - q0.at[0], y = q0.at[1]; return o.kind === 'pocket' && x > o.at[0] && x < o.at[0] + o.size[0] && y > o.at[1] && y < o.at[1] + o.size[1] ? Math.max(d, o.depth) : d; }, 0), y = h[0]![1] + bed, r = 5, a = h[0]!, z = h.at(-1)!;
    if (h.length === 1) { b.box([a[0] - 4, y - 14, a[2] - 4], [a[0] + 4, y, a[2] + 4]).box([a[0] - 13, y - 24, a[2] - 13], [a[0] + 13, y - 14, a[2] + 13]); continue; }
    for (const q of h) b.box([q[0] - 4, y - 28, q[2] - 4], [q[0] + 4, y, q[2] + 4]);
    const lo = [0, 1, 2].map((k) => Math.min(a[k]!, z[k]!)), hi = [0, 1, 2].map((k) => Math.max(a[k]!, z[k]!)), e = (k: number) => (hi[k]! - lo[k]! > 1 ? 16 : r); b.box([lo[0]! - e(0), y - 36, lo[2]! - e(2)], [hi[0]! + e(0), y - 26, hi[2]! + e(2)]);
  }
}
export function cabinetGeo(c: Cabinet): CabinetGeo {
  let g = cache.get(c); if (g) return g;
  const parts = new Map(c.parts.map((p) => [p.key, p])), body = new Boxes(), front = new Boxes(), metal = new Boxes(), dark = new Boxes(), cover = new Boxes(), light = new Boxes(), put = (b: Boxes, i: Instance) => { 
    const p = parts.get(i.part)!, W = p.size[0], cut = p.ops.flatMap((o) => (o.kind === 'cutout' ? [{ x: o.at[0], y: o.at[1], w: o.size[0], h: o.size[1], d: p.size[2] }] : []));
    // desen dış yüze bakanın solundan ölçülür
    for (const o of p.face ?? []) { if (o.kind === 'pocket') cut.push({ x: W - o.at[0] - o.size[0], y: o.at[1], w: o.size[0], h: o.size[1], d: o.depth, ...(o.arch ? { arch: o.arch } : {}) }); else { const r = o.tool / 2; cut.push({ x: W - Math.max(o.a[0], o.b[0]) - r, y: Math.min(o.a[1], o.b[1]) - r, w: Math.abs(o.a[0] - o.b[0]) + o.tool, h: Math.abs(o.a[1] - o.b[1]) + o.tool, d: o.depth }); } }
    if (cut.length) b.plate(i.m, p.size, cut, p.grain); else b.add(i.m, p.size, p.grain); };
  for (const i of c.instances) put(i.group === 'cover' ? cover : i.group === 'front' ? front : body, i);
  handles(metal, c, parts);
  const pane = new Boxes(); for (const q of c.panes) { const i = c.instances.find((k) => k.id === q.door)!, z = c.mat.tFront - GLASS.rabbet, o = apply(i.m, [q.at[0], q.at[1], z]), m = [...i.m] as unknown as number[]; m[3] = o[0]; m[7] = o[1]; m[11] = o[2]; pane.add(m as unknown as Mat, [q.size[0], q.size[1], GLASS.t]); }
  const { left, W, D } = bodyOf(c.spec, c.mat), F = -22;
  if (c.spec.mount !== 'wall' && !c.spec.space) for (const x of W > 800 ? [60, W / 2, W - 60] : [60, W - 60]) for (const y of [80, D - 70]) dark.box([left + x - 18, y - 18, -c.mat.leg], [left + x + 18, y + 18, 8]);
  const grip = (x0: number, x1: number, y: number, z: number) => metal.box([x0, y - 38, z], [x1, y - 28, z + 12]).box([x0 + 10, y - 38, z], [x0 + 20, y, z + 12]).box([x1 - 20, y - 38, z], [x1 - 10, y, z + 12]);
  for (const q of c.ghosts) {
    const [x, y, z] = q.at, [w, d, h] = q.size, X = x + w, Y = y + d, Z = z + h;
    if (q.kind === 'oven') { dark.box(q.at, [X, Y, Z]); grip(x + 50, X - 50, y, Z - 118); }
    else if (q.kind === 'range') { light.box(q.at, [X, Y, Z]); dark.box([x + 40, y - 3, z + 190], [X - 40, y, Z - 190]).box([x + 10, y + 10, Z], [X - 10, Y - 10, Z + 6]); grip(x + 50, X - 50, y, Z - 165); for (let k = 0; k < 5; k++) metal.box([x + w * (0.18 + k * 0.16) - 14, y - 18, Z - 92], [x + w * (0.18 + k * 0.16) + 14, y, Z - 64]); }
    else if (q.kind === 'washer') { light.box(q.at, [X, Y, Z]); const cx = x + w / 2, cz = z + h * 0.45; dark.box([cx - 165, y - 4, cz - 165], [cx + 165, y, cz + 165]); metal.box([X - 110, y - 12, Z - 90], [X - 60, y, Z - 40]); }
    else if (q.kind === 'dishwasher') { dark.box([x, 90, z], [X, Y, 0]); /* önünden baza geçer */ if (c.spec.panel) dark.box([x, y + 4, 0], [X, Y, Z]); else { light.box([x, y, 0], [X, Y, Z]); grip(x + 60, X - 60, y, Z - 90); } }
    else if (q.kind === 'hood') light.box(q.at, [X, Y, Z]);
    else if (c.spec.space === 'fridge') { light.box([x, y, z + 20], [X, Y, z + h * 0.36]).box([x, y, z + h * 0.36 + 6], [X, Y, Z]); for (const [a, b] of [[z + h * 0.2, z + h * 0.34], [z + h * 0.38, z + h * 0.58]] as const) metal.box([X - 62, y + F, a], [X - 48, y, b]); }
    else light.box([x + 6, y + 24, z + 6], [X - 6, Y, Z]);
  }
  g = { body: body.build(), bodyLines: body.lines(), front: front.build(), frontLines: front.lines(), metal: metal.build(), dark: dark.build(), cover: cover.build(), coverLines: cover.lines(), light: light.build(), lightLines: light.lines(), ...(c.panes.length ? { pane: pane.build() } : {}) }; cache.set(c, g); return g;
}
let wood: CanvasTexture | undefined;
/** Ahşap deseni: açık tonlu çizgiler, malzeme rengiyle çarpılır. Dış dosya gerekmez. */
export function woodTexture(): CanvasTexture {
  if (wood) return wood;
  const c = document.createElement('canvas'); c.width = 512; c.height = 1024; const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, 512, 1024); let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 150; i++) { const x0 = r() * 512, a = 2 + r() * 5, f = r() * 6, w = 0.6 + r() * 2.4; x.strokeStyle = `rgba(${70 + r() * 40},${40 + r() * 25},20,${0.05 + r() * 0.13})`; x.lineWidth = w; for (const o of [-512, 0, 512]) { x.beginPath(); for (let y = 0; y <= 1024; y += 32) { const q = x0 + o + Math.sin((y / 1024) * Math.PI * 2 + f) * a; if (y) x.lineTo(q, y); else x.moveTo(q, y); } x.stroke(); } }
  wood = new CanvasTexture(c); wood.wrapS = wood.wrapT = RepeatWrapping; wood.colorSpace = SRGBColorSpace; wood.anisotropy = 8; return wood;
}
const floors = new Map<string, CanvasTexture>();
/** Zemin deseni: parke sıraları ya da 60×60 karo. Bir döşeme 2,4 × 2,4 m. */
export function floorTexture(id: string, kind: 'parke' | 'karo' | 'duz', color: string, joint: string): CanvasTexture {
  let t = floors.get(id); if (t) return t; const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d')!; x.fillStyle = color; x.fillRect(0, 0, N, N); let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, shade = (a: number) => { x.fillStyle = a > 0 ? `rgba(255,255,255,${a})` : `rgba(20,12,4,${-a})`; };
  if (kind === 'parke') { const rows = 16, h = N / rows; for (let i = 0; i < rows; i++) { let X = -r() * 400; while (X < N) { const w = 380 + r() * 240; for (const o of [0, X + w > N ? -N : 0]) { shade((r() - 0.5) * 0.16); x.fillRect(X + o, i * h, w, h); } x.globalAlpha = 0.55; x.fillStyle = joint; x.fillRect(X, i * h, 1.6, h); x.globalAlpha = 1; for (let q = 0; q < 7; q++) { x.strokeStyle = `rgba(60,36,12,${0.03 + r() * 0.05})`; x.beginPath(); const y = i * h + r() * h; x.moveTo(X, y); x.lineTo(X + w, y + (r() - 0.5) * 5); x.stroke(); } X += w; } x.globalAlpha = 0.6; x.fillStyle = joint; x.fillRect(0, i * h, N, 1.6); x.globalAlpha = 1; } }
  else if (kind === 'karo') { const n = 4, h = N / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { shade((r() - 0.5) * 0.07); x.fillRect(i * h, j * h, h, h); } x.fillStyle = joint; for (let i = 0; i < n; i++) { x.fillRect(i * h, 0, 3, N); x.fillRect(0, i * h, N, 3); } }
  else for (let i = 0; i < 2600; i++) { shade((r() - 0.5) * 0.05); const q = 4 + r() * 60; x.beginPath(); x.arc(r() * N, r() * N, q, 0, 7); x.fill(); }
  t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(1 / 2400, 1 / 2400); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; floors.set(id, t); return t;
}
