import { cev, ondalik } from '@acik-dolap/dil';
import type { Fittings, HingeCup } from './types.ts';
/** Kapak boşlukları: iki ön yüz arasında 3 mm, gövdeyle kapak arasında 2 mm tampon */
export const FRONT = { gap: 3, bumper: 2 } as const;
/** Ø35 tas, kenardan 5 mm; taban vidaları önden 37 mm, 32 mm aralık */
export const HINGE = { cup: 22.5, cupDepth: 13, plate: 37 } as const;
/** Tas vidalarının düzeni: dy tas merkezinden kapak boyunca, dx kapak içine doğru */
export const CUP_SCREWS: Record<HingeCup, { dy: number; dx: number } | undefined> = { '45x9.5': { dy: 22.5, dx: 9.5 }, '48x6': { dy: 24, dx: 6 }, '52x5.5': { dy: 26, dx: 5.5 }, none: undefined };
export const CUP_NAMES: Record<HingeCup, string> = { '45x9.5': `45 / 9${ondalik}5 mm`, '48x6': '48 / 6 mm', '52x5.5': `52 / 5${ondalik}5 mm`, none: cev('Vida deliği açma') };
/** Üreticilerin kendi sayfalarında yazan düzenler; aynı markanın başka modeli farklı olabilir */
export const CUP_FITS: Record<HingeCup, string> = { '45x9.5': cev('Blum ve Grass’ın vidalı menteşelerinde, Hettich’in TB yazanlarında bu düzen var.'), '48x6': cev('Hettich’in TS yazan ve Häfele’nin 48/6 menteşelerinde bu düzen var.'), '52x5.5': cev('Hettich’in TH yazan menteşelerinde bu düzen var.'), none: cev('Yalnız Ø35 tas yuvası açılır, vida yerini kendin işaretlersin.') };
export const SHELF_PIN = { d: 5, depth: 12 } as const;
/** Yandan takılan 45 mm teleskopik rayın genel ölçüleri. Üreticiye göre değişir. */
export const SLIDE = { height: 46, lengths: [250, 300, 350, 400, 450, 500, 550] } as const;
export const slideFor = (depth: number) => [...SLIDE.lengths].reverse().find((l) => l <= depth - 10) ?? SLIDE.lengths[0];
export const hingeCount = (h: number) => (h <= 900 ? 2 : h <= 1600 ? 3 : h <= 2000 ? 4 : 5);
/** end: ilk menteşenin kapak ucundan uzaklığı. Önde dik kuşak varsa menteşe kolu kuşağın altında kalmalı. */
export function hingeHeights(h: number, end = 100): number[] {
  const n = hingeCount(h), e = Math.min(end, h * 0.27);
  return Array.from({ length: n }, (_, i) => Math.round((e + ((h - 2 * e) * i) / (n - 1)) * 10) / 10);
}
export const HANDLE = { spacing: 128, d: 5, edge: 45, end: 60 } as const;
export const HANDLE_NAMES = { bar: cev('Çubuk kulp, 128 mm delik aralığı'), knob: cev('Düğme kulp'), push: cev('Bas-aç mekanizması') } as const;
/** Yaygın ölçüler: Ø35 tas 45/9,5; 45 mm rayda ilk delik önden 37 mm, tek tarafta 12,7 mm boşluk */
export const DEFAULT_FITTINGS: Fittings = { hingeCup: '45x9.5', slideSide: 12.7, slideHoles: [37, 165, 293, 421] };
export const LEG = 100;
