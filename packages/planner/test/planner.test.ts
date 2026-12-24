import { describe, expect, it } from 'vitest';
import { MODULES } from '@acik-dolap/engine';
import { emptyProject, firstFree, itemBox, itemProblems, labels, newItem, overlap, parseProject, problems, produce, sampleProject, shapeOf, snap, type Wall } from '../src/index.ts';

describe('örnek mutfak', () => {
  const p = sampleProject(), r = produce(p);
  it('hatasız kurulur', () => expect(problems(p).filter((q) => q.level === 'error')).toEqual([]));
  it('her parça bir kez ve bir levhada', () => { const ids = r.stocks.flatMap((s) => s.result.sheets.flat().map((x) => x.id)); expect(ids.length).toBe(r.pieces.size); expect(new Set(ids).size).toBe(ids.length); expect(r.stocks.flatMap((s) => s.result.unplaced)).toEqual([]); });
  it('levhadaki ölçü kesim ölçüsüyle aynı', () => { for (const s of r.stocks) for (const q of s.result.sheets.flat()) { const c = shapeOf(r, q.id).cut; expect(q.w).toBeCloseTo(q.rot ? c.h : c.w, 6); expect(q.h).toBeCloseTo(q.rot ? c.w : c.h, 6); } });
  it('vida sayısı dolaplardaki vidaların toplamı', () => expect(r.hardware.find((h) => h.key === 'vida')!.qty).toBe(r.cabinets.reduce((a, c) => a + c.cabinet.screws.length, 0)));
  it('dosyaya yazılıp geri okunur', () => expect(parseProject(JSON.parse(JSON.stringify(p)))).toEqual(p));
});
describe('yerleştirme', () => {
  it.each(MODULES.map((m) => m.type))('%s dört duvara da çakışmadan yapışır', (t) => { for (const wall of [0, 1, 2, 3] as Wall[]) { const p = emptyProject(); p.items.push(newItem(p, t, wall, 1500, 'a')); const b = newItem(p, t, wall, 1600, 'b'); expect(itemProblems(p, p.items[0]!)).toEqual([]); if (p.room.w - 2 * p.items[0]!.spec.W > 200) expect(itemProblems({ ...p, items: [...p.items, b] }, b)).toEqual([]); } });
  it('boş yere eklenen dolaplar üst üste binmez', () => { const p = emptyProject(); for (const t of ['corner', 'base1', 'drawer', 'sink', 'wall', 'wall', 'pantry', 'base2'] as const) { const i = firstFree(p, t, `${p.items.length}`); expect(i).toBeDefined(); p.items.push(i!); } p.items.forEach((a, i) => p.items.slice(i + 1).forEach((b) => expect(overlap(itemBox(p.room, a), itemBox(p.room, b))).toBe(false))); expect(labels(p).size).toBe(8); });
  it('komşu dolaba boşluksuz yapışır', () => { const p = emptyProject(); p.items.push({ ...newItem(p, 'base1', 0, 1000, 'a'), x: 1000 }); const b = snap(p, newItem(p, 'base1', 0, 3000, 'b'), 1480); expect(b.x).toBe(1450); });
  it('kör köşe sağ uçta sağa döner', () => { const p = emptyProject(), i = newItem(p, 'corner', 0, 3500, 'a'); expect(i.x + i.spec.W).toBe(3600); expect(i.spec.blind!.side).toBe('right'); expect(i.spec.zones[0]!.hinge).toBe('left'); });
});
it.each([[{}, 'biçim'], [{ v: 1, room: { w: 1 } }, 'oda'], [{ ...emptyProject(), items: [{ wall: 0, x: 0, z: 0, spec: { W: 1e9 } }] }, 'dolap']])('bozuk dosyayı reddeder', (x, m) => expect(() => parseProject(x)).toThrow(m));
