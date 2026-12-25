import { basBuyuk, ayirac, cev, money, ondalik } from '@acik-dolap/dil';
import { bandLength, type FaceOp, type Op } from '@acik-dolap/engine';
import { finish, splashArea, splashOf, type Production, type Shape } from '@acik-dolap/planner';
import { strToU8, zipSync } from 'fflate';
import { shopTotal, type ShopRow } from './ayar.ts';
import { faceLayer, kat, layerOf } from './dxf.ts';
import { tr } from './text.ts';

export type Cell = string | number;
export interface Table { name: string; rows: Cell[][] }
const r1 = (v: number) => Math.round(v * 10) / 10;
export const edges = (b: { x0: boolean; x1: boolean; y0: boolean; y1: boolean }) => (b.x0 && b.x1 && b.y0 && b.y1 ? cev('dört kenar') : [b.x0 && cev('sol'), b.x1 && cev('sağ'), b.y0 && cev('alt'), b.y1 && cev('üst')].filter(Boolean).join(', ') || cev('yok'));
/** Boyanacak parçada levhanın adından sonra boya rengi yazar */
const stockName = (r: Production, s: Shape) => (s.stock.startsWith('ham-') ? cev('Ham MDF, boya: {name}', { name: finish(s.finish).name }) : r.stocks.find((q) => q.key === s.stock)!.name);
export function cutList(r: Production): Table {
  return { name: cev('Kesim listesi'), rows: [[cev('Kod'), cev('Parça'), cev('Adet'), cev('Kesim boyu X (mm)'), cev('Kesim boyu Y (mm)'), cev('Kalınlık (mm)'), cev('Bitmiş X'), cev('Bitmiş Y'), cev('Malzeme'), cev('Damar'), cev('Bant'), cev('Kullanıldığı yer')], ...r.shapes.map((s): Cell[] => [s.code, s.part.name, s.pieces.length, r1(s.cut.w), r1(s.cut.h), s.cut.t, r1(s.part.size[0]), r1(s.part.size[1]), stockName(r, s), s.part.grain.toUpperCase(), edges(s.part.banding), s.pieces.map((p) => p.label).join(' ')])] };
}
export const bandList = (r: Production): Table => ({ name: cev('Kenar bandı'), rows: [[cev('Kod'), cev('Parça'), cev('Adet'), cev('Bant kalınlığı (mm)'), cev('Bantlanan kenar'), cev('Parça başına (mm)'), cev('Toplam (m)')], ...r.shapes.filter((s) => bandLength(s.part)).map((s): Cell[] => [s.code, s.part.name, s.pieces.length, s.cut.band, edges(s.part.banding), Math.round(bandLength(s.part)), Math.round((bandLength(s.part) * s.pieces.length) / 10) / 100])] });
/** Kesimden sonra elde kalacak, yeniden kullanılabilecek parçalar */
export const leftList = (r: Production): Table => ({ name: cev('Artan parçalar'), rows: [[cev('Levha'), cev('Sıra'), cev('Boy (mm)'), cev('En (mm)'), cev('Kalınlık (mm)')], ...r.stocks.flatMap((s) => s.result.left.flatMap((v, i) => v.map((q): Cell[] => [s.name, i + 1, Math.floor(q.w), Math.floor(q.h), s.t])))] });
/** Aynı vida ve köşebent farklı işlerde kullanılır; mağazada tek kalemdir */
const MERGE: { is: RegExp; key: string; name: string }[] = [{ is: /^vida/, key: 'vida', name: cev('Sunta vidası 4×30, havşa baş') }, { is: /^kosebent(-tezgah|-cita)?$/, key: 'kosebent', name: cev('Köşebent 30×30, vidasıyla') }];
const USE: Record<string, string> = { vida: cev('birleşim'), 'vida-on': cev('çekmece önü'), 'vida-tezgah': cev('tezgâh'), 'vida-kapama': cev('görünen panel'), 'vida-komsu': cev('dolapları bağlama'), kosebent: cev('sabit ön ve dolgu'), 'kosebent-tezgah': cev('tezgâh'), 'kosebent-cita': cev('LED çıtası') };
/** Renkli levhadan kesilen camlı kapaklarda pencerenin bantsız kalan kenarı: renk → metre. Ham MDF kapak zaten boyanır. */
export function rawEdges(r: Production): Map<string, number> { const o = new Map<string, number>(); for (const s of r.shapes) if (!s.stock.startsWith('ham-')) for (const q of s.part.ops) if (q.kind === 'cutout' && q.name === 'Cam penceresi') o.set(s.finish, (o.get(s.finish) ?? 0) + (s.pieces.length * 2 * (q.size[0] + q.size[1])) / 1000); return o; }
export function shopRows(r: Production): ShopRow[] {
  const o: ShopRow[] = [], put = (key: string, name: string, qty: number, unit: string, note = '') => o.push({ key, name, qty, unit, note });
  for (const s of r.stocks) { const all = s.result.sizes.length, fresh = s.result.sizes.filter((q) => q.own === undefined).length; if (fresh || !all) put(s.key, `${s.name}, ${tr(s.t)} mm, ${s.sheet.w}×${s.sheet.h}`, fresh, cev('levha', { n: fresh }), cev('Kullanım %{a}{a2}', { a: Math.round(s.result.yield * 100), a2: all > fresh ? cev('. Elindeki {a} parça da kullanılıyor', { a: all - fresh }) : '' })); }
  r.bands.forEach((b) => put(b.key, `${b.name}, ${tr(b.t)} mm`, b.m, 'm', cev('%10 pay eklendi')));
  for (const [k, m] of rawEdges(r)) put(`rotus-${k}`, cev('Kenar rötuş boyası, {name}', { name: finish(k).name }), Math.ceil(m * 10) / 10, 'm', cev('Cam boşluğunun kesik kenarı için; bu kadar kenara küçük kutu yeter'));
  for (const q of r.paint) put(`boya-${q.finish}`, cev('Kapak boyası ve astarı, {name}', { name: finish(q.finish).name }), Math.ceil(q.area * 10) / 10, 'm²', cev('Kapakların iki yüzü ve kenarları, tek kat için. Kat sayısı ve litre başına alan kutunun üstünde yazar'));
  const tops = new Map<string, number>(); for (const w of r.worktop) { const k = `${Math.round(w.y1 - w.y0)}×${w.t}`; tops.set(k, (tops.get(k) ?? 0) + (w.x1 - w.x0) / 1000); }
  for (const [k, m] of tops) put(`tezgah-${k}`, cev('Tezgâh, {d} mm derin, {t} mm kalın', { d: k.split('×')[0]!, t: k.split('×')[1]! }), Math.ceil(m * 100) / 100, 'm', cev('Ölçüsü yerleşim planında. Kesim payı dahil değil'));
  if (r.splash.length) { const f = splashOf(r.project.style.splash!), tile = !!f.joint; put('tezgah-arasi', cev('Tezgâh arası, {name}', { name: f.name }), Math.ceil(splashArea(r.splash) * (tile ? 1.1 : 1) * 10 - 1e-6) / 10, 'm²', tile ? cev('%10 fire eklendi') : cev('Parça ölçüleri yerleşim planında. Kesim payı dahil değil')); }
  for (const h of r.hardware) {
    const g = MERGE.find((m) => m.is.test(h.key)); if (!g) { put(h.key, h.name, h.qty, cev(h.unit, { n: h.qty }), h.note); continue; }
    const all = r.hardware.filter((k) => g.is.test(k.key)); if (all[0] !== h) continue;
    const n = all.reduce((a, k) => a + k.qty, 0); put(g.key, g.name, n, cev(h.unit, { n }), `${basBuyuk(all.map((k) => `${USE[k.key] ?? k.name} ${k.qty}`).join(', '))}.${g.key === 'vida' ? cev(' Birkaç yedek al; 30 mm’den uzunu dış yüzü patlatır') : ''}`);
  }
  for (const w of o) { const p = r.project.prices?.[w.key]; if (p !== undefined) { w.price = p; w.sum = Math.round(p * w.qty * 100) / 100; } }
  return o;
}
export function shopping(r: Production): Table {
  const rows = shopRows(r), priced = rows.some((q) => q.price !== undefined), t = shopTotal(rows);
  return { name: cev('Satın alma'), rows: [[cev('Ürün'), cev('Miktar'), cev('Birim'), ...(priced ? [money(cev('Birim fiyat')), money(cev('Tutar'))] : []), cev('Not')], ...rows.map((q): Cell[] => [q.name, q.qty, q.unit, ...(priced ? [q.price ?? '', q.sum ?? ''] : []), q.note]), ...(priced ? [[cev('Toplam'), '', '', '', t.sum, t.missing ? cev('{missing} kalemin fiyatı girilmedi, toplama dahil değil', { missing: t.missing }) : ''] as Cell[]] : [])] };
}
const opRow = (s: Shape, o: Op | FaceOp, layer: string, name: string): Cell[] => (o.kind === 'line' ? [s.code, s.part.name, name, layer, r1(o.a[0]), r1(o.a[1]), r1(o.b[0]), r1(o.b[1]), o.tool, o.through ? cev('boydan boya') : o.depth] : o.kind === 'hole' ? [s.code, s.part.name, name, layer, r1(o.at[0]), r1(o.at[1]), '', '', o.d, o.through ? cev('boydan boya') : o.depth] : [s.code, s.part.name, name, layer, r1(o.at[0]), r1(o.at[1]), r1(o.at[0] + o.size[0]), r1(o.at[1] + o.size[1]), '', o.kind === 'pocket' ? o.depth : cev('boydan boya')]);
export const opList = (r: Production): Table => ({ name: cev('CNC işlemleri'), rows: [[cev('Kod'), cev('Parça'), cev('İşlem'), cev('Katman'), 'X1', 'Y1', 'X2', 'Y2', cev('Çap (mm)'), cev('Derinlik (mm)')], ...r.shapes.flatMap((s) => [...s.cut.ops.map((o) => opRow(s, o, kat(layerOf(o)), cev(o.name))), ...(s.part.face ?? []).map((o) => opRow(s, o, kat(faceLayer(o)), cev('Dış yüz: {name}{a}', { name: cev(o.name), a: o.kind === 'pocket' && o.arch ? cev(' (üst kenarı {arch} mm kemerli)', { arch: r1(o.arch) }) : '' })))])] });

/** Ondalık ve sütun ayracı dilin Excel’ine göre (Türkçede ; ve ,), UTF-8 BOM. Formül gibi başlayan metin etkisizleştirilir. */
export const csv = (t: Table) => '\ufeff' + t.rows.map((r) => r.map((c) => (typeof c === 'number' ? String(c).replace('.', ondalik) : `"${(/^[=+\-@]/.test(c) ? `'${c}` : c).replace(/"/g, '""')}"`)).join(ayirac)).join('\r\n') + '\r\n';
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
