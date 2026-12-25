import { DIL_LISTESI, SAYFALAR, adres, klasor, yol, type Dil } from '@acik-dolap/dil';
import { paketOku, tablolar } from '@acik-dolap/dil/sozluk';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { TEMPLATES } from '@acik-dolap/planner';
import { describe, expect, it, vi } from 'vitest';

const WEB = join(import.meta.dirname, '..'), SITE = 'https://ornek.test/alt/', dirs = readdirSync(WEB, { withFileTypes: true }).filter((d) => d.isDirectory() && !['dist', 'node_modules'].includes(d.name) && existsSync(join(WEB, d.name, 'index.html'))).map((d) => `${d.name}/`);
const keys = ['', ...dirs, '404'], all = (s: string, r: RegExp) => [...s.matchAll(r)].map((m) => m[1]!), idsOf = (h: string) => all(h, /\sid="([^"]+)"/g);
/** Bu iki sayfanın # bölümünü betik okur */
const CODE: Record<string, RegExp> = { 'projeler/': new RegExp(`^(yeni|yok|hazir(=(${TEMPLATES.map((t) => t.id).join('|')})(,.*)?)?)$`), 'planla/': /^(proje=|p=|k=)/ };
/** Bir dilin bütün sayfaları. Metinler modüller yüklenirken okunduğundan her dilde baştan yüklenir. */
const g = globalThis as { __acikDolapDil?: unknown }, eksik = new Map<Dil, string[]>(), SAYFA = new Map<Dil, Map<string, string>>(); let render!: (k: string, site: string, root: string) => string | undefined;
for (const d of DIL_LISTESI) {
  const yok = new Set<string>(), { metin } = paketOku(d, true); vi.resetModules();
  if (d !== 'tr') g.__acikDolapDil = { dil: d, metin: new Proxy(metin, { get: (t, k) => { if (typeof k === 'string' && !(k in t)) yok.add(k); return t[k as string]; } }) };
  const m = await import('../site/sayfalar.tsx'); SAYFA.set(d, new Map(keys.filter((k) => d === 'tr' || k !== '404').map((k) => [k, m.render(k, SITE, '/alt/')!]))); if (d === 'tr') render = m.render; eksik.set(d, [...yok]); delete g.__acikDolapDil;
}
const html = SAYFA.get('tr')!;
/** Sitedeki bütün adresler: 'en/faq/' → sayfası ve dilden bağımsız adı */
const ADRES = new Map(DIL_LISTESI.flatMap((d) => [...SAYFA.get(d)!].filter(([k]) => k !== '404').map(([k, h]) => [klasor(d) + yol(k, d), { d, k, h }] as const)));

