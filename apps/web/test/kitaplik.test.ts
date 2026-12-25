import { TEMPLATES, type Project } from '@acik-dolap/planner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as L from '../src/library.ts';
import { readRoute, projectHash, rootOf } from '../src/route.ts';
import { fold, slug } from '../src/files.ts';
import { fromHash, linkHash, site, toLink } from '../src/share.ts';

/** Tarayıcı deposunun yerine geçer; limit karakter sayısıdır */
class Depo { m = new Map<string, string>(); limit = Infinity;
  get length() { return this.m.size; } key(i: number) { return [...this.m.keys()][i] ?? null; } getItem(k: string) { return this.m.get(k) ?? null; } removeItem(k: string) { this.m.delete(k); }
  setItem(k: string, v: string) { let n = v.length; for (const [a, b] of this.m) if (a !== k) n += b.length; if (n > this.limit) throw new Error('QuotaExceededError'); this.m.set(k, String(v)); } }
const at = (href: string) => vi.stubGlobal('location', new URL(href)), ALL = TEMPLATES.map((t) => t.make()), oda = (i = 0, name?: string): Project => ({ ...structuredClone(ALL[i]!), ...(name ? { name } : {}) });
let d: Depo; beforeEach(() => { d = new Depo(); vi.stubGlobal('localStorage', d); vi.useRealTimers(); at('https://ornek.test/acik-dolap/planla/#proje=a'); });
const names = () => L.entries().map((e) => e.name);

describe('proje listesi', () => {
  it('kaydedilen proje olduğu gibi okunur, son değişen öne geçer', () => {
    vi.useFakeTimers(); vi.setSystemTime(1000); L.store('a', oda(0, 'Bir')); vi.setSystemTime(2000); L.store('b', oda(1, 'İki')); expect(names()).toEqual(['İki', 'Bir']);
    vi.setSystemTime(3000); L.store('a', oda(0, 'Bir')); expect(names()).toEqual(['Bir', 'İki']); expect(L.load('b')).toEqual(oda(1, 'İki')); expect(L.lastOpen()?.id).toBe('a');
  });
  it('silinen proje geri alınır, kalıcı silinen gider', () => {
    L.store('a', oda(0, 'Bir')); L.store('b', oda(1, 'İki')); L.discard('b'); expect(names()).toEqual(['Bir']); expect(L.binned().map((e) => e.name)).toEqual(['İki']); expect(L.lastOpen()?.id).toBe('a');
    L.restore('b'); expect(names().sort()).toEqual(['Bir', 'İki']); expect(L.binned()).toEqual([]); expect(L.load('b')).toEqual(oda(1, 'İki')); L.discard('b'); L.purge('b'); expect(L.binned()).toEqual([]); expect(L.rawOf('b')).toBeNull();
  });
  it('çöp kutusu süresi dolanı temizler, dolmayana dokunmaz', () => {
    vi.useFakeTimers(); vi.setSystemTime(0); L.store('eski', oda(0)); L.store('yeni', oda(1)); vi.setSystemTime(1); L.discard('eski'); vi.setSystemTime(5 * 864e5); L.discard('yeni');
    L.tidy(1 + L.KEEP_DAYS * 864e5); expect(L.binned()).toHaveLength(2); L.tidy(2 + L.KEEP_DAYS * 864e5); expect(L.binned().map((e) => e.id)).toEqual(['yeni']); expect(L.rawOf('eski')).toBeNull(); expect(L.load('yeni')).toBeDefined();
  });
  it('kopya ayrı projedir, adı karışmaz', () => {
    L.store('a', oda(0, 'Ev')); const b = L.duplicate('a')!, c = L.duplicate('a')!; expect(new Set([b, c, 'a']).size).toBe(3); expect(names().sort()).toEqual(['Ev', 'Ev kopyası', 'Ev kopyası 2']); expect({ ...L.load(b)!, name: 'Ev' }).toEqual(L.load('a')); expect(L.duplicate('yok')).toBeUndefined();
  });
  it('ad değişir; boş ad kabul edilmez', () => { L.store('a', oda(0, 'Ev')); expect(L.rename('a', '  Yazlık ')).toBe(true); expect(L.load('a')!.name).toBe('Yazlık'); expect(names()).toEqual(['Yazlık']); expect(L.rename('a', '   ')).toBe(false); expect(names()).toEqual(['Yazlık']); });
  it('yer kalmayınca söyler, eski kaydı bozmaz', () => { L.store('a', oda(0, 'Ev')); d.limit = [...d.m.values()].join('').length + 10; expect(L.store('b', oda(1))).toBe(false); expect(names()).toEqual(['Ev']); expect(L.load('a')).toEqual(oda(0, 'Ev')); expect(L.duplicate('a')).toBeUndefined(); });
  it('listeden düşmüş proje geri gelir, ilk sürümün kaydı taşınır', () => {
    L.store('a', oda(0, 'Ev')); d.setItem('acik-dolap:projeler', 'bozuk{'); d.setItem('acik-dolap:proje', JSON.stringify(oda(1, 'İlk sürümden'))); expect(names()).toEqual([]);
    L.tidy(); expect(names().sort()).toEqual(['Ev', 'İlk sürümden']); expect(d.getItem('acik-dolap:proje')).toBeNull(); L.tidy(); expect(names()).toHaveLength(2);
  });
  it('okunamayan proje listede kalır, içeriği alınabilir', () => { L.store('a', oda(0, 'Ev')); d.setItem(L.dataKey('a'), '{"yarim":'); L.tidy(); expect(names()).toEqual(['Ev']); expect(L.load('a')).toBeUndefined(); expect(L.rawOf('a')).toBe('{"yarim":'); expect(L.lastOpen()).toBeUndefined(); });
  it('depo hiç yoksa çökmez', () => { vi.stubGlobal('localStorage', undefined); expect(L.canStore()).toBe(false); expect(L.entries()).toEqual([]); expect(L.store('a', oda())).toBe(false); expect(() => { L.tidy(); L.discard('a'); L.purge('a'); }).not.toThrow(); });
});

