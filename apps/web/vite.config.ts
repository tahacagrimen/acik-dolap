import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import { pages } from './site/eklenti.ts';

/**
 * İnternetsiz çalışma: uygulamanın dosyaları ilk açılışta saklanır. Tanıtımın büyük ekran görüntüleri saklanmaz.
 * Sayfa her açılışta sunucuya sorulur (tarayıcının kendi önbelleği atlanır), yeni sürüm hemen gelir; internet yoksa saklanan sayfa açılır.
 * Eski sürümün dosyaları onu kullanan sekmeler kapanana kadar durur.
 */
const offline = (): Plugin => ({
  name: 'internetsiz', apply: 'build',
  writeBundle({ dir }) {
    const files = readdirSync(dir!, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => relative(dir!, join(f.parentPath, f.name)).replaceAll('\\', '/')).filter((f) => !/^(sw\.js|404\.html|sitemap\.xml|img\/(paylasim|tasarla|kur)\..*)$/.test(f)).sort();
    const v = createHash('sha256'); for (const f of files) v.update(f).update(readFileSync(join(dir!, f)));
    writeFileSync(join(dir!, 'sw.js'), `const AD = 'acik-dolap-', DEPO = AD + '${v.digest('hex').slice(0, 12)}', DOSYALAR = ${JSON.stringify(files.map((f) => f.replace(/(^|\/)index\.html$/, '$1') || './'))};
addEventListener('install', (e) => e.waitUntil(caches.open(DEPO).then((c) => c.addAll(DOSYALAR.map((f) => new Request(f, { cache: f.startsWith('assets/') ? 'default' : 'reload' }))))));
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith(AD) && n !== DEPO).map((n) => caches.delete(n))))));
const sakli = (r, o) => caches.match(r, { cacheName: DEPO, ignoreVary: true, ...o });
addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin) return;
  if (r.mode === 'navigate') e.respondWith(fetch(new Request(r, { cache: 'no-cache' })).catch(async () => (await sakli(u.origin + u.pathname.replace(/index\\.html$/, '').replace(/([^/])$/, '$1/'), { ignoreSearch: true })) ?? (await sakli('./projeler/')) ?? Response.error()));
  else e.respondWith(sakli(r).then((c) => c ?? fetch(r)));
});
`);
  },
});
// base './': site bir alt klasörden de sunulabilir
export default defineConfig({ base: './', appType: 'mpa', plugins: [react(), pages(), offline()], worker: { format: 'es' }, optimizeDeps: { exclude: ['manifold-3d'], /* sayfaların HTML'i sonradan yazılır, betikleri Vite kendisi bulamaz */ entries: ['src/main.tsx', 'src/projeler.tsx', 'src/site/ana.ts', 'site/cekim.tsx'] }, build: { target: 'es2023', chunkSizeWarningLimit: 1500 } });
