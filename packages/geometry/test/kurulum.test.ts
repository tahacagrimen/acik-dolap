import { beforeAll, describe, expect, it } from 'vitest';
import { MODULES, buildCabinet, drawerGroups, guideSteps, screwAxis, type Cabinet, type Mat, type Vec3 } from '@acik-dolap/engine';
import { loadKernel, type Kernel } from '../src/index.ts';

let k: Kernel; beforeAll(async () => { k = await loadKernel(); });
const list = MODULES.filter((d) => !d.create().space).flatMap((d) => [false, true].map((cov): [string, Cabinet] => { const s = d.create(); if (cov) { s.covers = { left: true, right: true }; s.W += 36; } return [`${d.type}${cov ? ', görünen panelli' : ''}`, buildCabinet(s)]; }));
const shift = (m: Mat, v: Vec3, q: number): Mat => m.map((x, i) => (i % 4 === 3 ? x + v[(i - 3) / 4]! * q : x)) as Mat;

describe('kurulum anlatımı', () => {
  it.each(list)('%s: her parça ve vida anlatımda bir kez geçer, sıra bozulmaz', (_, c) => {
    const steps = guideSteps(c), body = steps.filter((s) => !s.sub), seen = new Set<string>();
    for (const s of body) { for (const id of s.have) expect(seen.has(id), `${s.title}: ${id} henüz takılmadı`).toBe(true); for (const id of s.add) { expect(seen.has(id), id).toBe(false); seen.add(id); } expect(Object.keys(s.from).every((id) => s.add.includes(id))).toBe(true); }
    expect([...seen].sort()).toEqual(c.instances.map((i) => i.id).sort());
    const screws = steps.flatMap((s) => s.screws), subs = new Set(drawerGroups(c).map((g) => g.id)); expect(new Set(screws).size).toBe(screws.length);
    expect([...screws].sort()).toEqual(c.screws.filter((q) => !q.sub || subs.has(q.sub)).map((q) => q.id).sort());
    for (const s of steps) { expect(s.title && s.text).toBeTruthy(); expect(s.text).not.toMatch(/undefined|NaN/); for (const id of s.tight) expect(s.screws).not.toContain(id); }
    // çekmece kutusu anlatımı aynı kurulan kutulardan birini baştan sona gösterir
    for (const g of subs) expect(steps.filter((s) => s.sub === g).flatMap((s) => s.add).sort()).toEqual(c.instances.filter((i) => i.sub === g && i.group === 'drawer').map((i) => i.id).sort());
  });
  it.each(list)('%s: parçalar gösterilen yoldan çarpmadan yerine girer', (_, c) => {
    const solid = new Map(c.parts.map((p) => [p.key, k.part(p)])), inst = new Map(c.instances.map((i) => [i.id, i])), at = (id: string, v: Vec3 = [0, 0, 0], q = 0) => { const i = inst.get(id)!; return k.place(solid.get(i.part)!, shift(i.m, v, q)); }, hits: string[] = [];
    for (const s of guideSteps(c)) {
      const there = [...s.have]; for (const id of s.add) {
        const v = s.from[id]; expect(v, `${s.title}: ${id} nereden geliyor?`).toBeDefined(); const still = there.map((x) => at(x));
        // çekmece kutusu tek parça olarak sürülür: kendi parçaları birbirine göre kıpırdamaz
        const mates = new Set(s.kind === 'cekmece' ? s.add.filter((x) => inst.get(x)!.sub === inst.get(id)!.sub) : []);
        for (const q of [1, 0.6, 0.3, 0.12, 0.04]) { const m = at(id, v!, q); still.forEach((o, n) => { if (mates.has(there[n]!)) return; const x = m.intersect(o), vol = x.volume(); x.delete(); if (vol > 1) hits.push(`${s.title}: ${id} yolun %${Math.round(100 - q * 100)}’inde ${there[n]} ile ${vol.toFixed(0)} mm³ çakışıyor`); }); m.delete(); }
        still.forEach((o) => o.delete()); there.push(id);
      }
    }
    solid.forEach((o) => o.delete()); expect(hits).toEqual([]);
  });
  it.each(list)('%s: vida, ekseni boyunca geri çekilince yan panelden çıkar', (_, c) => {
    for (const s of c.screws) { const a = screwAxis(s.m), side = c.instances.find((i) => i.id === s.side)!, n: Vec3 = [side.m[2], side.m[6], side.m[10]]; expect(Math.hypot(...a)).toBeCloseTo(1, 6); expect(a[0] * n[0] + a[1] * n[1] + a[2] * n[2]).toBeGreaterThan(0.9); }
  });
});
