import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_MATERIAL, DOOR_NAMES, FRONT, HINGE, JOINT, MODULES, aabb, apply, archOf, buildCabinet, conflicts, faceOps, isFramed, isPattern, lightSpots, mul, pocketPath, thinSpots, type CabinetSpec, type DoorModel, type ModuleType } from '@acik-dolap/engine';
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
  // kapak modelleri
  ...(Object.keys(DOOR_NAMES) as DoorModel[]).filter((m) => m !== 'flat').flatMap((m) => [W(300, 'Tek kapaklı alt dolap', (s) => { s.door = m; }), W(800, 'Çift kapaklı alt dolap', (s) => { s.door = m; }), W(600, 'Üst dolap', (s) => { s.door = m; }), W(500, 'Çekmece ve kapak', (s) => { s.door = m; }), W(636, 'Çekmeceli alt dolap', (s) => { s.door = m; s.covers = { left: true, right: true }; }), W(undefined, 'Kör köşe dolabı', (s) => { s.door = m; }), W(undefined, 'Buzdolabı boy dolabı', (s) => { s.door = m; })]),
  // kalkar kapak
  ...(Object.keys(DOOR_NAMES) as DoorModel[]).filter((m) => m !== 'flat').flatMap((m) => [450, 900].map((w) => W(w, 'Kalkar kapaklı üst dolap', (s) => { s.door = m; }))), W(618, 'Kalkar kapaklı üst dolap', (s) => { s.covers = { left: true }; s.light = true; }), W(600, 'Buzdolabı boy dolabı', (s) => { s.zones[1]!.hinge = 'top'; }),
  // arkadan geçen tesisat
  W(600, 'Tek kapaklı alt dolap', (s) => { s.pass = [{ kind: 'power', x: 300, z: 300, w: 110, h: 110 }]; }), W(600, 'Çekmeceli alt dolap', (s) => { s.pass = [{ kind: 'gas', x: 200, z: 420, w: 130, h: 130 }]; }), W(900, 'Evye dolabı', (s) => { s.pass = [{ kind: 'water', x: 160, z: 550, w: 250, h: 120 }, { kind: 'drain', x: 450, z: 400, w: 130, h: 130 }]; }),
  W(600, 'Üst dolap', (s) => { s.pass = [{ kind: 'power', x: 130, z: 112, w: 110, h: 110 }]; }), W(600, 'Kiler dolabı', (s) => { s.pass = [{ kind: 'power', x: 300, z: 1100, w: 110, h: 110 }, { kind: 'water', x: 300, z: 400, w: 250, h: 120 }]; }),
  // kolonun önündeki sığ gövde
  ...[120, 215, 300].map((v) => W(800, 'Çift kapaklı alt dolap', (s) => { s.setback = v; })), W(600, 'Çekmeceli alt dolap', (s) => { s.setback = 215; s.covers = { left: true }; s.W = 618; }), W(600, 'Kiler dolabı', (s) => { s.setback = 160; }), W(800, 'Üst dolap', (s) => { s.setback = 120; s.hang = [250, 550]; }),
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
    if (c.screws.length) expect(r.maxPilotOffset, 'her vidanın pilotu var').toBeLessThan(1.75); expect(r.driver, 'tornavida').toEqual([]); expect(r.motion, 'montaj yolu').toEqual([]);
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
  if (spec.pass) it('tesisatın yeri arkalıkta açık', () => {
    expect(c.notices.filter((n) => n.code.startsWith('pass'))).toEqual([]); const back = c.instances.find((i) => i.id === 'arka')!, size = c.parts.find((p) => p.key === back.part)!.size;
    for (const q of spec.pass!) { const w = c.windows.find((v) => v.kinds.includes(q.kind))!, [x] = apply(back.m, [w.x, w.z, 0]); expect(q.x - x!).toBeGreaterThanOrEqual(39.9); expect(x! + w.w - q.x).toBeGreaterThanOrEqual(39.9); expect(w.x).toBeGreaterThanOrEqual(60); expect(size[0] - w.x - w.w).toBeGreaterThanOrEqual(59.9); }
  });
  if (spec.setback) it('gövde kolondan uzak, ön yüz yerinde', () => { for (const i of c.instances) if (i.group !== 'cover') expect(aabb(i.m, c.parts.find((p) => p.key === i.part)!.size).max[1], i.id).toBeLessThanOrEqual(spec.D - spec.setback! + 0.01); expect(aabb(c.instances.find((i) => i.id === 'yan_L')!.m, c.parts.find((p) => p.key === c.instances.find((i) => i.id === 'yan_L')!.part)!.size).min[1]).toBeCloseTo(0, 6); });
  it('delikler birbirine ve kenara girmiyor', () => expect(conflicts(c)).toEqual([]));
  it('bütün işlemler üç takımla ve tek yüzden', () => {
    for (const p of c.parts) for (const o of p.ops) { if (o.kind === 'line') expect([JOINT.tool, JOINT.bodyTool]).toContain(o.tool); if (o.kind === 'hole') expect([3, 4.5, 5, 10, 35]).toContain(o.d); for (const f of p.face ?? []) { if (f.kind === 'line') expect([JOINT.tool, JOINT.bodyTool]).toContain(f.tool); expect(f.depth).toBeLessThanOrEqual(6); } if (o.kind !== 'cutout' && !o.through) expect(o.depth).toBeLessThan(p.size[2] - 3); }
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
describe('kalkar kapak', () => {
  const lift = (W: number, f: (s: CabinetSpec) => void = () => undefined, type: ModuleType = 'wallLift') => { const s = MODULES.find((d) => d.type === type)!.create(W); f(s); return s; }, codes = (s: CabinetSpec) => buildCabinet(s).notices.map((n) => n.code);
  it.each([450, 600, 900])('%s mm: her menteşenin tabanı üst panelin içinde, tasın tam karşısında', (W) => {
    for (const left of [false, true]) {
      const c = buildCabinet(lift(W, (s) => { if (left) { s.covers = { left: true }; s.W += 18; } })), at = (id: string, name: string) => { const i = c.instances.find((q) => q.id === id)!, p = c.parts.find((q) => q.key === i.part)!; return p.ops.flatMap((o) => (o.kind === 'hole' && o.name === name ? [apply(i.m, [o.at[0], o.at[1], p.size[2]])] : [])); };
      const cups = at('kapak_0_0', 'Menteşe tası'), plates = at('ust', 'Menteşe tabanı'); expect(cups).toHaveLength(2); expect(plates).toHaveLength(4);
      for (const q of cups) { const mine = plates.filter((v) => Math.abs(v[0] - q[0]) < 20); expect(mine).toHaveLength(2); expect((mine[0]![0] + mine[1]![0]) / 2).toBeCloseTo(q[0], 3); for (const v of mine) { expect(v[1]).toBeCloseTo(37, 3); expect(v[2] - q[2], 'yan kapaktaki menteşeyle aynı açıklık').toBeCloseTo(HINGE.cup + FRONT.gap / 2 - DEFAULT_MATERIAL.t, 3); } }
      const side = c.parts.filter((p) => p.role === 'side').flatMap((p) => p.ops.map((o) => o.name)); expect(side).not.toContain('Menteşe tabanı'); expect(c.hardware.filter((h) => h.key.startsWith('amortisor')).map((h) => h.qty)).toEqual([2]);
    }
  });
  it('kulp altta ve ortada; ağırlığı amortisör satırında', () => {
    const c = buildCabinet(lift(800)), d = c.parts.find((p) => p.role === 'door')!, h = d.ops.flatMap((o) => (o.kind === 'hole' && o.name === 'Kulp deliği' ? [o.at] : [])); expect(h.map((q) => q[1])).toEqual([45, 45]); expect((h[0]![0] + h[1]![0]) / 2).toBeCloseTo(d.size[0] / 2, 3);
    expect(c.hardware.find((q) => q.key.startsWith('amortisor'))!.key).toBe(`amortisor-${Math.round(d.size[0] * d.size[1] * d.size[2] * 730e-8)}-${d.size[1]}`);
  });
  it('olmayacak yerde söyler', () => {
    expect(codes(lift(600, (s) => { s.zones[0]!.shelves = 1; }))).toContain('lift-shelf'); expect(codes(lift(600, (s) => { s.H = 720; }))).toContain('lift-h'); expect(codes(lift(450, (s) => { s.zones[0]!.hinge = 'top'; }, 'base1'))).toContain('lift');
    expect(codes(lift(600, (s) => { s.zones[0]!.doors = 2; }))).not.toContain('lift'); expect(buildCabinet(lift(600, (s) => { s.zones[0]!.doors = 2; })).hardware.some((h) => h.key.startsWith('amortisor'))).toBe(false);
  });
});
it.each(['45x9.5', '48x6', '52x5.5', 'none'] as const)('menteşe tası %s: vidalar tasa ve kenara değmiyor', (hingeCup) => {
  const c = buildCabinet(MODULES[1]!.create(), { ...DEFAULT_MATERIAL, fit: { ...DEFAULT_MATERIAL.fit, hingeCup } }), door = c.parts.find((p) => p.role === 'door')!;
  expect(conflicts(c)).toEqual([]); expect(door.ops.filter((o) => o.name === 'Menteşe vidası').length).toBe(hingeCup === 'none' ? 0 : 4);
});
it('ray delikleri kapatılınca hiçbir parçada ray deliği yok', () => { const c = buildCabinet(MODULES.find((m) => m.type === 'drawer')!.create(), { ...DEFAULT_MATERIAL, fit: { ...DEFAULT_MATERIAL.fit, slideHoles: [] } }); expect(c.parts.flatMap((p) => p.ops).filter((o) => o.name.startsWith('Ray'))).toEqual([]); });

describe('kapak modelleri', () => {
  const door = (m: DoorModel, W = 600, type: ModuleType = 'base1', tFront = 18) => { const s = MODULES.find((q) => q.type === type)!.create(W); s.door = m; return buildCabinet(s, { ...DEFAULT_MATERIAL, tFront }); }, PATTERNS = (Object.keys(DOOR_NAMES) as DoorModel[]).filter(isPattern);
  it('cam pencereyi her yandan örter, yuvada 2 mm boşluk kalır', () => {
    const c = door('glass'), p = c.parts.find((q) => q.role === 'door')!, w = p.ops.find((o) => o.kind === 'cutout')!, g = c.panes[0]!; if (w.kind !== 'cutout') throw new Error();
    expect(w.at[0] - g.at[0]).toBeCloseTo(7.5); expect(g.size[0] - w.size[0]).toBeCloseTo(15, 0); expect(c.hardware.some((h) => h.key.startsWith('cam-') && h.qty === 1)).toBe(true);
    const seat = p.ops.filter((o) => o.name === 'Cam yuvası'), x = Math.min(...seat.flatMap((o) => (o.kind === 'line' ? [o.a[0] - o.tool / 2] : []))); expect(g.at[0] - x).toBeCloseTo(2, 1); expect(seat).toHaveLength(4); expect(p.face).toBeUndefined();
  });
  it('dar kapakta cam olmaz ve nedeni yazar', () => { const c = door('glass', 300, 'base2'); expect(c.notices.some((n) => n.code === 'glass' && n.level === 'error')).toBe(true); });
  it('desenli kapak dış yüzden işlenir, bant çekilmez; asıl levhadaki işlemler düz kapaktakiyle aynı takımlardır', () => { for (const m of PATTERNS) { const p = door(m).parts.find((q) => q.role === 'door')!; expect(p.face!.length, m).toBeGreaterThan(0); expect(Object.values(p.banding)).toEqual([false, false, false, false]); expect(p.ops.filter((o) => o.name === 'Menteşe tası')).toHaveLength(2); } });
  it('desenin altında menteşe tasına ve çekmece vidasına en az 4,5 mm malzeme kalır', () => { for (const tFront of [17, 18, 18.6, 20.5, 22]) for (const m of PATTERNS) for (const [type, W] of [['base1', 300], ['base1', 450], ['base1', 600], ['base2', 800], ['drawer', 350], ['drawer', 600], ['drawer', 900]] as const) for (const p of door(m, W, type, tFront).parts) expect(thinSpots(p), `${m} ${type} ${W}, ${tFront} mm`).toEqual([]); });
  it('çekmece önleri kapakla takımdır: 18 ve 22 mm levhada her desen çekmecede de sürer', () => { for (const tFront of [18, 22]) for (const m of PATTERNS) for (const [type, W] of [['drawer', 600], ['drawer', 350], ['combo', 450]] as const) for (const p of door(m, W, type, tFront).parts) if (p.role === 'drawer-front') expect(p.face?.length ?? 0, `${m} ${type} ${W}, ${tFront} mm`).toBeGreaterThan(0); });
  it('ince çerçeve 18 mm kapakta tasın dışında kalır, kalın kapakta daralır; çıtanın düz payı da öyle', () => {
    const at = (m: DoorModel, t: number) => { const f = door(m, 600, 'base1', t).parts.find((p) => p.role === 'door')!.face![0]!; return f.kind === 'pocket' ? f.at[0] : f.a[0] - f.tool / 2; };
    expect(at('slim', 18)).toBe(45); expect(at('slim', 22)).toBe(20); expect(at('flute', 18)).toBeGreaterThanOrEqual(45); expect(at('flute', 22)).toBeLessThan(30);
  });
  it('kemer yalnız üst dolapta ve boy dolabının en üst kapağındadır', () => {
    const arches = (type: ModuleType) => buildArch(type).instances.filter((i) => i.name === 'Kapak').map((i) => [i.m[11], buildArch(type).parts.find((p) => p.key === i.part)!.face!.some((o) => o.kind === 'pocket' && !!o.arch)] as const).sort((a, b) => a[0] - b[0]).map((q) => q[1]), buildArch = (type: ModuleType) => door('arch', 600, type);
    expect(arches('base1')).toEqual([false]); expect(arches('wall').every(Boolean)).toBe(true); const tall = arches('pantry'); expect(tall.length).toBeGreaterThan(1); expect(tall).toEqual(tall.map((_, i) => i === tall.length - 1));
  });
  it('kemer oranlıdır: yüksekliği genişliğin %18’i, en çok 60 mm; çevresi cebin içinde kalır', () => {
    for (const w of [297, 397, 597]) { const o = faceOps('arch', [w, 717, 18], { top: true }, [])[0]!; if (o.kind !== 'pocket') throw new Error(); const p = pocketPath(o), top = Math.max(...p.map((q) => q[1])), { c, R } = archOf(o); expect(o.arch).toBe(Math.round(Math.min(60, (w - 140) * 0.18))); expect(top).toBeCloseTo(647, 0); expect(Math.min(...p.map((q) => q[0]))).toBeCloseTo(70); for (const q of p.slice(2)) expect(Math.hypot(q[0] - c[0], q[1] - c[1])).toBeCloseTo(R, 3); expect(p[2]![1]).toBeCloseTo(647 - o.arch!, 3); }
  });
  it('1500 mm’den uzun çerçeveli kapağa orta kayıt girer ve alt dolapların hizasına oturur', () => {
    const f = faceOps('shaker', [597, 2000, 18], { mid: 718 }, []), one = faceOps('shaker', [597, 1500, 18], {}, []); expect(one).toHaveLength(1); expect(f).toHaveLength(2);
    const [a, b] = f.map((o) => (o.kind === 'pocket' ? [o.at[1], o.at[1] + o.size[1]] : [0, 0])) as [number[], number[]]; expect(b[0]! - a[1]!).toBeCloseTo(70); expect((b[0]! + a[1]!) / 2).toBeCloseTo(718); expect(b[1]).toBeCloseTo(1930); for (const o of faceOps('shaker', [597, 2000, 18], { mid: 60 }, [])) if (o.kind === 'pocket') expect(o.size[1]).toBeCloseTo(895);
  });
  it('çıtalı kapakta çubuk kulbun ayakları çıtanın ortasına oturur, oluklar ortaya göre simetriktir', () => {
    for (const t of [18, 22]) for (const W of [350, 450, 600, 900]) { const p = door('flute', W, 'drawer', t).parts.find((q) => q.role === 'drawer-front')!, x = p.face!.map((o) => (o.kind === 'line' ? o.a[0] : 0)); for (const o of p.ops) if (o.name === 'Kulp deliği' && o.kind === 'hole') expect(Math.min(...x.map((v) => Math.abs(v - o.at[0])))).toBeCloseTo(64 / 6, 1); expect(x[0]! + x.at(-1)!).toBeCloseTo(p.size[0]); }
  });
  it('kapıdaki kulbun vida başı yan panele, ayağı desenin kenarına gelmez', () => {
    for (const t of [18, 22]) for (const m of [...PATTERNS, 'glass', 'grid'] as DoorModel[]) for (const W of [300, 450, 600]) { const p = door(m, W, 'base1', t).parts.find((q) => q.role === 'door')!; for (const o of p.ops) if (o.name === 'Kulp deliği' && o.kind === 'hole') { const x = p.size[0] - o.at[0]; expect(Math.min(x, p.size[0] - x), `${m} ${W}`).toBeGreaterThanOrEqual(22.5); if (m === 'flat' || W === 300 && !isFramed(m)) continue; for (const f of p.face ?? []) { const e = f.kind === 'pocket' ? [f.at[0], f.at[0] + f.size[0]] : f.a[0] === f.b[0] ? [f.a[0] - f.tool / 2, f.a[0] + f.tool / 2] : []; for (const v of e) expect(Math.abs(v - x), `${m} ${W} ${t}`).toBeGreaterThan(4.9); } } }
  });
  it('çerçevenin altına alınan çekmece vidasına tornavida girer', async () => {
    const k = await loadKernel(); for (const W of [350, 600]) for (const type of ['drawer', 'combo'] as const) {
      if (type === 'combo' && W === 350) continue; const c = door('shaker', W, type), part = new Map(c.parts.map((p) => [p.key, p])), D = k.driver();
      for (const { id } of c.subs) { const f = c.instances.find((i) => i.id === `on_${id}`)!, p = part.get(f.part)!, near = c.instances.filter((i) => i.sub === id && !i.id.endsWith('_ard')).map((i) => { const s = k.part(part.get(i.part)!), q = k.place(s, i.m); s.delete(); return q; }); expect(near.length).toBeGreaterThan(3);
        const pilots = p.ops.filter((o) => o.name === 'Ön panel pilotu'); expect(pilots).toHaveLength(4);
        for (const o of pilots) if (o.kind === 'hole') { const d = k.place(D, mul(f.m, [1, 0, 0, o.at[0], 0, 1, 0, o.at[1], 0, 0, 1, p.size[2] - o.depth - 2])); for (const s of near) { const x = d.intersect(s); expect(x.volume(), `${type} ${W} ${id}`).toBeLessThan(0.5); x.delete(); } d.delete(); }
        near.forEach((s) => s.delete()); }
      D.delete();
    }
  });
  it('kayıtlı camda gözler eşit, kayıt 24 mm; cam kayıtların arkasından tek parça geçer', () => {
    const c = door('grid', 600), p = c.parts.find((q) => q.role === 'door')!, w = p.ops.flatMap((o) => (o.kind === 'cutout' ? [o] : [])); expect(c.panes).toHaveLength(1); expect(w.length).toBeGreaterThanOrEqual(4); expect(new Set(w.map((o) => o.size.map((v) => v.toFixed(3)).join())).size).toBe(1);
    const xs = [...new Set(w.map((o) => o.at[0]))].sort((a, b) => a - b); expect(xs[1]! - xs[0]! - w[0]!.size[0]).toBeCloseTo(24); for (const o of w) expect(Math.min(...o.size)).toBeGreaterThanOrEqual(89.9);
  });
  it('sığmayan desen sessizce kaybolmaz: kapak düz kesilir ve nedeni yazar', () => { const c = door('shaker', 350, 'base2'); expect(c.parts.find((p) => p.role === 'door')!.face).toBeUndefined(); expect(c.notices.some((n) => n.code === 'door-plain' && n.level === 'info')).toBe(true); expect(door('shaker').notices.some((n) => n.code === 'door-plain')).toBe(false); });
});
