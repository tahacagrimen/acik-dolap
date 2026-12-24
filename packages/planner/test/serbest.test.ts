import { LIGHT, apply, buildCabinet, canon, moduleDef, type Vec2 } from '@acik-dolap/engine';
import { DEFAULT_AUTO, OVERHANG, angleOf, area, at, autoLayout, bounds, canStand, corner, cutCorner, drag, drawTo, emptyProject, fits, freeWall, gapsAround, hold, inside, isFree, itemBlock, itemProblems, lights, line, material, movePoint, moveWall, newItem, overlap, parseProject, planSvg, layoutPlans, problems, produce, redraw, removePoint, resize, roomForm, sampleProject, setWallLength, settle, shove, solid, splitWall, square, take, tidyShape, toWall, topPlan, turn, validShape, vertical, wallHit, wallLength, walls, worktops, type Item, type Project, type RoomForm } from '../src/index.ts';
import { describe, expect, it } from 'vitest';

const room = (pts: Vec2[]): Project => { const p = emptyProject(); p.room = { ...p.room, pts, openings: [], columns: [], utilities: [] }; p.items = []; return p; };
const put = (p: Project, type: Parameters<typeof newItem>[1], wall: number, x: number, id: string, f?: (i: Item) => void) => { const i = newItem(p, type, wall, 0, id); if (type === 'base1') i.spec = moduleDef(type).create(500); i.x = x; f?.(i); p.items.push(i); return i; };
const get = (p: Project, id: string) => p.items.find((i) => i.id === id)!;
const clash = (p: Project) => p.items.flatMap((a, k) => p.items.slice(k + 1).filter((b) => overlap(itemBlock(p, a), itemBlock(p, b))).map((b) => `${a.spec.type}/${b.spec.type}`));
const mid = (p: Project, i: Item): Vec2 => at(p.room, i.wall, i.x + i.spec.W / 2, (i.off ?? 0) + i.spec.D / 2);
const FORMS: RoomForm[] = ['rect', 'L', 'cut', 'T'];

