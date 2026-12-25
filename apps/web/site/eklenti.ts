import { existsSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { runnerImport, type Plugin } from 'vite';

/** Sitenin herkese açık adresi: paylaşım resmi ve asıl adres için. Kendi sunucunda SITE_URL ile değiştir. */
const SITE = (process.env.SITE_URL || 'https://tahacagrimen.github.io/acik-dolap/').replace(/\/*$/, '/');
/** 404 sayfası her derinlikte açıldığından bağlantıları bu yolla başlar */
const ROOT = process.env.SITE_PATH || new URL(SITE).pathname;
/**
 * Sayfaları derlemede (geliştirirken her istekte) HTML'e çevirir. Klasörlerdeki index.html yalnız yer tutucudur, içerik site/sayfalar.tsx'ten gelir.
 * Tanıtım, rehber ve SSS böylece JavaScript beklemeden açılır, arama motorları metni görür.
 */
export function pages(): Plugin {
  let root = '', build = false, once: Promise<typeof import('./sayfalar.tsx')> | undefined;
  const load = async () => (await runnerImport<typeof import('./sayfalar.tsx')>(join(root, 'site/sayfalar.tsx'), { root, configFile: false, logLevel: 'error' })).module;
  const files = () => ['index.html', '404.html', ...readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== 'dist' && existsSync(join(root, d.name, 'index.html'))).map((d) => `${d.name}/index.html`)];
  return {
    name: 'sayfalar',
    config(c, { command }) { root = resolve(c.root ?? process.cwd()); build = command === 'build'; return { build: { rolldownOptions: { input: Object.fromEntries(files().map((f) => [f === 'index.html' ? 'ana' : f.replace(/(\/index)?\.html$/, ''), join(root, f)])) } } }; },
    configureServer(s) { s.watcher.on('change', (f) => { if (!relative(join(root, 'site'), f).startsWith('..')) s.ws.send({ type: 'full-reload' }); }); },
    transformIndexHtml: {
      order: 'pre',
      async handler(html, { filename }) {
        const key = relative(root, filename).replaceAll('\\', '/').replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, ''); if (key.startsWith('site/')) return html;
        return (await (build ? (once ??= load()) : load())).render(key, SITE, build ? ROOT : '/') ?? html;
      },
    },
    generateBundle(o) {
      if (!o.dir) return; const urls = files().filter((f) => f !== '404.html' && !f.startsWith('planla/')).map((f) => `${SITE}${f.replace('index.html', '')}`);
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n` });
    },
  };
}
