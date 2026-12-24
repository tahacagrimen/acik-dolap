import { describe, expect, it } from 'vitest';
import { DEFAULT_AUTO, SPLASHES, autoLayout, emptyProject, itemBlock, layoutPlans, newItem, parseProject, produce, roomForm, sampleProject, splashArea, splashes, square, toWall, wallLength, worktops, type Project, type RoomForm } from '../src/index.ts';

const kitchen = (o: Partial<typeof DEFAULT_AUTO> = {}, w = 3600, d = 3000, form: RoomForm = 'rect'): Project => { const p = emptyProject(); p.room.pts = roomForm(form, w, d); p.style.splash = 'fayans'; return autoLayout(p, { ...DEFAULT_AUTO, ...o }); };
/** Kaplama duvarda kalmalı; hiçbir dolaba, kapıya ve pencereye girmemeli */
function clean(p: Project) {
  for (const s of splashes(p)) {
    expect(s.x0).toBeGreaterThanOrEqual(-0.5); expect(s.x1).toBeLessThanOrEqual(wallLength(p.room, s.wall) + 0.5); expect(s.z1).toBeLessThanOrEqual(p.room.h + 0.5); expect(s.z1 - s.z0).toBeGreaterThanOrEqual(30);
    for (const i of p.items) if (i.off === undefined) { const b = itemBlock(p, i), q = b.p.map((v) => toWall(p.room, s.wall, v)), xs = q.map((v) => v[0]), ys = q.map((v) => v[1]); if (Math.min(...ys) < 8 && Math.max(...ys) > 8 && Math.min(...xs) < s.x1 - 1 && Math.max(...xs) > s.x0 + 1 && (i.spec.mount === 'wall' ? i.z : b.z0) < s.z1 - 1 && b.z1 > s.z0 + 1) throw new Error(`${i.spec.type} kaplamaya giriyor ${JSON.stringify(s)}`); }
    for (const o of p.room.openings) if (o.wall === s.wall && o.x < s.x1 - 1 && o.x + o.w > s.x0 + 1 && o.sill < s.z1 - 1 && o.sill + o.h > s.z0 + 1) throw new Error('kaplama açıklığa giriyor');
  }
  const l = splashes(p); l.forEach((a, k) => { for (const b of l.slice(k + 1)) if (a.wall === b.wall && a.x0 < b.x1 - 1 && b.x0 < a.x1 - 1) throw new Error('iki parça üst üste'); });
}
describe('tezgâh arası', () => {
  it('kapalıyken hiçbir şey eklenmez', () => { const p = kitchen(); delete p.style.splash; expect(splashes(p)).toEqual([]); expect(produce(p).splash).toEqual([]); });
  it('tek dolapta tezgâhın üstünden 600 mm çıkar, üst dolap gelince altında biter', () => {
    const p = emptyProject(); p.style.splash = 'beton'; p.items.push(newItem(p, 'base2', 0, 500, 'a')); const t = worktops(p)[0]!, [s] = splashes(p); expect(s).toMatchObject({ wall: 0, x0: t.x0, x1: t.x1, z0: t.z + t.t, z1: t.z + t.t + 600 });
    const u = newItem(p, 'wall', 0, 500, 'b'); p.items.push(u); expect(splashes(p)[0]!.z1).toBeCloseTo(u.z); clean(p);
  });
  it('pencerenin altında, kapının yanında biter', () => {
    const p = emptyProject(); p.style.splash = 'fayans'; p.items.push(newItem(p, 'base2', 0, 500, 'a')); const t = worktops(p)[0]!, top = t.z + t.t; p.room.openings.push({ id: 'w', kind: 'window', wall: 0, x: t.x0 + 200, w: 300, h: 1000, sill: top + 100 }); const s = splashes(p); expect(s.map((q) => Math.round(q.z1 - q.z0))).toEqual([600, 100, 600]); clean(p);
    p.room.openings[0]!.sill = top - 50; expect(splashes(p).map((q) => [q.x0, q.x1])).toEqual([[t.x0, t.x0 + 200], [t.x0 + 500, t.x1]]); clean(p);
  });
  it('köşede tezgâhın yan duvara dayanan ucu da kaplanır', () => { const p = sampleProject(), tops = worktops(p), l = splashes(p); expect(new Set(l.map((q) => q.wall))).toEqual(new Set(tops.map((t) => t.wall))); const B = l.filter((q) => q.wall === 1); expect(Math.min(...B.map((q) => q.x0))).toBeCloseTo(0); expect(square(p.room, 1)).toBe(true); clean(p); /* LED çıtasının arkasında çıplak duvar kalmaz */ const low = p.items.find((i) => i.wall === 1 && i.spec.type === 'wall')!; expect(low.spec.light).toBe(true); expect(l.find((q) => q.wall === 1 && q.x0 < low.x + 5 && q.x1 > low.x + 5)!.z1).toBe(low.z); });
  it('iki tezgâh arasındaki solo ocağın arkası boş kalmaz', () => { const p = emptyProject(); p.style.splash = 'fayans'; const a = newItem(p, 'base1', 0, 400, 'a'), r = { ...newItem(p, 'range', 0, 0, 'r'), x: a.x + a.spec.W }, b = { ...newItem(p, 'base1', 0, 0, 'b'), x: r.x + r.spec.W }; p.items.push(a, r, b); const l = splashes(p), [x0, x1] = [Math.min(...l.map((q) => q.x0)), Math.max(...l.map((q) => q.x1))]; expect(l.reduce((s, q) => s + q.x1 - q.x0, 0)).toBeCloseTo(x1 - x0); expect(x1 - x0).toBeGreaterThan(a.spec.W * 2 + r.spec.W - 1); });
  it('ada ve boş proje kaplanmaz', () => { const p = emptyProject(); p.style.splash = 'fayans'; expect(splashes(p)).toEqual([]); });
  it.each((['rect', 'L', 'cut', 'T'] as const).flatMap((f) => ([[3600, 3000], [4600, 3900], [5600, 4400]] as const).map(([w, d]) => [f, w, d] as const)))('%s oda, %s × %s: otomatik yerleşimlerde hiçbir şeye girmez', (f, w, d) => {
    let seen = 0; for (const shape of ['I', 'L', 'U'] as const) for (const window of [false, true]) { const e = kitchen({}, w, d, f); e.items = []; if (window) e.room.openings.push({ id: 'w', kind: 'window', wall: 0, x: 900, w: 900, h: 1100, sill: 1050 }); const p = autoLayout(e, { ...DEFAULT_AUTO, shape }); clean(p); seen += splashes(p).length; } expect(seen).toBeGreaterThan(6);
  });
  it('kayıtta kalır, tanınmayan kaplama silinir, plan notu ölçüleri yazar', () => {
    const p = sampleProject(); expect(parseProject(JSON.parse(JSON.stringify(p))).style.splash).toBe('fayans'); expect(parseProject({ ...p, style: { ...p.style, splash: 'yok-boyle' } }).style.splash).toBeUndefined(); expect(SPLASHES.some((f) => f.wood)).toBe(false);
    const m2 = splashArea(splashes(p)); expect(m2).toBeGreaterThan(1.5); expect(m2).toBeLessThan(6); expect(layoutPlans(p).views.flatMap((v) => v.notes).filter((n) => n.startsWith('Tezgâh arası')).length).toBe(2);
  });
});
