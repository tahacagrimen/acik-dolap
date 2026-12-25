import { dil } from '@acik-dolap/dil';
/** İlk açılıştan sonra internetsiz de çalışır; geliştirme sunucusunda kapalıdır. Yalnız uygulama sayfaları kaydeder: tanıtım sayfasına bakan kişi bütün siteyi indirmesin. Her dilin kendi kaydı ve kendi sayfaları vardır. */
export function offline() { if (import.meta.env.PROD && 'serviceWorker' in navigator) addEventListener('load', () => { navigator.serviceWorker.register(...((dil === 'tr' ? ['../sw.js'] : [`../../sw.js?dil=${dil}`, { scope: '../' }]) as [string, RegistrationOptions?])).catch(() => undefined); }); }
