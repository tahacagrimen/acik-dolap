import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { unzipSync, strFromU8 } from 'fflate';
import { PDFDocument } from 'pdf-lib';
import { beforeAll, describe, expect, it } from 'vitest';
import { checkCabinet, loadKernel, type Kernel } from '@acik-dolap/geometry';
import { DEFAULT_AUTO, at, autoLayout, labels, lights, newItem, parseProject, roomForm, produce, produceTrial, sampleProject, emptyProject, type Offcut, type Project } from '@acik-dolap/planner';
import { glb } from '../src/glb.ts';
import { CAM_PRESETS, SINGLES, DEFAULT_CAM, ProductionError, bundle, camOptions, cutMinutes, installSteps, layerRow, minutes, partDxf, programs, placedCuts, sheetGcode, shopRows, shopTotal, simulate, single, trialFiles, zip, type Single } from '../src/index.ts';

const req = createRequire(import.meta.url), font = (n: string) => new Uint8Array(readFileSync(req.resolve(`dejavu-fonts-ttf/ttf/${n}.ttf`))), fonts = { regular: font('DejaVuSans'), bold: font('DejaVuSans-Bold') };
let k: Kernel; beforeAll(async () => { k = await loadKernel(); });
const pages = async (d: Uint8Array) => (await PDFDocument.load(d)).getPageCount();

