/**
 * Adresler. Site kök adresi (`…/acik-dolap/`) dışarı verilen bütün bağlantıların başıdır:
 * `#k=` etiketteki kurulum, `#p=` paylaşılan tasarım. Kök sayfa bunları planlayıcıya aktarır; sayfaların yeri değişse de basılmış etiket çalışır.
 * Planlayıcının içindeki yer `#proje=<kimlik>` ya da `#proje=<kimlik>/uretim` olur.
 */
export type Route = { kind: 'proje'; id: string; screen: 'tasarim' | 'uretim'; draw: boolean } | { kind: 'baglanti' | 'etiket' | 'son' };
export function readRoute(hash: string): Route {
  const m = /^#proje=([\w-]{1,60})(?:\/(uretim|ciz))?$/.exec(hash); if (m) return { kind: 'proje', id: m[1]!, screen: m[2] === 'uretim' ? 'uretim' : 'tasarim', draw: m[2] === 'ciz' };
  return { kind: hash.startsWith('#p=') ? 'baglanti' : hash.startsWith('#k=') ? 'etiket' : 'son' };
}
export const projectHash = (id: string, at?: 'tasarim' | 'uretim' | 'ciz') => `#proje=${id}${at === 'uretim' || at === 'ciz' ? `/${at}` : ''}`;
/** Bir alt klasördeki sayfadan (planla, projeler) sitenin kök adresi */
export const rootOf = (href: string) => { const u = new URL('..', href); return `${u.origin}${u.pathname}`; };
