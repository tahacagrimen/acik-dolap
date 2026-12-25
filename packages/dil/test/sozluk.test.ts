import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DIL_LISTESI, DILLER, SAYFALAR, adres, cev, doldur, klasor, yol } from '../src/index.ts';
import { SIRA, paketOku, tablolar } from '../src/sozluk.ts';
import { KOK, dosyalar, tara } from '../src/tara.ts';

const T = tablolar(), rows = T.flatMap(([f, t]) => Object.entries(t).map(([k, v]) => ({ f, k, v }))), kod = dosyalar().map((f) => ({ f, ...tara(f) }));
const anahtar = new Set(kod.flatMap((d) => d.anahtar.map((a) => a.metin))), tanim = (() => { const m = JSON.parse(readFileSync(join(KOK, 'apps/web/public/manifest.json'), 'utf8')) as { name: string; description: string; shortcuts: { name: string }[] }; return [m.name, m.description, ...m.shortcuts.map((s) => s.name)]; })();
const adlar = Object.keys(T.find(([f]) => f === 'adlar.json')![1]), all = (s: string, r: RegExp) => [...s.matchAll(r)].map((m) => m[1]!).sort().join();

describe('çeviri tabloları', () => {
  it('kodda geçen her metnin çevirisi var', () => { const has = new Set(rows.map((r) => r.k)); expect([...anahtar, ...tanim].filter((k) => !has.has(k))).toEqual([]); expect(anahtar.size).toBeGreaterThan(1400); });
  it('tablolarda kodda geçmeyen metin kalmadı', () => { expect(rows.filter((r) => r.f !== 'adlar.json' && !anahtar.has(r.k) && !tanim.includes(r.k)).map((r) => `${r.f}: ${r.k}`)).toEqual([]); });
  it('bir metin yalnız bir tabloda durur', () => { const n = new Map<string, number>(); for (const r of rows) n.set(r.k, (n.get(r.k) ?? 0) + 1); expect([...n].filter(([, c]) => c > 1)).toEqual([]); });
  it('beş dil de dolu, {yer} adları ve bağlantılar aynı', () => {
    const bad: string[] = []; for (const { f, k, v } of rows) {
      if (v.length !== SIRA.length) bad.push(`${f} ${k}: ${v.length} dil`);
      v.forEach((t, i) => { const p = t.split('|'), at = `${f} [${SIRA[i]}] ${k.slice(0, 60)}`; if (!t.trim()) bad.push(`${at}: boş`); if (p.length > 2) bad.push(`${at}: çoğul`); for (const x of p) if (all(x, /\{(\w+)\}/g) !== all(k, /\{(\w+)\}/g)) bad.push(`${at}: {yer}`); if (all(t, /\]\(([^)]*)\)/g) !== all(k, /\]\(([^)]*)\)/g)) bad.push(`${at}: bağlantı`); if (/^\s/.test(t) !== /^\s/.test(k) || /\s$/.test(t) !== /\s$/.test(k.replace(/§.*$/s, ''))) bad.push(`${at}: boşluk`); });
    } expect(bad).toEqual([]);
  });
  it('kodda cev() dışında Türkçe metin yok', () => {
    // dil.ts ve 404 sayfası her dili kendi dilinde yazar; tablo adları kodda kimliktir
    const ok = new Set([...adlar, 'Açık Dolap', 'Türkçe']), bad = kod.filter((d) => !/src\/dil\.ts$/.test(d.f)).flatMap((d) => d.serbest).filter((b) => /[ğışöüçĞİŞÖÜÇ]/.test(b.metin.replaceAll('Açık Dolap', '')) && !ok.has(b.metin.trim()) && !/^(Diese Seite|Zur Start|Cette page|Aller à|Esta página)/.test(b.metin)); expect(bad.map((b) => `${b.dosya}:${b.satir} ${b.metin.slice(0, 60)}`)).toEqual([]);
  });
});
describe('cev', () => {
  it('Türkçede anahtarın kendisi, bağlamı atılmış', () => { expect(cev('Kapak')).toBe('Kapak'); expect(cev('Alt§dolap')).toBe('Alt'); expect(cev('{n} dolap', { n: 3 })).toBe('3 dolap'); });
  it('tekil ve çoğul o dilin kuralıyla', () => { const s = '{n} cabinet|{n} cabinets'; expect([0, 1, 2].map((n) => doldur(s, { n }, 'en'))).toEqual(['0 cabinets', '1 cabinet', '2 cabinets']); expect([0, 1, 2].map((n) => doldur(s, { n }, 'fr'))).toEqual(['0 cabinet', '1 cabinet', '2 cabinets']); expect(doldur('a|b', { x: 'y', m: 1 }, 'de')).toBe('a'); });
  it('yerine konan metindeki süslü ayraç ikinci kez işlenmez', () => { expect(doldur('{a} / {b}', { a: '{b}', b: 2 }, 'en')).toBe('{b} / 2'); });
});
it('sayfa adresleri her dilde ayrı ve geri çevrilebilir', () => {
  for (const d of DIL_LISTESI) { const a = SAYFALAR.map((s) => adres(s, d)); expect(new Set(a).size).toBe(a.length); for (const x of a) expect(x).toMatch(/^[a-z-]+\/$/); expect(klasor(d)).toBe(d === 'tr' ? '' : `${d}/`); expect(DILLER[d].bolge.startsWith(d)).toBe(true); }
  expect(yol('katalog/#kapaklar', 'de')).toBe('catalog/#kapaklar'); expect(yol('katalog/', 'tr')).toBe('katalog/'); expect(yol('', 'fr')).toBe(''); expect(yol('img/x.webp', 'fr')).toBe('img/x.webp');
});
it('tarayıcıya giden sözlükte düz sayfaların metni yok', () => { const a = paketOku('en'), b = paketOku('en', true); expect(Object.keys(b.metin).length - Object.keys(a.metin).length).toBe(Object.keys(T.find(([f]) => f === 'site.json')![1]).length); expect(paketOku('tr').metin).toEqual({}); });
