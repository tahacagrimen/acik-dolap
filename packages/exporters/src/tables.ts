import { bandLength } from '@acik-dolap/engine';
import type { Production } from '@acik-dolap/planner';
import { strToU8, zipSync } from 'fflate';
import { layerOf } from './dxf.ts';

export type Cell = string | number;
export interface Table { name: string; rows: Cell[][] }
const r1 = (v: number) => Math.round(v * 10) / 10;
export const edges = (b: { x0: boolean; x1: boolean; y0: boolean; y1: boolean }) => (b.x0 && b.x1 && b.y0 && b.y1 ? 'dört kenar' : [b.x0 && 'sol', b.x1 && 'sağ', b.y0 && 'alt', b.y1 && 'üst'].filter(Boolean).join(', ') || 'yok');
export function cutList(r: Production): Table {
  return { name: 'Kesim listesi', rows: [['Kod', 'Parça', 'Adet', 'Kesim boyu X (mm)', 'Kesim boyu Y (mm)', 'Kalınlık (mm)', 'Bitmiş X', 'Bitmiş Y', 'Malzeme', 'Damar', 'Bant', 'Kullanıldığı yer'], ...r.shapes.map((s): Cell[] => [s.code, s.part.name, s.pieces.length, r1(s.cut.w), r1(s.cut.h), s.cut.t, r1(s.part.size[0]), r1(s.part.size[1]), r.stocks.find((q) => q.key === s.stock)!.name, s.part.grain.toUpperCase(), edges(s.part.banding), s.pieces.map((p) => p.label).join(' ')])] };
}
export const bandList = (r: Production): Table => ({ name: 'Kenar bandı', rows: [['Kod', 'Parça', 'Adet', 'Bant kalınlığı (mm)', 'Bantlanan kenar', 'Parça başına (mm)', 'Toplam (m)'], ...r.shapes.filter((s) => bandLength(s.part)).map((s): Cell[] => [s.code, s.part.name, s.pieces.length, s.cut.band, edges(s.part.banding), Math.round(bandLength(s.part)), Math.round((bandLength(s.part) * s.pieces.length) / 10) / 100])] });
export const shopping = (r: Production): Table => ({ name: 'Satın alma', rows: [['Ürün', 'Miktar', 'Birim', 'Not'], ...r.stocks.map((s): Cell[] => [`${s.name}, ${s.t} mm, ${s.sheet.w}×${s.sheet.h}`, s.result.sheets.length, 'levha', `Kullanım %${Math.round(s.result.yield * 100)}`]), ...r.bands.map((b): Cell[] => [`${b.name}, ${b.t} mm`, b.m, 'm', '%10 pay eklendi']), ...r.worktop.map((w): Cell[] => [`Tezgâh, ${w.D} mm derin, 38 mm`, w.m, 'm', 'Köşe birleşimi ve uç payı dahil değil']), ...r.hardware.map((h): Cell[] => [h.name, h.qty, h.unit, h.note ?? ''])] });
export const opList = (r: Production): Table => ({ name: 'CNC işlemleri', rows: [['Kod', 'Parça', 'İşlem', 'Katman', 'X1', 'Y1', 'X2', 'Y2', 'Çap (mm)', 'Derinlik (mm)'], ...r.shapes.flatMap((s) => s.cut.ops.map((o): Cell[] => (o.kind === 'line' ? [s.code, s.part.name, o.name, layerOf(o), r1(o.a[0]), r1(o.a[1]), r1(o.b[0]), r1(o.b[1]), o.tool, o.through ? 'boydan boya' : o.depth] : o.kind === 'hole' ? [s.code, s.part.name, o.name, layerOf(o), r1(o.at[0]), r1(o.at[1]), '', '', o.d, o.through ? 'boydan boya' : o.depth] : [s.code, s.part.name, o.name, layerOf(o), r1(o.at[0]), r1(o.at[1]), r1(o.at[0] + o.size[0]), r1(o.at[1] + o.size[1]), '', 'boydan boya'])))] });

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
