import type { Kernel } from '@acik-dolap/geometry';
import { produce, type Production, type Project } from '@acik-dolap/planner';
import type { SheetSize } from '@acik-dolap/nesting';
import { strToU8, zipSync } from 'fflate';
import { partDxf, sheetDxf } from './dxf.ts';
import { DEFAULT_CAM, sheetGcode, type CamOptions, type Dialect } from './gcode.ts';
import { glb } from './glb.ts';
import { bandPdf, drawingsPdf, guidePdf, labelsPdf, shoppingPdf, type Fonts } from './pdf.ts';
import { partSvg, sheetSvg } from './svg.ts';
import { bandList, csv, cutList, opList, shopping, xlsx } from './tables.ts';
import { slug } from './text.ts';

export interface BundleOptions { kernel: Kernel; fonts: Fonts; dialects?: Dialect[]; sheet?: SheetSize; cam?: Partial<CamOptions>; onStep?: (name: string) => void | Promise<void> }
export class ProductionError extends Error { constructor(readonly reasons: string[]) { super(reasons.join('\n')); } }
/** Üretime engel bir sorun varsa dosya vermez */
export function assertProducible(r: Production) {
  const bad = [...r.problems.filter((p) => p.level === 'error').map((p) => p.text), ...r.stocks.flatMap((s) => s.result.unplaced.map((id) => `${r.pieces.get(id)!.label} levhaya sığmıyor.`)), ...(r.cabinets.length ? [] : ['Henüz dolap yok.'])];
  if (bad.length) throw new ProductionError([...new Set(bad)]);
}
export async function bundle(p: Project, o: BundleOptions): Promise<Map<string, Uint8Array>> {
  const r = produce(p, o.sheet), f = new Map<string, Uint8Array>(), put = (n: string, d: string | Uint8Array) => f.set(n, typeof d === 'string' ? strToU8(d) : d), step = async (n: string) => { await o.onStep?.(n); };
  assertProducible(r);
  await step('DXF ve SVG');
  for (const s of r.stocks) s.result.sheets.forEach((_, i) => { const n = `${slug(s.key)}-levha-${i + 1}`; put(`dxf/levhalar/${n}.dxf`, sheetDxf(r, s, i)); put(`svg/levhalar/${n}.svg`, sheetSvg(r, s, i)); });
  for (const s of r.shapes) { const n = `${s.code}-${slug(s.part.name)}`, t = `${s.code} ${s.part.name} x${s.pieces.length}`; put(`dxf/parcalar/${n}.dxf`, partDxf(s.cut, t)); put(`svg/parcalar/${n}.svg`, partSvg(s.cut, t)); }
  await step('G-code');
  for (const dialect of o.dialects ?? ['grbl']) for (const s of r.stocks) s.result.sheets.forEach((_, i) => { for (const g of sheetGcode(r, s, i, { ...DEFAULT_CAM, ...o.cam, dialect })) put(`gcode/${dialect}/${slug(s.key)}-${g.name}.nc`, g.text); });
  await step('Listeler');
  const T = [cutList(r), bandList(r), shopping(r), opList(r)]; put('listeler/kesim-listesi.csv', csv(T[0]!)); put('listeler/cnc-islemleri.csv', csv(T[3]!)); put('listeler/listeler.xlsx', xlsx(T));
  await step('Teknik çizimler'); put('pdf/teknik-cizimler.pdf', await drawingsPdf(r, o.fonts));
  await step('Montaj kılavuzu'); put('pdf/montaj-kilavuzu.pdf', await guidePdf(r, o.fonts));
  await step('Etiketler'); put('pdf/kenar-bantlama.pdf', await bandPdf(r, o.fonts)); put('pdf/satin-alma.pdf', await shoppingPdf(r, o.fonts)); put('pdf/qr-etiketler.pdf', await labelsPdf(r, o.fonts));
  await step('3D model'); put('model/mutfak.glb', glb(r, o.kernel));
  put('proje.json', JSON.stringify(p, null, 1)); put('BENIOKU.txt', README(r));
  return f;
}
export const zip = (f: Map<string, Uint8Array>) => zipSync(Object.fromEntries([...f].map(([n, d]) => [n, [d, { level: 6 as const }]])));
const README = (r: Production) => `${r.project.name}

ÖNCE BUNU OKU
1. Levhanı kumpasla ölç. Bu dosyalar gövdede ${r.project.style.t} mm, kapakta ${r.project.style.tFront} mm levhaya göre hazırlandı.
2. G-code gerçek bir makinede denenmedi. Önce takımı levhanın üstünde, havada çalıştır; sonra atık levhada tek parça kes.
3. Çekmece rayı ve menteşe delikleri yaygın ölçülere göredir. Kendi aksesuarınla karşılaştırmadan kesme.
4. Dayanım yalnızca hesaplandı. Üst dolapları asmadan önce kendi malzemenle yük denemesi yap.

KLASÖRLER
dxf/levhalar   Yerleştirilmiş levhalar. Katman adı işlemi söyler: FREZE_D10_Z8_2 = Ø10 freze, 8,2 mm derin, çizginin üstünden.
dxf/parcalar   Tek tek parçalar
svg            Aynı parçaların önizlemesi
gcode          Z0 levhanın üst yüzü, X0 Y0 sol alt köşe. grbl: takım başına bir dosya. mach3: takım değişimli tek dosya.
listeler       Kesim listesi (CSV) ve bütün listeler (Excel)
pdf            Teknik çizim, montaj kılavuzu, bant, satın alma, QR etiket (A4, 3×8, 70×37 mm)
model          3D model (GLB)
proje.json     Tasarımı planlayıcıda yeniden açmak için
`;
