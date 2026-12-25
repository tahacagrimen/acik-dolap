import { cev } from '@acik-dolap/dil';
import { JOINT, hole } from './joint.ts';
import type { CabinetSpec, Material, Part } from './types.ts';
/**
 * LED ÇITASI. Üst dolabın altında, gövdenin ön hizasında duran ince şerit; ışığı gözden saklar, tezgâhı aydınlatır.
 * Çıta 30×30 köşebentle bağlanır. Köşebendin bir kolu çıtanın arka yüzündeki deliğe, öteki kolu alt panelin altına gelir.
 * leg: köşebentte vida deliğinin köşeden uzaklığı. min, max: çıta yüksekliği
 */
export const LIGHT = { leg: 20, min: 35, max: 100, maxLength: 2700 } as const;
/** Köşebentlerin dolabın solundan uzaklığı. Kör köşede yalnız açık bölüm sayılır; komşunun çıtası öteki bölümün önünden geçer. */
export function lightSpots(s: CabinetSpec, m: Pick<Material, 'tFront'>): number[] {
  const l = s.covers?.left ? m.tFront : 0, r = s.covers?.right ? m.tFront : 0, a = l + (s.blind?.side === 'left' ? s.blind.w : 0), b = s.W - r - (s.blind?.side === 'right' ? s.blind.w : 0);
  return b - a > 700 ? [a + 105, (a + b) / 2, b - 105] : [a + 105, b - 105];
}
/** L boyunda, h yüksekliğinde çıta. at: köşebentlerin soldan (dolaba karşıdan bakınca) uzaklığı */
export const lightPart = (L: number, h: number, at: number[], m: Pick<Material, 'tFront'>): Omit<Part, 'key' | 'code' | 'qty'> => ({
  name: cev('LED çıtası'), role: 'light', size: [L, h, m.tFront], ops: at.map((x) => hole('Çıta köşebendi pilotu', L - x, h - (LIGHT.leg - JOINT.lip), 3, 11)), banding: { x0: true, x1: true, y0: true, y1: false }, grain: 'x', stock: 'front',
});
