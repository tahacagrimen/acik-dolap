import { bandLength, type FaceOp, type Op } from '@acik-dolap/engine';
import { finish, splashArea, splashOf, type Production, type Shape } from '@acik-dolap/planner';
import { strToU8, zipSync } from 'fflate';
import { shopTotal, type ShopRow } from './ayar.ts';
import { faceLayer, layerOf } from './dxf.ts';
import { tr } from './text.ts';

export type Cell = string | number;
export interface Table { name: string; rows: Cell[][] }
const r1 = (v: number) => Math.round(v * 10) / 10;
export const edges = (b: { x0: boolean; x1: boolean; y0: boolean; y1: boolean }) => (b.x0 && b.x1 && b.y0 && b.y1 ? 'dört kenar' : [b.x0 && 'sol', b.x1 && 'sağ', b.y0 && 'alt', b.y1 && 'üst'].filter(Boolean).join(', ') || 'yok');
/** Boyanacak parçada levhanın adından sonra boya rengi yazar */
const stockName = (r: Production, s: Shape) => (s.stock.startsWith('ham-') ? `Ham MDF, boya: ${finish(s.finish).name}` : r.stocks.find((q) => q.key === s.stock)!.name);
export function cutList(r: Production): Table {
  return { name: 'Kesim listesi', rows: [['Kod', 'Parça', 'Adet', 'Kesim boyu X (mm)', 'Kesim boyu Y (mm)', 'Kalınlık (mm)', 'Bitmiş X', 'Bitmiş Y', 'Malzeme', 'Damar', 'Bant', 'Kullanıldığı yer'], ...r.shapes.map((s): Cell[] => [s.code, s.part.name, s.pieces.length, r1(s.cut.w), r1(s.cut.h), s.cut.t, r1(s.part.size[0]), r1(s.part.size[1]), stockName(r, s), s.part.grain.toUpperCase(), edges(s.part.banding), s.pieces.map((p) => p.label).join(' ')])] };
}
export const bandList = (r: Production): Table => ({ name: 'Kenar bandı', rows: [['Kod', 'Parça', 'Adet', 'Bant kalınlığı (mm)', 'Bantlanan kenar', 'Parça başına (mm)', 'Toplam (m)'], ...r.shapes.filter((s) => bandLength(s.part)).map((s): Cell[] => [s.code, s.part.name, s.pieces.length, s.cut.band, edges(s.part.banding), Math.round(bandLength(s.part)), Math.round((bandLength(s.part) * s.pieces.length) / 10) / 100])] });
/** Kesimden sonra elde kalacak, yeniden kullanılabilecek parçalar */
export const leftList = (r: Production): Table => ({ name: 'Artan parçalar', rows: [['Levha', 'Sıra', 'Boy (mm)', 'En (mm)', 'Kalınlık (mm)'], ...r.stocks.flatMap((s) => s.result.left.flatMap((v, i) => v.map((q): Cell[] => [s.name, i + 1, Math.floor(q.w), Math.floor(q.h), s.t])))] });
/** Aynı vida ve köşebent farklı işlerde kullanılır; mağazada tek kalemdir */
const MERGE: { is: RegExp; key: string; name: string }[] = [{ is: /^vida/, key: 'vida', name: 'Sunta vidası 4×30, havşa baş' }, { is: /^kosebent(-tezgah|-cita)?$/, key: 'kosebent', name: 'Köşebent 30×30, vidasıyla' }];
const USE: Record<string, string> = { vida: 'birleşim', 'vida-on': 'çekmece önü', 'vida-tezgah': 'tezgâh', 'vida-kapama': 'görünen panel', 'vida-komsu': 'dolapları bağlama', kosebent: 'sabit ön ve dolgu', 'kosebent-tezgah': 'tezgâh', 'kosebent-cita': 'LED çıtası' };
/** Renkli levhadan kesilen camlı kapaklarda pencerenin bantsız kalan kenarı: renk → metre. Ham MDF kapak zaten boyanır. */
export function rawEdges(r: Production): Map<string, number> { const o = new Map<string, number>(); for (const s of r.shapes) if (!s.stock.startsWith('ham-')) for (const q of s.part.ops) if (q.kind === 'cutout' && q.name === 'Cam penceresi') o.set(s.finish, (o.get(s.finish) ?? 0) + (s.pieces.length * 2 * (q.size[0] + q.size[1])) / 1000); return o; }
export function shopRows(r: Production): ShopRow[] {
  const o: ShopRow[] = [], put = (key: string, name: string, qty: number, unit: string, note = '') => o.push({ key, name, qty, unit, note });
  for (const s of r.stocks) { const all = s.result.sizes.length, fresh = s.result.sizes.filter((q) => q.own === undefined).length; if (fresh || !all) put(s.key, `${s.name}, ${tr(s.t)} mm, ${s.sheet.w}×${s.sheet.h}`, fresh, 'levha', `Kullanım %${Math.round(s.result.yield * 100)}${all > fresh ? `. Elindeki ${all - fresh} parça da kullanılıyor` : ''}`); }
  r.bands.forEach((b) => put(b.key, `${b.name}, ${tr(b.t)} mm`, b.m, 'm', '%10 pay eklendi'));
  for (const [k, m] of rawEdges(r)) put(`rotus-${k}`, `Kenar rötuş boyası, ${finish(k).name}`, Math.ceil(m * 10) / 10, 'm', 'Cam boşluğunun kesik kenarı için; bu kadar kenara küçük kutu yeter');
  for (const q of r.paint) put(`boya-${q.finish}`, `Kapak boyası ve astarı, ${finish(q.finish).name}`, Math.ceil(q.area * 10) / 10, 'm²', 'Kapakların iki yüzü ve kenarları, tek kat için. Kat sayısı ve litre başına alan kutunun üstünde yazar');
  const tops = new Map<string, number>(); for (const w of r.worktop) { const k = `${Math.round(w.y1 - w.y0)}×${w.t}`; tops.set(k, (tops.get(k) ?? 0) + (w.x1 - w.x0) / 1000); }
  for (const [k, m] of tops) put(`tezgah-${k}`, `Tezgâh, ${k.replace('×', ' mm derin, ')} mm kalın`, Math.ceil(m * 100) / 100, 'm', 'Ölçüsü yerleşim planında. Kesim payı dahil değil');
  if (r.splash.length) { const f = splashOf(r.project.style.splash!), tile = !!f.joint; put('tezgah-arasi', `Tezgâh arası, ${f.name}`, Math.ceil(splashArea(r.splash) * (tile ? 1.1 : 1) * 10 - 1e-6) / 10, 'm²', tile ? '%10 fire eklendi' : 'Parça ölçüleri yerleşim planında. Kesim payı dahil değil'); }
  for (const h of r.hardware) {
    const g = MERGE.find((m) => m.is.test(h.key)); if (!g) { put(h.key, h.name, h.qty, h.unit, h.note); continue; }
    const all = r.hardware.filter((k) => g.is.test(k.key)); if (all[0] !== h) continue;
    put(g.key, g.name, all.reduce((a, k) => a + k.qty, 0), h.unit, `${all.map((k) => `${USE[k.key] ?? k.name} ${k.qty}`).join(', ')}.${g.key === 'vida' ? ' Birkaç yedek al; 30 mm’den uzunu dış yüzü patlatır' : ''}`);
  }
  for (const w of o) { const p = r.project.prices?.[w.key]; if (p !== undefined) { w.price = p; w.sum = Math.round(p * w.qty * 100) / 100; } }
  return o;
}
export function shopping(r: Production): Table {
  const rows = shopRows(r), priced = rows.some((q) => q.price !== undefined), t = shopTotal(rows);
  return { name: 'Satın alma', rows: [['Ürün', 'Miktar', 'Birim', ...(priced ? ['Birim fiyat (TL)', 'Tutar (TL)'] : []), 'Not'], ...rows.map((q): Cell[] => [q.name, q.qty, q.unit, ...(priced ? [q.price ?? '', q.sum ?? ''] : []), q.note]), ...(priced ? [['Toplam', '', '', '', t.sum, t.missing ? `${t.missing} kalemin fiyatı girilmedi, toplama dahil değil` : ''] as Cell[]] : [])] };
}
const opRow = (s: Shape, o: Op | FaceOp, layer: string, name: string): Cell[] => (o.kind === 'line' ? [s.code, s.part.name, name, layer, r1(o.a[0]), r1(o.a[1]), r1(o.b[0]), r1(o.b[1]), o.tool, o.through ? 'boydan boya' : o.depth] : o.kind === 'hole' ? [s.code, s.part.name, name, layer, r1(o.at[0]), r1(o.at[1]), '', '', o.d, o.through ? 'boydan boya' : o.depth] : [s.code, s.part.name, name, layer, r1(o.at[0]), r1(o.at[1]), r1(o.at[0] + o.size[0]), r1(o.at[1] + o.size[1]), '', o.kind === 'pocket' ? o.depth : 'boydan boya']);
export const opList = (r: Production): Table => ({ name: 'CNC işlemleri', rows: [['Kod', 'Parça', 'İşlem', 'Katman', 'X1', 'Y1', 'X2', 'Y2', 'Çap (mm)', 'Derinlik (mm)'], ...r.shapes.flatMap((s) => [...s.cut.ops.map((o) => opRow(s, o, layerOf(o), o.name)), ...(s.part.face ?? []).map((o) => opRow(s, o, faceLayer(o), `Dış yüz: ${o.name}${o.kind === 'pocket' && o.arch ? ` (üst kenarı ${r1(o.arch)} mm kemerli)` : ''}`))])] });

