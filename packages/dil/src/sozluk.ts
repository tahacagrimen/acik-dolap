import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { DIL_LISTESI, type Dil, type Paket } from './index.ts';
/**
 * Çeviri tabloları: packages/dil/sozluk/*.json. Her satır bir metin, sırası en, de, fr, es, it.
 * Yalnız derlemede ve testlerde okunur; tarayıcı kendi dilinin hazır betiğini alır.
 */
const YER = new URL('../sozluk/', import.meta.url);
/** Yalnız düz HTML sayfalarında geçen metinler. Tarayıcıya sözlük olarak gönderilmez. */
export const SITE_TABLOSU = 'site.json';
export const SIRA = DIL_LISTESI.filter((d) => d !== 'tr') as Exclude<Dil, 'tr'>[];
export type Tablo = Record<string, string[]>;
export const tablolar = (): [string, Tablo][] => (existsSync(YER) ? readdirSync(YER).filter((f) => f.endsWith('.json')).sort().map((f): [string, Tablo] => [f, JSON.parse(readFileSync(new URL(f, YER), 'utf8')) as Tablo]) : []);
/** Bir dilin sözlüğü. `site`: düz sayfaların metinleri de girsin */
export function paketOku(d: Dil, site = false): Paket {
  const k = SIRA.indexOf(d as Exclude<Dil, 'tr'>), metin: Record<string, string> = {}; if (k < 0) return { dil: 'tr', metin };
  for (const [f, t] of tablolar()) if (site || f !== SITE_TABLOSU) for (const [key, v] of Object.entries(t)) if (v[k]) metin[key] = v[k];
  return { dil: d, metin };
}
