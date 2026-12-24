import Module, { type Manifold, type ManifoldToplevel } from 'manifold-3d';
import { GLASS, JOINT, PASS, bodyOf, derived, type Cabinet, type FaceOp, type Mat, type Op, type Part, type Vec2, type Vec3 } from '@acik-dolap/engine';

let ready: Promise<Kernel> | undefined;
/** Manifold çekirdeğini bir kez yükler. Tarayıcıda wasm adresi verilir, Node kendisi bulur. */
export function loadKernel(wasmUrl?: string): Promise<Kernel> {
  ready ??= Module(wasmUrl ? { locateFile: () => wasmUrl } : undefined).then((m) => { m.setup(); return new Kernel(m); });
  return ready;
}
export interface MeshData { positions: Float32Array; normals: Float32Array }
const toMat4 = (m: Mat) => [m[0], m[4], m[8], 0, m[1], m[5], m[9], 0, m[2], m[6], m[10], 0, m[3], m[7], m[11], 1] as const;

export function capsule(a: Vec2, b: Vec2, r: number, n = 12): Vec2[] {
  const f = Math.atan2(b[1] - a[1], b[0] - a[0]), arc = (c: Vec2, s: number): Vec2[] => Array.from({ length: n + 1 }, (_, i) => { const q = f + s + (Math.PI * i) / n; return [c[0] + r * Math.cos(q), c[1] + r * Math.sin(q)]; });
  return [...arc(b, -Math.PI / 2), ...arc(a, Math.PI / 2)];
}

export class Kernel {
  constructor(readonly m: ManifoldToplevel) {}
  private tool(o: Op, t: number): Manifold {
    const { Manifold: M, CrossSection: C } = this.m, z = (d: number, through: boolean) => (through ? { h: t + 2, z: -1 } : { h: d + 1, z: t - d });
    if (o.kind === 'line') { const { h, z: z0 } = z(o.depth, o.through), c = new C([capsule(o.a, o.b, o.tool / 2)]), s = c.extrude(h), r = s.translate(0, 0, z0); c.delete(); s.delete(); return r; }
    if (o.kind === 'hole') { const { h, z: z0 } = z(o.depth, o.through), s = M.cylinder(h, o.d / 2, o.d / 2, o.d > 20 ? 48 : 24), r = s.translate(o.at[0], o.at[1], z0); s.delete(); return r; }
    const s = M.cube([o.size[0], o.size[1], t + 2]), r = s.translate(o.at[0], o.at[1], -1); s.delete(); return r;
  }
  /** Dış yüzdeki desen: x dış yüze bakanın solundan, yani yerelin tersinden ölçülür */
  private face(o: FaceOp, w: number): Manifold {
    const { CrossSection: C } = this.m, m = ([x, y]: Vec2): Vec2 => [w - x, y];
    if (o.kind === 'line') { const c = new C([capsule(m(o.a), m(o.b), o.tool / 2)]), s = c.extrude(o.depth + 1), r = s.translate(0, 0, -1); c.delete(); s.delete(); return r; }
    const [x, y] = [w - o.at[0] - o.size[0], o.at[1]], r = o.r, a = C.square([o.size[0] - 2 * r, o.size[1] - 2 * r]), b = a.offset(r, 'Round', 2, 48), s = b.extrude(o.depth + 1), q = s.translate(x + r, y + r, -1); a.delete(); b.delete(); s.delete(); return q;
  }
  /** Parçanın kendi yerelinde bitmiş katısı. Çağıran `delete()` ile bırakır. */
  part(p: Pick<Part, 'size' | 'ops' | 'face'>): Manifold {
    const { Manifold: M } = this.m, [x, y, t] = p.size, blank = M.cube([x, y, t]);
    if (!p.ops.length && !p.face?.length) return blank;
    const tools = [...p.ops.map((o) => this.tool(o, t)), ...(p.face ?? []).map((o) => this.face(o, x))], cut = M.union(tools), r = blank.subtract(cut); r.volume();
    for (const s of [blank, cut, ...tools]) s.delete();
    return r;
  }
  /** Vida: z=0 uç, +z baş, 90° havşa */
  screw(): Manifold {
    const { Manifold: M } = this.m, { d, L, head } = JOINT.screw, r = d / 2, R = head / 2, k = R - r, q = 24;
    const s = [M.cylinder(4, 0.3, r, q), M.cylinder(L - 4 - k - 0.5, r, r, q).translate(0, 0, 4), M.cylinder(k, r, R, q).translate(0, 0, L - k - 0.5), M.cylinder(0.5, R, R, q).translate(0, 0, L - 0.5)], u = M.union(s);
    u.volume(); s.forEach((v) => v.delete()); return u;
  }
  /** Tornavida: Ø6,4 uç + Ø34 sap (100 mm), vida başının üstünden başlar */
  driver(L = 100): Manifold {
    const { Manifold: M } = this.m, s = [M.cylinder(L, 3.2, 3.2, 20).translate(0, 0, JOINT.screw.L + 0.05), M.cylinder(100, 17, 17, 32).translate(0, 0, JOINT.screw.L + L)], u = M.union(s);
    u.volume(); s.forEach((v) => v.delete()); return u;
  }
  box(at: Vec3, size: Vec3): Manifold { return this.m.Manifold.cube(size).translate(at); }
  place(s: Manifold, m: Mat): Manifold { return s.transform([...toMat4(m)] as Parameters<Manifold['transform']>[0]); }
  /** Düz gölgeli üçgenler: köşeler paylaşılmaz */
  mesh(s: Manifold): MeshData {
    const g = s.getMesh(), n = g.triVerts.length, positions = new Float32Array(n * 3), normals = new Float32Array(n * 3), k = g.numProp;
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) positions[i * 3 + c] = g.vertProperties[g.triVerts[i]! * k + c]!;
    for (let i = 0; i < positions.length; i += 9) {
      const p = (j: number) => positions[i + j]!, u = [p(3) - p(0), p(4) - p(1), p(5) - p(2)] as const, v = [p(6) - p(0), p(7) - p(1), p(8) - p(2)] as const;
      const nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0], l = Math.hypot(nx, ny, nz) || 1;
      for (let j = 0; j < 9; j += 3) { normals[i + j] = nx / l; normals[i + j + 1] = ny / l; normals[i + j + 2] = nz / l; }
    }
    return { positions, normals };
  }
}

