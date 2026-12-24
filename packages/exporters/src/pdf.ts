import fontkit from '@pdf-lib/fontkit';
import { LineCapStyle, PDFDocument, degrees, fill, popGraphicsState, pushGraphicsState, rectangle, rgb, setFillingGrayscaleColor, type PDFFont, type PDFPage, type RGB } from 'pdf-lib';
import qrcode from 'qrcode-generator';
import { JOINT, archOf, bandLength, bodyOf, moduleDef, pocketPath, type FaceOp, type Op, type Vec2 } from '@acik-dolap/engine';
import { finish, layoutPlans, topPlan, type Plan, type Production, type Project, type Shape } from '@acik-dolap/planner';
import { faceLayer, layerOf } from './dxf.ts';
import { exploded, guideDrawings, type Drawing } from './iso.ts';
import { PIECE_NOTES, PUBLIC_SITE, guideLink } from './kurulum.ts';
import { opColor } from './svg.ts';
import { edges, rawEdges, shopping, type Cell } from './tables.ts';
import { tr } from './text.ts';

export interface Fonts { regular: Uint8Array; bold: Uint8Array }
const MM = 72 / 25.4, INK = '#14181f', SOFT = '#5d6470', RULE = '#cfd2d6', BLUE = '#1f3fd8';
const hex = (h: string): RGB => rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);

