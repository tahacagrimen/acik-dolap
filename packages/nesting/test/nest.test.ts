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

describe('sırayla doldurma', () => {
  // mutfakta olduğu gibi: çok parça, az çeşit
  const part = (w: number, h: number, n: number, k: string): NestItem[] => Array.from({ length: n }, (_, i) => ({ id: `${k}${i}`, w, h, rotate: 'free' as const }));
  it('parçaları sırayla koyunca iki levha isteyen iş tek levhaya sığar', () => { const r = nest([...part(830, 650, 2, 'a'), ...part(1020, 520, 4, 'b'), ...part(320, 420, 5, 'c'), ...part(510, 420, 7, 'd')]); expect(r.unplaced).toEqual([]); expect(r.sheets).toHaveLength(1); });
  it('her parça bir kez konur, çakışma ve taşma olmaz; aynı girdi aynı sonucu verir', () => {
    let q = 5; const rnd = () => { q = (q * 1103515245 + 12345) & 0x7fffffff; return q / 0x7fffffff; };
    for (let n = 0; n < 25; n++) {
      const items = Array.from({ length: 12 }, (_, k) => part(Math.round(120 + rnd() * 1100), Math.round(100 + rnd() * 700), 1 + Math.floor(rnd() * 7), `${k}/`).map((i) => ({ ...i, rotate: (k % 3 ? 'free' : false) as NestItem['rotate'] }))).flat(), own = n % 3 ? [] : [{ w: 1400, h: 900 }, { w: 700, h: 2000 }], r = nest(items, S, 20, own);
      expect(r.unplaced).toEqual([]); expect(r.sheets.flat().map((p) => p.id).sort()).toEqual(items.map((i) => i.id).sort()); expect(nest(items, S, 20, own)).toEqual(r);
      r.sheets.forEach((l, k) => { const z = r.sizes[k]!; l.forEach((a, i) => { expect(a.x).toBeGreaterThanOrEqual(S.trim - 1e-6); expect(a.x + a.w).toBeLessThanOrEqual(z.w - S.trim + 1e-6); expect(a.y + a.h).toBeLessThanOrEqual(z.h - S.trim + 1e-6); for (const b of l.slice(i + 1)) expect(a.x + a.w + S.gap <= b.x + 1e-6 || b.x + b.w + S.gap <= a.x + 1e-6 || a.y + a.h + S.gap <= b.y + 1e-6 || b.y + b.h + S.gap <= a.y + 1e-6, `${n}/${k}`).toBe(true); }); });
    }
  });
});
