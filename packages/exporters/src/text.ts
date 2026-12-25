const TR: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', Ç: 'C', Ğ: 'G', İ: 'I', Ö: 'O', Ş: 'S', Ü: 'U', '×': 'x', 'Ø': 'D', '’': "'", '–': '-', 'ß': 'ss', 'æ': 'ae', 'œ': 'oe', ä: 'ae', Ä: 'Ae' };
/** Eski CNC yazılımları için yalnız ASCII */
export const ascii = (s: string) => s.normalize('NFC').replace(/[^\x20-\x7e]/g, (c) => TR[c] ?? c.normalize('NFD').replace(/[^\x20-\x7e]/g, ''));
export const slug = (s: string) => ascii(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'dosya';
/** Dilin ondalık ayracıyla: 12,5 ya da 12.5 */
export { sayi as tr } from '@acik-dolap/dil';
export const num = (v: number, d = 4) => (Math.round(v * 10 ** d) / 10 ** d + 0).toString();
