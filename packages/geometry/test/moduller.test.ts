import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_MATERIAL, JOINT, MODULES, aabb, apply, buildCabinet, conflicts, lightSpots, type CabinetSpec } from '@acik-dolap/engine';
import { checkCabinet, loadKernel, type Kernel } from '../src/index.ts';

let k: Kernel;
beforeAll(async () => { k = await loadKernel(); });
const BODIES = MODULES.filter((d) => !d.create().space);
const cases: [string, CabinetSpec, number][] = BODIES.flatMap((d) => [...d.widths.map((W): [string, CabinetSpec, number] => [`${d.name} ${W}`, d.create(W), 18]), [`${d.name} 17,2 mm levha`, d.create(), 17.2], [`${d.name} 18,5 mm levha`, d.create(), 18.5]]);
const W = (t: Parameters<typeof MODULES[number]['create']>[0], n: string, f: (s: CabinetSpec) => void): [string, CabinetSpec, number] => { const s = MODULES.find((d) => d.name === n)!.create(t); f(s); return [`${n} özel`, s, 18]; };
cases.push(
  W(300, 'Tek kapaklı alt dolap', (s) => { s.D = 320; s.H = 500; }), W(1200, 'Çift kapaklı alt dolap', (s) => { s.H = 870; s.D = 620; }), W(900, 'Üst dolap', (s) => { s.H = 1000; s.D = 400; }), W(300, 'Üst dolap', (s) => { s.H = 360; s.zones[0]!.shelves = 0; }),
  W(350, 'Çekmeceli alt dolap', (s) => { s.zones[0]!.drawers = 4; }), W(900, 'Çekmeceli alt dolap', (s) => { s.zones[0]!.drawers = 2; s.D = 400; }), W(600, 'Kiler dolabı', (s) => { s.zones[0] = { kind: 'drawers', h: 700, drawers: 3 }; s.H = 2400; }),
  // görünen paneller, ocak altı ve üstte alçak çekmece
  W(486, 'Tek kapaklı alt dolap', (s) => { s.covers = { left: true, right: true }; }), W(636, 'Çekmeceli alt dolap', (s) => { s.covers = { left: true, right: true, back: true }; s.D = 578; }),
  W(618, 'Üst dolap', (s) => { s.covers = { right: true }; }), W(618, 'Kiler dolabı', (s) => { s.covers = { left: true }; }), W(818, 'Evye dolabı', (s) => { s.covers = { right: true, back: true }; s.D = 578; s.backCutout!.w = 530; }),
  W(618, 'Boy fırın dolabı', (s) => { s.covers = { right: true }; }), W(418, 'Açık üst raf', (s) => { s.covers = { left: true }; }), W(618, 'Ankastre fırın dolabı', (s) => { s.covers = { left: true }; }),
  W(600, 'Çekmeceli alt dolap', (s) => { s.hob = true; }), W(900, 'Çekmeceli alt dolap', (s) => { s.hob = true; s.zones[0]!.split = 'topSmall'; s.zones[0]!.drawers = 2; }), W(600, 'Çekmeceli alt dolap', (s) => { s.zones[0]!.split = 'topSmall'; }),
  // LED çıtası
  ...[300, 400, 450, 500, 600, 800, 900].map((w) => W(w, 'Üst dolap', (s) => { s.light = true; })), W(618, 'Üst dolap', (s) => { s.light = true; s.covers = { left: true }; }), W(836, 'Üst dolap', (s) => { s.light = true; s.covers = { left: true, right: true }; }), W(400, 'Açık üst raf', (s) => { s.light = true; }), W(600, 'Kısa üst dolap', (s) => { s.light = true; s.D = 400; }), W(undefined, 'Kör köşe üst dolap', (s) => { s.light = true; }), W(undefined, 'Kör köşe üst dolap', (s) => { s.light = true; const right = s.blind!.side !== 'right'; s.blind!.side = right ? 'right' : 'left'; for (const z of s.zones) if (z.kind === 'door') z.hinge = right ? 'left' : 'right'; }),
  W(800, 'Çift kapaklı alt dolap', (s) => { s.hob = true; }), W(400, 'Tek kapaklı alt dolap', (s) => { s.hob = true; s.H = 560; }),
);
// Eşikler doğrulanmış birleşimin sabitleridir: vida 13,7° eğik girdiği için pilot ekseninden 1,70 mm ayrılır; ucu, 18 mm levhada dış yüze 4,75 mm kalır.

/** Menteşe kolu, tasın çevresinde kapaktan 75 mm içeri uzanır. Öndeki dik kuşağa ve raflara çarpmamalı. */
const hingeArms = (c: ReturnType<typeof buildCabinet>) => c.instances.filter((i) => i.group === 'front').flatMap((i) => c.parts.find((p) => p.key === i.part)!.ops.filter((o) => o.name === 'Menteşe tası').map((o) => apply(i.m, [(o as { at: [number, number] }).at[0], (o as { at: [number, number] }).at[1], 0])[2]));

