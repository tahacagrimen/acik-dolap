import type { CutPart, Vec2 } from '@acik-dolap/engine';
import { toSheet, type Placement } from '@acik-dolap/nesting';
import { shapeOf, type Production, type StockPlan } from '@acik-dolap/planner';
import { DEFAULT_CAM, type CamOptions, type Cutter } from './ayar.ts';
import { ascii } from './text.ts';

/** Programın yaklaşık süresi, dakika. Hızlanma ve takım değişimi dahil değildir. */
export function minutes(text: string, rapid = 8000): number {
  let x = 0, y = 0, z = 15, F = 1000, m = 0;
  for (const l of text.split('\n')) {
    const g = /^G([0-3]) /.exec(l); if (!g) continue; const v = (k: string) => { const q = new RegExp(`${k}(-?[\\d.]+)`).exec(l); return q ? Number(q[1]) : undefined; }, X = v('X') ?? x, Y = v('Y') ?? y, Z = v('Z') ?? z, i = v('I'); F = v('F') ?? F;
    const flat = i === undefined ? Math.hypot(X - x, Y - y) : Math.PI * Math.abs(i); m += Math.hypot(flat, Z - z) / (g[1] === '0' ? rapid : F); [x, y, z] = [X, Y, Z];
  }
  return m;
}
const f = (v: number) => (Math.round(v * 1000) / 1000 + 0).toString();
const same = (a: number, b: number) => Math.abs(a - b) < 0.01;

/** Elde kalan parçanın dosya adına ölçüsü yazılır: tezgâha yanlış levha bağlanmasın. */
export const ownTag = (s: StockPlan, i: number) => { const z = s.result.sizes[i]!; return z.own === undefined ? '' : `-elde-kalan-${Math.round(z.w)}x${Math.round(z.h)}`; };
/** Z0 = levhanın üst yüzü, X0 Y0 = levhanın sol alt köşesi. */
class Path {
  out: string[] = []; private x = NaN; private y = NaN; z = NaN;
  constructor(readonly c: Cutter, readonly o: CamOptions) {}
  far(q: Vec2) { return Number.isNaN(this.x) ? Math.hypot(q[0], q[1]) : Math.hypot(q[0] - this.x, q[1] - this.y); }
  up() { if (!same(this.z, this.o.safe)) { this.out.push(`G0 Z${f(this.o.safe)}`); this.z = this.o.safe; } }
  to(p: Vec2) { if (!Number.isNaN(this.x) && same(p[0], this.x) && same(p[1], this.y)) return; this.up(); this.out.push(`G0 X${f(p[0])} Y${f(p[1])}`); [this.x, this.y] = p; }
  down(z: number) { if (same(this.z, z)) return; if (this.z > 1) { this.out.push('G0 Z1'); this.z = 1; } this.out.push(`G1 Z${f(z)} F${this.c.plunge}`); this.z = z; }
  cut(p: Vec2, z = this.z) { this.out.push(`G1 X${f(p[0])} Y${f(p[1])}${same(z, this.z) ? '' : ` Z${f(z)}`} F${this.c.feed}`); [this.x, this.y] = p; this.z = z; }
  /** Merkez c, yarıçap r: tam tur, istenirse inerek */
  turn(c: Vec2, r: number, z = this.z) { const k = same(z, this.z) ? '' : ` Z${f((z + this.z) / 2)}`; this.out.push(`G3 X${f(c[0] - r)} Y${f(c[1])}${k} I${f(-r)} J0 F${this.c.feed}`, `G3 X${f(c[0] + r)} Y${f(c[1])}${k ? ` Z${f(z)}` : ''} I${f(r)} J0 F${this.c.feed}`); this.z = z; [this.x, this.y] = [c[0] + r, c[1]]; }
}
const levels = (depth: number, step: number) => { const n = Math.ceil(depth / step - 1e-9); return Array.from({ length: n }, (_, i) => (-depth * (i + 1)) / n); };

