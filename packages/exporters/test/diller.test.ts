import { DIL_LISTESI, type Dil } from '@acik-dolap/dil';
import { paketOku, tablolar, SIRA } from '@acik-dolap/dil/sozluk';
import { loadKernel } from '@acik-dolap/geometry';
import { strFromU8 } from 'fflate';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { afterAll, describe, expect, it, vi } from 'vitest';

/** Bütün üretim çıktısı her dilde baştan hazırlanır: çevrilmemiş söz kalmamalı, kesilen parça değişmemeli */
const req = createRequire(import.meta.url), font = (n: string) => new Uint8Array(readFileSync(req.resolve(`dejavu-fonts-ttf/ttf/${n}.ttf`))), fonts = { regular: font('DejaVuSans'), bold: font('DejaVuSans-Bold') }, g = globalThis as { __acikDolapDil?: unknown };
const kernel = loadKernel();
async function uret(d: Dil) {
  const k = await kernel;
  const eksik = new Set<string>(), { metin } = paketOku(d); vi.resetModules();
  if (d === 'tr') delete g.__acikDolapDil; else g.__acikDolapDil = { dil: d, metin: new Proxy(metin, { get: (t, k) => { if (typeof k === 'string' && !(k in t)) eksik.add(k); return t[k as string]; } }) };
  const E = await import('@acik-dolap/engine'), P = await import('@acik-dolap/planner'), X = await import('../src/index.ts');
  // hazır mutfak, bütün dolap tipleri, bütün kapak modelleri, bütün tesisat ve sorunlu dolaplar
  const modeller = P.emptyProject(); modeller.room.pts = P.rectangle(9000, 6000); modeller.items = [];
  const tipler = E.MODULES.map((m) => m.create()), kapaklar = (Object.keys(E.DOOR_NAMES) as (keyof typeof E.DOOR_NAMES)[]).flatMap((m) => (['base1', 'drawer', 'wallLift'] as const).map((t) => ({ ...E.moduleDef(t).create(), door: m }))), mat = P.material(modeller);
  const bozuk = tipler.flatMap((s) => [{ ...s, W: 90 }, { ...s, H: 260 }, { ...s, D: 140 }, { ...s, zones: s.zones.map((z) => ({ ...z, shelves: 9, drawers: 9, hinge: 'top' as const })) }, { ...s, pass: Object.keys(E.PASS).map((kind, i) => ({ kind: kind as keyof typeof E.PASS, x: 80 + i * 130, z: 60 + i * 40, w: 130, h: 130 })) }, { ...s, covers: { left: true, right: true, back: true } }]);
  const adimlar = [...tipler, ...kapaklar, ...bozuk].map((s) => { try { const c = E.buildCabinet(s, mat); return [...c.notices.map((n) => n.text), ...c.parts.flatMap((p) => [p.name]), ...c.hardware.flatMap((h) => [h.name, h.note ?? '']), ...E.guideSteps(c).flatMap((q) => [q.title, q.text, q.section])]; } catch { return []; } }).flat();
  const p = P.TEMPLATES[0]!.make(); p.name = 'X'; const r = P.produce(p), f = await X.bundle(p, { kernel: k, fonts, dialects: ['grbl', 'mach3'], site: 'https://ornek.test/' }), atolye = await X.workshopFiles(r, fonts);
  const metinler = [...f].filter(([n]) => /\.(txt|csv|dxf|nc|svg)$/.test(n)).map(([n, b]): [string, string] => [n, strFromU8(b)]);
  return { eksik: [...eksik], r, f, atolye, metinler, adimlar, sablonlar: P.TEMPLATES.flatMap((t) => Object.values(t).filter((v): v is string => typeof v === 'string' && v !== t.id)) };
}
afterAll(() => { delete g.__acikDolapDil; vi.resetModules(); });
const sekil = (q: Awaited<ReturnType<typeof uret>>) => q.r.shapes.map((s) => ({ code: s.code, w: s.cut.w, h: s.cut.h, ops: s.cut.ops, face: s.part.face, at: s.pieces.map((v) => v.label) })), dxf = (q: Awaited<ReturnType<typeof uret>>) => q.metinler.filter(([n]) => n.endsWith('.dxf')).map(([, t]) => t.replace(/^[^\n]*[^\d\s.-][^\n]*$/gm, '')), nc = (q: Awaited<ReturnType<typeof uret>>) => q.metinler.filter(([n]) => n.endsWith('.nc')).map(([, t]) => t.replace(/\([^)]*\)/g, ''));
const tr = uret('tr');

describe.each(DIL_LISTESI.filter((d) => d !== 'tr'))('%s', (d) => {
  const hazir = tr.then(() => sira(d)), i = SIRA.indexOf(d as 'en');
  it('çevirisi olmayan söz yok', async () => { expect((await hazir).eksik).toEqual([]); }, 60_000);
  it('kesilen parçalar, çizimler ve takım yolları Türkçedekiyle aynı', async () => { const a = await tr, b = await hazir; expect(sekil(b)).toEqual(sekil(a)); expect(dxf(b)).toEqual(dxf(a)); expect(nc(b)).toEqual(nc(a)); expect([b.f.size, b.atolye.size]).toEqual([a.f.size, a.atolye.size]); }, 60_000);
  it('dosya adlarında ve metinlerde Türkçe söz kalmadı', async () => {
    const b = await hazir, words = (s: string) => s.match(/\p{L}{4,}/gu) ?? [], turk = new Set<string>(), kendi = new Set<string>(), low = (s: string) => s.toLocaleLowerCase('tr');
    for (const [, t] of tablolar()) for (const [k, v] of Object.entries(t)) { for (const w of words(k)) turk.add(low(w)); for (const w of words(v[i]!)) { kendi.add(low(w)); kendi.add(w.toLowerCase()); } }
    const bad = new Set<string>(); for (const [n, t] of [...[...b.f.keys(), ...b.atolye.keys()].map((n): [string, string] => ['dosya adı', n]), ...b.metinler, ...b.adimlar.map((t): [string, string] => ['adım', t]), ...b.sablonlar.map((t): [string, string] => ['şablon', t])]) for (const w of words(t)) if ((turk.has(low(w)) || /[ğış]/.test(w)) && !kendi.has(low(w)) && !kendi.has(w.toLowerCase())) bad.add(`${n}: ${w}`);
    expect([...bad]).toEqual([]); for (const n of [...b.f.keys(), ...b.atolye.keys()]) expect(n).toMatch(/^[A-Za-z0-9._/-]+$/);
  }, 60_000);
});
/** Diller sırayla hazırlanır: sözlük tek bir genel değişkende durur */
let son: Promise<unknown> = tr; function sira(d: Dil) { const p = son.then(() => uret(d)); son = p.catch(() => undefined); return p; }
