import { JOINT } from '@acik-dolap/engine';
import type { Kernel } from '@acik-dolap/geometry';
import { layoutPlans, planSvg, produce, produceTrial, type Offcut, type Production, type Project, type Shape, type StockPlan } from '@acik-dolap/planner';
import type { SheetSize } from '@acik-dolap/nesting';
import { strToU8, zipSync } from 'fflate';
import { faceDxf, partDxf, sheetDxf } from './dxf.ts';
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
  const bad = [...r.problems.filter((p) => p.level === 'error').map((p) => p.text), ...r.stocks.flatMap((s) => s.result.unplaced.map((id) => `${r.pieces.get(id)!.label} levhaya sığmıyor.`)), ...(r.cabinets.length ? [] : ['Henüz dolap yok.'])];
  if (bad.length) throw new ProductionError([...new Set(bad)]);
}
const sheetName = (s: StockPlan, i: number) => `${slug(s.file)}-levha-${i + 1}${ownTag(s, i)}`, partName = (s: Shape) => `${s.code}-${slug(s.part.name)}`, title = (s: Shape) => `${s.code} ${s.part.name} x${s.pieces.length}`;
/** Dış yüzü ayrıca işlenecek kapaklar */
export const patterned = (r: Production) => r.shapes.filter((s) => s.part.face?.length);
const dxfFiles = (r: Production): [string, string][] => [...r.stocks.flatMap((s) => s.result.sheets.map((_, i): [string, string] => [`dxf/levhalar/${sheetName(s, i)}.dxf`, sheetDxf(r, s, i)])), ...r.shapes.map((s): [string, string] => [`dxf/parcalar/${partName(s)}.dxf`, partDxf(s.cut, title(s))]), ...patterned(r).map((s): [string, string] => [`dxf/desen/${partName(s)}.dxf`, faceDxf(s.part, `${title(s)}, dis yuz`)])];
/** Kesimi atölyeye yaptıranın göndereceği dosyalar. Fiyat, oda ve proje dosyası bilerek yoktur. */
export async function workshopFiles(r: Production, fonts: Fonts): Promise<Map<string, Uint8Array>> {
  assertProducible(r); const f = new Map<string, Uint8Array>([['ATOLYE-NOTU.pdf', await workshopPdf(r, fonts)]]);
  for (const [n, d] of dxfFiles(r)) f.set(n, strToU8(d));
  for (const [n, d] of trialFiles(r.project, [])) if (n !== 'OKU.txt') f.set(`deneme-kosesi/${n}`, strToU8(d));
  f.set('kesim-listesi.xlsx', xlsx([cutList(r), bandList(r), opList(r)])); f.set('teknik-cizimler.pdf', await drawingsPdf(r, fonts)); f.set('kenar-bantlama.pdf', await bandPdf(r, fonts));
  return f;
}
export async function bundle(p: Project, o: BundleOptions): Promise<Map<string, Uint8Array>> {
  const r = produce(p, o.sheet, o.only, o.own), f = new Map<string, Uint8Array>(), put = (n: string, d: string | Uint8Array) => f.set(n, typeof d === 'string' ? strToU8(d) : d), step = async (n: string) => { await o.onStep?.(n); };
  assertProducible(r);
  await step('DXF ve SVG');
  for (const [n, d] of dxfFiles(r)) put(n, d);
  for (const s of r.stocks) s.result.sheets.forEach((_, i) => put(`svg/levhalar/${sheetName(s, i)}.svg`, sheetSvg(r, s, i)));
  for (const s of r.shapes) put(`svg/parcalar/${partName(s)}.svg`, partSvg(s.cut, title(s)));
  for (const s of patterned(r)) put(`svg/desen/${partName(s)}.svg`, faceSvg(s.part, `${title(s)}, dış yüz`));
  await step('G-code');
  for (const dialect of o.dialects ?? ['grbl']) for (const s of r.stocks) s.result.sheets.forEach((_, i) => { for (const g of sheetGcode(r, s, i, camOptions({ ...o.cam, dialect }))) put(`gcode/${dialect}/${slug(s.file)}-${g.name}.nc`, g.text); });
  for (const dialect of o.dialects ?? ['grbl']) for (const s of patterned(r)) for (const g of faceGcode(r, s, camOptions({ ...o.cam, dialect }))) put(`gcode/${dialect}/desen/${partName(s)}_${g.name}.nc`, g.text);
  for (const [n, d] of trialFiles(p, o.dialects ?? ['grbl'], o.cam)) put(`deneme-kosesi/${n}`, d);
  await step('Listeler');
  const T = [cutList(r), bandList(r), shopping(r), opList(r)]; put('listeler/kesim-listesi.csv', csv(T[0]!)); put('listeler/cnc-islemleri.csv', csv(T[3]!)); put('listeler/listeler.xlsx', xlsx([...T, leftList(r)]));
  await step('Teknik çizimler'); put('pdf/teknik-cizimler.pdf', await drawingsPdf(r, o.fonts));
  await step('Montaj kılavuzu'); put('pdf/montaj-kilavuzu.pdf', await guidePdf(r, o.fonts, o.site));
  if (!r.partial) { await step('Yerleşim planı'); put('pdf/yerlesim-plani.pdf', await layoutPdf(p, o.fonts)); const l = layoutPlans(p); [...l.views, ...l.tops].forEach((v, i) => put(`svg/yerlesim/${i + 1}-${slug(v.title.split(':')[0]!)}.svg`, planSvg(v).replace('font-family="inherit"', 'font-family="sans-serif"'))); }
  await step('Etiketler'); put('pdf/kenar-bantlama.pdf', await bandPdf(r, o.fonts)); put('pdf/atolye-notu.pdf', await workshopPdf(r, o.fonts)); put('pdf/satin-alma.pdf', await shoppingPdf(r, o.fonts)); put('pdf/qr-etiketler.pdf', await labelsPdf(r, o.fonts, o.site));
  await step('3D model'); put('model/mutfak.glb', glb(r, o.kernel));
  put('proje.json', JSON.stringify(p, null, 1)); put('BENIOKU.txt', README(r, o.cam));
  return f;
}
export async function single(kind: Single, p: Project, o: Omit<BundleOptions, 'kernel' | 'onStep'>): Promise<{ name: string; type: string; data: Uint8Array }> {
  const pdf = async (name: string, f: (r: Production, x: Fonts, site?: string) => Promise<Uint8Array>) => ({ name: `${name}.pdf`, type: 'application/pdf', data: await f(r, o.fonts, o.site) });
  if (kind === 'yerlesim') return { name: 'yerlesim-plani.pdf', type: 'application/pdf', data: await layoutPdf(p, o.fonts) };
  if (kind === 'deneme') return { name: 'deneme-kosesi.zip', type: 'application/zip', data: zip(new Map([...trialFiles(p, o.dialects ?? ['grbl'], o.cam)].map(([n, t]) => [n, strToU8(t)]))) };
  const r = produce(p, o.sheet, o.only, o.own); assertProducible(r);
  if (kind === 'atolye') return { name: 'atolye-paketi.zip', type: 'application/zip', data: zip(await workshopFiles(r, o.fonts)) };
  if (kind === 'listeler') return { name: 'listeler.xlsx', type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', data: xlsx([cutList(r), bandList(r), shopping(r), opList(r), leftList(r)]) };
  return kind === 'kilavuz' ? pdf('montaj-kilavuzu', guidePdf) : kind === 'satinalma' ? pdf('satin-alma', shoppingPdf) : kind === 'etiketler' ? pdf('etiketler', labelsPdf) : pdf('teknik-cizimler', drawingsPdf);
}
/** Asıl levhadan önce kesilecek küçük köşenin dosyaları */
export function trialFiles(p: Project, dialects: Dialect[], cam?: Partial<CamOptions>): Map<string, string> {
  const r = produceTrial(p), f = new Map<string, string>(), s = r.stocks[0]!;
  f.set('deneme-levha.dxf', sheetDxf(r, s, 0)); f.set('deneme-levha.svg', sheetSvg(r, s, 0)); for (const dialect of dialects) for (const g of sheetGcode(r, s, 0, camOptions({ ...cam, dialect }))) f.set(`${dialect}-deneme-${g.name}.nc`, g.text);
  f.set('OKU.txt', TRIAL_README(r)); return f;
}
/** Bütün levhaların yaklaşık kesim süresi, dakika */
export const cutMinutes = (r: Production, cam?: Partial<CamOptions>) => r.stocks.reduce((a, s) => a + s.result.sheets.reduce((b, _, i) => b + sheetGcode(r, s, i, camOptions(cam)).reduce((c, g) => c + minutes(g.text), 0), 0), 0) + patterned(r).reduce((a, s) => a + s.pieces.length * faceGcode(r, s, camOptions(cam)).reduce((c, g) => c + minutes(g.text), 0), 0);
export const zip = (f: Map<string, Uint8Array>) => zipSync(Object.fromEntries([...f].map(([n, d]) => [n, [d, { level: 6 as const }]])));
const TRIAL_README = (r: Production) => `DENEME KÖŞESİ
Aynı levhadan, aynı takımlarla önce bunu kes. ${r.stocks[0]!.sheet.w} × ${r.stocks[0]!.sheet.h} mm parça yeter. ${r.pieces.size} parça, ${r.cabinets[0]!.cabinet.screws.length} vida.

1. Alt parça yuvaya elle girmeli, ama sallanmamalı. Girmiyorsa ya da bolsa üç şeyi kumpasla ölç: levhanın kalınlığı, yan parçadaki uzun yuvanın genişliği (${num(r.project.style.t + JOINT.clearance)} mm olmalı) ve derinliği (3 mm olmalı). Planlayıcıda kalınlığı Stil bölümüne, yuva ölçülerini Üretim ekranındaki “Freze çapı ve deneme sonucu” bölümüne yaz, dosyaları yeniden indir.
2. Vidayı kanala yatır ve sık. Baş kanalın içine tam gömülmeli.
3. Yan parçanın dış yüzüne bak. Kabarma ya da vida ucu varsa vida 30 mm’den uzundur ya da Z sıfırı yanlıştır.
4. Kanal derinliklerini ölç: başın yattığı kanal 8,2 mm, dar kanal 11 mm, yan parçadaki yuva 3 mm olmalı.
Dördü de tamamsa asıl levhaya geç.
`;
const README = (r: Production, cam?: Partial<CamOptions>) => `${r.project.name}

ÖNCE BUNU OKU
1. Levhanı kumpasla ölç. Bu dosyalar gövdede ${num(r.project.style.t)} mm, kapakta ${num(r.project.style.tFront)} mm levhaya göre hazırlandı.
2. G-code gerçek bir makinede denenmedi. Önce takımı levhanın üstünde, havada çalıştır; sonra deneme-kosesi klasöründeki küçük köşeyi kes.
3. Çekmece rayı, menteşe ve bulaşık makinesi kapağı üreticiye göre değişir. Kendi aksesuarın ve cihazınla karşılaştırmadan kesme.
4. Dayanım yalnızca hesaplandı. Üst dolapları asmadan önce kendi malzemenle yük denemesi yap.

${patterned(r).length ? `DESENLİ KAPAKLAR
Önce levhayı her zamanki gibi kes. Sonra desenli kapakları çevir, dış yüzü yukarı gelecek biçimde sol alt köşesinden iki dayamaya yasla ve desen klasöründeki programı çalıştır. Bir kapağın iki programı varsa önce ${`d${num(camOptions(cam).dia10, 2)}`} ile biteni çalıştır.
Dayamalar kapağın üst yüzünden en az 8 mm alçak olsun. Zımparala, astarla, iki yüzünü de boya; menteşe ve kulbu boya kuruyunca tak.

` : ''}KLASÖRLER
deneme-kosesi  Önce bunu kes: birleşimi küçük bir parçada dener
dxf/levhalar   Yerleştirilmiş levhalar. Katman adı işlemi söyler: FREZE_D10_Z8_2 = Ø10 freze, 8,2 mm derin, çizginin üstünden.${r.stocks.some((s) => s.result.sizes.some((z) => z.own !== undefined)) ? '\n               Adında elde-kalan yazanlar yeni levhaya değil, o ölçüdeki parçana kesilir.' : ''}
dxf/parcalar   Tek tek parçalar${patterned(r).length ? '\ndxf/desen      Kapakların dış yüzündeki desen, her kapak için ayrı. G-code karşılığı gcode/…/desen' : ''}
svg            Aynı parçaların önizlemesi
gcode          Ø${num(camOptions(cam).dia10, 2)} ve Ø${num(camOptions(cam).dia4, 2)} freze ile Ø3 matkaba göre. Başka çapta frezeyle kesme: çapı planlayıcıya yazıp yeniden indir.
               Z0 levhanın üst yüzü, X0 Y0 sol alt köşe. grbl: takım başına bir dosya. mach3: takım değişimli tek dosya.
listeler       Kesim listesi (CSV) ve bütün listeler (Excel)
pdf            Atölye notu (kesimi başkası yapacaksa ona ver), teknik çizim, montaj kılavuzu, yerleşim planı (tezgâh ölçüleri içinde), bant, satın alma, QR etiket (A4, 3×8, 70×37 mm; telefonla okutunca o dolabın 3D kurulumu açılır)
model          3D model (GLB)
proje.json     Tasarımı planlayıcıda yeniden açmak için
`;
