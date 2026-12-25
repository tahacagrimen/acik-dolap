/** Arayüzün de kullandığı ayarlar. PDF ve WASM çekmez; sayfanın ilk yükü küçük kalır. */
import { cev } from '@acik-dolap/dil';
import { JOINT } from '@acik-dolap/engine';
export type Dialect = 'grbl' | 'mach3';
export interface CamOptions {
  dialect: Dialect;
  /** Levhanın altına, kurban tablaya giriş */
  through: number;
  safe: number; tabs: boolean; tabW: number; tabH: number;
  t10: Cutter; t4: Cutter; t3: Cutter;
  /** Frezelerin ölçülen, gerçek çapı. Bilenmiş freze ince keser; takım yolu bu çapa göre açılır, parça yine tam ölçüsünde çıkar. */
  dia10: number; dia4: number;
}
/** Takım yolunun karşılayabildiği gerçek çaplar. Alt sınırlar 8 mm ve 3 mm freze, üst sınırlar salgılı takım içindir. */
export const DIA = { dia10: [8, 10.4], dia4: [3, 4.2] } as const;
export interface Cutter { no: number; d: number; rpm: number; feed: number; plunge: number; step: number }
export const DEFAULT_CAM: CamOptions = {
  dialect: 'grbl', through: 0.3, safe: 15, tabs: true, tabW: 8, tabH: 3,
  t10: { no: 1, d: 10, rpm: 18000, feed: 5000, plunge: 1000, step: 6.5 }, t4: { no: 2, d: 4, rpm: 18000, feed: 2000, plunge: 600, step: 3 }, t3: { no: 3, d: 3, rpm: 12000, feed: 0, plunge: 600, step: 5 },
  dia10: 10, dia4: 4,
};
/** Başlangıç değerleri. Takım ve makine üreticisinin önerisi her zaman önceliklidir. */
export const CAM_PRESETS: { id: 'masaustu' | 'atolye'; name: string; about: string; cam: CamOptions }[] = [
  { id: 'atolye', name: cev('Atölye makinesi'), about: cev('Vakumlu ya da ağır gövdeli makine'), cam: DEFAULT_CAM },
  { id: 'masaustu', name: cev('Masaüstü makine'), about: cev('Hafif gövde: ince ve yavaş geçişler'), cam: { ...DEFAULT_CAM, t10: { ...DEFAULT_CAM.t10, feed: 1500, plunge: 400, step: 2.5 }, t4: { ...DEFAULT_CAM.t4, feed: 1000, plunge: 300, step: 1.5 }, t3: { ...DEFAULT_CAM.t3, plunge: 300, step: 3 } } },
];
/** Eksik ya da sınır dışı ayarı güvenli değere çeker */
export function camOptions(o: Partial<CamOptions> = {}): CamOptions {
  const D = DEFAULT_CAM, lim = (v: unknown, d: number, a: number, b: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d), c = (k: 't10' | 't4' | 't3', min: number, max: number): Cutter => { const q: Partial<Cutter> = o[k] ?? {}; return { ...D[k], rpm: Math.round(lim(q.rpm, D[k].rpm, 1000, 60000)), feed: k === 't3' ? 0 : lim(q.feed, D[k].feed, 50, 30000), plunge: lim(q.plunge, D[k].plunge, 20, 10000), step: lim(q.step, D[k].step, min, max) }; };
  return { dialect: o.dialect === 'mach3' ? 'mach3' : 'grbl', through: lim(o.through, D.through, 0, 2), safe: lim(o.safe, D.safe, 5, 80), tabs: o.tabs ?? D.tabs, tabW: lim(o.tabW, D.tabW, 3, 30), tabH: lim(o.tabH, D.tabH, 1, 8), t10: c('t10', 0.5, 20), t4: c('t4', 0.3, 11), t3: c('t3', 0.5, 14), dia10: lim(o.dia10, D.dia10, ...DIA.dia10), dia4: lim(o.dia4, D.dia4, ...DIA.dia4) };
}
export interface TrialResult { /** ölçüye göre Ø10 frezenin gerçekte kestiği çap */ dia10: number; /** frezeyle açıklanabilecek bir ölçü mü */ ok: boolean; /** yuva ile levha arasındaki boşluk */ play: number; /** pozitifse takım bu kadar derine iniyor */ deep: number }
/** Kesilmiş deneme köşesinden ölçülen yuva: genişlik frezenin gerçek çapını, derinlik Z sıfırındaki hatayı verir. cam, deneme kesilirken kullanılan ayardır. */
export function readTrial(cam: Pick<CamOptions, 'dia10'>, t: number, width: number, depth: number = JOINT.groove): TrialResult {
  const dia = Math.round((cam.dia10 + width - (t + JOINT.clearance)) * 100) / 100, r = (v: number) => Math.round(v * 100) / 100 + 0;
  return { dia10: dia, ok: dia >= DIA.dia10[0] && dia <= DIA.dia10[1], play: r(width - t), deep: r(depth - JOINT.groove) };
}
/** ZIP açmadan tek tek indirilebilen dosyalar */
export const SINGLES = { kilavuz: cev('Montaj kılavuzu (PDF)'), yerlesim: cev('Yerleşim ve tezgâh planı (PDF)'), satinalma: cev('Satın alma listesi (PDF)'), listeler: cev('Bütün listeler (Excel)'), etiketler: cev('Etiketler (PDF)'), cizimler: cev('Teknik çizimler (PDF)'), deneme: cev('Deneme köşesi (ZIP)'), atolye: cev('CNC atölyesi paketi (ZIP)') } as const;
export type Single = keyof typeof SINGLES;
export interface ShopRow { key: string; name: string; qty: number; unit: string; note: string; price?: number; sum?: number }
export const shopTotal = (rows: ShopRow[]) => ({ sum: Math.round(rows.reduce((a, r) => a + (r.sum ?? 0), 0) * 100) / 100, missing: rows.filter((r) => r.price === undefined).length });