describe('oda biçimi', () => {
  it('hazır biçimler geçerli, saat yönünde ve köşeleri doğru', () => {
    for (const f of FORMS) { const pts = roomForm(f, 5000, 4200); expect(validShape(pts), f).toBe(true); expect(area(pts)).toBeLessThan(0); const sum = pts.reduce((s, _, k) => s + corner({ pts }, k), 0); expect(sum).toBeCloseTo((pts.length - 2) * 180, 5); }
    const l = { pts: roomForm('L', 5000, 4200) }; expect(l.pts.map((_, k) => Math.round(corner(l, k)))).toEqual([90, 90, 90, 270, 90, 90]);
  });
  it('kendini kesen, çok küçük ve geri katlanan biçim reddedilir', () => {
    expect(validShape([[0, 3000], [3000, 0], [3000, 3000], [0, 0]])).toBe(false); expect(validShape([[0, 500], [500, 500], [500, 0], [0, 0]])).toBe(false); expect(validShape([[0, 3000], [3000, 3000], [1500, 3000], [1500, 0], [0, 0]])).toBe(false);
  });
  it('çizilen köşeler hangi yönde çizilirse çizilsin aynı odayı verir', () => {
    const pts: Vec2[] = [[0, 3000], [4000, 3000], [4000, 0], [0, 0]]; for (let k = 0; k < 4; k++) { const q = [...pts.slice(k), ...pts.slice(0, k)]; expect(tidyShape(q)).toEqual(pts); expect(tidyShape([...q].reverse())).toEqual(pts); }
    expect(tidyShape([[0, 3000], [2000, 3000], [4000, 3000], [4000, 0], [0, 0]])).toEqual(pts); expect(tidyShape([[0, 0], [1000, 0]])).toBeUndefined();
  });
  it('sığma denetimi girintili odada da doğru', () => {
    const r = { pts: roomForm('L', 5000, 4200) }, sq = (x: number, y: number, s = 600): Vec2[] => [[x, y], [x + s, y], [x + s, y + s], [x, y + s]];
    expect(fits(r, sq(0, 0))).toBe(true); expect(fits(r, sq(2900, 1800))).toBe(true); expect(fits(r, sq(2700, 1000))).toBe(false); expect(fits(r, sq(3000, 100))).toBe(false); expect(fits(r, sq(2300, 0))).toBe(true); expect(fits(r, sq(-10, 0))).toBe(false);
  });
  it('duvar kayınca komşular uzar, üstündekiler yerinde kalır', () => {
    const p = room(roomForm('rect', 4000, 3000)); p.room.openings.push({ id: 'k', kind: 'door', wall: 3, x: 200, w: 900, h: 2100, sill: 0 }); put(p, 'base1', 0, 1000, 'a'); const door = at(p.room, 3, 650, 0);
    const q = moveWall(p, 1, -500)!; expect(bounds(q.room)).toMatchObject({ w: 4500, d: 3000 }); expect(get(q, 'a').x).toBe(1000); const k = q.room.openings[0]!; expect(at(q.room, k.wall, k.x + k.w / 2, 0)).toEqual(door);
    const up = moveWall(p, 0, -400)!; expect(bounds(up.room).d).toBe(3400); expect(get(up, 'a').wall).toBe(0); expect(moveWall(p, 0, 5000)).toBeUndefined(); expect(moveWall(p, 0, 0)).toBe(p);
  });
  it('köşeye dayalı dolap duvarla birlikte gider, sığmayan sıra itilir', () => {
    const p = room(roomForm('rect', 4000, 3000)); put(p, 'base1', 0, 3500, 'a'); put(p, 'base1', 0, 3000, 'b'); expect(get(p, 'a').spec.W).toBe(500);
    const far = moveWall(p, 1, -500)!; expect([get(far, 'b').x, get(far, 'a').x]).toEqual([3500, 4000]); const near = moveWall(p, 1, 700)!; expect([get(near, 'b').x, get(near, 'a').x]).toEqual([2300, 2800]); expect(clash(near)).toEqual([]);
  });
  it('bölünen duvarın bir parçası kayınca basamak oluşur, geri gelince kaybolur', () => {
    const p = room(roomForm('rect', 4000, 3000)), s = splitWall(p, 0, 2500)!; expect(s.room.pts).toHaveLength(5); expect(problems(s)).toEqual([]);
    const j = moveWall(s, 1, 600)!; expect(j.room.pts).toHaveLength(6); expect(area(j.room.pts)).toBeCloseTo(-(4000 * 3000 - 1500 * 600), 0); const back = walls(j.room).find((w) => Math.abs(line(j.room, w).o[1] - 2400) < 1 && Math.abs(line(j.room, w).u[1]) < 0.01)!; const f = moveWall(j, back, -600)!; expect(area(f.room.pts)).toBeCloseTo(-12e6, 0); expect(f.room.pts).toHaveLength(4);
  });
  it('köşe taşınır, pahlanır, silinir; duvar boyu elle girilir', () => {
    const p = room(roomForm('rect', 4000, 3000)); expect(movePoint(p, 1, [4300, 3200])!.room.pts[1]).toEqual([4300, 3200]); expect(movePoint(p, 1, [-500, -500])).toBeUndefined();
    const c = cutCorner(p, 1, 700)!; expect(c.room.pts).toHaveLength(5); expect(Math.round(corner(c.room, 1))).toBe(135); expect(removePoint(c, 1)!.room.pts).toHaveLength(4);
    const l = setWallLength(p, 0, 4650)!; expect(wallLength(l.room, 0)).toBeCloseTo(4650, 1); expect(wallLength(l.room, 2)).toBeCloseTo(4650, 1); const s = setWallLength(c, 1, 1200)!; expect(wallLength(s.room, 1)).toBeCloseTo(1200, 0);
  });
  it('duvar dışarı çekilince üst dolap altındaki sırayla birlikte kalır, kimse çakışmaz', { timeout: 20_000 }, () => {
    const plans = [sampleProject(), ...(['rect', 'L', 'cut', 'T'] as const).flatMap((f) => (['I', 'L', 'U'] as const).map((shape) => { const e = emptyProject(); return autoLayout({ ...e, room: { ...e.room, pts: roomForm(f, 4600, 3900) } }, { ...DEFAULT_AUTO, shape }); }))];
    let tried = 0; for (const p of plans) for (const w of walls(p.room)) for (const d of [-320, -40, -1200]) { const q = moveWall(p, w, d); if (!q) continue; expect(q.items).toHaveLength(p.items.length); /* üstünde sıra olan duvar kısaldıysa sığmayabilir; o zaman kırmızı uyarı doğrudur */ if (walls(p.room).some((k) => p.items.some((i) => i.wall === k) && wallLength(q.room, k) < wallLength(p.room, k) - 1)) continue; tried++; expect(clash(q), `${p.room.pts.length} köşe, duvar ${w}, ${d}`).toEqual([]); }
    expect(tried).toBeGreaterThan(150);
  });
  it('rastgele düzenlemelerde oda hep geçerli, hiçbir şey kaybolmaz', () => {
    let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; let p = sampleProject(); const n = p.items.length; let done = 0;
    for (let k = 0; k < 160; k++) { const w = Math.floor(r() * p.room.pts.length), d = (r() - 0.5) * 900, q = [() => moveWall(p, w, d), () => movePoint(p, w, [p.room.pts[w]![0] + d, p.room.pts[w]![1] + (r() - 0.5) * 700]), () => (p.room.pts.length < 9 ? splitWall(p, w, wallLength(p.room, w) * (0.3 + r() * 0.4)) : removePoint(p, w)), () => cutCorner(p, w, 300)][Math.floor(r() * (p.room.pts.length < 12 ? 4 : 3))]!(); if (!q) continue; p = q; done++; expect(validShape(p.room.pts)).toBe(true); expect(p.items).toHaveLength(n); for (const o of p.room.openings) { expect(o.wall).toBeLessThan(p.room.pts.length); expect(o.x).toBeGreaterThanOrEqual(0); expect(o.x + o.w).toBeLessThanOrEqual(wallLength(p.room, o.wall) + 0.2); } expect(() => parseProject(JSON.parse(JSON.stringify(p)))).not.toThrow(); }
    expect(done).toBeGreaterThan(60); expect(planSvg(topPlan(p))).not.toContain('NaN');
  });
  it('yeniden çizilen odada yeri korunabilenler kalır', () => {
    const p = sampleProject(), same = redraw(p, p.room.pts); expect(same.lost).toBe(0); expect(same.p.items).toHaveLength(p.items.length); const small = redraw(p, roomForm('rect', 2000, 1800)); expect(small.lost + small.p.items.length).toBe(p.items.length); expect(clash(small.p)).toEqual([]);
    // başka yere ve daha büyük çizilen oda eski köşeye oturur, dolaplar kalır
    const big = redraw(p, roomForm('rect', 5200, 4600).map(([x, y]) => [x - 730, y + 1240])); expect(big.lost).toBe(0); expect(clash(big.p)).toEqual([]); expect(big.p.room.openings.length).toBeGreaterThan(0);
  });
});