/** Ölçüler mm, sol üst köşeden. Yazı boyu punto. */
class Doc {
  page!: PDFPage; W = 210; H = 297; n = 0;
  private constructor(readonly pdf: PDFDocument, readonly r: PDFFont, readonly b: PDFFont, readonly title: string, readonly project: string) {}
  static async create(f: Fonts, title: string, project: string) { const p = await PDFDocument.create(); p.registerFontkit(fontkit); p.setTitle(`${title} - ${project}`); p.setProducer('Açık Dolap'); p.setCreationDate(new Date(0)); p.setModificationDate(new Date(0)); return new Doc(p, await p.embedFont(f.regular, { subset: true }), await p.embedFont(f.bold, { subset: true }), title, project); }
  add(land = false, chrome = true) { [this.W, this.H] = land ? [297, 210] : [210, 297]; this.page = this.pdf.addPage([this.W * MM, this.H * MM]); this.n++; if (chrome) { this.text(12, 11, this.title, 8, { bold: true }); this.text(this.W - 12, 11, `${this.project}   ${this.n}`, 8, { color: SOFT, right: true }); this.line(12, 14, this.W - 12, 14, RULE, 0.3); } return this; }
  y(v: number) { return (this.H - v) * MM; }
  width(s: string, size: number, bold = false) { return (bold ? this.b : this.r).widthOfTextAtSize(s, size) / MM; }
  text(x: number, y: number, s: string, size: number, o: { bold?: boolean; color?: string; right?: boolean; center?: boolean } = {}) { const w = o.right || o.center ? this.width(s, size, o.bold) : 0; this.page.drawText(s, { x: (x - (o.right ? w : o.center ? w / 2 : 0)) * MM, y: this.y(y), size, font: o.bold ? this.b : this.r, color: hex(o.color ?? INK) }); }
  /** Satır kaydırır, bittiği y'yi döndürür */
  para(x: number, y: number, w: number, s: string, size: number, o: { bold?: boolean; color?: string } = {}) { let l = ''; const lh = (size * 1.4) / MM; for (const q of s.split(' ')) { const t = l ? `${l} ${q}` : q; if (this.width(t, size, o.bold) > w && l) { this.text(x, y, l, size, o); y += lh; l = q; } else l = t; } if (l) { this.text(x, y, l, size, o); y += lh; } return y; }
  fit(s: string, w: number, size: number, bold = false) { if (this.width(s, size, bold) <= w) return s; while (s.length > 1 && this.width(`${s}…`, size, bold) > w) s = s.slice(0, -1); return `${s.trimEnd()}…`; }
  line(x0: number, y0: number, x1: number, y1: number, c = INK, w = 0.25, round = false) { this.page.drawLine({ start: { x: x0 * MM, y: this.y(y0) }, end: { x: x1 * MM, y: this.y(y1) }, thickness: w * MM, color: hex(c), ...(round ? { lineCap: LineCapStyle.Round } : {}) }); }
  poly(p: Vec2[], fill: string, stroke: string, sw = 0.25) { this.page.drawSvgPath(`M${p.map(([x, y]) => `${(x * MM).toFixed(2)} ${(y * MM).toFixed(2)}`).join('L')}Z`, { x: 0, y: this.y(0), color: hex(fill), borderColor: hex(stroke), borderWidth: sw * MM }); }
  rect(x: number, y: number, w: number, h: number, fill?: string, stroke?: string, sw = 0.25) { this.page.drawRectangle({ x: x * MM, y: this.y(y + h), width: w * MM, height: h * MM, ...(fill ? { color: hex(fill) } : { opacity: 0 }), ...(stroke ? { borderColor: hex(stroke), borderWidth: sw * MM } : {}) }); }
  circle(x: number, y: number, r: number, c: string) { this.page.drawCircle({ x: x * MM, y: this.y(y), size: r * MM, color: hex(c) }); }
  private codes = new Map<string, { n: number; runs: [number, number, number][] }>();
  /** Aynı satırdaki dolu kareler tek dikdörtgendir; bütün kod tek dolguyla çizilir. Yüzlerce etikette hız ve dosya boyu buna bağlı. */
  qr(text: string, x: number, y: number, size: number) {
    let e = this.codes.get(text);
    if (!e) { const q = qrcode(0, 'M'); q.addData(text, 'Byte'); q.make(); const n = q.getModuleCount(); e = { n, runs: [] }; for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (q.isDark(a, b)) { let c = b; while (c + 1 < n && q.isDark(a, c + 1)) c++; e.runs.push([a, b, c - b + 1]); b = c; } this.codes.set(text, e); }
    const k = size / e.n, r3 = (v: number) => Math.round(v * 1000) / 1000;
    this.page.pushOperators(pushGraphicsState(), setFillingGrayscaleColor(0), ...e.runs.map(([a, b, w]) => rectangle(r3((x + b * k) * MM), r3(this.y(y + (a + 1) * k + 0.02)), r3(w * k * MM), r3((k + 0.02) * MM))), fill(), popGraphicsState());
  }
  /** Çizimi kutuya sığdırır */
  drawing(d: Drawing, x: number, y: number, w: number, h: number, ball = 2.6) {
    const [x0, y0, x1, y1] = d.box, k = Math.min(w / (x1 - x0), h / (y1 - y0)), ox = x + (w - (x1 - x0) * k) / 2 - x0 * k, oy = y + (h - (y1 - y0) * k) / 2 - y0 * k;
    for (const s of d.shapes) this.page.drawSvgPath(s.d, { x: ox * MM, y: this.y(oy), scale: k * MM, ...(s.fill ? { color: hex(s.fill), opacity: s.opacity ?? 1 } : {}), ...(s.stroke ? { borderColor: hex(s.stroke), borderWidth: 0.18 / k, borderOpacity: s.opacity ? 0.7 : 1 } : {}) });
    for (const l of d.labels) { const X = l.at[0] * k + ox, Y = l.at[1] * k + oy; this.circle(X, Y, ball, INK); this.text(X, Y + ball * 0.42, l.text, ball * 3, { bold: true, color: '#ffffff', center: true }); }
  }
  table(rows: Cell[][], cols: number[], y: number, o: { x?: number; size?: number; land?: boolean; wrapLast?: boolean; box?: boolean } = {}) {
    const x0 = o.x ?? 12, s = o.size ?? 8, lh = (s * 1.75) / MM, head = (Y: number) => { let x = x0; rows[0]!.forEach((c, i) => { this.text(x, Y, this.fit(String(c), cols[i]! - 2, s, true), s, { bold: true, color: SOFT }); x += cols[i]!; }); this.line(x0, Y + 1.6, x0 + cols.reduce((a, b) => a + b, 0), Y + 1.6, INK, 0.3); return Y + lh + 0.8; };
    y = head(y);
    for (const r of rows.slice(1)) {
      if (y > this.H - 14) { this.add(o.land); y = head(22); }
      if (o.box && r[1] !== 'Toplam') d_box(this, x0, y); let x = x0, bottom = y; r.forEach((c, i) => { const t = typeof c === 'number' ? tr(c, 2) : c; if (i === r.length - 1 && o.wrapLast) bottom = Math.max(bottom, this.para(x, y, cols[i]!, t, s) - (s * 1.4) / MM); else this.text(x, y, this.fit(t, cols[i]! - 2, s), s); x += cols[i]!; });
      y = bottom; this.line(x0, y + 1.5, x0 + cols.reduce((a, b) => a + b, 0), y + 1.5, RULE, 0.15); y += lh;
    }
    return y;
  }
  /** Ölçülü 2B planı kutuya sığdırır */
  plan(d: Plan, x: number, y: number, w: number, h: number) {
    const [x0, y0, x1, y1] = d.box, k = Math.min(w / (x1 - x0), h / (y1 - y0)), ox = x + (w - (x1 - x0) * k) / 2 - x0 * k, oy = y + (h - (y1 - y0) * k) / 2 - y0 * k;
    for (const q of d.prims) {
      if (q.k === 'dot') this.circle(q.at[0] * k + ox, q.at[1] * k + oy, q.r * k, q.fill);
      else if (q.k === 'path') { const W = (q.w ?? 4) * k * MM; this.page.drawSvgPath(`M${q.pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')}${q.close ? 'Z' : ''}`, { x: ox * MM, y: this.y(oy), scale: k * MM, ...(q.fill ? { color: hex(q.fill) } : {}), ...(q.stroke ? { borderColor: hex(q.stroke), borderWidth: W / (k * MM), ...(q.dash ? { borderDashArray: [(W / (k * MM)) * 5, (W / (k * MM)) * 4] } : {}) } : {}) }); }
      else {
        const size = q.size * k * MM, bold = q.bold ?? false, W = this.width(q.t, size, bold), X = q.at[0] * k + ox, Y = q.at[1] * k + oy, back = q.align === 'left' ? 0 : q.align === 'right' ? W : W / 2;
        if (q.box) this.rect(X - back - 0.4, Y - (size * 0.8) / MM, W + 0.8, (size * 1.02) / MM, q.box);
        if (q.rot) { const a = (q.rot * Math.PI) / 180; this.page.drawText(q.t, { x: (X - back * Math.cos(a)) * MM, y: this.y(Y + back * Math.sin(a)), size, font: bold ? this.b : this.r, color: hex(q.color ?? INK), rotate: degrees(q.rot) }); } else this.text(X - back, Y, q.t, size, { bold, color: q.color ?? INK });
      }
    }
  }
  save() { return this.pdf.save(); }
}

