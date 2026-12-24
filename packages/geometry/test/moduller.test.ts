import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_MATERIAL, JOINT, MODULES, buildCabinet, conflicts, type CabinetSpec } from '@acik-dolap/engine';
import { checkCabinet, loadKernel, type Kernel } from '../src/index.ts';

let k: Kernel;
beforeAll(async () => { k = await loadKernel(); });
const cases: [string, CabinetSpec, number][] = MODULES.flatMap((d) => [...d.widths.map((W): [string, CabinetSpec, number] => [`${d.name} ${W}`, d.create(W), 18]), [`${d.name} 17,2 mm levha`, d.create(), 17.2], [`${d.name} 18,5 mm levha`, d.create(), 18.5]]);
const W = (t: Parameters<typeof MODULES[number]['create']>[0], n: string, f: (s: CabinetSpec) => void): [string, CabinetSpec, number] => { const s = MODULES.find((d) => d.name === n)!.create(t); f(s); return [`${n} özel`, s, 18]; };
cases.push(
  W(300, 'Tek kapaklı alt dolap', (s) => { s.D = 320; s.H = 500; }), W(1200, 'Çift kapaklı alt dolap', (s) => { s.H = 870; s.D = 620; }), W(900, 'Üst dolap', (s) => { s.H = 1000; s.D = 400; }), W(300, 'Üst dolap', (s) => { s.H = 360; s.zones[0]!.shelves = 0; }),
  W(350, 'Çekmeceli alt dolap', (s) => { s.zones[0]!.drawers = 4; }), W(900, 'Çekmeceli alt dolap', (s) => { s.zones[0]!.drawers = 2; s.D = 400; }), W(600, 'Kiler dolabı', (s) => { s.zones[0] = { kind: 'drawers', h: 700, drawers: 3 }; s.H = 2400; }),
);
// Eşikler doğrulanmış birleşimin sabitleridir: vida 13,7° eğik girdiği için pilot ekseninden 1,70 mm ayrılır; ucu, 18 mm levhada dış yüze 4,75 mm kalır.

describe.each(cases)('%s', (_, spec, t) => {
  const c = buildCabinet(spec, { ...DEFAULT_MATERIAL, t });
  it('kural hatası yok', () => expect(c.notices.filter((n) => n.level === 'error')).toEqual([]));
  it('çakışma yok, her vida pilotunda, tornavida giriyor, paneller yerine iniyor', () => {
    const r = checkCabinet(k, c);
    expect(r.clashes).toEqual([]); expect(r.minTip).toBeGreaterThan(t - 13.4); expect(r.outside).toEqual([]);
    expect(r.maxPilotOffset, 'her vidanın pilotu var').toBeLessThan(1.75); expect(r.driver, 'tornavida').toEqual([]); expect(r.motion, 'montaj yolu').toEqual([]);
    expect(Object.entries(r.pieces).filter(([, n]) => n !== 1)).toEqual([]);
  });
  it('delikler birbirine ve kenara girmiyor', () => expect(conflicts(c)).toEqual([]));
  it('bütün işlemler üç takımla ve tek yüzden', () => {
    for (const p of c.parts) for (const o of p.ops) { if (o.kind === 'line') expect([JOINT.tool, JOINT.bodyTool]).toContain(o.tool); if (o.kind === 'hole') expect([3, 4.5, 5, 10, 35]).toContain(o.d); if (o.kind !== 'cutout' && !o.through) expect(o.depth).toBeLessThan(p.size[2] - 3); }
  });
});
