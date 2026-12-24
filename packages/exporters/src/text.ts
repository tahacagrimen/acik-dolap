const TR: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', Ç: 'C', Ğ: 'G', İ: 'I', Ö: 'O', Ş: 'S', Ü: 'U', '×': 'x', 'Ø': 'D', '’': "'", '–': '-' };
/** Eski CNC yazılımları için yalnız ASCII */
export const ascii = (s: string) => s.replace(/[^\x20-\x7e]/g, (c) => TR[c] ?? '');
export const slug = (s: string) => ascii(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'dosya';
/** Türkçe ondalık: 12,5 */
export const tr = (v: number, d = 1) => (Math.round(v * 10 ** d) / 10 ** d).toString().replace('.', ',');
export const num = (v: number, d = 4) => (Math.round(v * 10 ** d) / 10 ** d + 0).toString();
