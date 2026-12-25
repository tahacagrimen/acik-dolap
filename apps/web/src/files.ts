/** Büyük harf ve Türkçe harf ayrımı kalmaz: aramada KESIK, Kesik'i bulur */
export const fold = (s: string) => s.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');
/** Dosya adında kullanılabilecek hâl */
export const slug = (s: string) => fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'mutfak';
export function download(name: string, data: BlobPart, type: string) { const u = URL.createObjectURL(new Blob([data], { type })), a = document.createElement('a'); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 10_000); }
