import { describe, expect, it } from 'vitest';
import { PASS } from '@acik-dolap/engine';
import { bays, cabinetIn, columnIn, doorOf, emptyProject, itemProblems, newItem, openingOf, paintedColors, parseProject, passesOf, problems, produce, sampleProject, specOf, splashes, worktops, yieldTo, type Column, type Item, type Project } from '../src/index.ts';

const room = (...items: Item[]): Project => { const p = emptyProject(); p.items.push(...items); return p; }, one = (type: Parameters<typeof newItem>[1] = 'base1', x = 600) => { const p = emptyProject(); const i = newItem(p, type, 0, x, 'a'); i.x = x; if (i.spec.mount === 'base') i.spec.W = type === 'dishwasher' ? 600 : Math.max(600, i.spec.W); p.items.push(i); return p; };
// 0 numaralı duvar odanın üst kenarı: y = 3000
const post = (x: number, w: number, d: number, o: Partial<Column> = {}): Column => ({ id: 'k', x, y: 3000 - d, w, d, ...o });

describe('tesisat', () => {
  it('dolabın arkasındaki nokta arkalıkta açılır; dolap kayınca açıklık yerinde kalır', () => {
    const p = one(); p.room.utilities.push({ id: 'u', kind: 'power', wall: 0, x: 850, z: 400 }); const at = (q: Project) => { const i = q.items[0]!, c = cabinetIn(q, i), w = c.windows[0]!; return i.x + w.x + w.w / 2 + 15; };
    expect(passesOf(p.room, p.items[0]!)).toEqual([{ kind: 'power', x: 250, z: 300, w: 110, h: 110 }]); expect(at(p)).toBeCloseTo(850, 0); p.items[0]!.x = 500; expect(at(p)).toBeCloseTo(850, 0);
    p.items[0]!.x = 900; expect(cabinetIn(p, p.items[0]!).windows).toEqual([]);
  });
  it('ölçü değişir, istenmezse yer açılmaz, komşu duvardaki nokta sayılmaz', () => {
    const p = one(), u = { id: 'u', kind: 'drain' as const, wall: 0, x: 900, z: 400, w: 200, h: 160 }; p.room.utilities.push(u); expect(openingOf(u)).toEqual([200, 160]); expect(cabinetIn(p, p.items[0]!).windows[0]).toMatchObject({ w: 200, h: 160, kinds: ['drain'] });
    p.room.utilities[0] = { ...u, cut: false }; expect(specOf(p, p.items[0]!).pass).toBeUndefined(); p.room.utilities[0] = { ...u, wall: 1 }; expect(specOf(p, p.items[0]!).pass).toBeUndefined();
  });
  it('yan panele denk gelen ya da köşedeki dolabın yanında kalan tesisat tasarım ekranında bildirilir', () => {
    const p = one(); p.room.utilities.push({ id: 'u', kind: 'water', wall: 0, x: 620, z: 400 }); expect(problems(p).find((q) => /Su dolabın yan paneline/.test(q.text))).toMatchObject({ from: 'layout', level: 'warn' });
    const q = one('base1', 0); q.room.utilities.push({ id: 'u', kind: 'power', wall: 3, x: 2800, z: 400 }); expect(problems(q).some((k) => /yan panelinin arkasında/.test(k.text))).toBe(true);
  });
  it('fırının arkasındaki priz uyarır', () => { const p = one('oven'); p.room.utilities.push({ id: 'u', kind: 'power', wall: 0, x: 850, z: 420 }); expect(problems(p).some((k) => /fırının arkasında/.test(k.text))).toBe(true); });
  it('çekmecenin arkasından geçen tesisat rayı kısaltır', () => { const p = one('drawer'), rail = () => cabinetIn(p, p.items[0]!).hardware.find((h) => h.key.startsWith('ray'))!.name; const a = rail(); p.room.utilities.push({ id: 'u', kind: 'gas', wall: 0, x: 900, z: 450 }); expect(rail()).not.toBe(a); expect(PASS.gas.out).toBeGreaterThan(100); });
});
describe('kolon ve boru', () => {
  it('alt dolap kolonun önünde kısalır, ön yüz ve tezgâh yerinde kalır', () => {
    const p = one(); p.room.columns.push(post(700, 200, 150)); const i = p.items[0]!; expect(itemProblems(p, i)).toEqual([]); expect(specOf(p, i)).toMatchObject({ D: i.spec.D, setback: 160 }); const c = cabinetIn(p, i), side = c.parts.find((q) => q.role === 'side')!; expect(side.size[0]).toBeCloseTo(i.spec.D - 160, 5);
    const t = worktops(p)[0]!; expect(t.y1 - t.y0).toBeCloseTo(600, 0); expect(t.columns).toHaveLength(1); expect(t.columns[0]!.x1 - t.columns[0]!.x0).toBeCloseTo(200, 5); expect(t.columns[0]!.y1).toBeCloseTo(150, 5);
  });
  it('kolon dolabın yolunu kesmez, sığmayacak kadar derinse keser', () => { const p = one(), i = p.items[0]!; p.room.columns.push(post(1500, 300, 150)); expect(bays(p, i)).toHaveLength(1); p.room.columns = [post(1500, 300, 400)]; expect(bays(p, i)).toHaveLength(2); });
  it('derin kolon, çekmece, evye ve fırın için neden sığmadığı yazar', () => {
    for (const [type, d, text] of [['base1', 400, /gövde için en az 260/], ['drawer', 290, /çekmece rayı için en az 290/], ['sink', 110, /evye ya da ocak için en az 500/], ['oven', 50, /ankastre cihaz için en az 555/]] as const) { const p = one(type); p.room.columns.push(post(700, 200, d)); expect(itemProblems(p, p.items[0]!).join(), type).toMatch(text); expect(specOf(p, p.items[0]!).setback).toBeUndefined(); }
  });
  it('üst dolap yalnız geniş kolonun ortasına asılır, vidası kolona girer', () => {
    const p = one('wall'), i = p.items[0]!, mid = i.x + i.spec.W / 2; p.room.columns.push(post(mid - 150, 300, 100)); expect(itemProblems(p, i)).toEqual([]); const c = cabinetIn(p, i), back = c.parts.find((q) => q.role === 'back')!, xs = back.ops.flatMap((o) => (o.kind === 'hole' && o.name === 'Duvar deliği' ? [i.x + 15 + o.at[0]] : [])); expect(xs).toHaveLength(4); for (const x of xs) { expect(x).toBeGreaterThanOrEqual(mid - 110); expect(x).toBeLessThanOrEqual(mid + 110); }
    p.room.columns = [post(i.x, 300, 100)]; if (i.spec.W > 400) expect(itemProblems(p, i).length + (yieldTo(p.room, i).hang ? 1 : 0)).toBeGreaterThan(0); p.room.columns = [post(mid - 55, 110, 110, { round: true })]; expect(itemProblems(p, i).join()).toMatch(/Boruyla çakışıyor.*dolgu parçasıyla/);
  });
  it('kolon dolaba değmiyorsa hiçbir şey değişmez; ada ve cihaz kolona uymaz', () => { const p = one(); p.room.columns.push(post(1300, 200, 150)); expect(columnIn(p.room, p.items[0]!, p.room.columns[0]!)).toBeUndefined(); expect(specOf(p, p.items[0]!).setback).toBeUndefined(); const q = one('dishwasher'); q.room.columns.push(post(700, 200, 150)); expect(itemProblems(q, q.items[0]!).length).toBeGreaterThan(0); });
  it('tezgâh arası kolonun arkasına yazılmaz', () => { const p = one(); p.items.push({ ...structuredClone(p.items[0]!), id: 'b', x: 1200 }); p.style.splash = 'fayans'; const before = splashes(p).filter((s) => s.wall === 0); p.room.columns.push(post(1000, 200, 100)); const after = splashes(p).filter((s) => s.wall === 0), sum = (l: typeof after) => l.reduce((a, s) => a + (s.x1 - s.x0), 0); expect(sum(before) - sum(after)).toBeCloseTo(200, 0); for (const s of after) expect(s.x1 <= 1000.5 || s.x0 >= 1199.5).toBe(true); });
});
describe('kapak modeli', () => {
  it('genel model her dolaba, dolabın kendi modeli yalnız ona uygulanır; ahşap desende düz kalır', () => {
    const p = room(); p.items.push(newItem(p, 'base1', 0, 0, 'a'), newItem(p, 'base1', 0, 600, 'b')); p.style.door = 'line'; p.items[1]!.spec.door = 'flat'; expect(p.items.map((i) => doorOf(p.style, i))).toEqual(['line', 'flat']); p.style.front = 'mese'; expect(doorOf(p.style, p.items[0]!)).toBe('flat'); expect(paintedColors(p).size).toBe(0); p.items[0]!.spec.door = 'glass'; expect(doorOf(p.style, p.items[0]!)).toBe('glass');
  });
  it('aynı renkte bir kapak desenliyse o rengin bütün parçaları ham levhadan kesilip boyanır', () => {
    const p = room(); p.style.front = 'antrasit'; p.items.push(newItem(p, 'base1', 0, 0, 'a'), newItem(p, 'base1', 0, 600, 'b'), newItem(p, 'base1', 0, 1200, 'c')); p.items[0]!.spec.door = 'shaker'; p.items[2]!.front = 'mese'; const r = produce(p); expect([...paintedColors(p)]).toEqual(['antrasit']); expect(r.stocks.map((s) => s.key).sort()).toEqual(['govde-18', 'ham-18', 'on-18-mese']);
    for (const s of r.shapes) if (s.stock === 'ham-18') expect(Object.values(s.part.banding).some(Boolean)).toBe(false); expect(r.paint).toHaveLength(1); expect(r.paint[0]!.finish).toBe('antrasit'); const plain = structuredClone(p); delete plain.items[0]!.spec.door; expect(produce(plain).paint).toEqual([]);
  });
  it('iki ayrı renk boyanırken levha ortaktır, parçalar renk renk ayrılır', () => { const p = room(); p.style.door = 'line'; p.items.push(newItem(p, 'base1', 0, 0, 'a'), newItem(p, 'base1', 0, 600, 'b')); p.items[1]!.front = 'antrasit'; const r = produce(p), d = r.shapes.filter((s) => s.part.role === 'door'); expect(d).toHaveLength(2); expect(new Set(d.map((s) => s.finish)).size).toBe(2); expect(r.stocks.filter((s) => s.key.startsWith('ham-'))).toHaveLength(1); });
});
it('yeni alanlar kaydedilip açılır; bozuk olanlar projeyi bozmaz', () => {
  const p = sampleProject(); p.style.door = 'lambri'; p.items[0]!.spec.door = 'glass'; p.room.columns.push(post(100, 110, 110, { round: true })); Object.assign(p.room.utilities[0]!, { w: 300, h: 140 }); p.room.utilities[1]!.cut = false; expect(parseProject(JSON.parse(JSON.stringify(p)))).toEqual(p);
  const q = JSON.parse(JSON.stringify(p)); q.style.door = 'constructor'; q.items[0].spec.door = 'yok'; q.items[0].spec.pass = [{ kind: 'x' }, null]; q.items[0].spec.setback = -5; q.items[0].spec.hang = 'a'; q.room.utilities[0].w = 9999; const s = parseProject(q); expect(s.style.door).toBeUndefined(); for (const k of ['door', 'pass', 'setback', 'hang'] as const) expect(s.items[0]!.spec[k]).toBeUndefined(); expect(s.room.utilities[0]!.w).toBeUndefined();
});
