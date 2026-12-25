import { adres } from '@acik-dolap/dil';
import '@fontsource-variable/schibsted-grotesk/wght.css';
import { readGuide } from '@acik-dolap/exporters/kurulum';
import { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { canStore, lastOpen, load } from './library.ts';
import { dilBagla } from './dil.ts';
import { offline } from './offline.ts';
import { readRoute } from './route.ts';
import { Boundary } from './ui/Boundary.tsx';
import './style.css';
// Uygulama adres denetlendikten sonra yüklenir: deposu yüklenirken adres çubuğunu son projeye çevirir, olmayan projenin adresi kaybolurdu. Etiket okutan telefon da yalnız kurulum ekranını indirir.
const App = lazy(() => import('./App.tsx').then((m) => ({ default: m.App }))), GuidePage = lazy(() => import('./ui/GuidePage.tsx').then((m) => ({ default: m.GuidePage })));
/** Açılacak proje yoksa proje listesine gidilir. Tarayıcı kaydetmeye izin vermiyorsa planlayıcı yine de açılır. */
function away(): string | undefined { const at = readRoute(location.hash); if (at.kind === 'proje') return load(at.id) ? undefined : `../${adres('projeler')}#yok`; return at.kind === 'son' && !lastOpen() && canStore() ? `../${adres('projeler')}#yeni` : undefined; }
// #k= etiketten okutulan dolabın kurulumu, #p= paylaşılan tasarım, #proje= kayıtlı proje
const to = away(); if (to) location.replace(to); else createRoot(document.getElementById('kok')!).render(<Boundary><Suspense fallback={null}>{location.hash.startsWith('#k=') ? <GuidePage card={readGuide(location.hash)} /> : <App />}</Suspense></Boundary>);
// açık sekmeye yeni bir bağlantı yapıştırılınca yalnız # değişir, sayfa kendiliğinden yenilenmez
addEventListener('hashchange', () => { const at = readRoute(location.hash); if (at.kind === 'etiket' || at.kind === 'baglanti' || (at.kind === 'proje' && !load(at.id))) location.reload(); });
dilBagla(); offline();
