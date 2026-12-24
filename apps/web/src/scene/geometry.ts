import { apply, axis, type Cabinet, type Instance, type Mat, type Part, type Vec3 } from '@acik-dolap/engine';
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
  build() { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nrm), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv), 2)); g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
  lines() { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.edge), 3)); g.computeBoundingSphere(); return g; }
}
export interface CabinetGeo { body: BufferGeometry; bodyLines: BufferGeometry; front: BufferGeometry; frontLines: BufferGeometry; metal: BufferGeometry; dark: BufferGeometry }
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
  const parts = new Map(c.parts.map((p) => [p.key, p])), body = new Boxes(), front = new Boxes(), metal = new Boxes(), dark = new Boxes(), put = (b: Boxes, i: Instance) => { const p = parts.get(i.part)!; b.add(i.m, p.size, p.grain); };
  for (const i of c.instances) put(i.group === 'front' ? front : body, i);
  handles(metal, c, parts);
  const { W, D, mount } = c.spec; if (mount !== 'wall') for (const x of W > 800 ? [60, W / 2, W - 60] : [60, W - 60]) for (const y of [80, D - 70]) dark.box([x - 18, y - 18, -100], [x + 18, y + 18, 8]);
  for (const q of c.ghosts) if (q.kind === 'oven') { const [x, y, z] = q.at, [w, d, h] = q.size; dark.box([x, y, z], [x + w, y + d, z + h]); metal.box([x + 50, y - 38, z + h - 118], [x + w - 50, y - 28, z + h - 106]).box([x + 60, y - 38, z + h - 118], [x + 70, y, z + h - 106]).box([x + w - 70, y - 38, z + h - 118], [x + w - 60, y, z + h - 106]); }
  g = { body: body.build(), bodyLines: body.lines(), front: front.build(), frontLines: front.lines(), metal: metal.build(), dark: dark.build() }; cache.set(c, g); return g;
}
let wood: CanvasTexture | undefined;
/** Ahşap deseni: açık tonlu çizgiler, malzeme rengiyle çarpılır. Dış dosya gerekmez. */
export function woodTexture(): CanvasTexture {
  if (wood) return wood;
  const c = document.createElement('canvas'); c.width = 512; c.height = 1024; const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, 512, 1024); let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 150; i++) { const x0 = r() * 512, a = 2 + r() * 5, f = r() * 6, w = 0.6 + r() * 2.4; x.strokeStyle = `rgba(${70 + r() * 40},${40 + r() * 25},20,${0.05 + r() * 0.13})`; x.lineWidth = w; for (const o of [-512, 0, 512]) { x.beginPath(); for (let y = 0; y <= 1024; y += 32) { const q = x0 + o + Math.sin((y / 1024) * Math.PI * 2 + f) * a; if (y) x.lineTo(q, y); else x.moveTo(q, y); } x.stroke(); } }
  wood = new CanvasTexture(c); wood.wrapS = wood.wrapT = RepeatWrapping; wood.colorSpace = SRGBColorSpace; wood.anisotropy = 8; return wood;
}
