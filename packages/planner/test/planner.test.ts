import { describe, expect, it } from 'vitest';
import { MODULES, moduleDef } from '@acik-dolap/engine';
import { autoLayout, emptyProject, exposed, finishUp, firstFree, fromIsland, moveToWall, setHeights, setWidth, toIsland, at as spot, freeWall, frontGap, gaps, itemBlock, itemProblems, labels, newItem, overlap, parseProject, plinthRuns, problems, produce, rectangle, sampleProject, shapeOf, snap, toWall, wallLength, withCover, worktops, type AutoOptions, type Item, type Project, type Wall } from '../src/index.ts';

describe('örnek mutfak', () => {
  const p = sampleProject(), r = produce(p);
  it('hatasız kurulur', () => expect(problems(p).filter((q) => q.level === 'error')).toEqual([]));
  it('her parça bir kez ve bir levhada', () => { const ids = r.stocks.flatMap((s) => s.result.sheets.flat().map((x) => x.id)); expect(ids.length).toBe(r.pieces.size); expect(new Set(ids).size).toBe(ids.length); expect(r.stocks.flatMap((s) => s.result.unplaced)).toEqual([]); });
  it('levhadaki ölçü kesim ölçüsüyle aynı', () => { for (const s of r.stocks) for (const q of s.result.sheets.flat()) { const c = shapeOf(r, q.id).cut; expect(q.w).toBeCloseTo(q.rot ? c.h : c.w, 6); expect(q.h).toBeCloseTo(q.rot ? c.w : c.h, 6); } });
  it('vida sayısı dolaplardaki vidaların toplamı', () => expect(r.hardware.find((h) => h.key === 'vida')!.qty).toBe(r.cabinets.reduce((a, c) => a + c.cabinet.screws.length, 0)));
  it('dosyaya yazılıp geri okunur', () => expect(parseProject(JSON.parse(JSON.stringify(p)))).toEqual(p));
});
describe('yerleştirme', () => {
  it.each(MODULES.map((m) => m.type))('%s dört duvara da çakışmadan yapışır', (t) => { for (const wall of [0, 1, 2, 3] as Wall[]) { const p = emptyProject(); p.items.push(newItem(p, t, wall, 1500, 'a')); const b = newItem(p, t, wall, 1600, 'b'); expect(itemProblems(p, p.items[0]!)).toEqual([]); if (3600 - 2 * p.items[0]!.spec.W > 200) expect(itemProblems({ ...p, items: [...p.items, b] }, b)).toEqual([]); } });
  it('boş yere eklenen dolaplar üst üste binmez', () => { const p = emptyProject(); for (const t of ['corner', 'base1', 'drawer', 'sink', 'wall', 'wall', 'pantry', 'base2'] as const) { const i = firstFree(p, t, `${p.items.length}`); expect(i).toBeDefined(); p.items.push(i!); } p.items.forEach((a, i) => p.items.slice(i + 1).forEach((b) => expect(overlap(itemBlock(p, a), itemBlock(p, b))).toBe(false))); expect(labels(p).size).toBe(8); });
  it('komşu dolaba boşluksuz yapışır', () => { const p = emptyProject(); p.items.push({ ...newItem(p, 'base1', 0, 1000, 'a'), x: 1000 }); const b = snap(p, newItem(p, 'base1', 0, 3000, 'b'), 1480); expect(b.x).toBe(1450); });
  it('kör köşe sağ uçta sağa döner', () => { const p = emptyProject(), i = newItem(p, 'corner', 0, 3500, 'a'); expect(i.x + i.spec.W).toBe(3600); expect(i.spec.blind!.side).toBe('right'); expect(i.spec.zones[0]!.hinge).toBe('left'); });
});
it.each([[{}, 'biçim'], [{ v: 1, room: { w: 1 } }, 'oda'], [{ ...emptyProject(), room: { ...emptyProject().room, pts: [[0, 0], [3000, 3000], [3000, 0], [0, 3000]] } }, 'oda'], [{ ...emptyProject(), items: [{ wall: 0, x: 0, z: 0, spec: { W: 1e9 } }] }, 'dolap']])('bozuk dosyayı reddeder', (x, m) => expect(() => parseProject(x)).toThrow(m));

