import { beforeAll, expect, it } from 'vitest';
import { DEFAULT_MATERIAL, LIMITS, MODULES, buildCabinet, type CabinetSpec, type Zone } from '@acik-dolap/engine';
import { checkCabinet, loadKernel, type Kernel } from '../src/index.ts';

/** Kuralların izin verdiği her dolap geometri denetiminden de geçmeli. ADET ve TOHUM ortam değişkeniyle büyütülebilir. */
const BODIES = MODULES.filter((d) => !d.create().space);
const N = Number(process.env.ADET ?? 60), SEED = Number(process.env.TOHUM ?? 1);
let k: Kernel;
beforeAll(async () => { k = await loadKernel(); });
function rng(a: number) { return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

it(`${N} rastgele dolap`, { timeout: 120_000 }, () => {
  const r = rng(SEED), int = (a: number, b: number) => a + Math.floor(r() * (b - a + 1)), pick = <T,>(v: readonly T[]) => v[int(0, v.length - 1)]!;
  let done = 0, tried = 0; const why = new Map<string, number>(); const bad: string[] = [];
  const zone = (h: Zone['h']): Zone => { const kind = pick(['door', 'drawers', 'open'] as const); return kind === 'door' ? { kind, h, doors: pick([1, 2]), hinge: pick(['left', 'right']), shelves: int(0, 4) } : kind === 'drawers' ? { kind, h, drawers: int(1, 5), split: pick(['equal', 'topSmall'] as const) } : { kind, h, shelves: int(0, 4) }; };
  while (done < N && tried++ < N * 40) {
    const s: CabinetSpec = pick(BODIES).create(), l = LIMITS[s.mount]; s.W = int(l.W[0], l.W[1]); s.D = int(l.D[0], l.D[1]); s.H = int(l.H[0], l.H[1]);
    if (!s.blind && !['fridge', 'oven', 'tallOven'].includes(s.type)) { const n = int(1, s.mount === 'tall' ? 4 : 2), auto = int(0, n - 1); s.zones = Array.from({ length: n }, (_, i) => zone(i === auto ? 'auto' : int(80, 700))); }
    if (s.blind) s.blind = { side: pick(['left', 'right']), w: int(300, 700) };
    if (s.mount === 'base') s.hob = r() < 0.3;
    s.covers = { left: r() < 0.3, right: r() < 0.3, back: s.mount === 'base' && r() < 0.3 };
    if (s.blind) s.zones = [{ kind: 'door', h: 'auto', doors: 1, hinge: s.blind.side === 'left' ? 'right' : 'left', shelves: int(0, 3) }];
    if (s.backCutout) s.backCutout.w = s.W - 30 - 240 - (s.covers.left ? 18 : 0) - (s.covers.right ? 18 : 0);
    // kapak modeli, arkadan geçen tesisat ve arkadaki kolon
    const door = pick([undefined, undefined, 'shaker', 'line', 'lambri', 'glass', 'slim', 'step', 'arch', 'narrow', 'flute', 'cottage', 'grid'] as const); if (door) s.door = door; s.paint = r() < 0.2;
    if (!s.covers.back) { if (r() < 0.5) s.pass = Array.from({ length: int(1, 3) }, () => { const kind = pick(['water', 'drain', 'power', 'gas'] as const); return { kind, x: int(0, s.W), z: int(0, s.H), w: int(90, 300), h: int(90, 200) }; }); if (r() < 0.3) { s.setback = int(20, 200); if (s.mount === 'wall') s.hang = [int(0, 60), s.W - int(0, 60)]; } }
    const t = pick([17, 17.5, 18, 18.4, 18.6]), c = buildCabinet(s, { ...DEFAULT_MATERIAL, t, tFront: pick([16, 18, 22]), fit: { ...DEFAULT_MATERIAL.fit, hingeCup: pick(['45x9.5', '48x6', '52x5.5', 'none'] as const) } });
    const err = c.notices.filter((n) => n.level === 'error'); if (err.length) { for (const e of err) why.set(e.code === 'ops' ? e.text.slice(0, 70) : e.code, (why.get(e.code) ?? 0) + 1); continue; }
    done++; const q = checkCabinet(k, c, { motionStep: 4 }), p = [...q.clashes, ...q.driver, ...q.motion].map((x) => `${x.a} × ${x.b} = ${x.volume.toFixed(1)}`);
    if (q.maxPilotOffset > 1.75) p.push(`pilot ${q.maxPilotOffset.toFixed(2)}`); if (q.minTip < t - 13.4) p.push(`uç ${q.minTip}`); if (q.outside.length) p.push(...q.outside);
    for (const [n, v] of Object.entries(q.pieces)) if (v !== 1) p.push(`${n} ${v} parçaya bölündü`);
    if (p.length) bad.push(`${JSON.stringify(s)} t=${t}: ${p.slice(0, 4).join('; ')} (${p.length})`);
  }
  if (process.env.NEDEN) process.stderr.write(JSON.stringify([...why], null, 1));
  expect(done).toBe(N); expect(bad).toEqual([]);
});