describe('otomatik yerleşim her biçimde', () => {
  it.each(FORMS)('%s: çakışma ve taşma yok, dosyalar üretilir', (f) => {
    for (const [w, d] of [[4200, 3600], [5600, 4400], [3400, 5200]] as const) for (const shape of ['I', 'L', 'U'] as const) {
      const p = autoLayout(room(roomForm(f, w, d)), { ...DEFAULT_AUTO, shape, light: true }); expect(p.items.length, `${f} ${w} ${shape}`).toBeGreaterThan(3); expect(problems(p).filter((q) => q.level === 'error')).toEqual([]); expect(clash(p)).toEqual([]);
      const { views, tops } = layoutPlans(p); for (const v of [...views, ...tops]) expect(planSvg(v)).not.toMatch(/NaN|undefined/);
    }
  });
});

describe('açılı köşede tezgâh ve baza', () => {
  it.each([[135, -900], [120, -500], [225, 900]])('%i derece: iki tezgâh ortak kenarda buluşur, üst üste binmez', (_, dy) => {
    const pts: Vec2[] = dy < 0 ? [[0, 4000], [2500, 4000], [2500 + Math.abs(dy) * 1.6, 4000 + dy * 1.6], [4600, 0], [0, 0]] : [[0, 3000], [2500, 3000], [3940, 4440], [6500, 1500], [6500, 0], [0, 0]]; const p = room(pts); expect(validShape(pts)).toBe(true);
    const deg = corner(p.room, 1), need = deg < 180 ? 580 / Math.tan((deg * Math.PI) / 360) : 0; put(p, 'base2', 0, wallLength(p.room, 0) - 800 - Math.ceil(need) - 50, 'a'); put(p, 'base2', 1, Math.ceil(need) + 50, 'b'); expect(problems(p).filter((q) => q.level === 'error')).toEqual([]);
    const [a, b] = worktops(p), q = (t: NonNullable<typeof a>) => [at(p.room, t.wall, t.x0, t.y0), at(p.room, t.wall, t.x1, t.y0), at(p.room, t.wall, t.f1, t.y1), at(p.room, t.wall, t.f0, t.y1)] as Vec2[]; expect(a!.joint.right && b!.joint.left).toBe(true); const A = q(a!), B = q(b!);
    for (const [m, n] of [[A[1]!, B[0]!], [A[2]!, B[3]!]] as const) expect(Math.hypot(m[0] - n[0], m[1] - n[1])).toBeLessThan(0.5); expect(overlap(solid(A, 0, 1000), solid(B, 0, 1000))).toBe(false); expect(a!.y1).toBe(get(p, 'a').spec.D + OVERHANG);
  });
});

