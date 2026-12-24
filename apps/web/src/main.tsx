import '@fontsource-variable/schibsted-grotesk/wght.css';
import { readGuide } from '@acik-dolap/exporters/kurulum';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { Boundary } from './ui/Boundary.tsx';
import { GuidePage } from './ui/GuidePage.tsx';
import './style.css';
// #k= etiketten okutulan dolabın kurulumu, #p= paylaşılan tasarım
createRoot(document.getElementById('kok')!).render(<Boundary>{location.hash.startsWith('#k=') ? <GuidePage card={readGuide(location.hash)} /> : <App />}</Boundary>);
// açık sekmeye yeni bir bağlantı yapıştırılınca yalnız # değişir, sayfa kendiliğinden yenilenmez
addEventListener('hashchange', () => { if (/^#[kp]=/.test(location.hash)) location.reload(); });
// ilk açılıştan sonra internetsiz de çalışır; geliştirme sunucusunda kapalıdır
if (import.meta.env.PROD && 'serviceWorker' in navigator) addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => undefined); });