/** Düz çizgi: yakın uçtan girer, ilk 60 mm'de rampayla iner, başa dönüp boydan boya keser. Kısa çizgide rampa bütün boydur. */
function lineOp(p: Path, a: Vec2, b: Vec2, depth: number) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = L > 150 ? 60 / L : 1; let [s, e] = p.far(a) <= p.far(b) ? [a, b] : [b, a];
  p.to(s); p.down(0);
  for (const z of levels(depth, p.c.step)) { p.cut([s[0] + (e[0] - s[0]) * k, s[1] + (e[1] - s[1]) * k], z); p.cut(s); if (k < 1) { p.cut(e); [s, e] = [e, s]; } }
}
function holeOp(p: Path, c: Vec2, d: number, depth: number) {
  if (same(d, p.c.d)) { p.to(c); const L = levels(depth, p.c.step); L.forEach((z, i) => { p.down(z); if (i < L.length - 1) { p.out.push('G0 Z1'); p.z = 1; } }); return; }
  const R = (d - p.c.d) / 2, rs: number[] = []; for (let r = Math.min(R, p.c.d * 0.4); r < R - 0.01; r += p.c.d * 0.4) rs.push(r); rs.push(R);
  p.to([c[0] + rs[0]!, c[1]]); p.down(0);
  for (const z of levels(depth, Math.min(p.c.step, 4))) { p.cut([c[0] + rs[0]!, c[1]]); p.turn(c, rs[0]!, z); p.turn(c, rs[0]!); for (const r of rs.slice(1)) { p.cut([c[0] + r, c[1]]); p.turn(c, r); } }
}
/** Kapalı kontur; son geçişte taşıyıcı köprü bırakır. pts sırası freze yönünü belirler */
function contour(p: Path, pts: Vec2[], depth: number, tabs: boolean) {
  const { tabW, tabH } = p.o, seg = pts.map((a, i) => { const b = pts[(i + 1) % pts.length]!, L = Math.hypot(b[0] - a[0], b[1] - a[1]); return { a, b, L, at: (s: number): Vec2 => [a[0] + ((b[0] - a[0]) * s) / L, a[1] + ((b[1] - a[1]) * s) / L] }; });
  const zTab = -(depth - p.o.through - tabH), Ls = levels(depth, p.c.step);
  p.to(pts[0]!); p.down(0);
  for (const z of Ls) {
    // her geçiş ilk kenarda rampayla iner, başa dönüp tam tur atar
    p.cut(seg[0]!.at(Math.min(seg[0]!.L, 80)), z); p.cut(pts[0]!);
    for (const s of seg) {
      const w = tabW + p.c.d, n = !tabs || z >= zTab || s.L < w * 1.5 ? 0 : s.L > 900 ? 3 : s.L > 350 ? 2 : 1;
      for (let i = 0; i < n; i++) { const m = (s.L * (i + 1)) / (n + 1), a = m - w / 2, b = m + w / 2; p.cut(s.at(a)); p.out.push(`G1 Z${f(zTab)} F${p.c.plunge}`); p.z = zTab; p.cut(s.at(b)); p.out.push(`G1 Z${f(z)} F${p.c.plunge}`); p.z = z; }
      p.cut(s.b);
    }
  }
  p.up();
}
export interface PlacedCut { cut: CutPart; at: Placement; label: string }
export interface ToolProgram { cutter: Cutter; name: string; lines: string[] }
interface Job { label: string; ends: Vec2[]; ops: { ends: Vec2[]; run: () => void }[] }
function nearest<T extends { ends: Vec2[] }>(p: Path, list: T[]): T { let k = 0, best = Infinity; list.forEach((x, i) => { const d = Math.min(...x.ends.map((e) => p.far(e))); if (d < best - 1e-6) { best = d; k = i; } }); return list.splice(k, 1)[0]!; }
/** Levhadaki bütün işlemler, takıma göre: önce delikler, sonra kanallar, en son dış kesim (küçük parçadan büyüğe) */
export function programs(parts: PlacedCut[], t: number, o: CamOptions): ToolProgram[] {
  const p3 = new Path(o.t3, o), p4 = new Path(o.t4, o), p10 = new Path(o.t10, o), jobs = new Map<Path, Job[]>([[p3, []], [p4, []], [p10, []]]);
  for (const { cut, at, label } of parts) {
    const q = (v: Vec2) => toSheet(at, v), own = new Map<Path, Job['ops']>();
    for (const op of cut.ops) if (op.kind !== 'cutout') {
      const depth = op.through ? t + o.through : op.depth, d = op.kind === 'line' ? op.tool : op.d, p = same(d, 3) ? p3 : d < 10 - 0.01 ? p4 : p10; if (!own.has(p)) own.set(p, []);
      if (op.kind === 'line') { const a = q(op.a), b = q(op.b); own.get(p)!.push({ ends: [a, b], run: () => lineOp(p, a, b, depth) }); } else { const c = q(op.at); own.get(p)!.push({ ends: [c], run: () => holeOp(p, c, op.d, depth) }); }
    }
    for (const [p, ops] of own) jobs.get(p)!.push({ label, ends: [[at.x + at.w / 2, at.y + at.h / 2]], ops });
  }
  // hep en yakındaki parçaya, parçanın içinde de en yakındaki işleme gider: boşta gezinme kısalır
  for (const [p, list] of jobs) while (list.length) { const j = nearest(p, list); p.out.push(`(${ascii(j.label).replace(/[()]/g, '')})`); while (j.ops.length) nearest(p, j.ops).run(); }
  const r = o.t10.d / 2;
  for (const { cut, at } of parts) for (const op of cut.ops) if (op.kind === 'cutout') { const [x, y] = op.at, [w, h] = op.size; contour(p10, ([[x + r, y + r], [x + w - r, y + r], [x + w - r, y + h - r], [x + r, y + h - r]] as Vec2[]).map((v) => toSheet(at, v)), t + o.through, o.tabs); }
  for (const { at } of [...parts].sort((a, b) => a.at.w * a.at.h - b.at.w * b.at.h)) contour(p10, [[at.x - r, at.y - r], [at.x - r, at.y + at.h + r], [at.x + at.w + r, at.y + at.h + r], [at.x + at.w + r, at.y - r]], t + o.through, o.tabs);
  return ([[o.t3, '3 mm matkap', p3], [o.t4, '4 mm parmak freze', p4], [o.t10, '10 mm parmak freze', p10]] as const).map(([cutter, name, p]) => { p.up(); return { cutter, name, lines: p.out }; }).filter((x) => x.lines.some((l) => l.startsWith('G1')));
}
export const placedCuts = (r: Production, s: StockPlan, i: number): PlacedCut[] => s.result.sheets[i]!.map((at) => ({ cut: shapeOf(r, at.id).cut, at, label: r.pieces.get(at.id)!.label }));
/** grbl: takım başına bir dosya. mach3: takım değişimli tek dosya (Mach3, LinuxCNC). */
export function sheetGcode(r: Production, s: StockPlan, i: number, o: CamOptions = DEFAULT_CAM): { name: string; text: string }[] {
  const size = s.result.sizes[i]!, tag = `levha${i + 1}${ownTag(s, i)}`, P = programs(placedCuts(r, s, i), s.t, o), head = (n: string) => [`(${ascii(`${r.project.name} - ${s.name} ${i + 1}`).replace(/[()]/g, '')})`, `(${ascii(n)})`, `(${size.own === undefined ? 'Levha' : 'Elde kalan parca'} ${f(size.w)}x${f(size.h)}x${f(s.t)} mm. Sifir: sol alt kose, Z0 levha ust yuzu)`, '(Ilk kullanimda havada, sonra atik levhada dene)', 'G21', 'G90', 'G17', 'G94', ...(o.dialect === 'mach3' ? ['G40 G49 G80'] : [])];
  const spin = (c: Cutter) => [`M3 S${c.rpm}`, 'G4 P3', `G0 Z${f(o.safe)}`];
  if (o.dialect === 'grbl') return P.map((p, k) => ({ name: `${tag}_${k + 1}_d${p.cutter.d}`, text: [...head(p.name), ...spin(p.cutter), ...p.lines, 'M5', 'G0 X0 Y0', 'M30', ''].join('\n') }));
  return [{ name: tag, text: [...head('Takimlar: ' + P.map((p) => `T${p.cutter.no}=${p.name}`).join(', ')), ...P.flatMap((p) => ['M5', `T${p.cutter.no} M6 (${ascii(p.name)})`, `G43 H${p.cutter.no}`, ...spin(p.cutter), ...p.lines]), 'M5', 'G0 X0 Y0', 'M30', ''].join('\n') }];
}
