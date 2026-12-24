import { apply, axis, bodyOf, type Cabinet, type Instance, type Mat, type Part, type Vec2, type Vec3 } from '@acik-dolap/engine';
import { BufferAttribute, BufferGeometry, CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

/** Kutuları tek geometride birleştirir: dolap başına birkaç çizim çağrısı yeter. */
export class Boxes {
  pos: number[] = []; nrm: number[] = []; uv: number[] = []; edge: number[] = [];
  add(m: Mat, [w, h, t]: Vec3, grain: 'x' | 'y' = 'y') {
    const p = (x: number, y: number, z: number) => apply(m, [x, y, z]), ax = [axis(m, 0), axis(m, 1), axis(m, 2)] as const, dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const quad = (a: Vec3, b: Vec3, c: Vec3, d: Vec3, n: Vec3, skip: number) => {
      const g = skip === (grain === 'x' ? 0 : 1) ? ax[(skip + 1) % 3]! : ax[grain === 'x' ? 0 : 1], o = ax.find((v, i) => i !== skip && v !== g)!;
      for (const v of [a, b, c, a, c, d]) { this.pos.push(...v); this.nrm.push(...n); this.uv.push(dot(v, o) / 600, dot(v, g) / 1200); }
    };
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
    q.forEach((a, i) => { const b = q[(i + 1) % q.length]!, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n: Vec3 = [(b[1] - a[1]) / L, (a[0] - b[0]) / L, 0]; for (const [v, z, s] of [[a, z0, 0], [b, z0, L], [b, z1, L], [a, z0, 0], [b, z1, L], [a, z1, 0]] as const) put([v[0], v[1], z], n, z, s); this.edge.push(a[0], a[1], z0, b[0], b[1], z0, a[0], a[1], z1, b[0], b[1], z1, a[0], a[1], z0, a[0], a[1], z1); });
    return this;
  }
  /** Dört köşeli yüzey; n yönüne bakar */
  face(a: Vec3, b: Vec3, c: Vec3, d: Vec3, n: Vec3) { for (const v of [a, b, c, a, c, d]) { this.pos.push(...v); this.nrm.push(...n); this.uv.push(0, 0); } return this; }
  build() { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nrm), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv), 2)); g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
  lines() { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.edge), 3)); g.computeBoundingSphere(); return g; }
}
export interface CabinetGeo { body: BufferGeometry; bodyLines: BufferGeometry; front: BufferGeometry; frontLines: BufferGeometry; metal: BufferGeometry; dark: BufferGeometry; /** kapak renginde, kapaklar gizlenince de duran paneller */ cover: BufferGeometry; coverLines: BufferGeometry; /** beyaz eşya gövdesi */ light: BufferGeometry; lightLines: BufferGeometry }
const cache = new WeakMap<Cabinet, CabinetGeo>();
/** Kulp, kapaktaki delik yerlerinden üretilir: görünen kulp, delinecek yerdedir. */
function handles(b: Boxes, c: Cabinet, parts: Map<string, Part>) {
  for (const i of c.instances) if (i.group === 'front') {
    const h = parts.get(i.part)!.ops.filter((o) => o.kind === 'hole' && o.name === 'Kulp deliği').map((o) => apply(i.m, [(o as { at: [number, number] }).at[0], (o as { at: [number, number] }).at[1], 0])); if (!h.length) continue;
    const y = h[0]![1], r = 5, a = h[0]!, z = h.at(-1)!;
    if (h.length === 1) { b.box([a[0] - 4, y - 14, a[2] - 4], [a[0] + 4, y, a[2] + 4]).box([a[0] - 13, y - 24, a[2] - 13], [a[0] + 13, y - 14, a[2] + 13]); continue; }
    for (const q of h) b.box([q[0] - 4, y - 28, q[2] - 4], [q[0] + 4, y, q[2] + 4]);
    const lo = [0, 1, 2].map((k) => Math.min(a[k]!, z[k]!)), hi = [0, 1, 2].map((k) => Math.max(a[k]!, z[k]!)), e = (k: number) => (hi[k]! - lo[k]! > 1 ? 16 : r); b.box([lo[0]! - e(0), y - 36, lo[2]! - e(2)], [hi[0]! + e(0), y - 26, hi[2]! + e(2)]);
  }
}
export function cabinetGeo(c: Cabinet): CabinetGeo {
  let g = cache.get(c); if (g) return g;
  const parts = new Map(c.parts.map((p) => [p.key, p])), body = new Boxes(), front = new Boxes(), metal = new Boxes(), dark = new Boxes(), cover = new Boxes(), light = new Boxes(), put = (b: Boxes, i: Instance) => { const p = parts.get(i.part)!; b.add(i.m, p.size, p.grain); };
  for (const i of c.instances) put(i.group === 'cover' ? cover : i.group === 'front' ? front : body, i);
  handles(metal, c, parts);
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
  g = { body: body.build(), bodyLines: body.lines(), front: front.build(), frontLines: front.lines(), metal: metal.build(), dark: dark.build(), cover: cover.build(), coverLines: cover.lines(), light: light.build(), lightLines: light.lines() }; cache.set(c, g); return g;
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