const errors = (p: Project) => problems(p).filter((q) => q.level === 'error').map((q) => q.text), hints = (p: Project) => problems(p).filter((q) => q.level === 'hint').map((q) => q.text);
const at = (p: Project, t: Parameters<typeof moduleDef>[0], wall: Wall, x: number, id: string, f?: (i: Item) => void) => { const i = newItem(p, t, wall, x, id); i.x = x; f?.(i); p.items.push(i); return i; };
it('duvar koordinatı geri dönüşümlü', () => { const r = emptyProject().room; for (const w of [0, 1, 2, 3, freeWall(37), freeWall(180)]) for (const q of [[100, 50], [700, 600]] as const) { const b = toWall(r, w, spot(r, w, q[0], q[1])); expect(b[0]).toBeCloseTo(q[0], 6); expect(b[1]).toBeCloseTo(q[1], 6); } });
describe('boşluk, dolgu ve görünen panel', () => {
  it('duvarla arada kalan boşluğa dolgu, açık yana panel koyar', () => {
    const p = emptyProject(); at(p, 'base1', 0, 60, 'a'); at(p, 'base2', 0, 510, 'b'); expect(gaps(p).map((g) => [g.x0, g.x1])).toEqual([[0, 60]]); expect(exposed(p, p.items[1]!)).toEqual(['right']); expect(hints(p).length).toBe(2);
    const q = finishUp(p); expect(hints(q)).toEqual([]); expect(errors(q)).toEqual([]); expect(q.items.find((i) => i.id === 'b')!.spec.W).toBe(818); expect(q.items.some((i) => i.spec.space === 'filler' && i.spec.W === 60)).toBe(true);
  });
  it('ilk boş yer köşedeki dolabın önünü kapatmaz', () => { const p = emptyProject(); p.room = { ...p.room, pts: rectangle(3000, 3600), openings: [] }; for (const x of [0, 1000, 2000]) p.items.push({ ...newItem(p, 'base2', 0, 0, `k${x}`), x, spec: moduleDef('base2').create(1000) }); const i = firstFree(p, 'base1', 'y')!; expect(i.wall).toBe(1); const q = { ...p, items: [...p.items, i] }; for (const k of q.items) expect(frontGap(q, k)).toBeGreaterThanOrEqual(600); });
  it('kapının açılma alanına giren ada uyarı verir', () => { const p = emptyProject(); p.room = { ...p.room, pts: rectangle(4500, 4500), openings: [{ id: 'k', kind: 'door', wall: 0, x: 1000, w: 900, h: 2100, sill: 0 }] }; const put = (off: number) => { p.items = [{ ...newItem(p, 'base1', 0, 0, 'a'), wall: freeWall(0), x: 1200, off: off - 4500 }]; return problems(p).filter((q) => /Kapının/.test(q.text)).map((q) => q.level); }; expect(put(300)).toEqual(['error']); expect(put(700)).toEqual(['warn']); expect(put(950)).toEqual([]); });
  it('yer yoksa gövde daralır, dış ölçü korunur', () => { const p = emptyProject(); at(p, 'base1', 0, 0, 'a'); at(p, 'pantry', 0, 450, 'b'); const c = withCover(p, p.items[1]!, 'left', true)!; expect([c.x, c.spec.W]).toEqual([450, 600]); expect(withCover(p, { ...p.items[1]!, spec: moduleDef('fridge').create() }, 'left', true)).toBeUndefined(); });
  it('görünen panelde baza kesilir, tezgâh kesilmez', () => { const p = finishUp((() => { const q = emptyProject(); at(q, 'base1', 0, 1000, 'a'); return q; })()), t = worktops(p)[0]!, b = plinthRuns(p)[0]!; expect(t.x1 - t.x0).toBe(486); expect(b.x1 - b.x0).toBe(450); });
});
describe('tezgâh ve cihazlar', () => {
  it('solo ocak tezgâhı böler, bulaşık makinesi bölmez; kesim merkezleri doğru', () => {
    const p = emptyProject(); at(p, 'sink', 0, 0, 'a'); at(p, 'dishwasher', 0, 800, 'b'); at(p, 'range', 0, 1400, 'c'); at(p, 'drawer', 0, 2000, 'd', (i) => { i.spec.hob = true; }); const t = worktops(p);
    expect(t.map((q) => [q.x0, q.x1])).toEqual([[0, 1400], [2000, 2600]]); expect(t[0]!.cuts.map((c) => [c.kind, c.x])).toEqual([['sink', 400]]); expect(t[1]!.cuts.map((c) => [c.kind, c.x])).toEqual([['hob', 300]]); expect([...labels(p).values()]).toEqual(['D1', 'C1', 'C2', 'D2']);
  });
  it('ada: arkada da taşma, önündeki geçiş ölçülür', () => {
    const p = emptyProject(); at(p, 'base2', 0, 1000, 'a'); at(p, 'base2', 2, 1500, 'b', (i) => { i.wall = freeWall(180); i.x = -2100; i.off = 1000; }); const b = p.items[1]!; expect(itemProblems(p, b)).toEqual([]); const t = worktops(p).find((q) => q.island)!; expect([t.y0, t.y1]).toEqual([960, 1600]);
    expect(frontGap(p, b)).toBeCloseTo(3000 - 580 - 1580); expect(problems(p).filter((q) => /yer kalıyor/.test(q.text)).length).toBe(2); expect(errors({ ...p, items: [{ ...newItem(p, 'wall', 0, 500, 'x'), wall: freeWall(0), x: 500, off: -2100 }] })).toEqual(['D1: Duvardan ayrı yalnız alt dolap durabilir.']);
  });
  it('ada dolapları birbirine yapışır', () => { const p = emptyProject(); at(p, 'base1', 0, 1000, 'a', (i) => { i.wall = freeWall(180); i.x = -2000; i.off = 1200; }); const b = snap(p, { ...newItem(p, 'base1', 2, 1, 'b'), wall: freeWall(180), off: 0 }, -1530, 60, 1230); expect([b.x, b.off]).toEqual([-1550, 1200]); });
  it('davlumbaz ocağın üstüne eklenir', () => { const p = emptyProject(); at(p, 'oven', 0, 1200, 'a'); const h = firstFree(p, 'hood', 'h')!; expect([h.x, h.z]).toEqual([1200, 858 + 650]); });
});
it('yalnız seçilen dolap üretilir, numarası değişmez', () => { const p = sampleProject(), l = labels(p), id = [...l].find(([, v]) => v === 'D3')![0], r = produce(p, undefined, [id]); expect(r.partial).toBe(true); expect(r.cabinets.map((c) => c.label)).toEqual(['D3']); expect([...r.pieces.values()].every((q) => q.cabinet === 'D3')).toBe(true); expect(r.worktop).toEqual([]); expect(produce(p, undefined, p.items.map((i) => i.id)).partial).toBe(false); });
describe('tek dolaba uygulanan işlemler', () => {
  it('adaya alır, arkasını kapatır, geri alınca eski ölçüsüne döner', () => {
    const p = emptyProject(); p.room = { ...p.room, pts: rectangle(4500, 4500) }; at(p, 'base2', 0, 0, 'a'); at(p, 'base2', 0, 1500, 'b'); const n = toIsland(p, p.items[1]!)!; expect(n.spec.covers?.back).toBe(true); expect(n.spec.D).toBe(578); p.items[1] = n; expect(errors(p)).toEqual([]); expect(problems(p).filter((q) => /yer kalıyor/.test(q.text))).toEqual([]);
    { const k = emptyProject(); k.room = { ...k.room, pts: rectangle(3600, 3000) }; const f = autoLayout(k, { shape: 'I', fridge: 'built', oven: 'under', dishwasher: true, uppers: true }), i = firstFree(f, 'base2')!, m = toIsland({ ...f, items: [...f.items, i] }, i)!, z = { ...f, items: [...f.items, m] }; expect(problems(z).filter((q) => /yer kalıyor/.test(q.text)), 'dar odada ada duvardaki sıraya yapışmaz').toEqual([]); }
    const b = fromIsland(p, n)!; expect(b.off).toBeUndefined(); expect(b.spec.D).toBe(560); expect(toIsland(p, newItem(p, 'wall', 0, 0, 'w'))).toBeUndefined();
  });
  it('duvar değiştirir; yer yoksa taşımaz', () => { const p = emptyProject(); at(p, 'base2', 0, 0, 'a'); const n = moveToWall(p, p.items[0]!, 1)!; expect(n.wall).toBe(1); p.room = { ...p.room, pts: rectangle(1200, 3000) }; expect(moveToWall(p, { ...p.items[0]!, spec: { ...p.items[0]!.spec, W: 1300 } }, 0)).toBeUndefined(); });
  it('ayak yükselince yerdekiler ve davlumbaz kayar, üst dolap kaymaz', () => { const p = sampleProject(), q = setHeights(p, { leg: 120, top: 40 }); for (const [k, i] of p.items.entries()) expect(q.items[k]!.z - i.z).toBe(i.spec.space === 'hood' ? 22 : i.spec.mount === 'wall' ? 0 : 20); expect(errors(q)).toEqual([]); });
  it('genişlik panel payını hesaba katar', () => { const s = moduleDef('sink').create(800); s.covers = { left: true }; setWidth(s, 918, 18); expect(s.backCutout).toEqual(moduleDef('sink').create(900).backCutout); });
});
describe('otomatik yerleşim', () => {
  let s = 3; const r = () => ((s = (s * 48271) % 2147483647) / 2147483647), int = (a: number, b: number) => Math.round((a + r() * (b - a)) / 10) * 10, pick = <T,>(v: readonly T[]) => v[Math.floor(r() * v.length)]!;
  it('rastgele 120 odada hatasız mutfak kurar', () => {
    let full = 0, clean = 0;
    for (let k = 0; k < 120; k++) {
      const p = emptyProject(); p.room = { ...p.room, pts: rectangle(int(1800, 6000), int(1800, 6000)), h: int(2300, 3000) };
      const wall = pick([0, 1, 2, 3] as const), L = wallLength(p.room, wall); p.room.openings.push({ id: 'k', kind: 'door', wall, x: int(0, L - 900), w: 900, h: 2100, sill: 0 }); const w2 = pick([0, 1, 2, 3] as const), L2 = wallLength(p.room, w2); if (w2 !== wall) p.room.openings.push({ id: 'p', kind: 'window', wall: w2, x: int(0, L2 - 1000), w: 1000, h: 1100, sill: pick([600, 1000]) });
      const o: AutoOptions = { shape: pick(['I', 'L', 'U'] as const), fridge: pick(['built', 'free', 'none'] as const), oven: pick(['under', 'tall', 'range'] as const), dishwasher: r() < 0.6, uppers: r() < 0.8 }, q = autoLayout(p, o);
      expect(errors(q), JSON.stringify([p.room, o])).toEqual([]); expect(q.items.length, JSON.stringify([p.room, o])).toBeGreaterThan(0); if (q.items.some((i) => i.spec.type === 'sink') && q.items.some((i) => i.spec.hob || i.spec.space === 'range')) full++; if (!problems(q).some((x) => x.from === 'layout')) clean++;
    }
    expect(full).toBeGreaterThan(100); expect(clean, 'önerisiz mutfak').toBeGreaterThan(110);
  }, 30_000); // yavaş CI makinesinde 5 saniyeyi aşıyor
  it('örnek mutfak tamamlanmış durumda', () => { const p = sampleProject(); expect(hints(p)).toEqual([]); for (const t of ['sink', 'dishwasher', 'fridge', 'corner', 'hood'] as const) expect(p.items.some((i) => i.spec.type === t), t).toBe(true); });
});