describe.each(cases)('%s', (_, spec, t) => {
  const c = buildCabinet(spec, { ...DEFAULT_MATERIAL, t });
  if (spec.light) it('LED köşebendi delikleri çıtanın arkasından 20 mm içeride ve vidalardan uzak', () => {
    const i = c.instances.find((q) => q.id === 'alt')!, ops = c.parts.find((q) => q.key === i.part)!.ops, h = ops.flatMap((o) => (o.kind === 'hole' && o.name === 'Çıta köşebendi deliği' ? [apply(i.m, [o.at[0], o.at[1], 0])] : [])); expect(h.length).toBe(lightSpots(spec, DEFAULT_MATERIAL).length);
    for (const [x, y] of h) { expect(y).toBeCloseTo(DEFAULT_MATERIAL.tFront + 20, 1); expect(x).toBeGreaterThan(60); expect(x).toBeLessThan(spec.W - 60); for (const q of c.screws) expect(Math.hypot(q.m[3] - x!, q.m[7] - y!)).toBeGreaterThan(15); }
  });
  it('kural hatası yok', () => expect(c.notices.filter((n) => n.level === 'error')).toEqual([]));
  it('çakışma yok, her vida pilotunda, tornavida giriyor, paneller yerine iniyor', () => {
    const r = checkCabinet(k, c);
    expect(r.clashes).toEqual([]); expect(r.minTip).toBeGreaterThan(t - 13.4); expect(r.outside).toEqual([]);
    expect(r.maxPilotOffset, 'her vidanın pilotu var').toBeLessThan(1.75); expect(r.driver, 'tornavida').toEqual([]); expect(r.motion, 'montaj yolu').toEqual([]);
    expect(Object.entries(r.pieces).filter(([, n]) => n !== 1)).toEqual([]);
  });
  it('menteşe kolu ön kuşağa çarpmıyor', () => {
    const rail = c.instances.find((i) => i.id === 'kusak_on'); if (!rail) return;
    const low = aabb(rail.m, c.parts.find((p) => p.key === rail.part)!.size).min[2]; for (const z of hingeArms(c)) expect(z + 25).toBeLessThanOrEqual(low);
  });
  it('görünen panelin her vidası gövdeden panele denk geliyor', () => {
    const world = (group: string[], name: string) => c.instances.filter((i) => group.includes(i.group)).flatMap((i) => c.parts.find((p) => p.key === i.part)!.ops.flatMap((o) => (o.kind === 'hole' && o.name === name ? [{ id: i.id, at: apply(i.m, [o.at[0], o.at[1], 0]) }] : [])));
    const pilots = world(['cover'], 'Görünen panel pilotu'), holes = world(['carcass'], 'Görünen panel deliği'), n = Object.values(spec.covers ?? {}).filter(Boolean).length;
    expect(pilots.length).toBe(4 * n); expect(holes.length).toBe(4 * n);
    for (const p of pilots) expect(holes.some((h) => [0, 1, 2].filter((k) => Math.abs(h.at[k]! - p.at[k]!) < 0.01).length >= 2), p.id).toBe(true);
  });
  it('delikler birbirine ve kenara girmiyor', () => expect(conflicts(c)).toEqual([]));
  it('bütün işlemler üç takımla ve tek yüzden', () => {
    for (const p of c.parts) for (const o of p.ops) { if (o.kind === 'line') expect([JOINT.tool, JOINT.bodyTool]).toContain(o.tool); if (o.kind === 'hole') expect([3, 4.5, 5, 10, 35]).toContain(o.d); if (o.kind !== 'cutout' && !o.through) expect(o.depth).toBeLessThan(p.size[2] - 3); }
  });
});

describe('gövdesiz yerler', () => {
  it.each(MODULES.filter((d) => d.create().space).flatMap((d) => d.widths.map((W) => [`${d.name} ${W}`, d.create(W)] as const)))('%s', (_, spec) => {
    const c = buildCabinet(spec, DEFAULT_MATERIAL), r = checkCabinet(k, c);
    expect(c.notices.filter((n) => n.level === 'error')).toEqual([]); expect(r.clashes).toEqual([]); expect(conflicts(c)).toEqual([]); expect(c.screws).toEqual([]);
    expect(c.parts.length).toBe(spec.space === 'filler' || spec.panel ? 1 : 0);
  });
});
describe('evye ve ocak boşluğu', () => {
  it.each(['sink', 'oven'] as const)('%s: ön kuşak ile arkalık arasında en az 480 mm açık', (t) => {
    const c = buildCabinet(MODULES.find((m) => m.type === t)!.create()), box = (id: string) => { const i = c.instances.find((q) => q.id === id)!; return aabb(i.m, c.parts.find((p) => p.key === i.part)!.size); };
    expect(c.instances.some((i) => i.id === 'ust')).toBe(false); expect(box('arka').min[1] - box('kusak_on').max[1]).toBeGreaterThan(480);
  });
});
it.each(['45x9.5', '48x6', '52x5.5', 'none'] as const)('menteşe tası %s: vidalar tasa ve kenara değmiyor', (hingeCup) => {
  const c = buildCabinet(MODULES[1]!.create(), { ...DEFAULT_MATERIAL, fit: { ...DEFAULT_MATERIAL.fit, hingeCup } }), door = c.parts.find((p) => p.role === 'door')!;
  expect(conflicts(c)).toEqual([]); expect(door.ops.filter((o) => o.name === 'Menteşe vidası').length).toBe(hingeCup === 'none' ? 0 : 4);
});
it('ray delikleri kapatılınca hiçbir parçada ray deliği yok', () => { const c = buildCabinet(MODULES.find((m) => m.type === 'drawer')!.create(), { ...DEFAULT_MATERIAL, fit: { ...DEFAULT_MATERIAL.fit, slideHoles: [] } }); expect(c.parts.flatMap((p) => p.ops).filter((o) => o.name.startsWith('Ray'))).toEqual([]); });