describe('dosya paketi', () => {
  let f: Map<string, Uint8Array>, p: Project;
  beforeAll(async () => { p = sampleProject(); f = await bundle(p, { kernel: k, fonts, dialects: ['grbl', 'mach3'] }); }, 60_000);
  it('beklenen her dosya var ve dolu', () => {
    for (const n of ['pdf/teknik-cizimler.pdf', 'pdf/montaj-kilavuzu.pdf', 'pdf/yerlesim-plani.pdf', 'pdf/satin-alma.pdf', 'pdf/kenar-bantlama.pdf', 'pdf/qr-etiketler.pdf', 'pdf/atolye-notu.pdf', 'listeler/listeler.xlsx', 'model/mutfak.glb', 'proje.json', 'BENIOKU.txt', 'deneme-kosesi/deneme-levha.dxf', 'deneme-kosesi/OKU.txt']) expect(f.get(n)?.length, n).toBeGreaterThan(300);
    for (const [n, d] of f) { expect(n).toMatch(/^[A-Za-z0-9._/-]+$/); if (/\.(nc|dxf|svg|csv|txt)$/.test(n)) expect(strFromU8(d), n).not.toMatch(/NaN|undefined|\[object|Infinity/); }
    expect(Object.keys(unzipSync(zip(f))).length).toBe(f.size);
  });
  it('proje dosyası aynı tasarımı geri açar', () => { const q = parseProject(JSON.parse(strFromU8(f.get('proje.json')!))); expect(q).toEqual(p); });
  it('yerleşim planında her duvar ve tezgâh için sayfa var', async () => { expect(await pages(f.get('pdf/yerlesim-plani.pdf')!)).toBe(1 + 2 + produce(p).worktop.length); });
});
it('tek dolap seçilince yalnız onun dosyaları çıkar', async () => {
  const p = sampleProject(), id = [...labels(p)].find(([, l]) => l === 'D3')![0], f = await bundle(p, { kernel: k, fonts, only: [id] }), csv = strFromU8(f.get('listeler/kesim-listesi.csv')!);
  expect(f.has('pdf/yerlesim-plani.pdf')).toBe(false); expect(csv).toMatch(/D3-/); expect(csv).not.toMatch(/D4-|BZ-/);
}, 30_000);
it.each(Object.keys(SINGLES) as Single[])('tek dosya: %s', async (kind) => { const d = await single(kind, sampleProject(), { fonts }); expect(d.data.length).toBeGreaterThan(1000); expect(String.fromCharCode(...d.data.slice(0, 2))).toBe(d.name.endsWith('.pdf') ? '%P' : 'PK'); }, 30_000);
it('hatalı düzen dosya vermez', async () => { const p = emptyProject(); const a = newItem(p, 'base1', 0, 300, 'a'); p.items.push(a, { ...structuredClone(a), id: 'b' }); await expect(bundle(p, { kernel: k, fonts })).rejects.toBeInstanceOf(ProductionError); await expect(bundle(emptyProject(), { kernel: k, fonts })).rejects.toBeInstanceOf(ProductionError); });
it('yalnız cihaz ve dolgu da üretilebilir', async () => { const p = emptyProject(); p.items.push(newItem(p, 'dishwasher', 0, 600, 'a')); const f = await bundle(p, { kernel: k, fonts }); expect(await pages(f.get('pdf/montaj-kilavuzu.pdf')!)).toBeGreaterThan(1); });

it.each(['rect', 'cut'] as const)('LED çıtası 3D modelde de dolabın altında, delikleri duvara bakar: %s oda', (form) => {
  const e = emptyProject(), p = autoLayout({ ...e, room: { ...e.room, pts: roomForm(form, 4200, 3600) } }, { ...DEFAULT_AUTO, light: true }), d = glb(produce(p), k), v = new DataView(d.buffer, d.byteOffset), j = JSON.parse(strFromU8(d.subarray(20, 20 + v.getUint32(12, true)))) as { nodes: { name: string; mesh?: number; matrix: number[]; children?: number[] }[]; meshes: { primitives: { attributes: { POSITION: number } }[] }[]; accessors: { min: number[]; max: number[] }[] };
  const ls = lights(p); expect(ls.length).toBeGreaterThan(0); const map = (m: number[], q: number[]) => [0, 1, 2].map((r) => m[r]! * q[0]! + m[4 + r]! * q[1]! + m[8 + r]! * q[2]! + m[12 + r]!);
  const seen = j.nodes.filter((n) => /^LED-\d+[a-z]?$/.test(n.name)); expect(seen.length).toBe(ls.length);
  for (const l of ls) {
    const n = seen.find((q) => q.name === `LED-${l.part.code}`)!, c = j.nodes[n.children![0]!]!, a = j.accessors[j.meshes[c.mesh!]!.primitives[0]!.attributes.POSITION]!, W = (q: number[]) => { const [X, Y, Z] = map(n.matrix, map(c.matrix, q)); return [X! * 1000, -Z! * 1000, Y! * 1000]; }, near = (q: number[], w: number[]) => q.forEach((x, i) => expect(Math.abs(x - w[i]!), l.part.code).toBeLessThan(0.05));
    const [L, h, t] = l.part.size, wall = (x: number, y: number, z: number) => [...at(p.room, l.wall, x, y), z]; expect(a.max[0]! - a.min[0]!).toBeCloseTo(L, 1);
    near(W([L, h, 0]), wall(l.x0, l.y, l.z)); near(W([0, 0, 0]), wall(l.x1, l.y, l.z - p.style.light)); near(W([L, h, t]), wall(l.x0, l.y - p.style.tFront, l.z));
  }
}, 30_000);

describe('deneme köşesi', () => {
  it.each([17, 18, 18.6])('%s mm levhada gerçek birleşimle aynı geçer', (t) => {
    const p = emptyProject(); p.style.t = t; const r = produceTrial(p), c = checkCabinet(k, r.cabinets[0]!.cabinet);
    expect(c.clashes).toEqual([]); expect(c.driver).toEqual([]); expect(c.outside).toEqual([]); expect(c.maxPilotOffset).toBeLessThan(1.75); expect(c.minTip).toBeGreaterThan(t - 13.4);
    expect(r.pieces.size).toBe(3); expect(r.stocks[0]!.result.sheets.length).toBe(1); expect(r.stocks[0]!.result.unplaced).toEqual([]);
  });
  it('dosyaları eksiksiz', () => { const f = trialFiles(sampleProject(), ['grbl', 'mach3']); expect([...f.keys()].filter((n) => n.endsWith('.nc')).length).toBeGreaterThanOrEqual(4); for (const t of f.values()) expect(t).not.toMatch(/NaN|undefined/); });
});
describe('CNC ayarları', () => {
  it.each(CAM_PRESETS.map((q) => [q.name, q.cam] as const))('%s: benzetimde çarpma yok, geçiş adımı aşılmıyor, süre tutuyor', (_, cam) => {
    const r = produceTrial(emptyProject()), s = r.stocks[0]!, P = programs(placedCuts(r, s, 0), s.t, cam), sim = simulate(P.map((q) => ({ text: q.lines.join('\n'), d: q.cutter.d })), s.sheet.w, s.sheet.h, 2);
    expect(sim.crashes).toBe(0); expect(sim.min[2]).toBeGreaterThanOrEqual(-s.t - cam.through - 1e-6);
    const m = P.reduce((a, q) => a + minutes(q.lines.join('\n')), 0); expect(Math.abs(m - sim.seconds / 60) / m).toBeLessThan(0.05);
    // aynı noktaya inerken bir geçişte adımdan fazla dalınmaz
    for (const q of P.filter((x) => x.cutter.d === 10)) { let z = 0; const seen = new Set<number>([0]); for (const l of q.lines) { const v = /Z(-[\d.]+)/.exec(l); if (v) { z = -Number(v[1]); seen.add(z); } } const list = [...seen].sort((a, b) => a - b); list.slice(1).forEach((v, i) => expect(v - list[i]!).toBeLessThanOrEqual(cam.t10.step + 1e-6)); }
  });
  it('bozuk ayar güvenli değere döner', () => { const c = camOptions({ safe: -5, through: 99, t10: { ...DEFAULT_CAM.t10, step: 0, feed: NaN } }); expect(c.safe).toBe(5); expect(c.through).toBe(2); expect(c.t10.step).toBe(0.5); expect(c.t10.feed).toBe(DEFAULT_CAM.t10.feed); });
  it('ağır ayar daha hızlı biter', () => { const r = produceTrial(emptyProject()); expect(cutMinutes(r, CAM_PRESETS[1]!.cam)).toBeGreaterThan(cutMinutes(r, CAM_PRESETS[0]!.cam)); expect(sheetGcode(r, r.stocks[0]!, 0, { ...DEFAULT_CAM, dialect: 'mach3' }).length).toBe(1); });
});
describe('satın alma', () => {
  it('aynı vida tek satır, toplam doğru', () => {
    const p = sampleProject(), r = produce(p), rows = shopRows(r); expect(rows.filter((q) => q.name.startsWith('Sunta vidası')).length).toBe(1); expect(rows.find((q) => q.key === 'vida')!.qty).toBe(r.hardware.filter((h) => h.key.startsWith('vida')).reduce((a, h) => a + h.qty, 0)); expect(new Set(rows.map((q) => q.key)).size).toBe(rows.length);
    p.prices = { vida: 0.5, mentese: 40 }; const q = shopRows(produce(p)), v = q.find((x) => x.key === 'vida')!, m = q.find((x) => x.key === 'mentese')!; expect(v.sum).toBeCloseTo(v.qty * 0.5); expect(shopTotal(q)).toEqual({ sum: v.sum! + m.sum!, missing: q.length - 2 });
  });
  it('kurulum sırası yalnız projedeki işleri yazar', () => { const p = emptyProject(); p.items.push(newItem(p, 'base1', 0, 300, 'a')); const t = installSteps(produce(p)).map((s) => s[0]); expect(t).toContain('Tezgâhı koy'); expect(t).not.toContain('Önce üst dolapları as'); expect(t).not.toContain('Adayı zemine sabitle'); });
});
describe('atölye paketi', () => {
  const open = async (p: Project, only?: string[], own?: Offcut[]) => unzipSync((await single('atolye', p, { fonts, ...(only ? { only } : {}), ...(own ? { own } : {}) })).data);
  it('her levha ve parça çizimi, not, listeler ve deneme köşesi var; fiyat, oda ve proje dosyası yok', async () => {
    const p = sampleProject(); p.prices = { vida: 0.5 }; const f = await open(p), n = Object.keys(f), r = produce(p);
    expect(n.filter((x) => x.startsWith('dxf/levhalar/')).length).toBe(r.stocks.reduce((a, s) => a + s.result.sheets.length, 0)); expect(n.filter((x) => x.startsWith('dxf/parcalar/')).length).toBe(r.shapes.length);
    for (const x of ['ATOLYE-NOTU.pdf', 'kesim-listesi.xlsx', 'teknik-cizimler.pdf', 'kenar-bantlama.pdf', 'deneme-kosesi/deneme-levha.dxf']) expect(f[x]?.length, x).toBeGreaterThan(300);
    expect(n.some((x) => /proje|satin|fiyat|yerlesim-plani|montaj|\.nc$/.test(x))).toBe(false); const book = Object.values(unzipSync(f['kesim-listesi.xlsx']!)).map((d) => strFromU8(d)).join(''); expect(book).not.toMatch(/fiyat|Tutar/i); expect(await pages(f['ATOLYE-NOTU.pdf']!)).toBeLessThanOrEqual(2);
  });
  it('tek dolapta ve elde kalan levhada da hazırlanır', async () => { const p = sampleProject(), one = p.items.find((i) => i.spec.type === 'base1' || i.spec.type === 'drawer')!; expect(Object.keys(await open(p, [one.id])).filter((x) => x.startsWith('dxf/parcalar/')).length).toBe(produce(p, undefined, [one.id]).shapes.length); expect(Object.keys(await open(p, [one.id], [{ finish: 'beyaz', t: 18, w: 1600, h: 900, qty: 2 }])).some((x) => x.includes('elde-kalan'))).toBe(true); });
  it('çizimdeki her katmanın notta karşılığı var', () => { const r = produce(sampleProject()); for (const s of r.shapes) for (const o of s.cut.ops) { const [k, name, tool, depth] = layerRow(o); expect(partDxf(s.cut, 'x')).toContain(String(k)); expect(String(name).length * String(tool).length * String(depth).length).toBeGreaterThan(0); } });
  it('hatalı düzende paket verilmez', async () => { const p = emptyProject(); const a = newItem(p, 'base1', 0, 300, 'a'); p.items.push(a, { ...structuredClone(a), id: 'b' }); await expect(open(p)).rejects.toThrow(ProductionError); });
});
it('ölçüler listede virgülle yazılır, tezgâh arası alanıyla listelenir', () => {
  const p = sampleProject(); p.style.t = 17.8; const rows = shopRows(produce(p)); for (const q of rows) expect(q.name, q.name).not.toMatch(/\d\.\d/); expect(rows.find((q) => q.key === 'tezgah-arasi')).toMatchObject({ unit: 'm²', qty: 4 }); expect(rows.find((q) => q.key === 'govde-17.8')!.name).toContain('17,8 mm');
  delete p.style.splash; expect(shopRows(produce(p)).some((q) => q.key === 'tezgah-arasi')).toBe(false); expect(installSteps(produce(p)).map((s) => s[0])).not.toContain('Tezgâh arasını kapla');
});

describe('camlı ve desenli kapaklar', () => {
  const p = sampleProject(); p.style.door = 'shaker'; for (const i of p.items) if (i.spec.mount === 'wall' && !i.spec.space) i.spec.door = 'glass'; const r = produce(p), shop = shopRows(r), faces = r.shapes.filter((s) => s.part.face?.length);
  it('satın almada cam ölçüsüyle, ham levha ve boya alanıyla yazar; kapak bandı yazmaz', () => {
    const cam = shop.filter((q) => q.key.startsWith('cam-')), doors = r.cabinets.reduce((a, c) => a + c.cabinet.panes.length, 0); expect(cam.reduce((a, q) => a + Number(q.qty), 0)).toBe(doors); expect(doors).toBeGreaterThan(5);
    expect(shop.some((q) => q.key === 'ham-18')).toBe(true); const paint = shop.find((q) => q.key === 'boya-adacayi')!; expect(paint.unit).toBe('m²'); expect(Number(paint.qty)).toBeGreaterThan(10); expect(r.bands.some((b) => /Adaçayı/.test(b.name))).toBe(false); expect(produce(sampleProject()).bands.some((b) => /Adaçayı/.test(b.name))).toBe(true);
  });
  it('renkli levhadan kesilen camda pencerenin ham kenarı için boya yazar, boyanan kapakta yazmaz', () => {
    const q = sampleProject(); for (const i of q.items) if (i.spec.mount === 'wall' && !i.spec.space) i.spec.door = 'glass'; const s = produce(q), row = shopRows(s).filter((x) => x.key.startsWith('rotus-')), want = s.shapes.reduce((a, x) => a + x.part.ops.reduce((b, o) => b + (o.kind === 'cutout' && o.name === 'Cam penceresi' ? (x.pieces.length * 2 * (o.size[0] + o.size[1])) / 1000 : 0), 0), 0);
    expect(row).toHaveLength(1); expect(row[0]!.key).toBe('rotus-adacayi'); expect(want).toBeGreaterThan(5); expect(Number(row[0]!.qty)).toBeCloseTo(want, 0); expect(installSteps(s).some(([t]) => t === 'Cam boşluğunun kenarını boya')).toBe(true);
    expect(shop.some((x) => x.key.startsWith('rotus-'))).toBe(false); expect(installSteps(r).some(([t]) => t === 'Cam boşluğunun kenarını boya')).toBe(false); expect(installSteps(r)[0]![0]).toBe('Kapakları boya');
  });
  it('kapak başına bir desen çizimi ve programı çıkar; atölye paketinde de vardır', async () => {
    expect(faces.length).toBeGreaterThan(3); const f = [...(await bundle(p, { kernel: k, fonts, dialects: ['grbl'] })).keys()], shopZip = Object.keys(unzipSync((await single('atolye', p, { fonts })).data)); for (const s of faces) { for (const l of [f, shopZip]) expect(l.some((n) => n.startsWith(`dxf/desen/${s.code}-`))).toBe(true); expect(f.some((n) => n.startsWith(`gcode/grbl/desen/${s.code}-`))).toBe(true); } expect(cutMinutes(r)).toBeGreaterThan(cutMinutes(produce(sampleProject())));
  }, 30_000);
});
