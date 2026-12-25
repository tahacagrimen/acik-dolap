import { cev } from '@acik-dolap/dil';
import { pocketPath, type CutPart, type LineOp, type PocketOp, type Vec2 } from '@acik-dolap/engine';
import { toSheet, type Placement } from '@acik-dolap/nesting';
import { shapeOf, type Production, type Shape, type StockPlan } from '@acik-dolap/planner';
import { DEFAULT_CAM, type CamOptions, type Cutter } from './ayar.ts';
import { ascii } from './text.ts';

/** Programın yaklaşık süresi, dakika. Hızlanma ve takım değişimi dahil değildir. */
export function minutes(text: string, rapid = 8000): number {
  let x = 0, y = 0, z = 15, F = 1000, m = 0;
  for (const l of text.split('\n')) {
    const g = /^G([0-3]) /.exec(l); if (!g) continue; const v = (k: string) => { const q = new RegExp(`${k}(-?[\\d.]+)`).exec(l); return q ? Number(q[1]) : undefined; }, X = v('X') ?? x, Y = v('Y') ?? y, Z = v('Z') ?? z, i = v('I'), j = v('J') ?? 0; F = v('F') ?? F;
    const flat = i === undefined ? Math.hypot(X - x, Y - y) : Math.PI * Math.hypot(i, j); m += Math.hypot(flat, Z - z) / (g[1] === '0' ? rapid : F); [x, y, z] = [X, Y, Z];
  }
  return m;
}
const f = (v: number) => (Math.round(v * 1000) / 1000 + 0).toString();
const same = (a: number, b: number) => Math.abs(a - b) < 0.01;

/** Elde kalan parçanın dosya adına ölçüsü yazılır: tezgâha yanlış levha bağlanmasın. */
export const ownTag = (s: StockPlan, i: number) => { const z = s.result.sizes[i]!; return z.own === undefined ? '' : `-${cev('elde-kalan')}-${Math.round(z.w)}x${Math.round(z.h)}`; };
/** Z0 = levhanın üst yüzü, X0 Y0 = levhanın sol alt köşesi. */
class Path {
  out: string[] = []; private x = NaN; private y = NaN; z = NaN;
  /** d: takımın gerçek çapı. Yollar buna göre kaydırılır; c.d parçadaki işlemin istediği anma çapıdır. */
  constructor(readonly c: Cutter, readonly o: CamOptions, readonly d = c.d) {}
  far(q: Vec2) { return Number.isNaN(this.x) ? Math.hypot(q[0], q[1]) : Math.hypot(q[0] - this.x, q[1] - this.y); }
  up() { if (!same(this.z, this.o.safe)) { this.out.push(`G0 Z${f(this.o.safe)}`); this.z = this.o.safe; } }
  to(p: Vec2) { if (!Number.isNaN(this.x) && same(p[0], this.x) && same(p[1], this.y)) return; this.up(); this.out.push(`G0 X${f(p[0])} Y${f(p[1])}`); [this.x, this.y] = p; }
  down(z: number) { if (same(this.z, z)) return; if (this.z > 1) { this.out.push('G0 Z1'); this.z = 1; } this.out.push(`G1 Z${f(z)} F${this.c.plunge}`); this.z = z; }
  cut(p: Vec2, z = this.z) { this.out.push(`G1 X${f(p[0])} Y${f(p[1])}${same(z, this.z) ? '' : ` Z${f(z)}`} F${this.c.feed}`); [this.x, this.y] = p; this.z = z; }
  /** c çevresinde saat yönünün tersine yarım tur */
  half(c: Vec2) { const [x, y] = [2 * c[0] - this.x, 2 * c[1] - this.y]; this.out.push(`G3 X${f(x)} Y${f(y)} I${f(c[0] - this.x)} J${f(c[1] - this.y)} F${this.c.feed}`); [this.x, this.y] = [x, y]; }
  /** Merkez c, yarıçap r: tam tur, istenirse inerek */
  turn(c: Vec2, r: number, z = this.z) { const k = same(z, this.z) ? '' : ` Z${f((z + this.z) / 2)}`; this.out.push(`G3 X${f(c[0] - r)} Y${f(c[1])}${k} I${f(-r)} J0 F${this.c.feed}`, `G3 X${f(c[0] + r)} Y${f(c[1])}${k ? ` Z${f(z)}` : ''} I${f(r)} J0 F${this.c.feed}`); this.z = z; [this.x, this.y] = [c[0] + r, c[1]]; }
}
const levels = (depth: number, step: number) => { const n = Math.ceil(depth / step - 1e-9); return Array.from({ length: n }, (_, i) => (-depth * (i + 1)) / n); };