describe('yedek', () => {
  it('bütün projeler tek dosyaya girer ve başka tarayıcıda aynen açılır', () => {
    TEMPLATES.forEach((t, i) => L.store(`p${i}`, oda(i, t.name))); L.store('cop', oda(0, 'Silinmiş')); L.discard('cop'); const text = JSON.stringify(L.backup()), want = names().sort();
    d.m.clear(); const r = L.readFile(text); expect(r.bad).toBe(0); expect(L.addAll(r.projects)).toHaveLength(TEMPLATES.length); expect(names().sort()).toEqual(want); expect(want).not.toContain('Silinmiş');
    const back = L.entries().map((e) => L.load(e.id)!); TEMPLATES.forEach((t, i) => expect(back).toContainEqual(oda(i, t.name)));
  });
  it('tek proje dosyası da okunur; bozuk olan sayılır', () => {
    expect(L.readFile(JSON.stringify(oda(2, 'Tek'))).projects[0]!.name).toBe('Tek'); const y = { ...L.backup(), projects: [oda(0), { sacma: 1 }] }; expect(L.readFile(JSON.stringify(y))).toMatchObject({ bad: 1, projects: [{}] });
    for (const t of ['merhaba', '{}', '[]', '{"acikDolapYedek":1,"projects":[]}', '{"acikDolapYedek":1,"projects":[{}]}']) expect(() => L.readFile(t), t).toThrow();
  });
  it('aynı ada sahip proje eklenince ad çoğalır, eskisinin üstüne yazılmaz', () => { L.store('a', oda(0, 'Ev')); L.addAll([oda(1, 'Ev'), oda(2, 'Ev')]); expect(names().sort()).toEqual(['Ev', 'Ev 2', 'Ev 3']); expect(L.load('a')).toEqual(oda(0, 'Ev')); });
});

describe('adresler', () => {
  it('proje ve üretim ekranı', () => {
    for (const s of ['tasarim', 'uretim'] as const) expect(readRoute(projectHash('my21kpy46d6a', s))).toEqual({ kind: 'proje', id: 'my21kpy46d6a', screen: s, draw: false }); expect(readRoute(projectHash('a1', 'ciz'))).toMatchObject({ draw: true, screen: 'tasarim' });
    expect(readRoute('#p=abc').kind).toBe('baglanti'); expect(readRoute('#k=1.x').kind).toBe('etiket'); for (const h of ['', '#', '#proje=', '#proje=a/b', '#proje=<x>', '#baska']) expect(readRoute(h).kind, h).toBe('son');
  });
  it('dışarı verilen bağlantı sitenin kök adresiyle başlar, geri okununca aynı tasarım çıkar', () => {
    expect(rootOf('https://ornek.test/acik-dolap/planla/?x=1#proje=a')).toBe('https://ornek.test/acik-dolap/'); expect(rootOf('http://localhost:8080/projeler/')).toBe('http://localhost:8080/'); expect(site()).toBe('https://ornek.test/acik-dolap/');
    for (const p of ALL) { const l = toLink(p); expect(l.startsWith('https://ornek.test/acik-dolap/#p=')).toBe(true); expect(fromHash(new URL(l).hash)).toEqual({ ...p, prices: fromHash(linkHash(p))!.prices }); }
    at('http://localhost:5177/planla/'); expect(site()).toBe('https://tahacagrimen.github.io/acik-dolap/');
  });
});
describe('adlar', () => {
  it('arama büyük harfe ve Türkçe harfe takılmaz', () => { for (const [ad, ara] of [['Kesik köşeli', 'KESIK'], ['Kesik köşeli', 'KÖŞELİ'], ['Kesik köşeli', 'koseli'], ['IŞIL', 'ışıl'], ['Tezgâh', 'tezgah']] as const) expect(fold(ad).includes(fold(ara)), ara).toBe(true); });
  it('dosya adı her sistemde geçerli', () => { expect(slug('Komşunun mutfağı')).toBe('komsunun-mutfagi'); expect(slug('  IĞDIR / İç oda? ')).toBe('igdir-ic-oda'); expect(slug('***')).toBe('mutfak'); });
});
