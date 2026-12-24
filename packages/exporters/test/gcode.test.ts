import { describe, expect, it } from 'vitest';
import { DEFAULT_MATERIAL, MODULES, buildCabinet, cutPart, type CutPart } from '@acik-dolap/engine';
import { toSheet, type Placement } from '@acik-dolap/nesting';
import { produce, sampleProject } from '@acik-dolap/planner';
import { DEFAULT_CAM, programs, sheetGcode, simulate, type CamOptions } from '../src/index.ts';

/** Parça üzerindeki bir noktada olması gereken derinlik ve en yakın işlem kenarına uzaklık */
function expected(c: CutPart, x: number, y: number) {
  let z = 0, edge = Math.min(x, y, c.w - x, c.h - y);
  const hit = (d: number, r: number, depth: number, through: boolean) => { edge = Math.min(edge, Math.abs(d - r)); if (d < r) z = Math.min(z, through ? -c.t - DEFAULT_CAM.through : -depth); };
  for (const o of c.ops) {
    if (o.kind === 'hole') hit(Math.hypot(x - o.at[0], y - o.at[1]), o.d / 2, o.depth, o.through);
    else if (o.kind === 'line') { const dx = o.b[0] - o.a[0], dy = o.b[1] - o.a[1], q = Math.max(0, Math.min(1, ((x - o.a[0]) * dx + (y - o.a[1]) * dy) / (dx * dx + dy * dy || 1))); hit(Math.hypot(x - o.a[0] - q * dx, y - o.a[1] - q * dy), o.tool / 2, o.depth, o.through); }
    else { const dx = Math.max(o.at[0] - x, x - o.at[0] - o.size[0]), dy = Math.max(o.at[1] - y, y - o.at[1] - o.size[1]), d = Math.max(dx, dy); edge = Math.min(edge, Math.abs(d)); if (d < 0) z = NaN; }
  }
  return { z, edge };
}
const spec = (n: string, W?: number) => MODULES.find((m) => m.name === n)!.create(W);
const cases = [['yan panel', 'side', false], ['alt panel', 'horizontal', true], ['arkalık', 'back', false], ['kapak', 'door', true], ['çekmece yanı', 'drawer-side', false], ['çekmece önü', 'drawer-front', true]] as const;

describe('G-code benzetimi', () => {
  it.each(cases)('%s: frezelenen yüzey istenen derinliklerle aynı', (_, role, rot) => {
    const c = buildCabinet(spec(role.startsWith('drawer') ? 'Çekmeceli alt dolap' : role === 'back' ? 'Evye dolabı' : 'Tek kapaklı alt dolap', role === 'back' ? 600 : 400)), part = cutPart(c.parts.find((p) => p.role === role)!, DEFAULT_MATERIAL), o: CamOptions = { ...DEFAULT_CAM, tabs: false };
    const at: Placement = { id: 'a', x: 14, y: 16, w: rot ? part.h : part.w, h: rot ? part.w : part.h, rot }, P = programs([{ cut: part, at, label: 'D1-1' }], part.t, o), W = at.w + 32, H = at.h + 32, cell = 1;
    const s = simulate(P.map((p) => ({ text: p.lines.join('\n'), d: p.cutter.d })), W, H, cell); let bad = 0, seen = 0, off = '';
    for (let y = 2.5; y < part.h; y += 3) for (let x = 2.5; x < part.w; x += 3) { const e = expected(part, x, y); if (e.edge < 1.5 || Number.isNaN(e.z)) continue; const [X, Y] = toSheet(at, [x, y]), z = s.z[Math.floor(Y / cell) * s.nx + Math.floor(X / cell)]!; seen++; if (Math.abs(z - e.z) > 0.05) { bad++; off ||= `(${x},${y}) beklenen ${e.z} çıkan ${z}`; } }
    expect(seen).toBeGreaterThan(1000); expect(off).toBe(''); expect(bad).toBe(0); expect(s.crashes).toBe(0); expect(s.min[2]).toBeGreaterThanOrEqual(-part.t - o.through - 1e-6);
    // parça levhadan ayrılmış: çevresi boydan boya kesik
    for (const [x, y] of [[at.x - 5, H / 2], [at.x + at.w + 5, H / 2], [W / 2, at.y - 5], [W / 2, at.y + at.h + 5]] as const) expect(s.z[Math.floor(y) * s.nx + Math.floor(x)]).toBeLessThan(-part.t);
  });
  it('köprüler parçayı levhaya bağlı tutar', () => {
    const part: CutPart = { ...cutPart(buildCabinet(spec('Tek kapaklı alt dolap', 400)).parts.find((p) => p.role === 'shelf')!, DEFAULT_MATERIAL) }, at: Placement = { id: 'a', x: 14, y: 14, w: part.w, h: part.h, rot: false }, P = programs([{ cut: part, at, label: 'x' }], part.t, DEFAULT_CAM), s = simulate(P.map((p) => ({ text: p.lines.join('\n'), d: p.cutter.d })), at.w + 28, at.h + 28);
    let n = 0, on = false; for (let x = at.x; x < at.x + at.w; x++) { const z = s.z[Math.floor(at.y - 5) * s.nx + Math.floor(x)]!, t = z > -part.t + 2.5; if (t && !on) n++; on = t; } expect(n).toBeGreaterThanOrEqual(1);
  });
  it('bütün levhalarda takım sınır içinde, komşu parça sağlam', () => {
    const r = produce(sampleProject());
    for (const st of r.stocks) st.result.sheets.forEach((sh, i) => {
      for (const dialect of ['grbl', 'mach3'] as const) for (const g of sheetGcode(r, st, i, { ...DEFAULT_CAM, dialect })) {
        expect(g.text).not.toMatch(/NaN|undefined|Infinity|[^\x00-\x7f]/); const xy = [...g.text.matchAll(/^G[0-3] X(-?[\d.]+) Y(-?[\d.]+)/gm)].map((m) => [Number(m[1]), Number(m[2])] as const);
        for (const [x, y] of xy) if (x < 0 || y < 0 || x > st.sheet.w || y > st.sheet.h) throw new Error(`levha dışı ${x},${y}`);
        expect(Math.min(...[...g.text.matchAll(/Z(-?[\d.]+)/g)].map((m) => Number(m[1])))).toBeGreaterThanOrEqual(-st.t - DEFAULT_CAM.through - 1e-6);
      }
      // taşan kanallar komşu parçaya değmiyor
      for (const p of sh) { const c = r.shapes.find((q) => q.code === r.pieces.get(p.id)!.shape)!.cut; for (const o of c.ops) if (o.kind === 'line') for (const e of [o.a, o.b]) { const [x, y] = toSheet(p, e), R = o.tool / 2; for (const q of sh) if (q !== p && x + R > q.x && x - R < q.x + q.w && y + R > q.y && y - R < q.y + q.h) throw new Error(`${p.id} ${o.name} komşuya giriyor: ${q.id}`); } }
    });
  });
});
