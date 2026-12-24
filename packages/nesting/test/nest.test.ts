import { describe, expect, it } from 'vitest';
import { DEFAULT_SHEET as S, nest, toSheet, type NestItem } from '../src/index.ts';
const check = (items: NestItem[], r = nest(items)) => {
  const seen = r.sheets.flat().map((p) => p.id); expect(new Set(seen).size).toBe(seen.length); expect(seen.length + r.unplaced.length).toBe(items.length);
  for (const sh of r.sheets) sh.forEach((a, i) => {
    expect(a.x).toBeGreaterThanOrEqual(S.trim - 1e-6); expect(a.y).toBeGreaterThanOrEqual(S.trim - 1e-6); expect(a.x + a.w).toBeLessThanOrEqual(S.w - S.trim + 1e-6); expect(a.y + a.h).toBeLessThanOrEqual(S.h - S.trim + 1e-6);
    const it = items.find((q) => q.id === a.id)!; expect([a.w, a.h].map((v) => +v.toFixed(6))).toEqual((a.rot ? [it.h, it.w] : [it.w, it.h]).map((v) => +v.toFixed(6))); if (it.rotate !== 'free') expect(a.rot).toBe(it.rotate);
    for (const b of sh.slice(i + 1)) expect(Math.max(a.x - b.x - b.w, b.x - a.x - a.w, a.y - b.y - b.h, b.y - a.y - a.h)).toBeGreaterThanOrEqual(S.gap - 1e-6);
  });
  return r;
};
describe('yerleşim', () => {
  it('rastgele parçalar çakışmaz, boşluk ve damar korunur', () => { let s = 5; const r = () => ((s = (s * 48271) % 2147483647) / 2147483647); for (let k = 0; k < 12; k++) check(Array.from({ length: 10 + k * 5 }, (_, i) => ({ id: `${i}`, w: 80 + r() * 700, h: 80 + r() * 1200, rotate: ([true, false, 'free'] as const)[Math.floor(r() * 3)]! }))); });
  it('tam sığan parça yerleşir, büyük parça bildirilir', () => { const r = check([{ id: 'tam', w: 2776, h: 2076, rotate: false }, { id: 'buyuk', w: 2900, h: 100, rotate: 'free' }]); expect(r.unplaced).toEqual(['buyuk']); expect(r.sheets.length).toBe(1); });
  it('bilinen düzeni bulur: 12 adet 560×720 bir levhaya sığar', () => expect(check(Array.from({ length: 12 }, (_, i) => ({ id: `${i}`, w: 560, h: 680, rotate: 'free' as const }))).sheets.length).toBe(1));
  it('dönüş sağa sola karışmaz', () => { const p = { id: '', x: 10, y: 20, w: 50, h: 100, rot: true }; expect(toSheet(p, [0, 0])).toEqual([60, 20]); expect(toSheet(p, [100, 50])).toEqual([10, 120]); });
});