describe('eski dosyalar', () => {
  it('0.2 projesi aynı yerlerle açılır, ada yerinde kalır', () => {
    const p = emptyProject(), spec = moduleDef('base1').create(), old = { ...p, v: 1, room: { w: 4000, d: 3000, h: 2600, openings: [], columns: [], utilities: [] }, items: [{ id: 'a', wall: 1, x: 500, z: 100, spec }, { id: 'b', wall: 2, x: 1500, z: 100, off: 1200, spec }] }, q = parseProject(old);
    expect(q.v).toBe(2); expect(q.room.pts).toEqual([[0, 3000], [4000, 3000], [4000, 0], [0, 0]]); expect(get(q, 'a')).toMatchObject({ wall: 1, x: 500 }); const b = get(q, 'b'); expect(isFree(b.wall)).toBe(true);
    // ön duvardan 1200 önde, o duvara bakanın solundan 1500
    const c = at(q.room, b.wall, b.x, b.off!); expect(c[0]).toBeCloseTo(4000 - 1500, 5); expect(c[1]).toBeCloseTo(1200, 5); expect(problems(q).filter((k) => k.level === 'error')).toEqual([]);
  });
});

describe('sürükleme', () => {
  const row = () => { const p = room(roomForm('rect', 5000, 4000)); put(p, 'base1', 0, 0, 'a'); put(p, 'base1', 0, 500, 'b'); put(p, 'base1', 0, 1000, 'c'); return p; };
  it('tutup aynı yere bırakınca hiçbir şey değişmez', () => {
    const p = sampleProject(); for (const i of p.items) { const c = mid(p, i), h = hold(p, i.id, vertical(c), true)!, s = drag(h, vertical(c))!; expect(s.bad, i.spec.type).toBeUndefined(); const n = get(s.p, i.id); expect(n.wall).toBe(i.wall); expect(Math.abs(n.x - i.x), i.spec.type).toBeLessThan(1); }
  });
  it('dolu sıranın arasına bırakınca yer açılır', () => {
    const p = row(), i: Item = { ...newItem(p, 'base1', 0, 3000, 'y'), spec: moduleDef('base1').create(500) }, s = settle(p, i, 480); expect(s.bad).toBeUndefined(); const x = ['a', 'y', 'b', 'c'].map((k) => get(s.p, k).x); expect(x).toEqual([0, 500, 1000, 1500]); expect(clash(s.p)).toEqual([]); expect(p.items.map((k) => k.x)).toEqual([0, 500, 1000]);
  });
  it('sırada yer değiştirir', () => { const p = row(), s = settle(p, get(p, 'a'), 650); expect(s.bad).toBeUndefined(); expect(clash(s.p)).toEqual([]); expect(get(s.p, 'b').x).toBeLessThan(get(s.p, 'a').x); });
  it('duvar doluysa yer açmaz, nedenini söyler', () => { const p = room(roomForm('rect', 1500, 4000)); for (const [k, id] of ['a', 'b', 'c'].entries()) put(p, 'base1', 0, k * 500, id); const s = settle(p, newItem(p, 'base1', 2, 700, 'y'), 500), t = settle(p, { ...get(s.p, 'y'), wall: 0 }, 500); expect(t.bad).toBeTruthy(); });
  it('itme kapıyı ve köşedeki dolabı geçmez', () => {
    const p = row(); p.room = { ...p.room, openings: [{ id: 'k', kind: 'door', wall: 0, x: 1600, w: 900, h: 2100, sill: 0 }] }; expect(shove(p, { ...newItem(p, 'base1', 0, 3500, 'y'), x: 480 })).toBeUndefined();
    const q = row(); put(q, 'base1', 3, wallLength(q.room, 3) - 500, 'k'); expect(itemProblems(q, get(q, 'a'))).not.toEqual([]);
  });
  it('duvardan çekilen alt dolap ada olur, arkası kaplanır; geri itilince duvara yapışır', () => {
    const p = row(), h = hold(p, 'b', vertical(mid(p, get(p, 'b'))), true)!, s = drag(h, vertical([2500, 1800]))!, b = get(s.p, 'b'); expect(s.bad).toBeUndefined(); expect(b.off).toBeDefined(); expect(b.spec.covers?.back).toBe(true); const c = mid(s.p, b); expect(Math.hypot(c[0] - 2500, c[1] - 1800)).toBeLessThan(80);
    const h2 = hold(s.p, 'b', vertical(c), true)!, t = drag(h2, vertical([3000, 3650]))!, w = get(t.p, 'b'); expect(w.off).toBeUndefined(); expect(w.wall).toBe(0); expect(w.spec.covers?.back).toBeFalsy(); expect(w.spec.D).toBe(get(p, 'b').spec.D); expect(t.bad).toBeUndefined();
  });
  it('yan duvara bastırınca o duvara döner; üst dolap hep duvarda kalır', () => {
    const p = row(), h = hold(p, 'c', vertical(mid(p, get(p, 'c'))), true)!, s = drag(h, vertical([4950, 1500]))!; expect(get(s.p, 'c').wall).toBe(1); expect(s.bad).toBeUndefined();
    const u = take(p, { item: 'wall' }, true), t = drag(u, vertical([4800, 2000]))!; expect(t.p.items.at(-1)).toMatchObject({ wall: 1 }); expect(t.p.items.at(-1)!.off).toBeUndefined();
  });
  it('3D ışınla: arka duvara nişan alınca üst dolap işaret edilen yüksekliğe gider, yaklaşınca standart yüksekliğe oturur', () => {
    const p = room(roomForm('rect', 5000, 4000)), eye: [number, number, number] = [2500, -3000, 1700], to = (x: number, y: number, z: number) => ({ O: eye, V: [x - eye[0], y - eye[1], z - eye[2]] as [number, number, number] }); expect(wallHit(p.room, to(1200, 4000, 1800))).toMatchObject({ wall: 0 });
    const h = take(p, { item: 'wall' }, false), H = (h.ref.v as Item).spec.H, s = drag(h, to(1200, 4000, 1400 + H / 2 + 90))!; expect(s.p.items[0]).toMatchObject({ wall: 0, z: 1400 }); const far = drag(h, to(1200, 4000, 2230))!; expect(far.p.items[0]!.z).toBeGreaterThan(1600); expect(far.p.items[0]!.z + H).toBeLessThanOrEqual(2600);
    const b = take(p, { item: 'base1' }, false), g = drag(b, to(1200, 4000, 900))!; expect(g.p.items[0]).toMatchObject({ wall: 0 }); expect(g.p.items[0]!.off).toBeUndefined(); const isle = drag(b, to(2500, 1500, 460))!; expect(isle.p.items[0]!.off).toBeDefined();
  });
  it('davlumbaz ocağı izler', () => {
    const p = room(roomForm('rect', 5000, 4000)); put(p, 'base2', 0, 1000, 'o', (i) => { i.spec.hob = true; }); const k = get(p, 'o'); put(p, 'hood', 0, k.x + (k.spec.W - 600) / 2, 'h'); const s = drag(hold(p, 'o', vertical(mid(p, k)), true)!, vertical([mid(p, k)[0] + 900, mid(p, k)[1]]))!, m = (id: string) => { const i = get(s.p, id); return i.x + i.spec.W / 2; }; expect(m('o')).toBeGreaterThan(mid(p, k)[0] + 800); expect(m('h')).toBeCloseTo(m('o'), 1);
  });
  it('kapı, pencere, kolon ve priz sürüklenir; kapılar üst üste binmez', () => {
    const p = room(roomForm('rect', 5000, 4000)), d = drag(take(p, { door: 'swing' }, true), vertical([1000, 3900]))!; expect(d.p.room.openings[0]).toMatchObject({ wall: 0, x: 550 }); const e = drag(take(d.p, { door: 'swing' }, true), vertical([1100, 3900]))!, [a, b] = e.p.room.openings; expect(e.bad).toBeUndefined(); expect(a!.x + a!.w <= b!.x || b!.x + b!.w <= a!.x).toBe(true);
    const w = drag(take(p, { window: 1200 }, true), vertical([4900, 2010]))!; expect(w.p.room.openings[0]).toMatchObject({ wall: 1, x: 1400, sill: 1000 }); const c = drag(take(p, { column: true }, true), vertical([4840, 3870]))!; expect(c.p.room.columns[0]).toMatchObject({ x: 4700, y: 3700 }); const u = drag(take(p, { utility: 'power' }, true), vertical([20, 1000]))!; expect(u.p.room.utilities[0]).toMatchObject({ wall: 3, z: 1100 });
  });
  it('duvar ve köşe tutulup çekilir', () => {
    const p = room(roomForm('rect', 5000, 4000)), w = drag(hold(p, 'w:1', vertical([5000, 2000]), true)!, vertical([5503, 1000]))!; expect(bounds(w.p.room).w).toBe(5500); const c = drag(hold(p, 'c:1', vertical([5000, 4000]), true)!, vertical([5400, 4030]))!; expect(c.p.room.pts[1]).toEqual([5400, 4000]);
  });
  it('çizimde köşe 90 dereceye, ilk köşenin hizasına ve yazılan ölçüye oturur', () => {
    const a: Vec2[] = [[0, 0]]; expect(drawTo(a, [3012, 140])).toEqual([3010, 0]); expect(drawTo(a, [3012, 140], { len: 3245 })).toEqual([3245, 0]); expect(drawTo(a, [1000, 1030])).toEqual([expect.closeTo(1015, -1), expect.closeTo(1015, -1)]); expect(drawTo(a, [3012, 1140])).toEqual([3010, 1140]);
    const b: Vec2[] = [[0, 0], [3000, 0], [3000, -2400]]; expect(drawTo(b, [40, -2380])).toEqual([0, -2400]);
  });
  it('döndürme tutamağı 15 derecede bir durur', () => {
    const p = room(roomForm('rect', 5000, 4000)); const i: Item = { ...newItem(p, 'base1', 0, 0, 'a'), wall: freeWall(0), x: 2200, off: -2300 }; p.items = [i]; const c = mid(p, i), s = drag(hold(p, 'a', vertical([c[0], c[1] + 600]), true, undefined, 'turn')!, vertical([c[0] - 600, c[1] + 20]))!; expect(angleOf(s.p.room, get(s.p, 'a').wall)).toBeCloseTo(90, 5); expect(s.bad).toBeUndefined();
  });
  it('kenardan genişletince standart ölçüye oturur ve komşuyu iter, duvarda durur', () => {
    const p = row(), i = get(p, 'a'), q = resize(p, i, 612, 'left'); expect(get(q, 'a').spec.W).toBe(600); expect(['a', 'b', 'c'].map((k) => get(q, k).x)).toEqual([0, 600, 1100]); const s = room(roomForm('rect', 1700, 4000)); for (const [k, id] of ['a', 'b', 'c'].entries()) put(s, 'base1', 0, k * 500, id); const t = resize(s, get(s, 'a'), 900, 'left'); expect(clash(t)).toEqual([]); expect(get(t, 'c').x + 500).toBeLessThanOrEqual(1700); expect(get(t, 'a').spec.W).toBeLessThanOrEqual(700); expect(get(t, 'a').spec.W).toBeGreaterThanOrEqual(600);
  });
  it('ada her açıya döner, ortası yerinde kalır, ölçü boşluklarla tutarlı', () => {
    const p = room(roomForm('rect', 5000, 4000)); let i: Item = { ...newItem(p, 'base1', 0, 0, 'a'), wall: freeWall(0), x: 2200, off: -2300 }; const c0 = mid(p, i); for (const d of [90, 45, 15, 200]) { i = turn(p.room, i, d); const c = mid(p, i); expect(Math.hypot(c[0] - c0[0], c[1] - c0[1])).toBeLessThan(0.2); expect(itemProblems(p, i)).toEqual([]); } expect(Math.round(angleOf(p.room, i.wall) + 360) % 360).toBe(350);
    const n: Item = { ...i, wall: freeWall(0), x: 2200, off: -2300 }; p.items = [n]; const g = gapsAround(p, n); expect(g.left).toBeCloseTo(2200, 5); expect(g.right).toBeCloseTo(5000 - 2200 - n.spec.W, 5); expect(g.back).toBeCloseTo(4000 - 2300, 5); expect(g.front).toBeCloseTo(2300 - n.spec.D, 5);
  });
  it('rastgele 1500 sürüklemede başarılı sayılan her adım çakışmasızdır', () => {
    let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; let ok = 0, no = 0;
    for (const f of FORMS) { let p = autoLayout(room(roomForm(f, 5200, 4400)), { ...DEFAULT_AUTO, shape: 'L', light: true }); const b = bounds(p.room);
      for (let k = 0; k < 375; k++) { const i = p.items[Math.floor(r() * p.items.length)]!, c = mid(p, i), h = r() < 0.15 ? take(p, { item: (['base1', 'wall', 'pantry', 'sink', 'corner'] as const)[Math.floor(r() * 5)]! }, true) : hold(p, i.id, vertical(c), true)!, P: Vec2 = [b.x0 + r() * b.w, b.y0 + r() * b.d], q = drag(h, vertical(P), r() < 0.1); if (!q || q.bad) { no++; continue; } ok++; const moved = q.p.items.filter((v) => JSON.stringify(v) !== JSON.stringify(p.items.find((o) => o.id === v.id))); for (const v of moved) { expect(itemProblems(q.p, v), `${f} ${k} ${v.spec.type}`).toEqual([]); if (v.off !== undefined) expect(canStand(v)).toBe(true); expect(v.off !== undefined).toBe(isFree(v.wall)); } if (q.p.items.length < 26) p = q.p; } }
    expect(ok).toBeGreaterThan(600); expect(no).toBeGreaterThan(5);
  }, 30_000);
});

