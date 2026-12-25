import { DIL_LISTESI, SAYFALAR, adres, klasor, yol, type Dil, type Paket } from '@acik-dolap/dil';
import { paketOku } from '@acik-dolap/dil/sozluk';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { runnerImport, type Plugin } from 'vite';

/** Sitenin herkese açık adresi: paylaşım resmi ve asıl adres için. Kendi sunucunda SITE_URL ile değiştir. */
const SITE = (process.env.SITE_URL || 'https://tahacagrimen.github.io/acik-dolap/').replace(/\/*$/, '/');
/** 404 sayfası her derinlikte açıldığından bağlantıları bu yolla başlar */
const ROOT = process.env.SITE_PATH || new URL(SITE).pathname;
type Sayfalar = typeof import('./sayfalar.tsx');
const BOS = '<!-- İçerik site/sayfalar.tsx dosyasından gelir. -->\n', OTEKI: Dil[] = DIL_LISTESI.filter((d) => d !== 'tr');
/** 'en/faq/index.html' → İngilizce, 'sss/'. Türkçe sayfalar kökte durur. */
export function cozumle(file: string): { d: Dil; key: string } {
  const p = file.replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, ''), d = OTEKI.find((k) => p.startsWith(`${k}/`)); if (!d) return { d: 'tr', key: p };
  const rest = p.slice(d.length + 1), s = SAYFALAR.find((k) => adres(k, d) === rest); return { d, key: s ? adres(s, 'tr') : rest };
}
const sayfaDosyasi = (d: Dil, key: string) => `${klasor(d)}${yol(key, d)}index.html`;
/** Sayfaya klasik betik olarak konan sözlük: modüllerden önce çalışır */
const betik = (d: Dil) => `globalThis.__acikDolapDil=${JSON.stringify(paketOku(d))};\n`, betikAdi = (d: Dil, s: string) => `assets/dil-${d}-${createHash('sha256').update(s).digest('hex').slice(0, 8)}.js`;
/** Metin sayfaları sözlük istemez: metni zaten HTML'in içindedir */
const canli = (key: string) => key === '' || key === 'projeler/' || key === 'planla/';
/** Dil klasöründeki uygulama tanımı: adlar ve adresler o dilde, resimler kökte */
function tanim(root: string, d: Dil, metin: Record<string, string>): string {
  const m = JSON.parse(readFileSync(join(root, 'public/manifest.json'), 'utf8')) as { name: string; description: string; lang: string; id: string; start_url: string; scope: string; icons: { src: string }[]; shortcuts: { name: string; url: string; icons: { src: string }[] }[] };
  const t = (s: string) => metin[s] ?? s, icons = <T extends { src: string }>(l: T[]) => l.map((i) => ({ ...i, src: `../${i.src}` })), go = (u: string) => `./${yol(u.replace('./', ''), d)}`;
  return `${JSON.stringify({ ...m, name: t(m.name), description: t(m.description), lang: d, id: `./${d}/`, start_url: go(m.start_url), scope: '../', icons: icons(m.icons), shortcuts: m.shortcuts.map((s) => ({ ...s, name: t(s.name), url: go(s.url), icons: icons(s.icons) })) }, null, 2)}\n`;
}
/**
 * Sayfaları derlemede (geliştirirken her istekte) HTML'e çevirir. Klasörlerdeki index.html yalnız yer tutucudur, içerik site/sayfalar.tsx'ten gelir.
 * Tanıtım, rehber ve SSS böylece JavaScript beklemeden açılır, arama motorları metni görür.
 * Öbür dillerin sayfaları diskte yoktur: en/, de/… altındaki dosyalar burada üretilir.
 */
