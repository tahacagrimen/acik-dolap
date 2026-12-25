/** İlk açılıştan sonra internetsiz de çalışır; geliştirme sunucusunda kapalıdır. Yalnız uygulama sayfaları kaydeder: tanıtım sayfasına bakan kişi bütün siteyi indirmesin. */
export function offline() { if (import.meta.env.PROD && 'serviceWorker' in navigator) addEventListener('load', () => { navigator.serviceWorker.register('../sw.js').catch(() => undefined); }); }