describe('site sayfaları', () => {
  it('her klasörün sayfası var', () => { expect(dirs.sort()).toEqual(['gizlilik/', 'katalog/', 'planla/', 'projeler/', 'rehber/', 'sss/', 'yenilikler/']); for (const k of keys) expect(html.get(k), k).toMatch(/^<!doctype html>/i); expect(render('olmayan/', SITE, '/')).toBeUndefined(); });
  it.each(DIL_LISTESI)('bağlantıların hepsi var olan sayfaya, bölüme ya da dosyaya gider: %s', (d) => {
    let n = 0; for (const [k, h] of SAYFA.get(d)!) for (const l of all(h, /\s(?:href|src)="([^"]+)"/g)) {
      if (l.startsWith('#') && !CODE[k]) { expect(idsOf(h).includes(l.slice(1)), `${k} → ${l}`).toBe(true); continue; }
      const u = new URL(l.replaceAll('&amp;', '&'), k === '404' ? `${SITE}a/b/c` : SITE + klasor(d) + yol(k, d)); if (!u.href.startsWith(SITE)) { expect(u.protocol, `${k} → ${l}`).toMatch(/^(https|data):$/); continue; }
      const p = u.pathname.slice(new URL(SITE).pathname.length), hash = decodeURIComponent(u.hash.slice(1)), to = ADRES.get(p); n++;
      if (!to) { expect(existsSync(join(WEB, 'public', p)) || existsSync(join(WEB, p)), `${k} → ${l}`).toBe(true); continue; }
      if (hash) expect(CODE[to.k]?.test(hash) || idsOf(to.h).includes(hash), `${k} → ${l}`).toBe(true);
    } expect(n).toBeGreaterThan(100);
  });
  it.each(DIL_LISTESI.filter((d) => d !== 'tr'))('sayfaların hepsi çevrili, bağlantılar kendi dilinde kalır: %s', (d) => {
    expect(eksik.get(d)).toEqual([]); const h = SAYFA.get(d)!, i = DIL_LISTESI.indexOf(d) - 1, low = (s: string) => s.toLocaleLowerCase('tr'), words = (s: string) => s.match(/\p{L}{4,}/gu) ?? [], turk = new Set<string>(), kendi = new Set(['açık', 'dolap', 'türkçe']);
    for (const [, t] of tablolar()) for (const [k, v] of Object.entries(t)) { for (const w of words(k)) turk.add(low(w)); for (const w of words(v[i]!)) { kendi.add(low(w)); kendi.add(w.toLowerCase()); } }
    for (const [k, s] of h) {
      const text = s.replace(/<(style|script)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]*?\s(?:alt|aria-label|content)="([^"]*)"[^>]*>/g, ' $1 ').replace(/<[^>]+>/g, ' ').replace(/https?:\S+/g, ' '), bad = words(text).filter((w) => (turk.has(low(w)) || /[ğış]/.test(w)) && !kendi.has(low(w)) && !kendi.has(w.toLowerCase())); expect([...new Set(bad)], k).toEqual([]);
      const own = s.replace(/<details class="dil">[\s\S]*?<\/details>/, '').replace(/<head>[\s\S]*?<\/head>/, ''); for (const l of all(own, /\shref="([^"]+)"/g)) { const u = new URL(l, SITE + klasor(d) + yol(k, d)); if (u.href.startsWith(SITE)) expect(u.pathname, `${k} → ${l}`).toContain(`/alt/${d}/`); }
    }
  });
  it('her sayfa öbür dillerdeki karşılığını gösterir', () => {
    for (const [a, { d, k, h }] of ADRES) { const alt = [...h.matchAll(/<link rel="alternate" hrefLang="([\w-]+)" href="([^"]+)"/gi)].map((m) => `${m[1]} ${m[2]}`), menu = all(h, /<a href="[^"]*" data-dil="(\w\w)"/g); if (k === 'planla/') { expect(alt).toEqual([]); continue; } expect(alt, a).toEqual([...DIL_LISTESI.map((x) => `${x} ${SITE}${klasor(x)}${yol(k, x)}`), `x-default ${SITE}en/${yol(k, 'en')}`]); expect(menu, a).toEqual(DIL_LISTESI); expect(h, a).toContain(`<html lang="${d}"`); }
    expect(ADRES.size).toBe(DIL_LISTESI.length * (SAYFALAR.length + 1)); expect(adres('sss', 'it')).toBe('faq/');
  });
  it.each(DIL_LISTESI)('başlık, açıklama ve asıl adres her sayfada kendine özgü: %s', (dil) => {
    const html = SAYFA.get(dil)!, keys = [...html.keys()], t = keys.map((k) => all(html.get(k)!.split('</head>')[0]!, /<title>([^<]+)<\/title>/g)), d = keys.map((k) => all(html.get(k)!, /<meta name="description" content="([^"]+)"/g)); expect(t.every((x) => x.length === 1)).toBe(true); expect(new Set(t.flat()).size).toBe(keys.length);
    for (const [i, k] of keys.entries()) if (k !== '404') { expect(d[i], k).toHaveLength(1); expect(d[i]![0]!.length, `${k}: ${d[i]![0]}`).toBeLessThanOrEqual(170); expect(t[i]![0]!.length, `${k}: ${t[i]![0]}`).toBeLessThanOrEqual(75); expect(html.get(k), k).toContain(k === 'planla/' ? '<meta name="robots" content="noindex' : `<link rel="canonical" href="${SITE}${klasor(dil)}${yol(k, dil)}"`); } expect(new Set(d.flat()).size).toBe(d.flat().length);
  });
  it('sayfa kuralları: dil, tek ana başlık, yinelenmeyen kimlik, resim açıklaması', () => {
    for (const { k, h } of ADRES.values()) { if (!['projeler/', 'planla/'].includes(k)) expect(all(h, /<(h1)[\s>]/g), k).toHaveLength(1); const i = idsOf(h); expect(new Set(i).size, k).toBe(i.length); for (const m of h.match(/<img[^>]*>/g) ?? []) expect(m, k).toMatch(/alt="/); }
  });
  it('sunucunun güvenlik kuralına uyar: sayfa içine yazılmış betik ve olay yok', () => { for (const { k, h } of [...ADRES.values(), { k: '404', h: html.get('404')! }]) { for (const s of h.match(/<script[^>]*>/g) ?? []) expect(s, k).toMatch(/src="|type="application\/ld\+json"/); expect(h, k).not.toMatch(/\son\w+="/); } });
  it.each(DIL_LISTESI)('SSS arama motoruna aynı soruları verir: %s', (d) => {
    const h = SAYFA.get(d)!.get('sss/')!, ld = JSON.parse(all(h, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)[0]!) as { mainEntity: { name: string; acceptedAnswer: { text: string } }[] }; expect(ld.mainEntity).toHaveLength((h.match(/<details[^>]*\sid="/g) ?? []).length); expect(ld.mainEntity.length).toBeGreaterThan(30);
    for (const q of ld.mainEntity) { expect(q.name).toMatch(/\?$/); expect(q.acceptedAnswer.text.length).toBeGreaterThan(20); expect(q.acceptedAnswer.text).not.toMatch(/\]\(|\*\*/); }
  });
  it('hazır mutfakların resmi var, kısayollar çalışır', () => {
    for (const t of TEMPLATES) expect(existsSync(join(WEB, 'public/img', `hazir-${t.id}.webp`)), t.id).toBe(true); const m = JSON.parse(readFileSync(join(WEB, 'public/manifest.json'), 'utf8')) as { start_url: string; shortcuts?: { url: string }[]; icons: { src: string }[] };
    for (const u of [m.start_url, ...(m.shortcuts ?? []).map((s) => s.url)]) { const [p, h] = u.replace(/^\.\//, '').split('#'); expect(html.has(p!), u).toBe(true); if (h) expect(CODE[p!]!.test(h), u).toBe(true); } for (const i of m.icons) expect(existsSync(join(WEB, 'public', i.src)), i.src).toBe(true);
  });
});
