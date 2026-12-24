import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import qrcode from 'qrcode-generator';
import { describe, expect, it } from 'vitest';
import { MODULES, guideSteps } from '@acik-dolap/engine';
import { cabinetOf, frontOf, produce, sampleProject } from '@acik-dolap/planner';
import { PUBLIC_SITE, guideDrawings, guideLink, labelsPdf, leftList, pieceNote, readGuide, sheetDxf, sheetGcode, sheetSvg, shopRows, DEFAULT_CAM } from '../src/index.ts';

const req = createRequire(import.meta.url), font = (n: string) => new Uint8Array(readFileSync(req.resolve(`dejavu-fonts-ttf/ttf/${n}.ttf`))), hash = (l: string) => l.slice(l.indexOf('#'));
describe('etiketteki kurulum bağlantısı', () => {
  const p = sampleProject(); p.style.frontUp = 'mese'; p.style.t = 17.8; p.style.fit.slideHoles = []; const r = produce(p);
  it('her parçanın bağlantısı aynı dolabı, aynı renkleri ve aynı parçayı açar', () => {
    for (const c of r.cabinets) for (const q of c.cabinet.parts) { const g = readGuide(hash(guideLink(PUBLIC_SITE, c.label, q.code, c, p.style)))!; expect([g.label, g.code]).toEqual([c.label, q.code]); expect(cabinetOf(g, g.item!.spec)).toEqual(c.cabinet); expect([frontOf(g.style, g.item!), g.style.carcass]).toEqual([c.front, p.style.carcass]); }
  });
  it('etiket odadan gelen işleri de taşır: tesisat açıklığı, kolon payı ve kapak modeli', () => {
    const q = sampleProject(), d = q.items.find((i) => i.spec.type === 'base1' && i.spec.W > 500)!, m = d.x + d.spec.W / 2; q.style.door = 'shaker'; q.items = q.items.filter((i) => i.spec.mount !== 'wall'); q.room.columns.push({ id: 'k', x: 3890, y: 3400 - m - 55, w: 110, d: 110, round: true }); q.room.utilities.push({ id: 'g', kind: 'gas', wall: 1, x: d.x + 200, z: 500 });
    const s = produce(q); let n = 0; for (const c of s.cabinets) { const l = guideLink(PUBLIC_SITE, c.label, '1', c, q.style), g = readGuide(hash(l))!; expect(cabinetOf(g, g.item!.spec)).toEqual(c.cabinet); const z = qrcode(0, 'M'); z.addData(l, 'Byte'); z.make(); expect(25 / z.getModuleCount(), c.label).toBeGreaterThan(0.35); if (c.cabinet.spec.pass) n++; }
    const own = s.cabinets.find((c) => c.item.id === d.id)!.cabinet; expect(own.spec).toMatchObject({ setback: 120, door: 'shaker', paint: true }); expect(own.spec.pass).toHaveLength(1); expect(n).toBeGreaterThan(1);
  });
  it('okutulan her gövde parçası anlatımda takıldığı adımı bulur', () => { for (const c of r.cabinets.filter((q) => !q.item.spec.space)) { const code = new Map(c.cabinet.instances.map((i) => [i.id, c.cabinet.parts.find((q) => q.key === i.part)!.code])), steps = guideSteps(c.cabinet); for (const q of c.cabinet.parts) expect(steps.some((s) => s.add.some((id) => code.get(id) === q.code)), `${c.label}-${q.code}`).toBe(true); } });
  it('proje adı ve fiyat bağlantıya girmez, kod 25 mm’de okunacak kadar seyrek', () => {
    for (const m of MODULES) { const spec = m.create(); spec.covers = { left: true, right: true, back: true }; spec.W += 36.4; const l = guideLink(PUBLIC_SITE, 'D12', '14', { cabinet: { spec }, front: 'antrasit' }, p.style), q = qrcode(0, 'M'); q.addData(l, 'Byte'); q.make(); expect(25 / q.getModuleCount(), m.type).toBeGreaterThan(0.38); }
    const l = hash(guideLink('', 'D1', '1', r.cabinets[0]!, { ...p.style, floor: 'gizli' })); expect(JSON.stringify(readGuide(l))).not.toMatch(/gizli|Örnek/);
  });
  // etiketler mobilyanın üstünde kalır: bu bağlantı ileride de açılmalı
  it('basılmış eski etiket açılmaya devam eder', () => { const g = readGuide('#k=1i1ZyMQLqAuJq1PSAPU5BUQaKUzOMKEwrBacDjDiDRQdKkCLHUXFBDtDrwHSVXxCcC0pMtbFYQ4mKvrc01jExMgT6HgA')!; expect([g.label, g.code, g.item!.spec.type, g.item!.spec.W, g.style.front]).toEqual(['D2', '2', 'drawer', 620, 'adacayi']); });
  it('bozuk bağlantı hata vermez, boş döner', () => { for (const x of ['', '#k=', '#k=1', '#k=2abc', '#k=1abc', '#k=1!!', `#k=1${'A'.repeat(3000)}`, `#k=1${'A'.repeat(9000)}`, hash(guideLink('', 'D1', '1', r.cabinets[0]!, p.style)).slice(0, 60)]) expect(readGuide(x)).toBeUndefined(); const bad = { cabinet: { spec: { ...r.cabinets[0]!.cabinet.spec, W: 90_000 } }, front: 'beyaz' }; expect(readGuide(hash(guideLink('', 'D1', '1', bad, p.style)))).toBeUndefined(); });
  it('baza ve LED çıtası kısa anlatımla açılır', () => { const g = readGuide(hash(guideLink(PUBLIC_SITE, 'BZ', '1a')))!; expect([g.label, g.code, g.item]).toEqual(['BZ', '1a', undefined]); expect(pieceNote('LED')[0]).toBe('LED çıtası'); expect(pieceNote('BZ')[0]).toBe('Baza'); expect(pieceNote('K2')[0]).toBe('Dolgu parçası'); });
  it('etiketler PDF olarak çıkar; kâğıttaki kılavuz aynı adımları çizer', async () => { expect((await labelsPdf(r, { regular: font('DejaVuSans'), bold: font('DejaVuSans-Bold') })).length).toBeGreaterThan(20_000); for (const c of r.cabinets.filter((q) => !q.item.spec.space).slice(0, 4)) { const a = guideDrawings(c.cabinet), b = guideSteps(c.cabinet); expect(a.map((s) => [s.title, s.text])).toEqual(b.map((s) => [s.title, s.text])); for (const s of a) expect(s.drawing.shapes.length).toBeGreaterThan(2); } }, 30_000);
});
describe('elde kalan levhanın dosyaları', () => {
  const p = sampleProject(), own = [{ finish: 'beyaz', t: 18, w: 1400, h: 800, qty: 1 }], r = produce(p, undefined, undefined, own), s = r.stocks[0]!, i = s.result.sizes.findIndex((z) => z.own !== undefined);
  it('DXF, SVG ve G-code o parçanın ölçüsündedir', () => {
    expect(i).toBeGreaterThanOrEqual(0); expect(sheetSvg(r, s, i)).toContain('viewBox="-6 -6 1412 812"'); expect(sheetDxf(r, s, i)).toMatch(/\s1400(\.0)?\s/);
    expect(sheetGcode(r, s, i, DEFAULT_CAM).every((g) => g.name.includes('-elde-kalan-1400x800'))).toBe(true); expect(sheetGcode(r, s, s.result.sizes.findIndex((z) => z.own === undefined), DEFAULT_CAM).some((g) => g.name.includes('elde'))).toBe(false);
    for (const g of sheetGcode(r, s, i, DEFAULT_CAM)) { expect(g.text).toContain('Elde kalan parca 1400x800x18'); for (const l of g.text.split('\n')) { const x = /X(-?[\d.]+)/.exec(l), y = /Y(-?[\d.]+)/.exec(l); if (x) { expect(Number(x[1])).toBeGreaterThanOrEqual(0); expect(Number(x[1])).toBeLessThanOrEqual(1400); } if (y) { expect(Number(y[1])).toBeGreaterThanOrEqual(0); expect(Number(y[1])).toBeLessThanOrEqual(800); } } }
  });
  it('satın almada yalnız yeni levha sayılır, artanlar listelenir', () => { const row = shopRows(r).find((q) => q.key === 'govde-18')!; expect(row.qty).toBe(s.result.sizes.filter((z) => z.own === undefined).length); expect(row.note).toMatch(/Elindeki 1 parça/); expect(leftList(r).rows.length).toBeGreaterThan(1); });
});
