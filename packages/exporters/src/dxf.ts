import { pocketPath, type CutPart, type FaceOp, type Op, type Part, type Vec2 } from '@acik-dolap/engine';
import { toSheet, type Placement } from '@acik-dolap/nesting';
import type { Production, StockPlan } from '@acik-dolap/planner';
import { shapeOf } from '@acik-dolap/planner';
import { cev } from '@acik-dolap/dil';
import { ascii, num } from './text.ts';

const n2 = (v: number) => num(v, 2).replace('.', '_');
/** Katman adı işlemi anlatır: FREZE_D10_Z8_2 = Ø10 freze, 8,2 mm derin, çizginin üstünden. BOY = boydan boya */
export function layerOf(o: Op): string {
  if (o.kind === 'line') return `FREZE_D${n2(o.tool)}_${o.through ? 'BOY' : `Z${n2(o.depth)}`}`;
  if (o.kind === 'hole') return `${o.d > 12 ? 'CEP' : 'DELIK'}_D${n2(o.d)}_${o.through ? 'BOY' : `Z${n2(o.depth)}`}`;
  return 'KESIM_IC';
}
/** Katman adının dosyaya ve belgelere yazılan hâli. Kod Türkçe adı kullanır. */
export const kat = (l: string) => l.replace(/KESIM_DIS|KESIM_IC|FREZE|DELIK|DESEN|CEP|LEVHA|YAZI|BOY/g, (m) => cev(m));
/** İkinci yüzün katmanları DESEN ile başlar: asıl levhanın işlemleriyle karışmaz */
export const faceLayer = (o: FaceOp) => (o.kind === 'line' ? `DESEN_D${n2(o.tool)}_Z${n2(o.depth)}` : `DESEN_CEP_D${n2(2 * o.r)}_Z${n2(o.depth)}`);
const COLOR = (l: string) => (l === 'KESIM_DIS' ? 7 : l === 'KESIM_IC' ? 1 : l === 'LEVHA' ? 8 : l.startsWith('DESEN') ? 2 : l === 'YAZI' ? 9 : l.startsWith('FREZE_D10') ? 5 : l.startsWith('FREZE') ? 4 : l.startsWith('DELIK') ? 3 : 6);

/** AC1009 (R12): en eski CNC yazılımı bile açar. Birim mm, bütün geometri işlenen yüzden (üstten) görünür. */
export class Dxf {
  private body: string[] = []; private layers = new Set<string>(); private box = [Infinity, Infinity, -Infinity, -Infinity];
  private g(...v: (string | number)[]) { for (let i = 0; i < v.length; i += 2) this.body.push(String(v[i]), typeof v[i + 1] === 'number' ? num(v[i + 1] as number) : String(v[i + 1])); }
  private see([x, y]: Vec2, r = 0) { this.box = [Math.min(this.box[0]!, x - r), Math.min(this.box[1]!, y - r), Math.max(this.box[2]!, x + r), Math.max(this.box[3]!, y + r)]; }
  line(l: string, a: Vec2, b: Vec2) { this.layers.add(l); this.see(a); this.see(b); this.g(0, 'LINE', 8, kat(l), 10, a[0], 20, a[1], 30, '0.0', 11, b[0], 21, b[1], 31, '0.0'); }
  circle(l: string, c: Vec2, r: number) { this.layers.add(l); this.see(c, r); this.g(0, 'CIRCLE', 8, kat(l), 10, c[0], 20, c[1], 30, '0.0', 40, r); }
  poly(l: string, p: Vec2[]) { this.layers.add(l); this.g(0, 'POLYLINE', 8, kat(l), 66, '1', 70, '1', 10, '0.0', 20, '0.0', 30, '0.0'); for (const q of p) { this.see(q); this.g(0, 'VERTEX', 8, kat(l), 10, q[0], 20, q[1], 30, '0.0'); } this.g(0, 'SEQEND', 8, kat(l)); }
  text(l: string, at: Vec2, h: number, s: string) { this.layers.add(l); this.g(0, 'TEXT', 8, kat(l), 10, at[0], 20, at[1], 30, '0.0', 40, h, 1, ascii(s)); }
  toString() {
    const h: string[] = [], p = (...v: (string | number)[]) => { for (let i = 0; i < v.length; i += 2) h.push(String(v[i]), typeof v[i + 1] === 'number' ? num(v[i + 1] as number) : String(v[i + 1])); }, b = this.box.map((v) => (Number.isFinite(v) ? v : 0)), L = [...this.layers].sort();
    p(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 9, '$INSUNITS', 70, '4', 9, '$MEASUREMENT', 70, '1', 9, '$EXTMIN', 10, b[0]!, 20, b[1]!, 30, '0.0', 9, '$EXTMAX', 10, b[2]!, 20, b[3]!, 30, '0.0', 0, 'ENDSEC');
    p(0, 'SECTION', 2, 'TABLES', 0, 'TABLE', 2, 'LTYPE', 70, '1', 0, 'LTYPE', 2, 'CONTINUOUS', 70, '0', 3, 'Solid line', 72, '65', 73, '0', 40, '0.0', 0, 'ENDTAB', 0, 'TABLE', 2, 'LAYER', 70, String(L.length));
    for (const l of L) p(0, 'LAYER', 2, kat(l), 70, '0', 62, String(COLOR(l)), 6, 'CONTINUOUS');
    p(0, 'ENDTAB', 0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES');
    return [...h, ...this.body, '0', 'ENDSEC', '0', 'EOF', ''].join('\r\n');
  }
}
/** Parçayı verilen dönüşümle çizer */
export function drawPart(d: Dxf, c: CutPart, f: (p: Vec2) => Vec2 = (p) => p) {
  d.poly('KESIM_DIS', ([[0, 0], [c.w, 0], [c.w, c.h], [0, c.h]] as Vec2[]).map(f));
  for (const o of c.ops) {
    const l = layerOf(o);
    if (o.kind === 'line') d.line(l, f(o.a), f(o.b)); else if (o.kind === 'hole') d.circle(l, f(o.at), o.d / 2);
    else { const [x, y] = o.at, [w, h] = o.size; d.poly(l, ([[x, y], [x + w, y], [x + w, y + h], [x, y + h]] as Vec2[]).map(f)); }
  }
}
export function partDxf(c: CutPart, title: string): string { const d = new Dxf(); drawPart(d, c); d.text('YAZI', [0, -30], 14, title); return d.toString(); }
/** Kapağın dış yüzü yukarı bakar; X0 Y0 kapağın sol alt köşesidir */
export function faceDxf(p: Part, title: string): string {
  const d = new Dxf(), [w, h] = p.size; d.poly('KESIM_DIS', [[0, 0], [w, 0], [w, h], [0, h]]);
  for (const o of p.face ?? []) { const l = faceLayer(o); if (o.kind === 'line') d.line(l, o.a, o.b); else d.poly(l, pocketPath(o, 0, 2)); }
  d.text('YAZI', [0, -30], 14, title); return d.toString();
}
export function sheetDxf(r: Production, s: StockPlan, i: number): string {
  const d = new Dxf(), { w, h } = s.result.sizes[i]!; d.poly('LEVHA', [[0, 0], [w, 0], [w, h], [0, h]]);
  for (const p of s.result.sheets[i]!) { const sh = shapeOf(r, p.id); drawPart(d, sh.cut, (q) => toSheet(p, q)); d.text('YAZI', textAt(p), 16, `${r.pieces.get(p.id)!.label} ${sh.code}`); }
  return d.toString();
}
export const textAt = (p: Placement): Vec2 => [p.x + p.w / 2 - 40, p.y + p.h / 2 - 8];
