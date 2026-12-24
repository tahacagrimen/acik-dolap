import { describe, expect, it } from 'vitest';
import { DEFAULT_MATERIAL, MODULES, buildCabinet, cutPart, pocketPath, type CutPart, type DoorModel, type Vec2 } from '@acik-dolap/engine';
import { toSheet, type Placement } from '@acik-dolap/nesting';
import { emptyProject, newItem, produce, produceTrial, sampleProject } from '@acik-dolap/planner';
import { DEFAULT_CAM, camOptions, cutMinutes, faceDxf, faceGcode, faceLayer, mate, minutes, placedCuts, programs, readTrial, sheetGcode, simulate, type CamOptions } from '../src/index.ts';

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
/** Gerçek çapıyla çalışan takım, anma çapındaki takımın açtığı yeri açmalı */
describe('gerçek freze çapı', () => {
  const real = [['bilenmiş', 9.5, 3.8], ['3/8 ve 1/8 inç', 9.525, 3.175], ['8 ve 3 mm', 8, 3], ['salgılı', 10.2, 4]] as const;
  /** Takımın geçtiği doğru parçaları; yaylar ince kirişlere bölünür */
  const track = (lines: string[]) => {
    const o: { a: Vec2; b: Vec2; z: number }[] = []; let x = 0, y = 0, z = 15;
    for (const l of lines) { const v = (k: string) => { const q = new RegExp(`${k}(-?[\\d.]+)`).exec(l); return q ? Number(q[1]) : undefined; }, X = v('X') ?? x, Y = v('Y') ?? y, Z = v('Z') ?? z, top = X === x && Y === y ? Math.min(z, Z) : Math.max(z, Z); if (!/^G[013] /.test(l)) continue;
      if (l.startsWith('G3')) { const c = [x + v('I')!, y + v('J')!] as const, R = Math.hypot(v('I')!, v('J')!), f0 = Math.atan2(y - c[1], x - c[0]), at = (i: number): Vec2 => [c[0] + R * Math.cos(f0 + (Math.PI * i) / 64), c[1] + R * Math.sin(f0 + (Math.PI * i) / 64)]; for (let i = 0; i < 64; i++) o.push({ a: at(i), b: at(i + 1), z: top }); } else o.push({ a: [x, y], b: [X, Y], z: top });
      [x, y, z] = [X, Y, Z]; }
    return o.filter((q) => q.z < 0);
  };
  const far = ([x, y]: Vec2, a: Vec2, b: Vec2) => { const dx = b[0] - a[0], dy = b[1] - a[1], q = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a[0] - q * dx, y - a[1] - q * dy); };
  /** Her işlemin ve parçanın kenarının 0,06 mm içi ve dışı: derinliği tutmayan nokta sayısı. cam programın bildiği, d10 ve d4 makinedeki çaptır. */
  const wrong = (cuts: CutPart[], cam: CamOptions, d10: number, d4: number, skip: (z: number, e: number) => boolean = () => false) => {
    let bad = 0, seen = 0, off = ''; const g = 0.06;
    for (const cut of cuts) {
      const T = programs([{ cut, at: { id: 'a', x: 0, y: 0, w: cut.w, h: cut.h, rot: false }, label: 'x' }], cut.t, { ...cam, tabs: false }).map((p) => ({ r: (p.cutter.d === 10 ? d10 : p.cutter.d === 4 ? d4 : 3) / 2, seg: track(p.lines) })), pts: Vec2[] = [];
      for (const o of cut.ops) {
        if (o.kind === 'hole') for (let i = 0; i < 12; i++) for (const s of [-g, g]) pts.push([o.at[0] + (o.d / 2 + s) * Math.cos(i / 1.9), o.at[1] + (o.d / 2 + s) * Math.sin(i / 1.9)]);
        if (o.kind === 'line') { const L = Math.hypot(o.b[0] - o.a[0], o.b[1] - o.a[1]), u = [(o.b[0] - o.a[0]) / L, (o.b[1] - o.a[1]) / L] as const, R = o.tool / 2; for (const s of [-g, g]) { for (let i = 0; i <= 8; i++) for (const n of [-1, 1]) pts.push([o.a[0] + (u[0] * L * i) / 8 - u[1] * n * (R + s), o.a[1] + (u[1] * L * i) / 8 + u[0] * n * (R + s)]); for (const f of [-1, -0.5, 0, 0.5, 1]) for (const [c, m] of [[o.a, -1], [o.b, 1]] as const) pts.push([c[0] + (R + s) * m * (u[0] * Math.cos(f) - u[1] * Math.sin(f)), c[1] + (R + s) * m * (u[1] * Math.cos(f) + u[0] * Math.sin(f))]); } }
      }
      for (let i = 1; i < 12; i++) for (const s of [-g, g]) pts.push([-s, (cut.h * i) / 12], [cut.w + s, (cut.h * i) / 12], [(cut.w * i) / 12, -s], [(cut.w * i) / 12, cut.h + s]);
      for (const p of pts) {
        const [x, y] = p, out = x < 0 || y < 0 || x > cut.w || y > cut.h, e = out ? { z: -cut.t - cam.through, edge: 1 } : expected(cut, x, y); if (e.edge < g * 0.9 || Number.isNaN(e.z) || (out && Math.min(x, y, cut.w - x, cut.h - y) < -g * 1.1)) continue;
        const z = T.reduce((m, t) => t.seg.reduce((k, q) => (q.z < k && far(p, q.a, q.b) <= t.r ? q.z : k), m), 0); if (skip(z, e.z)) continue; seen++; if (Math.abs(z - e.z) > 0.01) { bad++; off ||= `${cut.part.name} (${x.toFixed(2)},${y.toFixed(2)}) beklenen ${e.z} çıkan ${z}`; }
      }
    }
    return { bad, seen, off };
  };
  /** Deneme köşesi ve örnek mutfaktaki her parça türünden, işlemi en çeşitli olanı */
  const shapes = (() => { let o: CutPart[] | undefined; return () => (o ??= [...produceTrial(emptyProject()).shapes.map((q) => q.cut), ...produce(sampleProject()).shapes.map((q) => q.cut).reduce((m, c) => { const kinds = (x: CutPart) => new Set(x.ops.map((k) => k.name)).size, e = m.get(c.part.role); return !e || kinds(c) > kinds(e) ? m.set(c.part.role, c) : m; }, new Map<string, CutPart>()).values()]); })();
  it.each([['anma', 10, 4] as const, ...real.slice(0, 3), ['az aşınmış', 9.9, 3.95] as const])('%s çap: her parça türünde kenarlar 0,06 mm içinde', (_, dia10, dia4) => { const q = wrong(shapes(), { ...DEFAULT_CAM, dia10, dia4 }, dia10, dia4); expect(q.off).toBe(''); expect(q.seen).toBeGreaterThan(3000); }, 20_000);
  it('salgılı takımda yuvanın eni ve parça ölçüsü tam kalır', () => { const q = wrong(shapes(), { ...DEFAULT_CAM, dia10: 10.2 }, 10.2, 4, (z, e) => z < e); expect(q.off).toBe(''); const only = shapes().map((c) => ({ ...c, ops: c.ops.filter((o) => o.kind === 'line' && o.name === 'Arka yuva') })).filter((c) => c.ops.length); expect(wrong(only, { ...DEFAULT_CAM, dia10: 10.2 }, 10.2, 4).off).toBe(''); }, 20_000);
  it('düzeltme yapılmazsa aynı denetim kalır', () => { const c = shapes().slice(0, 5); for (const [a, b] of [[9.8, 4], [10.2, 4], [10, 3.8]] as const) expect(wrong(c, DEFAULT_CAM, a, b).bad).toBeGreaterThan(20); });
  it.each(real.slice(2).flatMap(([n, dia10, dia4]) => cases.map(([p, role, rot]) => [`${n}, ${p}`, role, rot, dia10, dia4] as const)))('%s: aynı parça çıkar', (_, role, rot, dia10, dia4) => {
    const c = buildCabinet(spec(role.startsWith('drawer') ? 'Çekmeceli alt dolap' : role === 'back' ? 'Evye dolabı' : 'Tek kapaklı alt dolap', role === 'back' ? 600 : 400)), part = cutPart(c.parts.find((p) => p.role === role)!, DEFAULT_MATERIAL), o: CamOptions = { ...DEFAULT_CAM, tabs: false, dia10, dia4 };
    const at: Placement = { id: 'a', x: 14, y: 16, w: rot ? part.h : part.w, h: rot ? part.w : part.h, rot }, P = programs([{ cut: part, at, label: 'D1-1' }], part.t, o), cell = 0.5, s = simulate(P.map((p) => ({ text: p.lines.join('\n'), d: p.d })), at.w + 32, at.h + 32, cell);
    expect(P.map((p) => p.d).filter((d) => d !== 3 || dia4 === 3)).toEqual(expect.arrayContaining([dia10])); expect(s.crashes).toBe(0); let bad = 0, seen = 0, off = '';
    // kalın takım tek kanalı daraltamaz: orada fark takımın fazlası kadardır
    const tol = 0.75 + Math.max(0, (dia10 - 10) / 2);
    for (let y = 0.75; y < part.h; y += 1.5) for (let x = 0.75; x < part.w; x += 1.5) { const e = expected(part, x, y); if (e.edge < tol || Number.isNaN(e.z)) continue; const [X, Y] = toSheet(at, [x, y]), z = s.z[Math.floor(Y / cell) * s.nx + Math.floor(X / cell)]!; seen++; if (Math.abs(z - e.z) > 0.05) { bad++; off ||= `(${x},${y}) beklenen ${e.z} çıkan ${z}`; } }
    expect(seen).toBeGreaterThan(4000); expect(off).toBe(''); expect(bad).toBe(0);
  }, 20_000);
  /** Yan parçadaki arka yuvanın kesilen genişliği */
  const groove = (cam: CamOptions, d: number) => {
    const r = produceTrial(emptyProject()), st = r.stocks[0]!, C = placedCuts(r, st, 0), side = C.find((c) => c.cut.part.role === 'side')!, line = side.cut.ops.filter((o) => o.kind === 'line' && o.name === 'Arka yuva').map((o) => (o.kind === 'line' ? o.a[0] : 0)), P = programs([side], st.t, cam).filter((p) => p.cutter.d === 10), s = simulate(P.map((p) => ({ text: p.lines.join('\n'), d })), 600, 600, 0.05 * 4);
    let n = 0; for (let x = Math.min(...line) - 8; x < Math.max(...line) + 8; x += 0.05) { const [X, Y] = toSheet(side.at, [x, side.cut.h / 2]); if (s.z[Math.floor(Y / s.cell) * s.nx + Math.floor(X / s.cell)]! < -2.9) n++; } return n * 0.05;
  };
  it('ölçülen yuvadan takımın çapı bulunur, ikinci kesim doğru çıkar', () => {
    const t = 18, first = groove(DEFAULT_CAM, 9.5); expect(first).toBeLessThan(18); // panel girmez
    const q = readTrial(DEFAULT_CAM, t, 17.8, 3.4); expect(q).toEqual({ dia10: 9.5, ok: true, play: -0.2, deep: 0.4 });
    expect(Math.abs(groove(camOptions({ ...DEFAULT_CAM, dia10: q.dia10 }), 9.5) - 18.3)).toBeLessThan(0.25);
    // ikinci denemede yuva tam çıkarsa ayar değişmez
    expect(readTrial({ dia10: 9.5 }, t, 18.3).dia10).toBe(9.5); expect(readTrial(DEFAULT_CAM, t, 12).ok).toBe(false);
  });
  it('yuvanın iki çizgisi birbirini, tek kanal kimseyi bulur', () => {
    const c = buildCabinet(spec('Evye dolabı', 600)); let pair = 0, lone = 0;
    for (const p of c.parts) { const { ops } = cutPart(p, DEFAULT_MATERIAL); for (const o of ops) if (o.kind === 'line') { const m = mate(o, ops); if (['Yuva', 'Arka yuva', 'Kuşak yuvası'].includes(o.name)) { pair++; expect(Math.abs(m), o.name).toBeCloseTo(8.3, 3); } else { lone++; expect(m, o.name).toBe(0); } } } expect(pair).toBeGreaterThan(8); expect(lone).toBeGreaterThan(8);
  });
  it('anma çapında program değişmez, dosya adı ve başlık gerçek çapı söyler', () => {
    const r = produceTrial(emptyProject()), st = r.stocks[0]!, g = sheetGcode(r, st, 0, camOptions({ dia10: 9.5 })), h = sheetGcode(r, st, 0); expect(h.some((x) => x.name.endsWith('_d10'))).toBe(true); expect(h.find((x) => x.name.endsWith('_d10'))!.text).not.toMatch(/G3 .* J(?!0 )/);
    const w = g.find((x) => x.name.endsWith('_d9.5'))!; expect(w.text).toContain('(9.5 mm parmak freze)'); const m = minutes(w.text); expect(m).toBeLessThan(minutes(h.find((x) => x.name.endsWith('_d10'))!.text) * 1.5); expect(cutMinutes(r, { dia10: 9.5 })).toBeGreaterThan(cutMinutes(r));
  });
  it('yay uçları GRBL payının içinde: iki yarıçap 0,005 mm’den az ayrılır', () => {
    const r = produce(sampleProject()), st = r.stocks[0]!; for (const g of sheetGcode(r, st, 0, camOptions({ dia10: 9.37, dia4: 3.175 }))) { let x = 0, y = 0; for (const l of g.text.split('\n')) { const v = (k: string) => { const q = new RegExp(`${k}(-?[\\d.]+)`).exec(l); return q ? Number(q[1]) : undefined; }; if (/^G[0-3] /.test(l)) { const X = v('X') ?? x, Y = v('Y') ?? y; if (l.startsWith('G3')) { const cx = x + v('I')!, cy = y + v('J')!; if (Math.abs(Math.hypot(X - cx, Y - cy) - Math.hypot(v('I')!, v('J')!)) > 0.005) throw new Error(l); } [x, y] = [X, Y]; } } }
  });
  it('sınır dışı çap en yakın sınıra çekilir', () => { expect(camOptions({ dia10: 6, dia4: 9 })).toMatchObject({ dia10: 8, dia4: 4.2 }); expect(camOptions({ dia10: NaN }).dia10).toBe(10); });
});