describe('LED çıtası', () => {
  it('üst dolabın alt paneline delikler içeriden açılır, dışarı bakan yüzde delik yok', () => {
    for (const type of ['wall', 'wallShort', 'wallOpen', 'wallCorner'] as const) { const spec = moduleDef(type).create(); spec.light = true; const c = buildCabinet(spec, material(emptyProject())), i = c.instances.find((k) => k.id === 'alt')!, part = c.parts.find((k) => k.key === i.part)!, holes = part.ops.filter((o) => o.name === 'Çıta köşebendi deliği'); expect(holes.length).toBeGreaterThanOrEqual(2); expect(i.m[10]).toBeGreaterThan(0.99); /* işlenen yüz yukarı, dolabın içine bakar */ expect(c.notices.filter((n) => n.level === 'error')).toEqual([]); }
  });
  it('çıta gövdenin ön hizasında, köşebent delikleri alt paneldekilerle karşılıklı', () => {
    const p = room(roomForm('rect', 5000, 4000)); for (const [k, id] of ['a', 'b', 'c'].entries()) put(p, 'wall', 0, 1000 + k * 800, id, (i) => { i.spec = moduleDef('wall').create(800); i.spec.light = true; });
    const [q, ...more] = lights(p); expect(more).toEqual([]); expect([q!.x0, q!.x1]).toEqual([1000, 3400]); expect(q!.y).toBe(get(p, 'a').spec.D); expect(q!.z).toBe(1400); expect(q!.part.size).toEqual([2400, p.style.light, p.style.tFront]);
    const pilots = q!.part.ops.flatMap((o) => (o.kind === 'hole' ? [q!.x1 - o.at[0]] : [])).sort((a, b) => a - b), holes = p.items.flatMap((i) => { const c = buildCabinet(i.spec, material(p)), alt = c.instances.find((k) => k.id === 'alt')!; return c.parts.find((k) => k.key === alt.part)!.ops.flatMap((o) => (o.kind === 'hole' && o.name === 'Çıta köşebendi deliği' ? [i.x + apply(alt.m, [o.at[0], o.at[1], 0])[0]] : [])); }).sort((a, b) => a - b);
    expect(pilots).toHaveLength(holes.length); pilots.forEach((x, k) => expect(x).toBeCloseTo(holes[k]!, 1)); for (const o of q!.part.ops) if (o.kind === 'hole') { expect(o.depth).toBeLessThan(p.style.tFront - 5); expect(o.at[1]).toBeCloseTo(p.style.light - LIGHT.leg + 9, 5); }
  });
  it('uzun sırada dolap sınırından bölünür, listeye ve satın almaya girer', () => {
    const p = room(roomForm('rect', 6000, 4000)); for (let k = 0; k < 6; k++) put(p, 'wall', 0, 200 + k * 900, `a${k}`, (i) => { i.spec = moduleDef('wall').create(900); i.spec.light = true; }); const q = lights(p); expect(q).toHaveLength(2); for (const l of q) { expect(l.x1 - l.x0).toBeLessThanOrEqual(LIGHT.maxLength); expect((l.x0 - 200) % 900).toBe(0); }
    const r = produce(p); expect(r.hardware.find((h) => h.key === 'led-serit')?.qty).toBeCloseTo(5.4, 1); expect(r.hardware.find((h) => h.key === 'kosebent-cita')!.qty).toBeGreaterThanOrEqual(12); expect(JSON.stringify(r)).toContain('LED çıtası'); void canon;
  });
  it('ışık kapalıysa iz bırakmaz', () => { const p = room(roomForm('rect', 5000, 4000)); put(p, 'wall', 0, 1000, 'a'); expect(lights(p)).toEqual([]); expect(produce(p).hardware.some((h) => h.key.includes('led') || h.key.includes('cita'))).toBe(false); });
});
void inside; void square; void toWall;