/** Çizginin yanında, onunla birlikte tek yuva açan ikinci çizgi: hangi yanda (sol +1) ve ne kadar uzakta */
export function mate(o: LineOp, all: CutPart['ops']): number {
  const L = Math.hypot(o.b[0] - o.a[0], o.b[1] - o.a[1]), u = [(o.b[0] - o.a[0]) / L, (o.b[1] - o.a[1]) / L] as const; let best = 0;
  for (const q of all) {
    if (q === o || q.kind !== 'line' || q.through || o.through || !same(q.tool, o.tool) || !same(q.depth, o.depth)) continue;
    const [s0, d0, s1, d1] = [q.a, q.b].flatMap((v) => [(v[0] - o.a[0]) * u[0] + (v[1] - o.a[1]) * u[1], (v[1] - o.a[1]) * u[0] - (v[0] - o.a[0]) * u[1]]) as [number, number, number, number];
    if (same(d0, d1) && Math.abs(d0) > 0.01 && Math.abs(d0) < o.tool && Math.min(L, Math.max(s0, s1)) - Math.max(0, Math.min(s0, s1)) > L / 2 && (!best || Math.abs(d0) < Math.abs(best))) best = d0;
  }
  return best;
}
/**
 * Düz çizgi: yakın uçtan girer, ilk 60 mm'de rampayla iner, başa dönüp boydan boya keser. Kısa çizgide rampa bütün boydur.
 * Gerçek çap anma çapından farklıysa iz kaydırılır: yan yana iki çizgiden oluşan yuvada her çizgi dışa (kalın takımda içe) kayar,
 * tek duran kanalda takım kanalın iki kenarını dolaşır. İki durumda da açılan yer anma çapındaki takımın açtığı yerdir.
 */
