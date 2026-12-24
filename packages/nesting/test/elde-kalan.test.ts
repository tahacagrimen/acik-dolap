import { describe, expect, it } from 'vitest';
import { DEFAULT_SHEET as S, nest, type NestItem } from '../src/index.ts';
const box = (n: number, w: number, h: number, rotate: NestItem['rotate'] = 'free') => Array.from({ length: n }, (_, i): NestItem => ({ id: `${w}x${h}-${i}`, w, h, rotate }));
const sound = (r: ReturnType<typeof nest>) => {
  expect(r.sizes.length).toBe(r.sheets.length); expect(r.left.length).toBe(r.sheets.length);
  r.sheets.forEach((sh, i) => {
    const z = r.sizes[i]!, all = [...sh.map((p) => ({ ...p, left: false })), ...r.left[i]!.map((p) => ({ ...p, left: true }))]; expect(sh.length).toBeGreaterThan(0);
    all.forEach((a, n) => {
      expect(a.x).toBeGreaterThanOrEqual(S.trim - 1e-6); expect(a.y).toBeGreaterThanOrEqual(S.trim - 1e-6); expect(a.x + a.w).toBeLessThanOrEqual(z.w - S.trim + 1e-6); expect(a.y + a.h).toBeLessThanOrEqual(z.h - S.trim + 1e-6);
      for (const b of all.slice(n + 1)) expect(Math.max(a.x - b.x - b.w, b.x - a.x - a.w, a.y - b.y - b.h, b.y - a.y - a.h)).toBeGreaterThanOrEqual(S.gap - 1e-6);
    });
  });
};
describe('elde kalan parçalar', () => {
  it('önce onlar dolar, yeni levha gerekmez', () => { const r = nest(box(2, 560, 500), S, 20, [{ w: 1200, h: 600 }]); sound(r); expect(r.sizes).toEqual([{ w: 1200, h: 600, own: 0 }]); expect(r.unplaced).toEqual([]); });
  it('yetmeyen kısım yeni levhaya geçer; ölçüler doğru levhada kalır', () => { const r = nest([...box(6, 560, 700), ...box(8, 540, 150)], S, 20, [{ w: 700, h: 620 }, { w: 1180, h: 740 }]); sound(r); expect(r.sizes.filter((z) => z.own !== undefined).length).toBe(2); expect(r.sizes.filter((z) => z.own === undefined).length).toBe(1); expect(r.sheets.flat().length).toBe(14); });
  it('uymayan parça listede kalır, kullanılmış sayılmaz', () => { const r = nest(box(3, 560, 700), S, 20, [{ w: 300, h: 300 }]); sound(r); expect(r.sizes).toEqual([{ w: S.w, h: S.h }]); });
  it('damar yönü elde kalan parçada da korunur', () => { const r = nest(box(1, 900, 400, false), S, 20, [{ w: 500, h: 1000 }]); expect(r.sizes[0]!.own).toBeUndefined(); expect(nest(box(1, 900, 400, false), S, 20, [{ w: 1000, h: 500 }]).sizes[0]!.own).toBe(0); });
  it('levhadan uzun ama eldeki parçaya sığan kesilir, hiçbirine sığmayan bildirilir', () => { const r = nest([...box(2, 2900, 100, false), ...box(1, 3500, 100)], S, 5, [{ w: 3000, h: 200 }]); expect(r.sheets.flat().length).toBe(1); expect(r.unplaced.length).toBe(2); });
  it('liste boşsa yerleşim değişmez ve tek büyük artan kalır', () => { const it = box(3, 560, 680), a = nest(it), b = nest(it, S, 60, []); expect(b).toEqual(a); sound(a); expect(a.left[0]![0]!.w * a.left[0]![0]!.h).toBeGreaterThan(2.5e6); });
});
