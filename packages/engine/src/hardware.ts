/** Kapak boşlukları: iki ön yüz arasında 3 mm, gövdeyle kapak arasında 2 mm tampon */
export const FRONT = { gap: 3, bumper: 2 } as const;
/** Ø35 tas, kenardan 5 mm; taban vidaları önden 37 mm, 32 mm aralık */
export const HINGE = { cup: 22.5, cupDepth: 13, plate: 37 } as const;
export const SHELF_PIN = { d: 5, depth: 12 } as const;
/** Yandan takılan 45 mm teleskopik rayın genel ölçüleri. Üreticiye göre değişir. */
export const SLIDE = { side: 12.7, cabinet: [37, 165, 293, 421], lengths: [250, 300, 350, 400, 450, 500, 550] } as const;
export const slideFor = (depth: number) => [...SLIDE.lengths].reverse().find((l) => l <= depth - 10) ?? SLIDE.lengths[0];
export const hingeCount = (h: number) => (h <= 900 ? 2 : h <= 1600 ? 3 : h <= 2000 ? 4 : 5);
export function hingeHeights(h: number): number[] {
  const n = hingeCount(h), e = Math.min(100, h * 0.27);
  return Array.from({ length: n }, (_, i) => Math.round((e + ((h - 2 * e) * i) / (n - 1)) * 10) / 10);
}
export const HANDLE = { spacing: 128, d: 5, edge: 45, end: 60 } as const;
export const HANDLE_NAMES = { bar: 'Çubuk kulp, 128 mm delik aralığı', knob: 'Düğme kulp', push: 'Bas-aç mekanizması' } as const;