function lineOp(p: Path, a: Vec2, b: Vec2, depth: number, nominal = p.d, side = 0) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = L > 150 ? 60 / L : 1, e0 = (nominal - p.d) / 2, off = Math.abs(e0) < 0.01 ? 0 : e0, n: Vec2 = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L], at = (q: Vec2, v: number): Vec2 => [q[0] + n[0] * v, q[1] + n[1] * v];
  // dış iz yuvanın kenarını, gerekirse ikinci iz iki çizginin arasında kalan sırtı alır
  const out = -Math.sign(side) * off, inner = Math.sign(side) * (Math.abs(side) / 2 - p.d / 2 + 0.3), T = !off || (!side && off < 0) ? [0] : side && Math.sign(side) * (inner - out) > 0 ? [out, inner] : [out];
  if (off > 0 && !side) {
    const [s, e] = p.far(a) <= p.far(b) ? [a, b] : [b, a], w = s === a ? -off : off; p.to(at(s, w)); p.down(0);
    for (const z of levels(depth, p.c.step)) { p.cut(at([s[0] + (e[0] - s[0]) * k, s[1] + (e[1] - s[1]) * k], w), z); p.cut(at(s, w)); p.cut(at(e, w)); p.half(e); p.cut(at(s, -w)); p.half(s); }
    return;
  }
  let [s, e] = p.far(a) <= p.far(b) ? [a, b] : [b, a]; p.to(at(s, T[0]!)); p.down(0);
  for (const z of levels(depth, p.c.step)) {
    p.cut(at([s[0] + (e[0] - s[0]) * k, s[1] + (e[1] - s[1]) * k], T[0]!), z); p.cut(at(s, T[0]!));
    T.forEach((v, i) => { if (i) p.cut(at(s, v)); if (k < 1 || T.length > 1) { p.cut(at(e, v)); [s, e] = [e, s]; } }); T.reverse();
  }
}
function holeOp(p: Path, c: Vec2, d: number, depth: number) {
  if (d < p.d + 0.01) { p.to(c); const L = levels(depth, p.c.step); L.forEach((z, i) => { p.down(z); if (i < L.length - 1) { p.out.push('G0 Z1'); p.z = 1; } }); return; }
  const R = (d - p.d) / 2, rs: number[] = []; for (let r = Math.min(R, p.d * 0.4); r < R - 0.01; r += p.d * 0.4) rs.push(r); rs.push(R);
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
      const w = tabW + p.d, n = !tabs || z >= zTab || s.L < w * 1.5 ? 0 : s.L > 900 ? 3 : s.L > 350 ? 2 : 1;
      for (let i = 0; i < n; i++) { const m = (s.L * (i + 1)) / (n + 1), a = m - w / 2, b = m + w / 2; p.cut(s.at(a)); p.out.push(`G1 Z${f(zTab)} F${p.c.plunge}`); p.z = zTab; p.cut(s.at(b)); p.out.push(`G1 Z${f(z)} F${p.c.plunge}`); p.z = z; }
      p.cut(s.b);
    }
  }
  p.up();
}
/** Sığ cep: ortadan dışa büyüyen dikdörtgen turlar, son tur kenarı temizler. Turlar arasında takım kalkmaz. */
function pocket(p: Path, o: PocketOp) {
  const { at, size, depth } = o; if (o.arch) { archPocket(p, o); return; }
  const r = p.d / 2, step = p.d * 0.7, X = (at[0] + at[0] + size[0]) / 2, Y = (at[1] + at[1] + size[1]) / 2, a = size[0] / 2 - r, b = size[1] / 2 - r, n = Math.max(1, Math.ceil(Math.min(a, b) / step)), d = Math.min(a, b) / n, u = a - n * d, v = b - n * d;
  p.to([X - u, Y - v]); p.down(0);
  for (const z of levels(depth, p.c.step)) {
    // ortada kalan kısa çizgi boyunca inip geri döner; kısa kenarı kadar uzunluğu yoksa ilk turda iner
    const e: Vec2 = Math.max(u, v) > 20 ? [X + u, Y + v] : [X + a * 0.6, Y - v]; p.cut(e, z); p.cut([X - u, Y - v]); if (Math.max(u, v) > 0.01) { p.cut([X + u, Y + v]); }
    for (let i = 1; i <= n; i++) { const q = u + i * d, w = v + i * d; for (const c of [[X + q, Y + w], [X - q, Y + w], [X - q, Y - w], [X + q, Y - w], [X + q, Y + w]] as Vec2[]) p.cut(c); }
    if (z > -depth + 1e-6) p.cut([X - u, Y - v]);
  }
  p.up();
}
/** Kemerli cep dikdörtgen gibi ortadan dışa büyür; her tur kenarın eşit uzaklıktaki kopyasıdır. Göbek dik olduğu için en içteki tur düşey bir çizgidir. */
function archPocket(p: Path, o: PocketOp) {
  const r = p.d / 2, w = o.size[0] / 2, n = Math.max(1, Math.ceil((w - r) / (p.d * 0.7))), d = (w - r) / n, X = o.at[0] + w, lo: Vec2 = [X, o.at[1] + w], hi: Vec2 = [X, o.at[1] + o.size[1] - w];
  p.to(lo); p.down(0);
  for (const z of levels(o.depth, p.c.step)) {
    p.cut(hi, z); p.cut(lo); p.cut(hi);
    for (let i = 1; i <= n; i++) { const c = pocketPath(o, w - i * d, 4), k = 2 + Math.floor((c.length - 2) / 2), q = [...c.slice(k), ...c.slice(0, k + 1)]; for (const v of q) p.cut(v); }
    if (z > -o.depth + 1e-6) p.cut(lo);
  }
  p.up();
}
/** Program içinde açıklama satırı: yalnız ASCII, ayraçlar satırın kendisidir */
const note = (key: string, v?: Parameters<typeof cev>[1]) => `(${ascii(cev(key, v)).replace(/[()]/g, '')})`;
/** Desenli kapağın ikinci yüzü: kapak başına bir program. X0 Y0 kapağın sol alt köşesi, Z0 kapağın dış yüzü. */
export function faceGcode(r: Production, s: Shape, o: CamOptions = DEFAULT_CAM): { name: string; text: string }[] {
  const face = s.part.face ?? []; if (!face.length) return []; const p4 = new Path(o.t4, o, o.dia4), p10 = new Path(o.t10, o, o.dia10), lines = face.flatMap((f) => (f.kind === 'line' ? [f] : []));
  while (lines.length) { const q = nearest(p4, lines.map((l) => ({ ends: [l.a, l.b], l }))).l; lines.splice(lines.indexOf(q), 1); lineOp(q.tool > 6 ? p10 : p4, q.a, q.b, q.depth, q.tool); }
  for (const f of face) if (f.kind === 'pocket') pocket(p10, f);
  const both = face.some((q) => q.kind === 'pocket') && face.some((q) => q.kind === 'line'), [w, h, t] = s.part.size, head = (n: string) => [`(${ascii(`${r.project.name} - ${s.code} ${s.part.name}, ${cev('dış yüz deseni')}`).replace(/[()]/g, '')})`, `(${ascii(n)})`, note('Kapak {w}×{h}×{t} mm, {n} adet. DIŞ YÜZ YUKARI, tas yuvaları altta', { w: f(w), h: f(h), t: f(t), n: s.pieces.length }), note('Sıfır: kapağın sol alt köşesi, Z0 kapağın üst yüzü'), 'G21', 'G90', 'G17', 'G94', ...(o.dialect === 'mach3' ? ['G40 G49 G80'] : [])];
  return ([[o.t10, p10], [o.t4, p4]] as const).filter(([, p]) => p.out.some((l) => l.startsWith('G1'))).map(([c, p]) => { p.up(); const name = cev('{d} mm parmak freze', { d: f(p.d) }); return { name: `d${f(p.d)}`, text: [...head(name), ...(p === p4 && both ? [note('Önce {d} mm programını çalıştır: bu oluklar göbeğin içinde başlar', { d: f(p10.d) })] : []), ...(o.dialect === 'mach3' ? ['M5', `T${c.no} M6 (${ascii(name)})`, `G43 H${c.no}`] : []), `M3 S${c.rpm}`, 'G4 P3', `G0 Z${f(o.safe)}`, ...p.out, 'M5', 'G0 X0 Y0', 'M30', ''].join('\n') }; });
}
export interface PlacedCut { cut: CutPart; at: Placement; label: string }
export interface ToolProgram { cutter: Cutter; /** takımın gerçek çapı */ d: number; name: string; lines: string[] }
interface Job { label: string; ends: Vec2[]; ops: { ends: Vec2[]; run: () => void }[] }
function nearest<T extends { ends: Vec2[] }>(p: Path, list: T[]): T { let k = 0, best = Infinity; list.forEach((x, i) => { const d = Math.min(...x.ends.map((e) => p.far(e))); if (d < best - 1e-6) { best = d; k = i; } }); return list.splice(k, 1)[0]!; }
/** Levhadaki bütün işlemler, takıma göre: önce delikler, sonra kanallar, en son dış kesim (küçük parçadan büyüğe) */
export function programs(parts: PlacedCut[], t: number, o: CamOptions): ToolProgram[] {
  const p3 = new Path(o.t3, o), p4 = new Path(o.t4, o, o.dia4), p10 = new Path(o.t10, o, o.dia10), jobs = new Map<Path, Job[]>([[p3, []], [p4, []], [p10, []]]);
  for (const { cut, at, label } of parts) {
    const q = (v: Vec2) => toSheet(at, v), own = new Map<Path, Job['ops']>();
    for (const op of cut.ops) if (op.kind !== 'cutout') {
      const depth = op.through ? t + o.through : op.depth, d = op.kind === 'line' ? op.tool : op.d, p = same(d, 3) ? p3 : d < 10 - 0.01 ? p4 : p10; if (!own.has(p)) own.set(p, []);
      if (op.kind === 'line') { const a = q(op.a), b = q(op.b), side = mate(op, cut.ops); own.get(p)!.push({ ends: [a, b], run: () => lineOp(p, a, b, depth, op.tool, side) }); } else { const c = q(op.at); own.get(p)!.push({ ends: [c], run: () => holeOp(p, c, op.d, depth) }); }
    }
    for (const [p, ops] of own) jobs.get(p)!.push({ label, ends: [[at.x + at.w / 2, at.y + at.h / 2]], ops });
  }
  // hep en yakındaki parçaya, parçanın içinde de en yakındaki işleme gider: boşta gezinme kısalır
  for (const [p, list] of jobs) while (list.length) { const j = nearest(p, list); p.out.push(`(${ascii(j.label).replace(/[()]/g, '')})`); while (j.ops.length) nearest(p, j.ops).run(); }
  const r = p10.d / 2;
  for (const { cut, at } of parts) for (const op of cut.ops) if (op.kind === 'cutout') { const [x, y] = op.at, [w, h] = op.size; contour(p10, ([[x + r, y + r], [x + w - r, y + r], [x + w - r, y + h - r], [x + r, y + h - r]] as Vec2[]).map((v) => toSheet(at, v)), t + o.through, o.tabs); }
  for (const { at } of [...parts].sort((a, b) => a.at.w * a.at.h - b.at.w * b.at.h)) contour(p10, [[at.x - r, at.y - r], [at.x - r, at.y + at.h + r], [at.x + at.w + r, at.y + at.h + r], [at.x + at.w + r, at.y - r]], t + o.through, o.tabs);
  return ([[o.t3, cev('matkap'), p3], [o.t4, cev('parmak freze'), p4], [o.t10, cev('parmak freze'), p10]] as const).map(([cutter, name, p]) => { p.up(); return { cutter, d: p.d, name: `${f(p.d)} mm ${name}`, lines: p.out }; }).filter((x) => x.lines.some((l) => l.startsWith('G1')));
}
export const placedCuts = (r: Production, s: StockPlan, i: number): PlacedCut[] => s.result.sheets[i]!.map((at) => ({ cut: shapeOf(r, at.id).cut, at, label: r.pieces.get(at.id)!.label }));
/** grbl: takım başına bir dosya. mach3: takım değişimli tek dosya (Mach3, LinuxCNC). */
export function sheetGcode(r: Production, s: StockPlan, i: number, o: CamOptions = DEFAULT_CAM): { name: string; text: string }[] {
  const size = s.result.sizes[i]!, tag = `${cev('levha§dosya')}${i + 1}${ownTag(s, i)}`, P = programs(placedCuts(r, s, i), s.t, o), head = (n: string) => [`(${ascii(`${r.project.name} - ${s.name} ${i + 1}`).replace(/[()]/g, '')})`, `(${ascii(n)})`, note('{a} {w}×{h}×{t} mm. Sıfır: sol alt köşe, Z0 levhanın üst yüzü', { a: size.own === undefined ? cev('Levha') : cev('Elde kalan parça'), w: f(size.w), h: f(size.h), t: f(s.t) }), note('İlk kullanımda havada, sonra atık levhada dene'), 'G21', 'G90', 'G17', 'G94', ...(o.dialect === 'mach3' ? ['G40 G49 G80'] : [])];
  const spin = (c: Cutter) => [`M3 S${c.rpm}`, 'G4 P3', `G0 Z${f(o.safe)}`];
  if (o.dialect === 'grbl') return P.map((p, k) => ({ name: `${tag}_${k + 1}_d${f(p.d)}`, text: [...head(p.name), ...spin(p.cutter), ...p.lines, 'M5', 'G0 X0 Y0', 'M30', ''].join('\n') }));
  return [{ name: tag, text: [...head(cev('Takımlar: {a}', { a: P.map((p) => `T${p.cutter.no}=${p.name}`).join(', ') })), ...P.flatMap((p) => ['M5', `T${p.cutter.no} M6 (${ascii(p.name)})`, `G43 H${p.cutter.no}`, ...spin(p.cutter), ...p.lines]), 'M5', 'G0 X0 Y0', 'M30', ''].join('\n') }];
}
