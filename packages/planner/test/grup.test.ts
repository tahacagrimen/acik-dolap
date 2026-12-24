import type { Vec2 } from '@acik-dolap/engine';
import { layoutPlans, DEFAULT_AUTO, at, autoLayout, copyTeam, drag, emptyProject, evenWidths, freeWall, hold, holdTeam, itemBlock, itemProblems, moveTeam, newItem, overlap, problems, roomForm, rowOf, sampleProject, spanOf, team, toWall, turnTeam, vertical, worktops, type Item, type Project, type RoomForm } from '@acik-dolap/planner';
import { describe, expect, it } from 'vitest';

const room = (pts: Vec2[]): Project => { const p = emptyProject(); p.room = { ...p.room, pts, openings: [], columns: [], utilities: [] }; p.items = []; return p; };
const put = (p: Project, type: Parameters<typeof newItem>[1], wall: number, x: number, W: number, id: string, off?: number) => { const i = newItem(p, type, 0, 0, id); i.wall = wall; i.x = x; i.spec.W = W; if (off !== undefined) i.off = off; p.items.push(i); return i; };
const get = (p: Project, id: string) => p.items.find((i) => i.id === id)!, xs = (p: Project, ...ids: string[]) => ids.map((k) => get(p, k).x);
const clash = (p: Project) => p.items.flatMap((a, k) => p.items.slice(k + 1).filter((b) => overlap(itemBlock(p, a), itemBlock(p, b))).map((b) => `${a.id}/${b.id}`));
const mid = (p: Project, i: Item): Vec2 => at(p.room, i.wall, i.x + i.spec.W / 2, (i.off ?? 0) + i.spec.D / 2);
/** Planda tutup götürür */
const pull = (p: Project, ids: string[], key: string, to: Vec2, reach = 60) => { const i = get(p, key), h = holdTeam(p, ids, key, vertical(mid(p, i)), true)!; return drag(h, vertical(to), false, reach)!; };

