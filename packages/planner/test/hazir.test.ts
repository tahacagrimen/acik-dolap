import { describe, expect, it } from 'vitest';
import { TEMPLATES, dress, isFree, parseProject, problems, produce } from '../src/index.ts';

describe('hazır mutfaklar', () => {
  it('kimlikleri ve adları ayrı', () => { expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length); expect(new Set(TEMPLATES.map((t) => t.make().name)).size).toBe(TEMPLATES.length); });
  it.each(TEMPLATES)('$name: hatasız ve önerisiz, bütün parçaları levhaya sığar', { timeout: 20_000 }, ({ make }) => {
    const p = make(), sorun = problems(p).filter((q) => q.level === 'error' || q.from === 'layout' || /açılamadı|düz kesilir/.test(q.text)); expect(sorun.map((q) => q.text)).toEqual([]);
    expect(p.items.filter((i) => !i.spec.space).length).toBeGreaterThan(4); expect(p.items.some((i) => i.spec.type === 'sink')).toBe(true);
    const r = produce(p); expect(r.problems.filter((q) => q.level === 'error')).toEqual([]); expect(r.stocks.flatMap((s) => s.result.unplaced)).toEqual([]);
    expect(parseProject(JSON.parse(JSON.stringify(p)))).toEqual(JSON.parse(JSON.stringify(p)));
  });
  it('adalı mutfakta gerçekten ada var', () => { expect(TEMPLATES.find((t) => t.id === 'adali')!.make().items.filter((i) => isFree(i.wall)).length).toBe(2); });
  it('tanıtımda seçilen kapak ve renkle de hatasız; gövde kapakla aynı renkteyse birlikte değişir', { timeout: 20_000 }, () => {
    const l = TEMPLATES.find((t) => t.id === 'l-pencere')!.make(), boy = TEMPLATES.find((t) => t.id === 'boy-firin')!.make();
    for (const door of ['flat', 'slim', 'cottage', 'flute'] as const) { const p = dress(l, { door, front: 'kiremit' }); expect(p.style).toMatchObject({ door, front: 'kiremit', carcass: 'kiremit' }); expect(problems(p).filter((q) => q.level === 'error')).toEqual([]); }
    expect(dress(boy, { front: 'petrol' }).style).toMatchObject({ front: 'petrol', carcass: boy.style.carcass }); expect(dress(l, {})).toEqual(l);
  });
});
