import '@fontsource-variable/schibsted-grotesk/wght.css';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { Boundary } from './ui/Boundary.tsx';
import './style.css';
createRoot(document.getElementById('kok')!).render(<Boundary><App /></Boundary>);
// ilk açılıştan sonra internetsiz de çalışır; geliştirme sunucusunda kapalıdır
if (import.meta.env.PROD && 'serviceWorker' in navigator) addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => undefined); });
