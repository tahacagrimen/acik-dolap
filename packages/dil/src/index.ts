/**
 * Arayüzün dili. Türkçe metin hem kaynak hem anahtardır: cev('Kapak') Türkçede olduğu gibi kalır, öbür dillerde sözlükten okunur.
 * Dil sayfa açılırken bir kez belirlenir ve değişince sayfa yenilenir; bu yüzden sabitlerin içinde de cev() kullanılabilir.
 * Sözlük, kod çalışmadan önce globalThis.__acikDolapDil içine konur: sayfada klasik betikle, işçide ilk iletiyle, derlemede eklentiyle.
 */
export type Dil = 'tr' | 'en' | 'de' | 'fr' | 'es' | 'it';
export interface Paket { dil: Dil; metin: Record<string, string> }
/** ayirac: o dilde Excel'in CSV'de beklediği sütun ayracı */
export const DILLER: Record<Dil, { ad: string; bolge: string; ondalik: '.' | ','; ayirac: ',' | ';'; para: string }> = {
  tr: { ad: 'Türkçe', bolge: 'tr-TR', ondalik: ',', ayirac: ';', para: 'TL' }, en: { ad: 'English', bolge: 'en-GB', ondalik: '.', ayirac: ',', para: '' }, de: { ad: 'Deutsch', bolge: 'de-DE', ondalik: ',', ayirac: ';', para: '€' },
  fr: { ad: 'Français', bolge: 'fr-FR', ondalik: ',', ayirac: ';', para: '€' }, es: { ad: 'Español', bolge: 'es-ES', ondalik: ',', ayirac: ';', para: '€' }, it: { ad: 'Italiano', bolge: 'it-IT', ondalik: ',', ayirac: ';', para: '€' },
};
export const DIL_LISTESI = Object.keys(DILLER) as Dil[];
export const paket = (globalThis as { __acikDolapDil?: Paket }).__acikDolapDil;
export const dil: Dil = paket && paket.dil in DILLER ? paket.dil : 'tr';
export const { bolge, ondalik, ayirac, para } = DILLER[dil];

type Deger = string | number | boolean | null | undefined;
const yaz = (v: Deger) => (v === undefined || v === null || typeof v === 'boolean' ? '' : String(v));
/** Fransızcada 0 da tekildir */
const tekil = (n: number, d: Dil) => (d === 'fr' ? Math.abs(n) < 2 : n === 1);
/**
 * Metni çevirir ve {ad} yerlerini doldurur. Çeviride “tekil|çoğul” yazılmışsa n’e, n yoksa ilk sayıya göre seçer.
 * Aynı Türkçe sözün iki anlamı varsa anahtara §bağlam eklenir: cev('Boy§levha'). Bağlam ekrana yazılmaz.
 */
export function cev(key: string, v: Record<string, Deger> = {}): string { return doldur(paket?.metin[key] ?? key.replace(/§.*$/s, ''), v, dil); }
export function doldur(metin: string, v: Record<string, Deger>, d: Dil): string {
  let s = metin; if (d !== 'tr' && s.includes('|')) { const n = typeof v.n === 'number' ? v.n : Object.values(v).find((x) => typeof x === 'number'), [bir, cok] = s.split('|') as [string, string]; s = tekil(typeof n === 'number' ? n : 2, d) ? bir : cok; }
  return s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? yaz(v[k]) : m));
}
/** 12,5 ya da 12.5 */
export const sayi = (v: number, d = 1) => (Math.round(v * 10 ** d) / 10 ** d).toString().replace('.', ondalik);
/** Sütun başlığı. Para birimi belli olmayan dilde yalnız sözün kendisi. */
export const money = (s: string) => (para ? `${s} (${para})` : s);
/** Cümle içinde geçen ad. Almancada adlar büyük harfle kalır. */
export const kucult = (s: string) => (dil === 'de' ? s : s.toLocaleLowerCase(bolge));
export const basBuyuk = (s: string) => s.slice(0, 1).toLocaleUpperCase(bolge) + s.slice(1);

/** Sayfaların adresi: Türkçe site kökte, öbür diller kendi klasöründe ve İngilizce adlarla durur */
const ADRES = { projeler: 'projects', planla: 'planner', katalog: 'catalog', rehber: 'guide', sss: 'faq', yenilikler: 'whats-new', gizlilik: 'privacy' } as const;
export type Sayfa = keyof typeof ADRES;
export const SAYFALAR = Object.keys(ADRES) as Sayfa[];
export const adres = (s: Sayfa, d: Dil = dil) => `${d === 'tr' ? s : ADRES[s]}/`;
/** 'katalog/#kapaklar' gibi bir yolu bulunulan dilin adresine çevirir */
export const yol = (to: string, d: Dil = dil) => to.replace(/^([a-z]+)\//, (m, s: string) => (s in ADRES ? adres(s as Sayfa, d) : m));
/** Dilin ana sayfası, sitenin köküne göre */
export const klasor = (d: Dil = dil) => (d === 'tr' ? '' : `${d}/`);
