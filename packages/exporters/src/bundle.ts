import { cev } from '@acik-dolap/dil';
import { JOINT } from '@acik-dolap/engine';
import type { Kernel } from '@acik-dolap/geometry';
import { layoutPlans, planSvg, produce, produceTrial, type Offcut, type Production, type Project, type Shape, type StockPlan } from '@acik-dolap/planner';
import type { SheetSize } from '@acik-dolap/nesting';
import { strToU8, zipSync } from 'fflate';
import { faceDxf, kat, partDxf, sheetDxf } from './dxf.ts';
import { camOptions, type CamOptions, type Dialect, type Single } from './ayar.ts';
import { faceGcode, minutes, ownTag, sheetGcode } from './gcode.ts';
import { glb } from './glb.ts';
import { bandPdf, drawingsPdf, guidePdf, labelsPdf, layoutPdf, shoppingPdf, workshopPdf, type Fonts } from './pdf.ts';
import { faceSvg, partSvg, sheetSvg } from './svg.ts';
import { bandList, csv, cutList, leftList, opList, shopping, xlsx } from './tables.ts';
import { slug, tr as num } from './text.ts';

export interface BundleOptions { kernel: Kernel; fonts: Fonts; dialects?: Dialect[]; sheet?: SheetSize; cam?: Partial<CamOptions>; /** yalnız bu dolaplar */ only?: string[]; /** etiketteki QR'ın açtığı site, sonunda / ile */ site?: string; /** önce kullanılacak, elde kalan levha parçaları */ own?: Offcut[]; onStep?: (name: string) => void | Promise<void> }
export class ProductionError extends Error { constructor(readonly reasons: string[]) { super(reasons.join('\n')); } }
/** Üretime engel bir sorun varsa dosya vermez */
export function assertProducible(r: Production) {
  const bad = [...r.problems.filter((p) => p.level === 'error').map((p) => p.text), ...r.stocks.flatMap((s) => s.result.unplaced.map((id) => cev('{label} levhaya sığmıyor.', { label: r.pieces.get(id)!.label }))), ...(r.cabinets.length ? [] : [cev('Henüz dolap yok.')])];
  if (bad.length) throw new ProductionError([...new Set(bad)]);
}
/** Paketteki klasör ve dosya adları. Her dilde yalnız küçük harf, rakam ve tire. */
const AD = { dene: cev('deneme-kosesi'), levhalar: cev('levhalar'), parcalar: cev('parcalar'), desen: cev('desen'), yerlesim: cev('yerlesim'), listeler: cev('listeler'), model: cev('model'), kesim: cev('kesim-listesi'), islem: cev('cnc-islemleri'), cizim: cev('teknik-cizimler'), kilavuz: cev('montaj-kilavuzu'), plan: cev('yerlesim-plani'), bant: cev('kenar-bantlama'), not: cev('atolye-notu'), satin: cev('satin-alma'), qr: cev('qr-etiketler'), mutfak: cev('mutfak'), proje: cev('proje'), oku: cev('BENIOKU'), denemeLevha: cev('deneme-levha'), deneme: cev('deneme') };
const sheetName = (s: StockPlan, i: number) => `${slug(s.file)}-${cev('levha§dosya')}-${i + 1}${ownTag(s, i)}`, partName = (s: Shape) => `${s.code}-${slug(s.part.name)}`, title = (s: Shape) => `${s.code} ${s.part.name} x${s.pieces.length}`;
/** Dış yüzü ayrıca işlenecek kapaklar */
export const patterned = (r: Production) => r.shapes.filter((s) => s.part.face?.length);
const dxfFiles = (r: Production): [string, string][] => [...r.stocks.flatMap((s) => s.result.sheets.map((_, i): [string, string] => [`dxf/${AD.levhalar}/${sheetName(s, i)}.dxf`, sheetDxf(r, s, i)])), ...r.shapes.map((s): [string, string] => [`dxf/${AD.parcalar}/${partName(s)}.dxf`, partDxf(s.cut, title(s))]), ...patterned(r).map((s): [string, string] => [`dxf/${AD.desen}/${partName(s)}.dxf`, faceDxf(s.part, cev('{s}, dış yüz', { s: title(s) }))])];
/** Kesimi atölyeye yaptıranın göndereceği dosyalar. Fiyat, oda ve proje dosyası bilerek yoktur. */
export async function workshopFiles(r: Production, fonts: Fonts): Promise<Map<string, Uint8Array>> {
  assertProducible(r); const f = new Map<string, Uint8Array>([[`${AD.not.toUpperCase()}.pdf`, await workshopPdf(r, fonts)]]);
  for (const [n, d] of dxfFiles(r)) f.set(n, strToU8(d));
  for (const [n, d] of trialFiles(r.project, [])) if (!n.endsWith('.txt')) f.set(`${AD.dene}/${n}`, strToU8(d));
  f.set(`${AD.kesim}.xlsx`, xlsx([cutList(r), bandList(r), opList(r)])); f.set(`${AD.cizim}.pdf`, await drawingsPdf(r, fonts)); f.set(`${AD.bant}.pdf`, await bandPdf(r, fonts));
  return f;
}
export async function bundle(p: Project, o: BundleOptions): Promise<Map<string, Uint8Array>> {
  const r = produce(p, o.sheet, o.only, o.own), f = new Map<string, Uint8Array>(), put = (n: string, d: string | Uint8Array) => f.set(n, typeof d === 'string' ? strToU8(d) : d), step = async (n: string) => { await o.onStep?.(n); };
  assertProducible(r);
  await step(cev('DXF ve SVG'));
  for (const [n, d] of dxfFiles(r)) put(n, d);
  for (const s of r.stocks) s.result.sheets.forEach((_, i) => put(`svg/${AD.levhalar}/${sheetName(s, i)}.svg`, sheetSvg(r, s, i)));
  for (const s of r.shapes) put(`svg/${AD.parcalar}/${partName(s)}.svg`, partSvg(s.cut, title(s)));
  for (const s of patterned(r)) put(`svg/${AD.desen}/${partName(s)}.svg`, faceSvg(s.part, cev('{s}, dış yüz', { s: title(s) })));
  await step('G-code');
  for (const dialect of o.dialects ?? ['grbl']) for (const s of r.stocks) s.result.sheets.forEach((_, i) => { for (const g of sheetGcode(r, s, i, camOptions({ ...o.cam, dialect }))) put(`gcode/${dialect}/${slug(s.file)}-${g.name}.nc`, g.text); });
  for (const dialect of o.dialects ?? ['grbl']) for (const s of patterned(r)) for (const g of faceGcode(r, s, camOptions({ ...o.cam, dialect }))) put(`gcode/${dialect}/${AD.desen}/${partName(s)}_${g.name}.nc`, g.text);
  for (const [n, d] of trialFiles(p, o.dialects ?? ['grbl'], o.cam)) put(`${AD.dene}/${n}`, d);
  await step(cev('Listeler'));
  const T = [cutList(r), bandList(r), shopping(r), opList(r)]; put(`${AD.listeler}/${AD.kesim}.csv`, csv(T[0]!)); put(`${AD.listeler}/${AD.islem}.csv`, csv(T[3]!)); put(`${AD.listeler}/${AD.listeler}.xlsx`, xlsx([...T, leftList(r)]));
  await step(cev('Teknik çizimler')); put(`pdf/${AD.cizim}.pdf`, await drawingsPdf(r, o.fonts));
  await step(cev('Montaj kılavuzu')); put(`pdf/${AD.kilavuz}.pdf`, await guidePdf(r, o.fonts, o.site));
  if (!r.partial) { await step(cev('Yerleşim planı')); put(`pdf/${AD.plan}.pdf`, await layoutPdf(p, o.fonts)); const l = layoutPlans(p); [...l.views, ...l.tops].forEach((v, i) => put(`svg/${AD.yerlesim}/${i + 1}-${slug(v.title.split(':')[0]!)}.svg`, planSvg(v).replace('font-family="inherit"', 'font-family="sans-serif"'))); }
  await step(cev('Etiketler')); put(`pdf/${AD.bant}.pdf`, await bandPdf(r, o.fonts)); put(`pdf/${AD.not}.pdf`, await workshopPdf(r, o.fonts)); put(`pdf/${AD.satin}.pdf`, await shoppingPdf(r, o.fonts)); put(`pdf/${AD.qr}.pdf`, await labelsPdf(r, o.fonts, o.site));
  await step(cev('3D model')); put(`${AD.model}/${AD.mutfak}.glb`, glb(r, o.kernel));
  put(`${AD.proje}.json`, JSON.stringify(p, null, 1)); put(`${AD.oku}.txt`, README(r, o.cam));
  return f;
}
export async function single(kind: Single, p: Project, o: Omit<BundleOptions, 'kernel' | 'onStep'>): Promise<{ name: string; type: string; data: Uint8Array }> {
  const pdf = async (name: string, f: (r: Production, x: Fonts, site?: string) => Promise<Uint8Array>) => ({ name: `${name}.pdf`, type: 'application/pdf', data: await f(r, o.fonts, o.site) });
  if (kind === 'yerlesim') return { name: `${AD.plan}.pdf`, type: 'application/pdf', data: await layoutPdf(p, o.fonts) };
  if (kind === 'deneme') return { name: `${AD.dene}.zip`, type: 'application/zip', data: zip(new Map([...trialFiles(p, o.dialects ?? ['grbl'], o.cam)].map(([n, t]) => [n, strToU8(t)]))) };
  const r = produce(p, o.sheet, o.only, o.own); assertProducible(r);
  if (kind === 'atolye') return { name: `${cev('atolye-paketi')}.zip`, type: 'application/zip', data: zip(await workshopFiles(r, o.fonts)) };
  if (kind === 'listeler') return { name: `${AD.listeler}.xlsx`, type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', data: xlsx([cutList(r), bandList(r), shopping(r), opList(r), leftList(r)]) };
  return kind === 'kilavuz' ? pdf(AD.kilavuz, guidePdf) : kind === 'satinalma' ? pdf(AD.satin, shoppingPdf) : kind === 'etiketler' ? pdf(cev('etiketler'), labelsPdf) : pdf(AD.cizim, drawingsPdf);
}
/** Asıl levhadan önce kesilecek küçük köşenin dosyaları */
export function trialFiles(p: Project, dialects: Dialect[], cam?: Partial<CamOptions>): Map<string, string> {
  const r = produceTrial(p), f = new Map<string, string>(), s = r.stocks[0]!;
  f.set(`${AD.denemeLevha}.dxf`, sheetDxf(r, s, 0)); f.set(`${AD.denemeLevha}.svg`, sheetSvg(r, s, 0)); for (const dialect of dialects) for (const g of sheetGcode(r, s, 0, camOptions({ ...cam, dialect }))) f.set(`${dialect}-${AD.deneme}-${g.name}.nc`, g.text);
  f.set(`${cev('OKU')}.txt`, TRIAL_README(r)); return f;
}
/** Bütün levhaların yaklaşık kesim süresi, dakika */
export const cutMinutes = (r: Production, cam?: Partial<CamOptions>) => r.stocks.reduce((a, s) => a + s.result.sheets.reduce((b, _, i) => b + sheetGcode(r, s, i, camOptions(cam)).reduce((c, g) => c + minutes(g.text), 0), 0), 0) + patterned(r).reduce((a, s) => a + s.pieces.length * faceGcode(r, s, camOptions(cam)).reduce((c, g) => c + minutes(g.text), 0), 0);
export const zip = (f: Map<string, Uint8Array>) => zipSync(Object.fromEntries([...f].map(([n, d]) => [n, [d, { level: 6 as const }]])));
const TRIAL_README = (r: Production) => [
  cev('DENEME KÖŞESİ'),
  cev('Aynı levhadan, aynı takımlarla önce bunu kes. {w} × {h} mm parça yeter. {size} parça, {n} vida.', { w: r.stocks[0]!.sheet.w, h: r.stocks[0]!.sheet.h, size: r.pieces.size, n: r.cabinets[0]!.cabinet.screws.length }), '',
  `1. ${cev('Alt parça yuvaya elle girmeli, ama sallanmamalı. Girmiyorsa ya da bolsa üç şeyi kumpasla ölç: levhanın kalınlığı, yan parçadaki uzun yuvanın genişliği ({a} mm olmalı) ve derinliği (3 mm olmalı). Planlayıcıda kalınlığı Stil bölümüne, yuva ölçülerini Üretim ekranındaki “Freze çapı ve deneme sonucu” bölümüne yaz, dosyaları yeniden indir.', { a: num(r.project.style.t + JOINT.clearance) })}`,
  `2. ${cev('Vidayı kanala yatır ve sık. Baş kanalın içine tam gömülmeli.')}`,
  `3. ${cev('Yan parçanın dış yüzüne bak. Kabarma ya da vida ucu varsa vida 30 mm’den uzundur ya da Z sıfırı yanlıştır.')}`,
  `4. ${cev('Kanal derinliklerini ölç: başın yattığı kanal {a} mm, dar kanal 11 mm, yan parçadaki yuva 3 mm olmalı.', { a: num(8.2) })}`,
  cev('Dördü de tamamsa asıl levhaya geç.'), ''].join('\n');
const README = (r: Production, cam?: Partial<CamOptions>) => {
  const d10 = num(camOptions(cam).dia10, 2), d4 = num(camOptions(cam).dia4, 2), pattern = patterned(r).length > 0, own = r.stocks.some((s) => s.result.sizes.some((z) => z.own !== undefined));
  const rows: [string, string][] = [
    [AD.dene, cev('Önce bunu kes: birleşimi küçük bir parçada dener')],
    [`dxf/${AD.levhalar}`, cev('Yerleştirilmiş levhalar. Katman adı işlemi söyler: {kat} = Ø10 freze, {a} mm derin, çizginin üstünden.', { kat: kat('FREZE_D10_Z8_2'), a: num(8.2) })],
    ...(own ? [['', cev('Adında {ad} yazanlar yeni levhaya değil, o ölçüdeki parçana kesilir.', { ad: cev('elde-kalan') })] as [string, string]] : []),
    [`dxf/${AD.parcalar}`, cev('Tek tek parçalar')],
    ...(pattern ? [[`dxf/${AD.desen}`, cev('Kapakların dış yüzündeki desen, her kapak için ayrı. G-code karşılığı {yer}', { yer: `gcode/…/${AD.desen}` })] as [string, string]] : []),
    ['svg', cev('Aynı parçaların önizlemesi')],
    ['gcode', cev('Ø{dia10} ve Ø{dia4} freze ile Ø3 matkaba göre. Başka çapta frezeyle kesme: çapı planlayıcıya yazıp yeniden indir.', { dia10: d10, dia4: d4 })],
    ['', cev('Z0 levhanın üst yüzü, X0 Y0 sol alt köşe. grbl: takım başına bir dosya. mach3: takım değişimli tek dosya.')],
    [AD.listeler, cev('Kesim listesi (CSV) ve bütün listeler (Excel)')],
    ['pdf', cev('Atölye notu (kesimi başkası yapacaksa ona ver), teknik çizim, montaj kılavuzu, yerleşim planı (tezgâh ölçüleri içinde), bant, satın alma, QR etiket (A4, 3×8, 70×37 mm; telefonla okutunca o dolabın 3D kurulumu açılır)')],
    [AD.model, cev('3D model (GLB)')],
    [`${AD.proje}.json`, cev('Tasarımı planlayıcıda yeniden açmak için')],
  ], w = Math.max(...rows.map(([a]) => a.length)) + 2;
  return [r.project.name, '', cev('ÖNCE BUNU OKU'),
    `1. ${cev('Levhanı kumpasla ölç. Bu dosyalar gövdede {t} mm, kapakta {tFront} mm levhaya göre hazırlandı.', { t: num(r.project.style.t), tFront: num(r.project.style.tFront) })}`,
    `2. ${cev('G-code gerçek bir makinede denenmedi. Önce takımı levhanın üstünde, havada çalıştır; sonra {klasor} klasöründeki küçük köşeyi kes.', { klasor: AD.dene })}`,
    `3. ${cev('Çekmece rayı, menteşe ve bulaşık makinesi kapağı üreticiye göre değişir. Kendi aksesuarın ve cihazınla karşılaştırmadan kesme.')}`,
    `4. ${cev('Dayanım yalnızca hesaplandı. Üst dolapları asmadan önce kendi malzemenle yük denemesi yap.')}`, '',
    ...(pattern ? [cev('DESENLİ KAPAKLAR'), cev('Önce levhayı her zamanki gibi kes. Sonra desenli kapakları çevir, dış yüzü yukarı gelecek biçimde sol alt köşesinden iki dayamaya yasla ve {klasor} klasöründeki programı çalıştır. Bir kapağın iki programı varsa önce {a} ile biteni çalıştır.', { klasor: AD.desen, a: `d${d10}` }), cev('Dayamalar kapağın üst yüzünden en az 8 mm alçak olsun. Zımparala, astarla, iki yüzünü de boya; menteşe ve kulbu boya kuruyunca tak.'), ''] : []),
    cev('KLASÖRLER'), ...rows.map(([a, b]) => a.padEnd(w) + b), ''].join('\n');
};