/** Türkçe Excel: noktalı virgül, ondalık virgül, UTF-8 BOM. Formül gibi başlayan metin etkisizleştirilir. */
export const csv = (t: Table) => '\ufeff' + t.rows.map((r) => r.map((c) => (typeof c === 'number' ? String(c).replace('.', ',') : `"${(/^[=+\-@]/.test(c) ? `'${c}` : c).replace(/"/g, '""')}"`)).join(';')).join('\r\n') + '\r\n';
const x = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const col = (i: number): string => (i < 26 ? String.fromCharCode(65 + i) : col(Math.floor(i / 26) - 1) + String.fromCharCode(65 + (i % 26)));
export function xlsx(tables: Table[]): Uint8Array {
  const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006', f: Record<string, Uint8Array> = {};
  tables.forEach((t, i) => {
    const w = t.rows[0]!.map((_, c) => Math.min(60, Math.max(8, ...t.rows.map((r) => String(r[c] ?? '').length + 2))));
    f[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(`${H}<worksheet xmlns="${M}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${w.map((v, c) => `<col min="${c + 1}" max="${c + 1}" width="${v}" customWidth="1"/>`).join('')}</cols><sheetData>${t.rows.map((r, j) => `<row r="${j + 1}">${r.map((c, k) => (typeof c === 'number' ? `<c r="${col(k)}${j + 1}"><v>${c}</v></c>` : `<c r="${col(k)}${j + 1}" t="inlineStr"${j ? '' : ' s="1"'}><is><t xml:space="preserve">${x(c)}</t></is></c>`)).join('')}</row>`).join('')}</sheetData></worksheet>`);
  });
  f['[Content_Types].xml'] = strToU8(`${H}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${tables.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`);
  f['_rels/.rels'] = strToU8(`${H}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  f['xl/workbook.xml'] = strToU8(`${H}<workbook xmlns="${M}" xmlns:r="${R}"><sheets>${tables.map((t, i) => `<sheet name="${x(t.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`);
  f['xl/_rels/workbook.xml.rels'] = strToU8(`${H}<Relationships xmlns="${P}/relationships">${tables.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${tables.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`);
  f['xl/styles.xml'] = strToU8(`${H}<styleSheet xmlns="${M}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf xfId="0"/><xf xfId="0" fontId="1" applyFont="1"/></cellXfs></styleSheet>`);
  return zipSync(f, { mtime: new Date(2020, 0, 1) });
}