export interface Clash { a: string; b: string; volume: number }
export interface CabinetCheck {
  /** Bitmiş dolapta birbirine giren katılar (vidanın kendi yan paneline dişi hariç) */
  clashes: Clash[];
  /** Vida ucunun yan panel dış yüzüne en yakın noktası */
  minTip: number;
  /** Vida ekseninin, panel içinde kaldığı boyda pilot ekseninden en çok ayrıldığı yer; pilotu olmayan vida Infinity verir */
  maxPilotOffset: number;
  /** Tornavidanın çarptığı yerler */
  driver: Clash[];
  /** Montaj sırasında takılan paneller */
  motion: Clash[];
  /** Dış yüze fazla yaklaşan kör işlemler */
  outside: string[];
  pieces: Record<string, number>;
}
export interface CheckOptions { tolerance?: number; driverLength?: number; motionStep?: number }

/** Dolabın bütün katılarını kurar; çakışma, vida, tornavida, montaj yolu, dış yüz ve bütünlük denetimlerini yapar. */
export function checkCabinet(k: Kernel, c: Cabinet, { tolerance = 0.05, driverLength = 100, motionStep = 1 }: CheckOptions = {}): CabinetCheck {
  const live: Manifold[] = [], keep = (s: Manifold) => (live.push(s), s), solids = new Map(c.parts.map((p) => [p.key, keep(k.part(p))])), partOf = new Map(c.parts.map((p) => [p.key, p]));
  type Bounds = { min: Vec3; max: Vec3 };
  type Body = { id: string; s: Manifold; box: Bounds; sub?: string; carcass?: boolean };
  const body = (id: string, s: Manifold, x: Partial<Body> = {}): Body => ({ id, s, box: s.boundingBox() as Bounds, ...x });
  const panels = c.instances.map((i) => body(i.id, keep(k.place(solids.get(i.part)!, i.m)), { ...(i.sub ? { sub: i.sub } : {}), carcass: i.group === 'carcass' || i.group === 'drawer' }));
  const screw = keep(k.screw()), drv = keep(k.driver(driverLength)), t = c.mat.t, clashes: Clash[] = [], driver: Clash[] = [], motion: Clash[] = [];
  const near = (a: Bounds, b: Bounds) => [0, 1, 2].every((i) => a.min[i]! < b.max[i]! - 1e-3 && b.min[i]! < a.max[i]! - 1e-3);
  const test = (a: Body, b: Body, out: Clash[]) => { if (!near(a.box, b.box)) return; const x = a.s.intersect(b.s), volume = x.volume(); x.delete(); if (volume > tolerance) out.push({ a: a.id, b: b.id, volume }); };
  panels.forEach((a, i) => { for (const b of panels.slice(i + 1)) test(a, b, clashes); });

  let minTip = Infinity, maxPilotOffset = 0;
  const inst = new Map(c.instances.map((i) => [i.id, i])), group = (sub?: string) => panels.filter((p) => p.carcass && p.sub === sub);
  for (const s of c.screws) {
    const f = body(s.id, keep(k.place(screw, s.m))), side = inst.get(s.side)!, m = side.m;
    for (const p of panels) if (p.id !== s.side) test(f, p, clashes);
    // vida eksenini yan panelin yereline taşı: işlenen yüz z = t
    const local = (z: number) => { const q = [0, 1, 2].map((i) => s.m[i * 4 + 2]! * z + s.m[i * 4 + 3]! - m[i * 4 + 3]!); return [0, 1, 2].map((j) => m[j]! * q[0]! + m[4 + j]! * q[1]! + m[8 + j]! * q[2]!) as Vec3; };
    const tip = local(0), head = local(JOINT.screw.L), u = (t - JOINT.groove - tip[2]) / (head[2] - tip[2]), mouth = tip.map((v, i) => v + u * (head[i]! - v)) as Vec3;
    minTip = Math.min(minTip, tip[2]);
    const pilots = partOf.get(side.part)!.ops.filter((o) => o.kind === 'hole' && o.name === 'Pilot') as Extract<Op, { kind: 'hole' }>[];
    maxPilotOffset = Math.max(maxPilotOffset, Math.min(Infinity, ...pilots.map((h) => Math.max(...[tip, mouth].map((q) => Math.hypot(q[0] - h.at[0], q[1] - h.at[1]))))));
    const d = body(`tornavida ${s.id}`, keep(k.place(drv, s.m)));
    for (const p of group(s.sub)) test(d, p, driver);
  }
  // montaj: birinci yan yerde, paneller yuvaya dik iner; sonra ikinci yan aynı yönde kapanır
  for (const sub of [undefined, ...c.subs.map((s) => s.id)]) {
    const g = group(sub), pre = sub ? `${sub}_` : '', A = g.find((p) => p.id === `${pre}yan_L`), B = g.find((p) => p.id === `${pre}yan_R`), rest = g.filter((p) => p !== A && p !== B);
    if (!A || !B) continue;
    const slide = (x: Body, fixed: Body[], sign: number) => { for (let v = 0; v <= 8; v += motionStep) { const s = x.s.translate(sign * v, 0, 0), q = body(`${x.id} +${v}`, s); for (const f of fixed) test(q, f, motion); s.delete(); } };
    rest.forEach((p, i) => slide(p, [A, ...rest.slice(0, i)], 1)); slide(B, rest, 1);
  }
  // cam yuvasına oturur: kapağa değmez, kapağın iç yüzünden taşmaz
  for (const q of c.panes) { const i = inst.get(q.door)!, T = c.mat.tFront, s = keep(k.box([q.at[0], q.at[1], T - GLASS.rabbet + 0.01], [q.size[0], q.size[1], GLASS.t])), b = body(q.id, keep(k.place(s, i.m))); for (const p of panels) test(b, p, clashes); }
  // yeri açılan tesisat: duvardan çıkan vana, dirsek ya da fiş hiçbir panele, rafa ve çekmeceye değmez
  const xb = bodyOf(c.spec, c.mat).left + derived(t).xc;
  for (const q of c.spec.pass ?? []) { const x = q.x - xb, h = PASS[q.kind].need - 10, D = c.spec.D, y = D - PASS[q.kind].out; if (!c.windows.some((w) => x > w.x && x < w.x + w.w && q.z > w.z && q.z < w.z + w.h)) continue; const b = body(`tesisat ${q.kind}`, keep(k.box([q.x - h, y + 1, q.z - h], [2 * h, D - y - 1, 2 * h]))); for (const p of panels) test(b, p, clashes); }
  for (const g of c.ghosts) { const b = body(g.id, keep(k.box(g.at, g.size))); for (const p of panels) test(b, p, clashes); }
  const outside = c.parts.flatMap((p) => p.ops.filter((o) => o.kind !== 'cutout' && !o.through && o.depth > t - 3).map((o) => `${p.name}: ${o.name}`));
  const pieces = Object.fromEntries(c.parts.map((p) => { const d = solids.get(p.key)!.decompose(), n = d.length; d.forEach((x) => x.delete()); return [`${p.code} ${p.name}`, n]; }));
  live.forEach((s) => s.delete());
  return { clashes, minTip, maxPilotOffset, driver, motion, outside, pieces };
}