describe('kapak deseni: ikinci yüzün programı', () => {
  const made = (door: DoorModel) => { const p = emptyProject(); p.style.door = door; p.items.push(newItem(p, 'base1', 0, 300, 'a'), newItem(p, 'drawer', 0, 1200, 'b')); if (door === 'arch') p.items.push(newItem(p, 'wall', 0, 300, 'c')); return produce(p); };
  /** Desenin istenen derinliği ve en yakın kenarına uzaklık; x kapağın dış yüzüne bakanın solundan. Cebin köşesi 5 mm yuvarlaktır. */
  const want = (s: ReturnType<typeof made>['shapes'][number]) => {
    const seg = (x: number, y: number, a: Vec2, b: Vec2) => { const dx = b[0] - a[0], dy = b[1] - a[1], q = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a[0] - q * dx, y - a[1] - q * dy); };
    const F = s.part.face!.map((o) => ({ r: o.kind === 'line' ? o.tool / 2 : o.r, depth: o.depth, p: o.kind === 'line' ? [o.a, o.b] : pocketPath(o, o.r, 6), fill: o.kind === 'pocket' }));
    return (x: number, y: number) => { let z = 0, edge = Infinity; for (const { r, depth, p, fill } of F) { let d = Infinity, odd = false; p.forEach((a, i) => { const b = p[(i + 1) % p.length]!; d = Math.min(d, seg(x, y, a, b)); if (a[1] > y !== b[1] > y && x < a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1])) odd = !odd; }); const e = (fill && odd ? -d : d) - r; edge = Math.min(edge, Math.abs(e)); if (e < 0) z = Math.min(z, -depth); } return { z, edge }; };
  };
  it.each([['shaker', 10, ['d10']], ['shaker', 9.5, ['d9.5']], ['slim', 10, ['d10']], ['step', 10, ['d10']], ['arch', 10, ['d10']], ['arch', 9.5, ['d9.5']], ['line', 10, ['d4']], ['lambri', 10, ['d4']], ['narrow', 10, ['d4']], ['flute', 10, ['d10']], ['flute', 9.8, ['d9.8']], ['cottage', 10, ['d10', 'd4']], ['cottage', 9.6, ['d9.6', 'd4']]] as [DoorModel, number, string[]][])('%s, freze Ø%s: işlenen yüzey istenen derinlikte, desen dışına dokunulmaz', (door, dia10, files) => {
    const r = made(door), cut = r.shapes.filter((s) => s.part.face?.length); expect(cut.length).toBeGreaterThan(0); if (door === 'arch') expect(cut.some((s) => s.part.face!.some((o) => o.kind === 'pocket' && o.arch))).toBe(true);
    for (const s of cut) {
      const g = faceGcode(r, s, camOptions({ dia10 })), M = 20, cell = 0.5, [w, h] = s.part.size, e0 = want(s); expect(g.map((q) => q.name)).toEqual(files);
      for (const q of g) { expect(q.text).not.toMatch(/NaN|undefined|Infinity|[^\x00-\x7f]/); if (door !== 'flute' || dia10 === 10) expect(q.text).not.toMatch(/^G[23] /m); }
      // benzetim levhanın sol alt köşesinden başlar; program kapağın dışına taşar. Programlar verildikleri sırayla çalışır
      const sim = simulate(g.map((q) => ({ text: q.text.replace(/([XY])(-?[\d.]+)/g, (_, k: string, v: string) => `${k}${Number(v) + M}`), d: Number(q.name.slice(1)) })), w + 2 * M, h + 2 * M, cell); let bad = 0, off = '', deep = 0; expect(sim.crashes).toBe(0);
      for (let y = 1; y < h; y += 1.9) for (let x = 1; x < w; x += 1.7) { const e = e0(x, y); if (e.edge < 1.1) continue; const q = sim.z[Math.floor((y + M) / cell) * sim.nx + Math.floor((x + M) / cell)]!; if (e.z) deep++; if (Math.abs(q - e.z) > 0.02) { bad++; off ||= `${s.part.name} (${x.toFixed(1)}, ${y.toFixed(1)}) beklenen ${e.z} çıkan ${q}`; } }
      expect(deep).toBeGreaterThan(20); expect(off).toBe(''); expect(bad).toBe(0);
      const dxf = faceDxf(s.part, 'x'); for (const o of s.part.face!) expect(dxf).toContain(faceLayer(o)); expect(dxf).toContain('KESIM_DIS');
    }
  }, 20_000);
  it('çerçeveli lambride göbek önce açılır: ince freze dolu malzemeye tam boy dalmaz, sıra programda yazar', () => { const r = made('cottage'), s = r.shapes.find((q) => q.part.face?.length)!, g = faceGcode(r, s, DEFAULT_CAM); expect(g.map((q) => q.name)).toEqual(['d10', 'd4']); expect(g[1]!.text).toContain('Once 10 mm programini calistir'); expect(g[0]!.text).not.toContain('Once'); });
  it('desen yalnız ikinci programdadır: asıl levhanın çiziminde ve programında yoktur', () => { const r = made('lambri'); for (const s of r.shapes) for (const o of s.cut.ops) expect(o.name).not.toMatch(/oluğu|Çizgi|Çerçeve/); expect(r.stocks.map((s) => s.key)).toEqual(['govde-18', 'ham-18']); });
});