export function pages(): Plugin {
  let root = '', build = false, sira: Promise<unknown> = Promise.resolve(); const hazir = new Map<Dil, Promise<Sayfalar>>();
  // metinler modüller yüklenirken okunur: her dil ayrı yüklenir, iki dil birbirine karışmasın diye sırayla
  const load = (d: Dil): Promise<Sayfalar> => {
    const p = sira.then(async () => {
      const g = globalThis as { __acikDolapDil?: Paket }; g.__acikDolapDil = paketOku(d, true);
      try { return (await runnerImport<Sayfalar>(join(root, 'site/sayfalar.tsx'), { root, configFile: false, logLevel: 'error', environments: { inline: { resolve: { noExternal: [/^@acik-dolap\//] } } } })).module; } finally { delete g.__acikDolapDil; }
    }); sira = p.catch(() => undefined); return p;
  };
  const get = (d: Dil) => { if (!build) return load(d); let p = hazir.get(d); if (!p) hazir.set(d, p = load(d)); return p; };
  const own = () => ['index.html', '404.html', ...readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== 'dist' && existsSync(join(root, d.name, 'index.html'))).map((d) => `${d.name}/index.html`)];
  const other = () => OTEKI.flatMap((d) => own().filter((f) => f !== '404.html').map((f) => sayfaDosyasi(d, f.replace('index.html', ''))));
  const virtual = (id: string) => { const f = relative(root, id.split('?')[0]!).replaceAll('\\', '/'); return other().includes(f) ? f : undefined; };
  return {
    name: 'sayfalar', enforce: 'pre',
    config(c, { command }) { root = resolve(c.root ?? process.cwd()); build = command === 'build'; return { build: { rolldownOptions: { input: Object.fromEntries([...own(), ...other()].map((f) => [f === 'index.html' ? 'ana' : f.replace(/(\/index)?\.html$/, ''), join(root, f)])) } } }; },
    resolveId(id) { return id.endsWith('.html') && virtual(id) ? id : undefined; },
    load(id) { return id.endsWith('.html') && virtual(id) ? BOS : undefined; },
    configureServer(s) {
      s.watcher.add(join(root, '../../packages/dil/sozluk')); s.watcher.on('change', (f) => { if (!relative(join(root, 'site'), f).startsWith('..') || f.includes('/dil/sozluk/')) s.ws.send({ type: 'full-reload' }); });
      s.middlewares.use((q, r, next) => {
        const u = new URL(q.url ?? '/', 'http://x').pathname, dict = /^\/dil-(\w\w)\.js$/.exec(u), man = /^\/(\w\w)\/manifest\.json$/.exec(u), d = (dict ?? man)?.[1] as Dil | undefined;
        const send = (type: string, body: string) => { r.setHeader('content-type', type); r.setHeader('cache-control', 'no-cache'); r.end(body); };
        if (d && OTEKI.includes(d)) return send(dict ? 'text/javascript' : 'application/manifest+json', dict ? betik(d) : tanim(root, d, paketOku(d, true).metin));
        const f = `${u.slice(1)}index.html`; if (!u.endsWith('/') || !virtual(join(root, f))) return next();
        s.transformIndexHtml(`/${f}`, BOS, q.originalUrl).then((h) => send('text/html', h), next);
      });
    },
    transformIndexHtml: {
      order: 'pre',
      async handler(html, { filename }) {
        const f = relative(root, filename).replaceAll('\\', '/'); if (f.startsWith('site/')) return html; const { d, key } = cozumle(f);
        return (await get(d)).render(key, SITE, build ? ROOT : '/') ?? html;
      },
    },
    generateBundle(o) {
      if (!o.dir) return;
      for (const d of OTEKI) { const s = betik(d); this.emitFile({ type: 'asset', fileName: betikAdi(d, s), source: s }); this.emitFile({ type: 'asset', fileName: `${d}/manifest.json`, source: tanim(root, d, paketOku(d, true).metin) }); }
      const keys = own().filter((f) => f !== '404.html' && !f.startsWith('planla/')).map((f) => f.replace('index.html', '')), at = (d: Dil, k: string) => `${SITE}${klasor(d)}${yol(k, d)}`;
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${DIL_LISTESI.flatMap((d) => keys.map((k) => `<url><loc>${at(d, k)}</loc>${DIL_LISTESI.map((x) => `<xhtml:link rel="alternate" hreflang="${x}" href="${at(x, k)}"/>`).join('')}</url>`)).join('\n')}\n</urlset>\n` });
    },
  };
}
/** Sözlük betiğini ve o dilin uygulama tanımını sayfaya ekler. Paketleme bittikten sonra çalışır: adresler artık değişmez. */
export function sozlukler(): Plugin {
  let root = '', build = false;
  return {
    name: 'sozlukler', config(c, { command }) { root = resolve(c.root ?? process.cwd()); build = command === 'build'; },
    transformIndexHtml: {
      order: 'post',
      handler(_, { filename }) {
        const f = relative(root, filename).replaceAll('\\', '/'), { d, key } = cozumle(f); if (d === 'tr' || f.startsWith('site/')) return;
        const up = '../'.repeat(f.split('/').length - 1), src = build ? up + betikAdi(d, betik(d)) : `/dil-${d}.js`;
        return [{ tag: 'link', attrs: { rel: 'manifest', href: build ? `${key ? '../' : './'}manifest.json` : `/${d}/manifest.json` }, injectTo: 'head' as const }, ...(canli(key) ? [{ tag: 'script', attrs: { src, defer: true }, injectTo: 'head-prepend' as const }] : [])];
      },
    },
  };
}
