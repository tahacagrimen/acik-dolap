import { describe, expect, it } from 'vitest';
import { cabinetOf, finishUp, frontOf, labels, lights, newItem, parseProject, produce, sampleProject, emptyProject, type Project } from '../src/index.ts';
const two = (): Project => { const p = sampleProject(); p.style.frontUp = 'mese'; return p; }, ids = (r: ReturnType<typeof produce>) => [...r.pieces.values()].map((q) => q.label).sort();
describe('kapak renkleri', () => {
  it('üst dolaplar ayrı renkte: ayrı levha ve bant, parçalar aynı', () => {
    const a = produce(sampleProject()), b = produce(two()); expect(ids(b)).toEqual(ids(a));
    expect(a.stocks.map((s) => s.key)).toEqual(['govde-18', 'on-18']); expect(b.stocks.map((s) => [s.key, s.finish])).toEqual([['govde-18', 'beyaz'], ['on-18', 'adacayi'], ['on-18-mese', 'mese']]);
    expect(b.bands.map((x) => x.key)).toEqual(['bant-govde', 'bant-kapak', 'bant-kapak-mese']); expect(new Set(b.stocks.map((s) => s.short)).size).toBe(3);
    const wall = new Set(b.cabinets.filter((c) => c.item.spec.mount === 'wall').map((c) => c.label)), mese = b.stocks[2]!.result.sheets.flat().map((q) => b.pieces.get(q.id)!); expect(mese.length).toBeGreaterThan(3);
    for (const q of mese) { expect(q.cabinet === 'LED' || wall.has(q.cabinet)).toBe(true); expect(q.part.stock).toBe('front'); }
  });
  it('ahşap desenli kapakta damar yönü korunur, düz renkte parça dönebilir', () => { const r = produce(two()), dir = new Map(r.shapes.map((s) => [s.code, s.part.grain === 'y'])); for (const q of r.stocks[2]!.result.sheets.flat()) expect(q.rot).toBe(dir.get(r.pieces.get(q.id)!.shape)); });
  it('tek dolabın kendi rengi öne geçer; aynı ölçüdeki komşusu etkilenmez', () => {
    const p = two(), w = p.items.filter((i) => i.spec.type === 'wall'), i = w[0]!; i.front = 'kiremit'; expect(frontOf(p.style, i)).toBe('kiremit'); expect(frontOf(p.style, w[1]!)).toBe('mese');
    const r = produce(p), l = labels(p).get(i.id)!, s = r.stocks.find((q) => q.finish === 'kiremit')!; expect(new Set(s.result.sheets.flat().map((q) => r.pieces.get(q.id)!.cabinet))).toEqual(new Set([l, 'LED'])); expect(lights(p).filter((q) => q.front === 'kiremit').length).toBe(1);
    expect(r.stocks.reduce((a, q) => a + q.result.sheets.flat().length, 0)).toBe(r.pieces.size);
  });
  it('LED çıtası altındaki dolabın renginde, dolgu yanındakinin renginde', () => {
    expect(lights(two()).every((q) => q.front === 'mese')).toBe(true); const p = emptyProject(), a = newItem(p, 'base1', 0, 0, 'a')!; a.x = 100; a.front = 'petrol'; p.items.push(a); const q = finishUp(p), k = q.items.filter((i) => i.spec.space === 'filler'); expect(k.length).toBeGreaterThan(0); for (const i of k) expect(i.front).toBe('petrol');
  });
  it('dosyadan gelen tanınmayan renk atılır, geçerli olan kalır', () => { const p = two(); p.items[0]!.front = 'petrol'; expect(parseProject(JSON.parse(JSON.stringify(p)))).toEqual(p); const q = JSON.parse(JSON.stringify(p)); q.style.frontUp = 'yok'; q.items[0].front = '<b>'; const r = parseProject(q); expect(r.style.frontUp).toBeUndefined(); expect('front' in r.items[0]!).toBe(false); });
  it('gövde ölçüsü renkten etkilenmez', () => { const p = two(), i = p.items.find((q) => q.spec.type === 'wall')!; expect(cabinetOf(p, i.spec)).toEqual(cabinetOf(sampleProject(), i.spec)); });
});
describe('elde kalan levha', () => {
  it('uygun renk ve kalınlıktaki parça önce kullanılır, bir parça iki levha türünde sayılmaz', () => {
    const p = sampleProject(); p.style.front = 'beyaz'; const own = { finish: 'beyaz', t: 18, w: 1500, h: 900, qty: 1 }, r = produce(p, undefined, undefined, [own]); expect(r.stocks.length).toBe(2);
    expect(r.stocks.flatMap((s) => s.result.sizes).filter((z) => z.own !== undefined).length).toBe(1); expect(r.stocks.flatMap((s) => s.result.unplaced)).toEqual([]);
  });
  it('başka renk ya da kalınlık kullanılmaz', () => { const r = produce(sampleProject(), undefined, undefined, [{ finish: 'ceviz', t: 18, w: 2000, h: 1000, qty: 2 }, { finish: 'beyaz', t: 16, w: 2000, h: 1000, qty: 1 }]); expect(r.stocks.flatMap((s) => s.result.sizes).every((z) => z.own === undefined)).toBe(true); expect(r.stocks.map((s) => s.result)).toEqual(produce(sampleProject()).stocks.map((s) => s.result)); });
});
