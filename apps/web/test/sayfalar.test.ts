import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { TEMPLATES } from '@acik-dolap/planner';
import { describe, expect, it } from 'vitest';
import { render } from '../site/sayfalar.tsx';

const WEB = join(import.meta.dirname, '..'), SITE = 'https://ornek.test/alt/', dirs = readdirSync(WEB, { withFileTypes: true }).filter((d) => d.isDirectory() && !['dist', 'node_modules'].includes(d.name) && existsSync(join(WEB, d.name, 'index.html'))).map((d) => `${d.name}/`);
const keys = ['', ...dirs, '404'], html = new Map(keys.map((k) => [k, render(k, SITE, '/alt/')!])), all = (s: string, r: RegExp) => [...s.matchAll(r)].map((m) => m[1]!), ids = (k: string) => all(html.get(k)!, /\sid="([^"]+)"/g);
/** Bu iki sayfanın # bölümünü betik okur */
const CODE: Record<string, RegExp> = { 'projeler/': new RegExp(`^(yeni|yok|hazir(=(${TEMPLATES.map((t) => t.id).join('|')})(,.*)?)?)$`), 'planla/': /^(proje=|p=|k=)/ };

describe('site sayfaları', () => {
  it('her klasörün sayfası var', () => { expect(dirs.sort()).toEqual(['gizlilik/', 'katalog/', 'planla/', 'projeler/', 'rehber/', 'sss/', 'yenilikler/']); for (const k of keys) expect(html.get(k), k).toMatch(/^<!doctype html>/i); expect(render('olmayan/', SITE, '/')).toBeUndefined(); });
  it('bağlantıların hepsi var olan sayfaya, bölüme ya da dosyaya gider', () => {
    let n = 0; for (const [k, h] of html) for (const l of all(h, /\s(?:href|src)="([^"]+)"/g)) {
      if (l.startsWith('#') && !CODE[k]) { expect(ids(k).includes(l.slice(1)), `${k} → ${l}`).toBe(true); continue; }
      const u = new URL(l.replaceAll('&amp;', '&'), k === '404' ? `${SITE}a/b/c` : SITE + k); if (!u.href.startsWith(SITE)) { expect(u.protocol, `${k} → ${l}`).toMatch(/^(https|data):$/); continue; }
      const p = u.pathname.slice(new URL(SITE).pathname.length), hash = decodeURIComponent(u.hash.slice(1)); n++;
      if (!html.has(p)) { expect(existsSync(join(WEB, 'public', p)) || existsSync(join(WEB, p)), `${k} → ${l}`).toBe(true); continue; }
      if (hash) expect(CODE[p]?.test(hash) || ids(p).includes(hash), `${k} → ${l}`).toBe(true);
    } expect(n).toBeGreaterThan(100);
  });
  it('başlık, açıklama ve asıl adres her sayfada kendine özgü', () => {
    const t = keys.map((k) => all(html.get(k)!.split('</head>')[0]!, /<title>([^<]+)<\/title>/g)), d = keys.map((k) => all(html.get(k)!, /<meta name="description" content="([^"]+)"/g)); expect(t.every((x) => x.length === 1)).toBe(true); expect(new Set(t.flat()).size).toBe(keys.length);
    for (const [i, k] of keys.entries()) if (k !== '404') { expect(d[i], k).toHaveLength(1); expect(d[i]![0]!.length, k).toBeLessThanOrEqual(170); expect(html.get(k), k).toContain(k === 'planla/' ? '<meta name="robots" content="noindex' : `<link rel="canonical" href="${SITE}${k}"`); } expect(new Set(d.flat()).size).toBe(d.flat().length);
  });
  it('sayfa kuralları: dil, tek ana başlık, yinelenmeyen kimlik, resim açıklaması', () => {
    for (const [k, h] of html) { expect(h, k).toContain('<html lang="tr"'); if (!['projeler/', 'planla/'].includes(k)) expect(all(h, /<(h1)[\s>]/g), k).toHaveLength(1); const i = ids(k); expect(new Set(i).size, k).toBe(i.length); for (const m of h.match(/<img[^>]*>/g) ?? []) expect(m, k).toMatch(/alt="/); }
  });
  it('sunucunun güvenlik kuralına uyar: sayfa içine yazılmış betik ve olay yok', () => { for (const [k, h] of html) { for (const s of h.match(/<script[^>]*>/g) ?? []) expect(s, k).toMatch(/src="|type="application\/ld\+json"/); expect(h, k).not.toMatch(/\son\w+="/); } });
  it('SSS arama motoruna aynı soruları verir', () => {
    const h = html.get('sss/')!, ld = JSON.parse(all(h, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)[0]!) as { mainEntity: { name: string; acceptedAnswer: { text: string } }[] }; expect(ld.mainEntity).toHaveLength((h.match(/<details[^>]*\sid="/g) ?? []).length); expect(ld.mainEntity.length).toBeGreaterThan(30);
    for (const q of ld.mainEntity) { expect(q.name).toMatch(/\?$/); expect(q.acceptedAnswer.text.length).toBeGreaterThan(20); expect(q.acceptedAnswer.text).not.toMatch(/\]\(|\*\*/); }
  });
  it('hazır mutfakların resmi var, kısayollar çalışır', () => {
    for (const t of TEMPLATES) expect(existsSync(join(WEB, 'public/img', `hazir-${t.id}.webp`)), t.id).toBe(true); const m = JSON.parse(readFileSync(join(WEB, 'public/manifest.json'), 'utf8')) as { start_url: string; shortcuts?: { url: string }[]; icons: { src: string }[] };
    for (const u of [m.start_url, ...(m.shortcuts ?? []).map((s) => s.url)]) { const [p, h] = u.replace(/^\.\//, '').split('#'); expect(html.has(p!), u).toBe(true); if (h) expect(CODE[p!]!.test(h), u).toBe(true); } for (const i of m.icons) expect(existsSync(join(WEB, 'public', i.src)), i.src).toBe(true);
  });
});
