import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { DIL_LISTESI, adres, klasor } from '@acik-dolap/dil';
import { defineConfig, type Plugin } from 'vite';
import { pages, sozlukler } from './site/eklenti.ts';

/**
 * İnternetsiz çalışma: uygulamanın dosyaları ilk açılışta saklanır. Tanıtımın büyük ekran görüntüleri saklanmaz.
 * Sayfa her açılışta sunucuya sorulur (tarayıcının kendi önbelleği atlanır), yeni sürüm hemen gelir; internet yoksa saklanan sayfa açılır.
 * Eski sürümün dosyaları onu kullanan sekmeler kapanana kadar durur.
 */
const offline = (): Plugin => ({
  name: 'internetsiz', apply: 'build',
  writeBundle({ dir }) {
    const all = readdirSync(dir!, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => relative(dir!, join(f.parentPath, f.name)).replaceAll('\\', '/')).filter((f) => !/^(sw\.js|404\.html|sitemap\.xml|img\/(.*\/)?(paylasim|tasarla|kur)\..*)$/.test(f)).sort();
    // her dil ortak dosyaları ve yalnız kendi sayfalarını saklar
    const langOf = (f: string) => DIL_LISTESI.find((d) => d !== 'tr' && (f.startsWith(`${d}/`) || f.startsWith(`assets/dil-${d}-`))) ?? (/\.html$|^manifest\.json$/.test(f) ? 'tr' : undefined);
    const sets = Object.fromEntries(DIL_LISTESI.map((d) => { const files = all.filter((f) => (langOf(f) ?? d) === d), v = createHash('sha256'); for (const f of files) v.update(f).update(readFileSync(join(dir!, f))); return [d, [v.digest('hex').slice(0, 12), files.map((f) => f.replace(/(^|\/)index\.html$/, '$1') || './'), `./${klasor(d)}${adres('projeler', d)}`]]; }));
    writeFileSync(join(dir!, 'sw.js'), `const DIL = new URL(location.href).searchParams.get('dil') ?? 'tr', [SURUM, DOSYALAR, PROJELER] = (${JSON.stringify(sets)})[DIL], AD = DIL === 'tr' ? 'acik-dolap-' : 'acik-dolap-' + DIL + '-', DEPO = AD + SURUM;
addEventListener('install', (e) => e.waitUntil(caches.open(DEPO).then((c) => c.addAll(DOSYALAR.map((f) => new Request(f, { cache: f.startsWith('assets/') ? 'default' : 'reload' }))))));
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith(AD) && /^[0-9a-f]+$/.test(n.slice(AD.length)) && n !== DEPO).map((n) => caches.delete(n))))));
const sakli = (r, o) => caches.match(r, { cacheName: DEPO, ignoreVary: true, ...o });
addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin) return;
  if (r.mode === 'navigate') e.respondWith(fetch(new Request(r, { cache: 'no-cache' })).catch(async () => (await sakli(u.origin + u.pathname.replace(/index\\.html$/, '').replace(/([^/])$/, '$1/'), { ignoreSearch: true })) ?? (await sakli(PROJELER)) ?? Response.error()));
  else e.respondWith(sakli(r).then((c) => c ?? fetch(r)));
});
`);
  },
});
// base './': site bir alt klasörden de sunulabilir
export default defineConfig({ base: './', appType: 'mpa', plugins: [react(), pages(), sozlukler(), offline()], worker: { format: 'es' }, optimizeDeps: { exclude: ['manifold-3d'], /* sayfaların HTML'i sonradan yazılır, betikleri Vite kendisi bulamaz */ entries: ['src/main.tsx', 'src/projeler.tsx', 'src/site/ana.ts', 'site/cekim.tsx'] }, build: { target: 'es2023', chunkSizeWarningLimit: 1500 } });
