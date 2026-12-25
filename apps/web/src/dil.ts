import { DILLER, DIL_LISTESI, adres, dil, klasor, yol, type Dil } from '@acik-dolap/dil';
/** Seçilen dil. Kök adres (Türkçe sayfa) bunu okuyup o dilin sayfasına geçer. Yalnız ziyaretçi kendisi seçince yazılır. */
const SECIM = 'acik-dolap:dil';
const sakla = (d: string) => { try { localStorage.setItem(SECIM, d); } catch { /* depo kapalıysa seçim yalnız bu sayfa için geçerlidir */ } };
const secili = () => { try { return localStorage.getItem(SECIM); } catch { return null; } };
/** Alt sayfadan sitenin köküne giden yol: resimler bütün dillerde ortaktır */
export const kokten = (yol: string) => `${dil === 'tr' ? '../' : '../../'}${yol}`;
/** Alt sayfadaki bir uygulamadan (planlayıcı, projeler) aynı sayfanın öbür dildeki adresi. # bölümü tıklanınca eklenir. */
export const oteki = (d: Dil, sayfa: 'planla' | 'projeler') => kokten(`${klasor(d)}${adres(sayfa, d)}`);
let bagli = false;
/** data-dil bağlantıları seçimi saklar ve sayfadaki yeri korur */
export function dilBagla() {
  if (bagli) return; bagli = true;
  addEventListener('click', (e) => { const a = e.target instanceof Element && e.target.closest<HTMLAnchorElement>('a[data-dil]'); if (!a) return; sakla(a.dataset.dil!); if (location.hash) a.hash = location.hash; }, true);
}
/** Kendi dilinde yazılır: okuyan kişi sayfanın dilini bilmiyor olabilir */
const ONERI: Record<Dil, [string, string, string]> = {
  tr: ['Bu sayfa Türkçe de var.', 'Türkçeye geç', 'Kapat'], en: ['This page is also available in English.', 'Switch to English', 'Dismiss'], de: ['Diese Seite gibt es auch auf Deutsch.', 'Zu Deutsch wechseln', 'Schließen'],
  fr: ['Cette page existe aussi en français.', 'Passer en français', 'Fermer'], es: ['Esta página también está en español.', 'Cambiar a español', 'Cerrar'], it: ['Questa pagina è disponibile anche in italiano.', 'Passa all’italiano', 'Chiudi'],
};
/** Tarayıcının tercih ettiği ilk bildiğimiz dil. Hiçbirini bilmiyorsak İngilizce öneririz. */
export const tercih = (list: readonly string[]): Dil => list.map((l) => l.slice(0, 2).toLowerCase()).find((l): l is Dil => l in DILLER) ?? 'en';
/** Sayfa ziyaretçinin dilinde değilse üstte bir kez önerilir; kendiliğinden yönlendirilmez */
export function dilOner() {
  dilBagla(); const d = tercih(navigator.languages ?? [navigator.language]), to = document.querySelector<HTMLAnchorElement>(`header a[data-dil="${d}"]`); if (d === dil || !to || secili() || document.querySelector('.dil-oneri')) return;
  const [soz, git, kapat] = ONERI[d], bar = document.createElement('div'), a = document.createElement('a'), b = document.createElement('button'), s = document.createElement('span');
  bar.className = 'dil-oneri'; bar.lang = d; s.textContent = soz; a.href = to.href; a.dataset.dil = d; a.textContent = git; b.type = 'button'; b.textContent = kapat; b.onclick = () => { sakla(dil); bar.remove(); }; bar.append(s, a, b); document.querySelector('header')!.before(bar);
}
export { DILLER, DIL_LISTESI, yol };
