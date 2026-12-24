import { describe, expect, it } from 'vitest';
import { Builder, canon, carcass, hole, panelDepth, panelWidth, type Op } from '../src/index.ts';
import olcut from './olcut.json';

/** Fiziksel denetimleri yapılmış Python modeliyle bire bir karşılaştırma (research/duz-kanal). */
type Ref = { W: number; D: number; H: number; t: number; wall: boolean; parts: Record<string, { size: number[]; ops: any[] }>; place: Record<string, number[]> };
const refOp = (o: any): Op => (o.k === 'line' ? { kind: 'line', name: '', tool: o.tool, a: o.a, b: o.b, depth: o.depth, through: o.through } : { kind: 'hole', name: '', at: o.at, d: o.d, depth: o.depth, through: o.through });

describe.each(Object.entries(olcut as unknown as Record<string, Ref>))('ölçüt %s', (_, ref) => {
  const { W, D, H, t } = ref, U = panelWidth(W, t), L = panelDepth(D, t), b = new Builder();
  const top: Op[] = ref.wall ? [] : [45, U - 45].flatMap((x) => [110, L - 110].flatMap((y) => [hole('', x, y, 10, 12), hole('', x, y, 4.5, t, true)]));
  const wall: Op[] = ref.wall ? [100, U - 100].flatMap((x) => [75, H - 75].map((z) => hole('', x, z, 10, t, true))) : [];
  carcass(b, { W, D, H, t, rearPitch: ref.wall ? 360 : 620, backOps: wall, horizontals: [{ id: 'alt', name: 'Alt panel', z: 9, face: 'up' }, { id: 'ust', name: 'Üst panel', z: H - 9 - t, face: 'down', ops: top }] });
  const part = (id: string) => b.list().find((p) => p.key === b.instances.find((i) => i.id === id)!.part)!;
  it.each([['yan_L', 'side'], ['yan_R', 'side'], ['alt', 'bottom'], ['ust', 'top'], ['arka', 'back']])('%s parçası aynı', (id, key) => {
    const p = part(id), r = ref.parts[key]!;
    p.size.forEach((v, i) => expect(v).toBeCloseTo(r.size[i]!, 3));
    expect(p.ops.map(canon).sort()).toEqual(r.ops.map(refOp).map(canon).sort());
  });
  it('yerleşim ve vidalar aynı', () => {
    const mine = Object.fromEntries([...b.instances, ...b.screws].map((i) => [i.id, i.m]));
    expect(Object.keys(mine).sort()).toEqual(Object.keys(ref.place).sort());
    for (const [k, m] of Object.entries(ref.place)) m.forEach((v, i) => expect(mine[k]![i], `${k}[${i}]`).toBeCloseTo(v, 3));
  });
  it('sağ ve sol yan panel tek parça tipi', () => expect(part('yan_L').key).toBe(part('yan_R').key));
});