/** Alışverişte işaretlemek için kutucuk */
const d_box = (d: Doc, x: number, y: number) => d.rect(x, y - 2.7, 3, 3, undefined, SOFT, 0.2);
function drawShape(d: Doc, s: Shape, x: number, y: number, w: number, h: number) {
  const c = s.cut, k = Math.min(w / c.w, h / c.h), W = c.w * k, H = c.h * k, X = x + (w - W) / 2, Y = y + (h - H) / 2, f = (p: readonly [number, number]) => [X + p[0] * k, Y + H - p[1] * k] as const, clip = (v: number, m: number) => Math.max(0, Math.min(m, v));
  d.rect(X, Y, W, H, '#fbfbf9', INK, 0.35);
  for (const o of c.ops) {
    const col = opColor(o);
    if (o.kind === 'line') { const r = o.tool / 2, x0 = clip(Math.min(o.a[0], o.b[0]) - r, c.w), x1 = clip(Math.max(o.a[0], o.b[0]) + r, c.w), y0 = clip(Math.min(o.a[1], o.b[1]) - r, c.h), y1 = clip(Math.max(o.a[1], o.b[1]) + r, c.h), p = f([x0, y1]); if (x1 > x0 && y1 > y0) d.rect(p[0], p[1], (x1 - x0) * k, (y1 - y0) * k, col); }
    else if (o.kind === 'hole') { const p = f(o.at); d.circle(p[0], p[1], Math.max(0.35, (o.d / 2) * k), col); }
    else { const p = f([o.at[0], o.at[1] + o.size[1]]); d.rect(p[0], p[1], o.size[0] * k, o.size[1] * k, '#ffffff', INK, 0.35); }
  }
  const B = '#e8590c', b = s.part.banding, g = 1.1; if (b.y0) d.line(X, Y + H + g, X + W, Y + H + g, B, 0.7); if (b.y1) d.line(X, Y - g, X + W, Y - g, B, 0.7); if (b.x0) d.line(X - g, Y, X - g, Y + H, B, 0.7); if (b.x1) d.line(X + W + g, Y, X + W + g, Y + H, B, 0.7);
  d.line(X, Y + H + 5, X + W, Y + H + 5, INK, 0.2); d.line(X, Y + H + 3, X, Y + H + 7); d.line(X + W, Y + H + 3, X + W, Y + H + 7); d.text(X + W / 2, Y + H + 9, tr(c.w), 9, { bold: true, center: true });
  d.line(X - 5, Y, X - 5, Y + H, INK, 0.2); d.line(X - 7, Y, X - 3, Y); d.line(X - 7, Y + H, X - 3, Y + H); d.text(X - 7, Y + H / 2, tr(c.h), 9, { bold: true, right: true });
  d.circle(X, Y + H, 0.8, BLUE); d.text(X + 1.6, Y + H - 1.2, '0,0', 6, { color: BLUE });
}
/** Kapağın dış yüzü; ölçüler sol alt köşeden */
function drawFace(d: Doc, s: Shape, x: number, y: number, w: number, h: number) {
  const [pw, ph] = s.part.size, k = Math.min(w / pw, h / ph), W = pw * k, H = ph * k, X = x + (w - W) / 2, Y = y + (h - H) / 2, clip = (v: number, m: number) => Math.max(0, Math.min(m, v)); d.rect(X, Y, W, H, '#fbfbf9', INK, 0.35);
  for (const o of s.part.face ?? []) {
    if (o.kind === 'pocket') { d.poly(pocketPath(o, 0, 8).map(([px, py]): Vec2 => [X + px * k, Y + H - py * k]), o.depth > 3 ? '#c9d6ff' : '#e6ecff', BLUE, 0.3); continue; }
    const r = o.tool / 2, x0 = clip(Math.min(o.a[0], o.b[0]) - r, pw), y0 = clip(Math.min(o.a[1], o.b[1]) - r, ph), x1 = clip(Math.max(o.a[0], o.b[0]) + r, pw), y1 = clip(Math.max(o.a[1], o.b[1]) + r, ph); d.rect(X + x0 * k, Y + H - y1 * k, (x1 - x0) * k, (y1 - y0) * k, o.tool > 6 ? '#8ea3f2' : '#1f3fd8');
  }
  d.text(X + W / 2, Y + H + 9, tr(pw), 9, { bold: true, center: true }); d.text(X - 7, Y + H / 2, tr(ph), 9, { bold: true, right: true }); d.circle(X, Y + H, 0.8, BLUE); d.text(X + 1.6, Y + H - 1.2, '0,0', 6, { color: BLUE });
}
export async function drawingsPdf(r: Production, f: Fonts) {
  const d = await Doc.create(f, 'Teknik çizimler', r.project.name);
  for (const s of r.shapes) {
    d.add(true); d.text(12, 23, s.code, 18, { bold: true }); d.text(12 + d.width(s.code, 18, true) + 4, 23, s.part.name, 13); d.text(285, 23, `${s.pieces.length} adet   ${tr(s.cut.w)} × ${tr(s.cut.h)} × ${tr(s.cut.t)} mm`, 11, { bold: true, right: true });
    const used = [...new Set(s.pieces.map((p) => p.label))]; d.text(12, 29, d.fit(`${r.stocks.find((q) => q.key === s.stock)!.name}${s.stock.startsWith('ham-') ? ` (${finish(s.finish).name})` : ''}. Bant: ${edges(s.part.banding)}${s.cut.band && bandLength(s.part) ? `, ${tr(s.cut.band)} mm (çizimde turuncu, kesim ölçüsünden düşüldü)` : ''}. Kullanıldığı yer: ${used.join(', ')}`, 270, 8), 8, { color: SOFT });
    const groups = new Map<string, string[]>(); for (const o of s.cut.ops) { const l = layerOf(o), t = o.kind === 'line' ? `(${tr(o.a[0])}; ${tr(o.a[1])}) → (${tr(o.b[0])}; ${tr(o.b[1])})` : o.kind === 'hole' ? `(${tr(o.at[0])}; ${tr(o.at[1])})` : `(${tr(o.at[0])}; ${tr(o.at[1])}) ${tr(o.size[0])} × ${tr(o.size[1])}`; groups.set(`${o.name}|${l}`, [...(groups.get(`${o.name}|${l}`) ?? []), t]); }
    const tableX = 196, any = groups.size > 0; drawShape(d, s, 24, 36, any ? 158 : 250, 155);
    if (any) { let y = 38; const w = 89, size = 6.6, need = [...groups.values()].reduce((a, v) => a + 7 + Math.ceil(v.length / 2) * 3.1, 0), z = need > 155 ? size * Math.max(0.6, 155 / need) : size, q = z / size; for (const [k, v] of groups) { const [name, l] = k.split('|') as [string, string]; d.text(tableX, y, name, z + 0.6, { bold: true }); d.text(tableX + w, y, l, z - 0.4, { color: SOFT, right: true }); y += 3.4 * q; const wide = v.some((t) => d.width(t, z) > w / 2 - 1), n = wide ? 1 : 2; v.forEach((t, i) => { d.text(tableX + (i % n) * (w / 2), y + Math.floor(i / n) * 3.1 * q, t, z); }); y += Math.ceil(v.length / n) * 3.1 * q + 2.6 * q; } }
    d.text(12, 204, 'Görünen yüz işlenen yüzdür ve dolabın içine bakar. Ölçüler mm, bant payı düşülmüş kesim ölçüsüdür.', 7, { color: SOFT });
    if (s.part.face?.length) {
      d.add(true); d.text(12, 23, s.code, 18, { bold: true }); d.text(12 + d.width(s.code, 18, true) + 4, 23, `${s.part.name}, dış yüz`, 13); d.text(285, 23, `${s.pieces.length} adet   ${tr(s.part.size[0])} × ${tr(s.part.size[1])} × ${tr(s.part.size[2])} mm`, 11, { bold: true, right: true }); d.text(12, 29, 'İkinci işlem: kapak çevrilir, dış yüzü yukarı bakar. Ölçüler dış yüze bakınca sol alt köşeden, mm.', 8, { color: SOFT }); drawFace(d, s, 24, 36, 158, 155);
      const g = new Map<string, string[]>(); for (const o of s.part.face) { const k = `${o.name}|${faceLayer(o)}`; g.set(k, [...(g.get(k) ?? []), o.kind === 'line' ? `(${tr(o.a[0])}; ${tr(o.a[1])}) → (${tr(o.b[0])}; ${tr(o.b[1])})` : `(${tr(o.at[0])}; ${tr(o.at[1])}) ${tr(o.size[0])} × ${tr(o.size[1])}${o.arch ? `, üst kenarı ${tr(o.arch)} mm kemerli, yarıçap ${tr(Math.round(archOf(o).R * 10) / 10)}` : ''}`]); } let y = 38; for (const [k, v] of g) { const [n, l] = k.split('|') as [string, string]; d.text(196, y, n, 7.2, { bold: true }); d.text(285, y, l, 6.2, { color: SOFT, right: true }); y += 4; for (const t of v) { d.text(196, y, t, 6.6); y += 3.4; } y += 3; }
    }
  }
  return d.save();
}
/** Kurulumcu ve tezgâhçı için ölçülü çizimler: üstten plan, duvar görünüşleri, tezgâhlar */
export async function layoutPdf(p: Project, f: Fonts) {
  const d = await Doc.create(f, 'Yerleşim planı', p.name), { views, tops } = layoutPlans(p);
  for (const v of [...views, ...tops]) { d.add(true); d.text(12, 23, v.title, 15, { bold: true }); d.plan(v, 14, 29, 269, 158 - v.notes.length * 4); let y = 193 - (v.notes.length - 1) * 4; for (const n of v.notes) y = d.para(12, y, 273, n, 8, { color: SOFT }); }
  return d.save();
}
/** Mutfağın bütünü için kurulum sırası; yalnız projede olan işler yazılır */
export function installSteps(r: Production): [string, string][] {
  const p = r.project, { leg, top } = p.style, it = r.cabinets.map((c) => c.item), has = (f: (i: (typeof it)[number]) => boolean) => it.some(f), up = it.filter((i) => i.spec.mount === 'wall' && i.spec.space !== 'hood' && i.spec.space !== 'filler'), zs = [...new Set(up.map((i) => Math.round(i.z)))].sort((a, b) => a - b), low = it.filter((i) => i.spec.mount === 'base' && !i.spec.space), H = Math.max(0, ...low.map((i) => i.spec.H)), o: [string, string][] = [];
  if (r.partial) return o;
  if (r.paint.length) o.push(['Kapakları boya', `Ham MDF parçalar: ${r.paint.map((q) => finish(q.finish).name).join(', ')}. Zımparala, astarla, iki yüzünü ve kenarlarını boya. Kulp, menteşe ve camı boya iyice kuruyunca tak.`]);
  const raw = rawEdges(r); if (raw.size) o.push(['Cam boşluğunun kenarını boya', `Camlı kapakta pencerenin kesik kenarı ham kalır ve önden görünür. Zımparala, kapak renginde (${[...raw.keys()].map((k) => finish(k).name).join(', ')}) iki kat boya. Camı boya kuruyunca yapıştır.`]);
  if (low.length) o.push(['Zemini ölç', `Su terazisiyle zeminin en yüksek yerini bul. Oradan ${leg + H} mm yukarıya, dolapların üst kenarı için duvara yatay bir çizgi çek. Su, gider, priz ve gaz yerlerini yerleşim planıyla karşılaştır.${r.cabinets.some((c) => c.cabinet.windows.some((w) => w.kinds.length)) ? ' Arkalıktaki açıklıklar planda mavi kesik çizgiyle gösterilir; tesisat 20 mm’den fazla kaymışsa dolabı kurmadan önce yerini düzelt.' : ''}`]);
  if (up.length) o.push(['Önce üst dolapları as', `Alt kenar çizgisi yerden ${zs.join(' ve ')} mm. Alttaki dolaplar yokken duvara daha rahat yaklaşırsın. En az iki kişi çalışın.`]);
  if (has((i) => i.spec.type === 'corner')) o.push(['Köşe dolabından başla', 'Köşedeki dolabı yerine koy, terazile, sonra iki yana doğru ilerle. Köşedeki payı değiştirme: kapak ve kulp o boşlukta açılır.']); else if (low.length) o.push(['Alt dolapları yerleştir', 'Bir uçtan başla. Her dolabı ayaklarını çevirerek çizgiye ve teraziye getir.']);
  if (r.hardware.some((h) => h.key === 'vida-komsu')) o.push(['Yan yana dolapları bağla', 'Ön kenarları mengeneyle aynı hizada sıkıştır. İçeriden, menteşe ve ray olmayan yerlerden 3 mm uçla ön delik aç ve dört tane 4×30 vida sık. İki yan panelin toplamı 36 mm olduğundan vida dışarı çıkmaz.']);
  if (r.hardware.some((h) => h.key === 'led-serit')) o.push(['LED çıtasını tak', PIECE_NOTES.LED[1]]);
  if (has((i) => i.off !== undefined)) o.push(['Adayı zemine sabitle', 'Her dolabı iki köşebentle zemine bağla. Delmeden önce yerden ısıtma ve tesisat hattı olmadığından emin ol.']);
  if (has((i) => i.spec.space === 'filler')) o.push(['Dolgu parçalarını tak', PIECE_NOTES.K[1]]);
  if (r.worktop.length) o.push(['Tezgâhı koy', `Tezgâhçıya yerleşim planındaki ölçülü tezgâh sayfasını ver. ${top} mm tezgâhı dolapların üstüne koy, içeriden yukarı doğru vidala. ${r.worktop.some((t) => t.cuts.length) ? 'Evye ve ocak deliğini cihazın kendi şablonuyla açtır, kesilen kenarı silikonla kapat.' : ''}`.trim()]);
  if (r.splash.length) o.push(['Tezgâh arasını kapla', 'Tezgâh yerine oturduktan sonra başla. Prizleri işaretle, ölçüyü duvarda bir daha al. Tezgâhla birleştiği yeri silikonla kapat.']);
  if (has((i) => !!i.spec.space && i.spec.space !== 'filler') || has((i) => !!i.spec.hob || i.spec.zones.some((z) => z.kind === 'oven' || z.kind === 'fridge'))) o.push(['Cihazları bağlat', 'Elektrik, gaz ve su bağlantısını yetkili kişi yapsın. Havalandırma boşluğu ve ocak üstü mesafe için cihazın kılavuzuna uy.']);
  if (low.length) o.push(['Çekmece, kapak ve bazayı tak', `Kapakları en son tak ve aralarını 3 mm’ye ayarla. Bazaları (BZ) ayaklara klipsle; zemine 3 mm boşluk kalır.${r.angled ? ' Dik olmayan köşede bazanın ucunu yerinde açılı kes.' : ''}`]);
  return o;
}
export async function guidePdf(r: Production, f: Fonts, site = PUBLIC_SITE) {
  const d = await Doc.create(f, 'Montaj kılavuzu', r.project.name);
  d.add(); d.text(12, 32, r.project.name, 26, { bold: true }); let y = d.para(12, 42, 180, 'Her parçanın etiketinde D3-2 gibi bir numara var: 3 numaralı dolabın 2 numaralı parçası. C cihaz yerini, K dolgu parçasını, BZ bazayı, LED ışık çıtasını gösterir. Dolapları sırayla kur; bir dolabın bütün parçalarını ayırmadan başlama.', 10.5) + 4;
  d.text(12, y, 'Gereken alet', 12, { bold: true }); y = d.para(12, y + 6, 180, 'Yıldız tornavida, ucu en az 90 mm. Dolap duvara asılacaksa ayrıca matkap, su terazisi ve ikinci bir kişi.', 10) + 3; d.text(12, y, 'Bilmen gereken üç şey', 12, { bold: true }); y += 6;
  for (const t of ['Kanallı ve delikli yüz her zaman dolabın içine bakar.', 'Bağlantı vidası tek tiptir: 4×30, havşa baş. Daha uzunu dış yüzü patlatır.', 'Vida kanala yatırılır; açıyı kanal verir. Baş, kanalın dibine oturunca dur.']) y = d.para(16, y, 176, `•  ${t}`, 10);
  y += 6; d.table([['Dolap', 'Tip', 'Ölçü (G × D × Y)', 'Parça', 'Vida'], ...r.cabinets.filter((c) => c.cabinet.instances.length && !c.item.spec.space).map((c): Cell[] => [c.label, moduleDef(c.item.spec.type).name, `${c.item.spec.W} × ${c.item.spec.D} × ${c.item.spec.H}`, c.cabinet.instances.length, c.cabinet.screws.length])], [22, 74, 48, 22, 20], y, { size: 9 });
  const inst = installSteps(r); if (inst.length) {
    d.add(); d.text(12, 25, 'Kurulum sırası', 18, { bold: true }); d.plan(topPlan(r.project), 25, 30, 160, 108); let q = 147;
    inst.forEach(([t, x], i) => { d.circle(16, q - 1.3, 3.2, BLUE); d.text(16, q - 0.2, String(i + 1), 9, { bold: true, color: '#ffffff', center: true }); d.text(23, q, t, 10, { bold: true }); q = d.para(23, q + 4.6, 174, x, 8.5) + 2.2; });
  }
  const spaces = r.cabinets.filter((c) => c.cabinet.instances.length && c.item.spec.space); if (spaces.length) {
    d.add(); d.text(12, 25, 'Cihaz kapağı ve dolgu parçaları', 18, { bold: true }); const q = d.para(12, 33, 184, 'Bu parçaların gövdesi yoktur. Makine kapağını bulaşık makinesinin kendi şablonuyla, dolgu parçasını yanındaki dolaba köşebentle bağla.', 9.5) + 3;
    d.table([['Yer', 'Parça', 'Ölçü (mm)', 'Bağlantı'], ...spaces.flatMap((c) => c.cabinet.parts.map((p): Cell[] => [`${c.label}-${p.code}`, p.name, `${tr(p.size[0])} × ${tr(p.size[1])} × ${tr(p.size[2])}`, c.cabinet.hardware.map((h) => `${h.qty} ${h.name}`).join(', ') || 'Makinenin kendi bağlantısı']))], [22, 46, 52, 66], q, { size: 9, wrapLast: true });
  }
  const same = new Map<string, string[]>(); for (const c of r.cabinets.filter((q) => !q.item.spec.space)) { const k = JSON.stringify(c.cabinet.spec); same.set(k, [...(same.get(k) ?? []), c.label]); }
  for (const [k, lab] of same) {
    const c = r.cabinets.find((q) => q.label === lab[0])!, cab = c.cabinet; void k;
    d.add(); d.text(12, 26, lab.join(', '), 22, { bold: true }); d.text(12, 34, `${moduleDef(c.item.spec.type).name}, ${c.item.spec.W} × ${c.item.spec.D} × ${c.item.spec.H} mm${cab.spec.setback ? `, gövde derinliği ${tr(bodyOf(cab.spec, cab.mat).D)} mm` : ''}`, 11, { color: SOFT }); d.qr(guideLink(site, lab[0]!, '', c, r.project.style), 174, 17, 24); d.text(171, 24, '3D kurulumu', 7.5, { color: SOFT, right: true }); d.text(171, 27.5, 'telefonla izle', 7.5, { color: SOFT, right: true }); const eh = Math.max(70, Math.min(128, 226 - (cab.parts.length + 1) * 5.4 - cab.hardware.reduce((a, h) => a + (d.width(h.note ?? '', 8) > 76 ? 8.6 : 5), 9))); d.drawing(exploded(cab), 14, 40, 182, eh, 3);
    let ty = d.table([['No', 'Parça', 'Adet', 'Ölçü (mm)'], ...cab.parts.map((p): Cell[] => [`${lab[0]}-${p.code}`, p.name, p.qty, `${tr(p.size[0])} × ${tr(p.size[1])} × ${tr(p.size[2])}`])], [22, 88, 16, 60], 50 + eh, { size: 8.5 });
    d.table([['Aksesuar', 'Miktar', 'Not'], ...cab.hardware.map((h): Cell[] => [h.name, `${h.qty} ${h.unit}`, h.note ?? ''])], [84, 24, 78], ty + 5, { size: 8, wrapLast: true });
    for (const [i, s] of guideDrawings(cab).entries()) {
      if (i % 4 === 0) { d.add(); d.text(12, 23, lab.join(', '), 13, { bold: true }); }
      const no = i + 1, X = 12 + (i % 2) * 95, Y = 28 + Math.floor((i % 4) / 2) * 130; d.rect(X, Y, 91, 126, undefined, RULE, 0.3); d.circle(X + 8, Y + 8.5, 5, BLUE); d.text(X + 8, Y + 10.1, String(no), 13, { bold: true, color: '#ffffff', center: true }); d.text(X + 16, Y + 8, d.fit(s.title, 72, 10.5, true), 10.5, { bold: true }); d.text(X + 16, Y + 12.5, d.fit(s.section, 72, 7.5), 7.5, { color: SOFT }); d.drawing(s.drawing, X + 5, Y + 18, 81, 82, 2.4); d.para(X + 5, Y + 106, 81, s.text, 8);
    }
  }
  return d.save();
}
/** Katmanın atölye diliyle anlatımı: iş, takım, derinlik */
export function layerRow(o: Op): Cell[] {
  const depth = o.kind === 'cutout' || o.through ? 'Boydan boya' : `${tr(o.depth)} mm`;
  if (o.kind === 'cutout') return [layerOf(o), o.name, 'Ø10 freze, çizginin iç yanından', depth];
  if (o.kind === 'line') return [layerOf(o), o.name, `Ø${tr(o.tool)} freze, merkezi çizginin üstünde`, depth];
  return [layerOf(o), o.name, o.d > 12 ? `Ø${tr(o.d)} matkap ya da Ø10 freze` : o.d === 3 ? 'Ø3 matkap' : `Ø${tr(o.d)} matkap ya da daha ince freze`, depth];
}
const faceRow = (o: FaceOp): Cell[] => [faceLayer(o), o.kind === 'line' ? `Ø${tr(o.tool)} freze, merkezi çizginin üstünde` : `Ø${tr(2 * o.r)} freze, alanın tamamı boşaltılır`, `${tr(o.depth)} mm`, o.name];
/** İşi CNC atölyesine yaptıranlar için: atölyenin çizimleri yorum yapmadan kesebilmesine yetecek bilgi */
export async function workshopPdf(r: Production, f: Fonts) {
  const d = (await Doc.create(f, 'CNC atölyesi için not', r.project.name)).add(), t = r.project.style.t, w = 186, wood = r.stocks.some((s) => r.shapes.some((q) => q.stock === s.key) && (r.project.style.grain || finish(s.finish).wood));
  const face = r.shapes.filter((s) => s.part.face?.length), pane = r.cabinets.some((c) => c.cabinet.panes.length);
  const blind = Math.max(0, ...r.shapes.filter((s) => s.part.stock === 'carcass').flatMap((s) => s.cut.ops.map((o) => (o.kind === 'cutout' || o.through ? 0 : o.depth))));
  const head = (y: number, s: string, need = 20) => { if (y > d.H - need) { d.add(); y = 24; } d.text(12, y, s, 12, { bold: true }); return y + 7; }, item = (y: number, n: number, s: string) => { if (y > d.H - 22) { d.add(); y = 24; } d.text(12, y, `${n}.`, 9.5, { bold: true }); return d.para(18, y, w - 6, s, 9.5) + 1.3; };
  let y = d.para(12, 24, w, `${r.pieces.size} parça, ${r.shapes.length} ayrı şekil. Bütün işlemler tek yüzden ve 3 eksende yapılır; ${face.length ? `yalnız ${face.reduce((a, s) => a + s.pieces.length, 0)} desenli kapak sonradan çevrilir.` : 'parça çevrilmez.'}`, 10) + 4;
  y = head(y, 'Levhalar'); y = d.table([['Levha', 'Kalınlık', 'Ölçü (mm)', 'Adet', 'Parça'], ...r.stocks.flatMap((s): Cell[][] => { const fresh = s.result.sizes.filter((q) => q.own === undefined).length, mine = s.result.sizes.filter((q) => q.own !== undefined), n = (own: boolean) => s.result.sheets.reduce((a, q, i) => a + ((s.result.sizes[i]!.own !== undefined) === own ? q.length : 0), 0); return [...(fresh ? [[s.name, `${tr(s.t)} mm`, `${s.sheet.w} × ${s.sheet.h}`, fresh, n(false)]] : []), ...(mine.length ? [[`${s.name} (elde kalan parça)`, `${tr(s.t)} mm`, [...new Set(mine.map((q) => `${Math.round(q.w)} × ${Math.round(q.h)}`))].join(', '), mine.length, n(true)]] : [])]; })], [82, 22, 46, 16, 20], y, { size: 9 }) + 5;
  y = head(y, 'Nasıl kesilecek', 60);
  const rules = [
    `Önce levhayı kumpasla ölçün. Yuvalar ${tr(t)} mm levhaya göre ${tr(t + JOINT.clearance)} mm çizildi. Levha 0,2 mm’den fazla farklıysa kesmeden önce söyleyin, çizimler yeniden hazırlansın.`,
    'Asıl levhadan önce deneme-kosesi klasöründeki küçük köşeyi aynı levhadan, aynı takımlarla kesin.',
    'Çizimde görünen yüz işlenen yüzdür ve dolabın içine bakar. Parçayı aynalamayın, ters yüzden kesmeyin.',
    ...(pane ? ['Camlı kapakta önce arkadaki cam yuvasını (KESIM_IC çevresindeki ve kayıtların arkasındaki çizgiler) açın, pencereyi sonra kesin.'] : []),
    'Ölçüler mm’dir. Çizimdeki parça ölçüsü bant payı düşülmüş kesim ölçüsüdür; ayrıca pay vermeyin.',
    'Kanal ve yuva çizgileri takımın merkezidir; Ø10 ve Ø4 freze kullanın. Frezeniz 0,1 mm’den fazla ince ya da kalınsa çapını bildirin: o çapa göre G-code hazırlanabilir.',
    `Derinlikler levhanın üst yüzünden ölçülür. En derin kör delik ${tr(blind)} mm, altında ${tr(t - blind)} mm kalır. Z sıfırını her levhada yeniden alın.`,
    ...(wood ? ['Desenli levhada damar, levhanın uzun kenarı boyuncadır. Yerleşimi değiştirirseniz parçaları döndürmeyin.'] : []),
    'Yerleşimi kendi programınızla yeniden yapacaksanız dxf/parcalar klasörünü ve kesim listesindeki adetleri kullanın.',
  ]; rules.forEach((s, i) => { y = item(y, i + 1, s); }); y += 4;
  y = head(y, 'Çizimdeki katmanlar', 60); const rows = new Map<string, Cell[]>(), names = new Map<string, Set<string>>();
  for (const s of r.shapes) for (const o of s.cut.ops) { const q = layerRow(o), k = String(q[0]); if (!rows.has(k)) rows.set(k, q); names.set(k, (names.get(k) ?? new Set()).add(String(q[1]))); }
  y = d.table([['Katman', 'Takım', 'Derinlik', 'İş'], ['KESIM_DIS', 'Ø10 freze, çizginin dış yanından', 'Boydan boya', 'Parçanın dış kenarı, en son kesilir'], ...[...rows].sort(([a], [b]) => a.localeCompare(b)).map(([k, q]): Cell[] => [k, q[2]!, q[3]!, [...names.get(k)!].join(', ')]), ['LEVHA, YAZI', 'Kesilmez', '', 'Levhanın kenarı ve parça numarası']], [38, 62, 22, 64], y, { size: 8, wrapLast: true }) + 5;
  if (face.length) {
    y = head(y, 'Desenli kapaklar: ikinci işlem', 70); const steps = ['Levhayı yukarıdaki gibi kesin; menteşe tasları, delikler ve dış kesim bu ilk işlemde biter.', 'Kapağı çevirin: dış yüz yukarı, menteşe tasları altta. Sol alt köşesinden iki dayamaya yaslayın. Dayamalar kapağın üst yüzünden en az 8 mm alçak olsun; lambri ve çıta olukları kenardan çıkar.', ...(face.some((s) => s.part.face!.some((o) => o.kind === 'pocket') && s.part.face!.some((o) => o.kind === 'line')) ? ['Çerçeveli lambride önce göbeği (DESEN_CEP), sonra içindeki olukları açın. Olukların derinliği de kapağın dış yüzünden ölçülür.'] : []), 'dxf/desen klasöründe her kapağın dosyası ayrıdır. X0 Y0 kapağın sol alt köşesi, derinlik dış yüzden ölçülür.', 'Kapaklar ham MDF’dir, işlendikten sonra boyanır. Bant çekmeyin.']; steps.forEach((s, i) => { y = item(y, i + 1, s); });
    const f = new Map<string, Cell[]>(); for (const o of face.flatMap((s) => s.part.face!)) { const q = faceRow(o), k = String(q[0]), had = f.get(k); if (!had) f.set(k, q); else if (!String(had[3]).split(', ').includes(o.name)) had[3] = `${had[3]}, ${o.name}`; } y = d.table([['Katman', 'Takım', 'Derinlik', 'İş'], ...[...f.values()].sort((a, b) => String(a[0]).localeCompare(String(b[0])))], [38, 62, 22, 64], y + 3, { size: 8, wrapLast: true }) + 5;
  }
  const banded = r.bands.map((b) => `${b.name}, ${tr(b.t)} mm, ${b.m} m`);
  if (banded.length) { y = head(y, 'Kenar bandı', 30); y = d.para(12, y, w, `${banded.join('. ')}. Hangi kenara çekileceği kenar-bantlama.pdf dosyasında ve teknik çizimlerde turuncu çizgiyle gösterilir.`, 9.5) + 5; }
  y = head(y, 'Deneme köşesinden sonra doldurun', 48); d.para(12, y, w, 'Bu üç ölçüyü işi verene bildirin. Fark varsa dosyalar bu ölçülere göre yeniden hazırlanır.', 9.5); y += 9;
  for (const [n, want] of [['Levhanın kalınlığı', `${tr(t)} mm`], ['Yuvanın genişliği', `${tr(t + JOINT.clearance)} mm`], ['Yuvanın derinliği', `${tr(JOINT.groove)} mm`]] as const) { d.text(12, y, n, 9.5); d.text(62, y, `Olması gereken: ${want}`, 9.5, { color: SOFT }); d.text(120, y, 'Ölçülen:', 9.5); d.line(136, y + 0.8, 180, y + 0.8, INK, 0.25); y += 8; }
  return d.save();
}
export async function bandPdf(r: Production, f: Fonts) {
  const d = await Doc.create(f, 'Kenar bantlama listesi', r.project.name); d.add(); d.text(12, 25, 'Kenar bantlama', 18, { bold: true }); let y = d.para(12, 32, 184, `${r.bands.map((b) => `${b.name}: ${b.m} m (${tr(b.t)} mm)`).join('. ')}. Kesim ölçülerinden bant kalınlığı düşüldü. Bandı CNC’den sonra çek; ön köşe çentiklerinin üstünde kalan ucu maket bıçağıyla kes.`, 9, { color: SOFT }) + 3;
  for (const s of r.shapes.filter((q) => bandLength(q.part))) {
    if (y > 272) { d.add(); y = 22; } const w = 24, h = 15, k = Math.min(w / s.cut.w, h / s.cut.h), W = s.cut.w * k, H = s.cut.h * k, X = 12 + (w - W) / 2, Y = y + (h - H) / 2, b = s.part.banding, O = '#e8590c';
    d.rect(X, Y, W, H, '#f4f3ee', RULE, 0.2); if (b.y0) d.line(X, Y + H, X + W, Y + H, O, 0.9); if (b.y1) d.line(X, Y, X + W, Y, O, 0.9); if (b.x0) d.line(X, Y, X, Y + H, O, 0.9); if (b.x1) d.line(X + W, Y, X + W, Y + H, O, 0.9);
    d.text(42, y + 6, s.code, 11, { bold: true }); d.text(56, y + 6, d.fit(s.part.name, 58, 10), 10); d.text(56, y + 11.5, `${tr(s.cut.w)} × ${tr(s.cut.h)} mm`, 8, { color: SOFT }); d.text(116, y + 6, `${s.pieces.length} adet`, 10); d.text(136, y + 6, edges(b), 10); d.text(198, y + 6, `${tr((bandLength(s.part) * s.pieces.length) / 1000, 2)} m`, 10, { bold: true, right: true }); d.text(198, y + 11.5, `${tr(s.cut.band)} mm bant`, 8, { color: SOFT, right: true }); y += 18; d.line(12, y - 1.5, 198, y - 1.5, RULE, 0.15);
  }
  return d.save();
}
export async function shoppingPdf(r: Production, f: Fonts) {
  const d = await Doc.create(f, 'Satın alma listesi', r.project.name), t = shopping(r), priced = t.rows[0]!.length > 4; d.add(); d.text(12, 25, 'Satın alma listesi', 18, { bold: true });
  d.table([['', ...t.rows[0]!], ...t.rows.slice(1).map((x) => ['', ...x])], priced ? [6, 72, 15, 13, 22, 20, 40] : [6, 88, 17, 16, 60], 36, { size: priced ? 8 : 9, wrapLast: true, box: true });
  return d.save();
}
export async function labelsPdf(r: Production, f: Fonts, site = PUBLIC_SITE) {
  const plan = new Map(r.cabinets.map((c) => [c.label, c])), d = await Doc.create(f, 'Etiketler', r.project.name), W = 70, H = 37, all = r.stocks.flatMap((s) => s.result.sheets.flatMap((sh, i) => sh.map((p) => ({ q: r.pieces.get(p.id)!, sheet: i + 1, s: r.shapes.find((z) => z.code === r.pieces.get(p.id)!.shape)!, st: s }))));
  all.forEach((e, i) => {
    if (i % 24 === 0) d.add(false, false); const X = (i % 3) * W, Y = Math.floor((i % 24) / 3) * H;
    // kâğıdın kenarındaki sütunda yazıcının basamadığı payın içeride kalması için sağdan 5 mm
    d.qr(guideLink(site, e.q.cabinet, e.q.part.code, plan.get(e.q.cabinet), r.project.style), X + 40, Y + 5, 25); d.text(X + 52.5, Y + 33.5, 'Okut, kurulumu izle', 6, { color: SOFT, center: true });
    d.text(X + 5, Y + 12, e.q.label, 18, { bold: true }); d.text(X + 5, Y + 18, d.fit(e.q.part.name, 33, 9), 9); d.text(X + 5, Y + 23, `${tr(e.s.part.size[0])} × ${tr(e.s.part.size[1])}`, 8); d.text(X + 5, Y + 27.5, d.fit(e.s.stock.startsWith('ham-') ? `Boya: ${finish(e.s.finish).name}` : `Bant: ${edges(e.s.part.banding)}`, 33, 7), 7, { color: SOFT }); d.text(X + 5, Y + 31.5, d.fit(`${e.s.code}  ${e.st.short} ${e.sheet}`, 33, 7), 7, { color: SOFT });
  });
  return d.save();
}