describe('birlikte seçilen dolaplar', () => {
  it('sıra tek parça kayar, araları değişmez, duvar ucuna yapışır', () => {
    const p = room(roomForm('rect', 4000, 3000)); put(p, 'base1', 0, 500, 500, 'a'); put(p, 'base1', 0, 1000, 600, 'b'); put(p, 'wall', 0, 700, 600, 'u');
    const one = pull(p, ['a', 'b', 'u'], 'b', [2000, 2700]); expect(one.bad).toBeUndefined(); const [a, b, u] = xs(one.p, 'a', 'b', 'u'); expect([b! - a!, u! - a!]).toEqual([500, 200]); expect(b).toBeCloseTo(1700, 0);
    const end = pull(p, ['a', 'b', 'u'], 'b', [3680, 2700]); expect(xs(end.p, 'a', 'b', 'u')).toEqual([2900, 3400, 3100]); expect(get(p, 'a').x).toBe(500);
  });
  it('seçilmeyen komşular yer açar', () => {
    const p = room(roomForm('rect', 4000, 3000)); put(p, 'base1', 0, 0, 500, 'a'); put(p, 'base1', 0, 500, 500, 'b'); put(p, 'base1', 0, 1600, 600, 'c');
    const s = pull(p, ['a', 'b'], 'a', [1350, 2700]); expect(s.bad).toBeUndefined(); expect(clash(s.p)).toEqual([]); expect(get(s.p, 'b').x - get(s.p, 'a').x).toBe(500); expect(get(s.p, 'c').x).toBeGreaterThanOrEqual(get(s.p, 'b').x + 500);
    const m = moveTeam(p, ['a', 'b'], 'a', 700)!; expect(xs(m, 'a', 'b', 'c')).toEqual([700, 1200, 1700]); expect(xs(moveTeam(p, ['a', 'b'], 'a', 3300)!, 'a', 'b', 'c')).toEqual([3000, 3500, 1600]);
  });
  it('sıra öteki duvara ve oradan geri taşınır', () => {
    const p = room(roomForm('rect', 4000, 3000)); put(p, 'base1', 0, 500, 500, 'a'); put(p, 'base1', 0, 1000, 600, 'b');
    const s = pull(p, ['a', 'b'], 'a', [3800, 1500]); expect(s.bad).toBeUndefined(); expect([get(s.p, 'a').wall, get(s.p, 'b').wall]).toEqual([1, 1]); expect(get(s.p, 'b').x - get(s.p, 'a').x).toBe(500); expect(clash(s.p)).toEqual([]); expect(problems(s.p).filter((q) => q.level === 'error')).toEqual([]);
  });
  it('alt dolap sırası odanın ortasında ada olur, arkasına panel gelir; duvara dönünce panel kalkar', () => {
    const p = room(roomForm('rect', 5000, 4600)); put(p, 'base1', 0, 1500, 500, 'a'); put(p, 'drawer', 0, 2000, 600, 'b');
    const s = pull(p, ['a', 'b'], 'a', [1800, 2300]); expect(s.bad).toBeUndefined(); const [a, b] = [get(s.p, 'a'), get(s.p, 'b')]; expect(a.off).toBeDefined(); expect(b.off).toBe(a.off); expect(b.x - a.x).toBeCloseTo(500, 1); expect([a.spec.covers?.back, b.spec.covers?.back]).toEqual([true, true]); expect(clash(s.p)).toEqual([]);
    const h = pull(s.p, ['a', 'b'], 'a', [1750, 4400]); expect(h.bad).toBeUndefined(); expect(get(h.p, 'a').off).toBeUndefined(); expect(get(h.p, 'b').spec.covers?.back).toBeFalsy(); expect(get(h.p, 'b').spec.D).toBe(560); expect(get(h.p, 'b').x - get(h.p, 'a').x).toBeCloseTo(500, 1);
  });
  it('adadaki bulaşık makinesi yeri komşularıyla aynı hizada kalır, tezgâh tek parça olur', () => {
    const p = room(roomForm('rect', 5000, 4600)); put(p, 'base1', 0, 1500, 500, 'a'); put(p, 'dishwasher', 0, 2000, 600, 'b'); put(p, 'drawer', 0, 2600, 600, 'c');
    for (const key of ['a', 'b']) { const s = pull(p, ['a', 'b', 'c'], key, [2000, 2300]); expect(s.bad).toBeUndefined(); expect(new Set(s.p.items.map((i) => i.off)).size, key).toBe(1); expect(new Set(s.p.items.map((i) => i.spec.D))).toEqual(new Set([578])); expect(worktops(s.p)).toHaveLength(1); expect(problems(s.p).filter((q) => q.level === 'error')).toEqual([]); const h = pull(s.p, ['a', 'b', 'c'], key, [2000, 4400]); expect(h.p.items.map((i) => i.spec.D)).toEqual([560, 560, 560]); }
  });
  it('tek başına sürüklenen cihaz yeri de adanın hizasına oturur', () => {
    const p = room(roomForm('rect', 5000, 4600)); put(p, 'base1', 0, 1500, 500, 'a'); const s = pull(p, ['a'], 'a', [2000, 2300]).p; put(s, 'dishwasher', 0, 3000, 600, 'b'); const a = get(s, 'a'), t = pull(s, ['b'], 'b', [mid(s, a)[0] + 560, mid(s, a)[1] + 20]); expect(t.bad).toBeUndefined(); const b = get(t.p, 'b'); expect([b.off, b.spec.D, b.x]).toEqual([a.off, a.spec.D, a.x + 500]); expect(worktops(t.p)).toHaveLength(1);
    const alone = room(roomForm('rect', 5000, 4600)); put(alone, 'dishwasher', 0, 1500, 600, 'b'); expect(get(pull(alone, ['b'], 'b', [2000, 2300]).p, 'b').spec.D).toBe(560);
  });
  it('birden çok ada varsa çizimlerin adı ayrışır', () => {
    const p = room(roomForm('rect', 5000, 4600)); put(p, 'base1', 0, 1500, 500, 'a'); put(p, 'base1', 0, 3000, 500, 'b'); const one = pull(p, ['a'], 'a', [1500, 2300]).p, titles = (q: Project) => layoutPlans(q).views.map((v) => v.title);
    expect(titles(one).filter((t) => t.startsWith('Ada'))).toEqual(['Ada']); const two = pull(one, ['b'], 'b', [3600, 1500]).p, t = titles(two); expect(t.filter((v) => v.startsWith('Ada'))).toHaveLength(2); expect(new Set(t).size).toBe(t.length); expect(t.find((v) => v.startsWith('Ada 1'))).toMatch(/^Ada 1: D\d+$/);
  });
  it('üst dolap katılınca sıra duvarda kalır', () => { const p = room(roomForm('rect', 5000, 4600)); put(p, 'base1', 0, 1500, 500, 'a'); put(p, 'wall', 0, 1500, 500, 'u'); const s = pull(p, ['a', 'u'], 'a', [1800, 2300]); expect(get(s.p, 'a').off).toBeUndefined(); expect(get(s.p, 'u').off).toBeUndefined(); });
  it('sırt sırta iki sıralı ada birlikte gider ve bir bütün olarak döner', () => {
    const p = room(roomForm('rect', 6000, 5000)), S = freeWall(180), N = freeWall(0), at0 = (w: number, X: number, Y: number) => toWall(p.room, w, [X, Y]);
    { const [x, y] = at0(N, 2000, 2600); put(p, 'base1', N, x, 600, 'a', y); put(p, 'base1', N, x + 600, 600, 'b', y); } { const [x, y] = at0(S, 3200, 2600); put(p, 'base1', S, x, 600, 'c', y); put(p, 'base1', S, x + 600, 600, 'd', y); }
    expect(clash(p)).toEqual([]); const ids = ['a', 'b', 'c', 'd'], d = (q: Project) => { const m = ids.map((k) => mid(q, get(q, k))); return m.map((v) => [Math.round(v[0] - m[0]![0]), Math.round(v[1] - m[0]![1])]); };
    const s = pull(p, ids, 'a', [mid(p, get(p, 'a'))[0] + 700, mid(p, get(p, 'a'))[1] + 300]); expect(s.bad).toBeUndefined(); expect(d(s.p)).toEqual(d(p)); expect(clash(s.p)).toEqual([]);
    const t = turnTeam(p, ids, 'a', 90)!; expect(clash(t)).toEqual([]); expect(t.items.map((i) => itemProblems(t, i))).toEqual([[], [], [], []]); const full = [1, 2, 3].reduce((q) => turnTeam(q, ids, 'a', 90)!, t); for (const k of ids) { const [u, v] = [mid(full, get(full, k)), mid(p, get(p, k))]; expect(Math.hypot(u[0] - v[0], u[1] - v[1])).toBeLessThan(1); expect(get(full, k).wall).toBe(get(p, k).wall); }
  });
  it('kopya yanına, yer yoksa başka duvara konur', () => {
    const p = room(roomForm('rect', 4000, 3000)); put(p, 'base1', 0, 0, 500, 'a'); put(p, 'base1', 0, 500, 600, 'b'); const c = copyTeam(p, ['a', 'b'], 'a')!; expect(c.ids).toHaveLength(2); expect(c.p.items).toHaveLength(4); expect(xs(c.p, ...c.ids)).toEqual([1100, 1600]); expect(clash(c.p)).toEqual([]);
    const q = room(roomForm('rect', 2400, 4000)); put(q, 'base1', 0, 0, 900, 'a'); put(q, 'base1', 0, 900, 900, 'b'); const e = copyTeam(q, ['a', 'b'], 'a')!; expect(new Set(e.ids.map((k) => get(e.p, k).wall))).not.toContain(0); expect(clash(e.p)).toEqual([]);
  });
  it('genişlikler eşitlenir, sıranın uçları yerinde kalır', () => {
    const p = room(roomForm('rect', 4000, 3000)); put(p, 'base1', 0, 100, 400, 'a'); put(p, 'base2', 0, 500, 900, 'b'); put(p, 'drawer', 0, 1400, 500, 'c'); const q = evenWidths(p, ['a', 'b', 'c']) as Project; expect(q.items.map((i) => i.spec.W)).toEqual([600, 600, 600]); expect(xs(q, 'a', 'b', 'c')).toEqual([100, 700, 1300]);
    expect(evenWidths(p, ['a', 'c'])).toMatch(/yan yana/); expect(evenWidths(p, ['a'])).toMatch(/iki dolap/); const s = sampleProject(), oven = s.items.find((i) => i.spec.type === 'oven')!, mate = s.items.find((i) => i.id !== oven.id && i.wall === oven.wall && i.spec.mount === 'base')!; expect(typeof evenWidths(s, [oven.id, mate.id])).toBe('string');
  });
  it('sıra seçimi bitişik dolapları bulur, üst ve alt karışmaz', () => { const p = room(roomForm('rect', 5000, 3000)); put(p, 'base1', 0, 0, 500, 'a'); put(p, 'base1', 0, 500, 500, 'b'); put(p, 'base1', 0, 1400, 500, 'c'); put(p, 'wall', 0, 0, 500, 'u'); expect(rowOf(p, 'b')).toEqual(['a', 'b']); expect(rowOf(p, 'c')).toEqual(['c']); expect(rowOf(p, 'u')).toEqual(['u']); expect(spanOf(p, team(p, ['a', 'b'], 'a'))).toMatchObject({ x0: 0, x1: 1000, left: 0, right: 400 }); });
  // aynı 160 mutfak dört parçada: yavaş makinede tek test süre sınırına takılmasın
  let s = 11, moved = 0, stopped = 0, isles = 0;
  it.each([0, 40, 80, 120])('rastgele mutfak ve seçimlerde çakışma çıkmaz, takımın içi bozulmaz (%i)', (first) => {
    const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }, forms: RoomForm[] = ['rect', 'L', 'cut', 'T'];
    for (let n = first; n < first + 40; n++) {
      const e = emptyProject(); e.room = { ...e.room, pts: roomForm(forms[n % 4]!, 3600 + rnd() * 2400, 3400 + rnd() * 1600) }; const p = autoLayout(e, { ...DEFAULT_AUTO, shape: (['I', 'L', 'U'] as const)[n % 3]!, uppers: n % 2 === 0 }); if (p.items.length < 3) continue;
      const key = p.items[Math.floor(rnd() * p.items.length)]!.id, ids = [key, ...(rnd() < 0.5 ? rowOf(p, key) : p.items.filter(() => rnd() < 0.35).map((i) => i.id))], m = team(p, ids, key), b = p.room.pts, X = Math.max(...b.map((v) => v[0])), Y = Math.max(...b.map((v) => v[1]));
      for (let k = 0; k < 4; k++) {
        const st = pull(p, ids, key, [rnd() * X, rnd() * Y]); expect(st.p.items).toHaveLength(p.items.length); if (st.bad) { stopped++; continue; } moved++; if (get(st.p, key).off !== undefined) isles++;
        expect(clash(st.p), `${n}/${k}`).toEqual([]); for (const i of st.p.items) expect(itemProblems(st.p, i), `${n}/${k} ${i.spec.type}`).toEqual([]);
        const a = get(st.p, key); for (const q of m) { const v = get(st.p, q.id); expect(v.wall).toBe(a.wall); expect(v.x - a.x).toBeCloseTo(q.x - m[0]!.x, 0); }
      }
    }
    if (first === 120) { expect(moved).toBeGreaterThan(200); expect(isles).toBeGreaterThan(3); expect(stopped).toBeGreaterThan(5); }
  });
  it('tek dolap eskisi gibi sürüklenir', () => { const p = room(roomForm('rect', 4000, 3000)); put(p, 'base1', 0, 500, 500, 'a'); const ray = vertical(mid(p, get(p, 'a'))), to = vertical([2000, 2700]); expect(drag(holdTeam(p, ['a'], 'a', ray, true)!, to)).toEqual(drag(hold(p, 'a', ray, true)!, to)); });
});
