import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/**
 * İnternetsiz çalışma: derlemenin bütün dosyaları ilk açılışta saklanır.
 * Sayfa önce ağdan istenir, yeni sürüm bir yenilemeyle gelir. Eski sürümün dosyaları
 * onu kullanan sekmeler kapanana kadar durur.
 */
const offline = (): Plugin => ({
  name: 'internetsiz', apply: 'build',
  writeBundle({ dir }) {
    const files = readdirSync(dir!, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && f.name !== 'sw.js').map((f) => relative(dir!, join(f.parentPath, f.name)).replaceAll('\\', '/')).sort();
    const v = createHash('sha256'); for (const f of files) v.update(f).update(readFileSync(join(dir!, f)));
    writeFileSync(join(dir!, 'sw.js'), `const AD = 'acik-dolap-', DEPO = AD + '${v.digest('hex').slice(0, 12)}', DOSYALAR = ${JSON.stringify(['./', ...files.filter((f) => f !== 'index.html')])};
addEventListener('install', (e) => e.waitUntil(caches.open(DEPO).then((c) => c.addAll(DOSYALAR.map((f) => new Request(f, { cache: f.startsWith('assets/') ? 'default' : 'reload' }))))));
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith(AD) && n !== DEPO).map((n) => caches.delete(n))))));
addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  if (r.mode === 'navigate') e.respondWith(fetch(r).catch(() => caches.match('./', { cacheName: DEPO, ignoreVary: true }).then((c) => c ?? Response.error())));
  else e.respondWith(caches.match(r, { cacheName: DEPO, ignoreVary: true }).then((c) => c ?? fetch(r)));
});
`);
  },
});
// base './': site bir alt klasörden de sunulabilir
export default defineConfig({ base: './', plugins: [react(), offline()], worker: { format: 'es' }, optimizeDeps: { exclude: ['manifold-3d'] }, build: { target: 'es2023', chunkSizeWarningLimit: 1500 } });
