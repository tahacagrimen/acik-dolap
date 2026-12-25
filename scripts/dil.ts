/** Çeviri durumunu yazar: npm run dil. Eksik ya da artık kullanılmayan metin varsa çıkış kodu 1 olur. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SIRA, tablolar } from '../packages/dil/src/sozluk.ts';
import { KOK, dosyalar, tara, type Bulgu } from '../packages/dil/src/tara.ts';

const T = tablolar(), rows = T.flatMap(([f, t]) => Object.entries(t).map(([k, v]) => ({ f, k, v }))), kod = dosyalar().map(tara), yer = new Map<string, Bulgu>();
for (const { anahtar } of kod) for (const a of anahtar) if (!yer.has(a.metin)) yer.set(a.metin, a);
const tanim = JSON.parse(readFileSync(join(KOK, 'apps/web/public/manifest.json'), 'utf8')) as { name: string; description: string; shortcuts: { name: string }[] }, ek = new Set([tanim.name, tanim.description, ...tanim.shortcuts.map((s) => s.name)]);
const var_ = new Set(rows.map((r) => r.k)), adlar = new Set(rows.filter((r) => r.f === 'adlar.json').map((r) => r.k)), kisa = (s: string) => JSON.stringify(s.length > 110 ? `${s.slice(0, 110)}…` : s);
const eksik = [...yer].filter(([k]) => !var_.has(k)).map(([k, a]) => `${a.dosya}:${a.satir} ${kisa(k)}`), artik = rows.filter((r) => !adlar.has(r.k) && !yer.has(r.k) && !ek.has(r.k)).map((r) => `${r.f} ${kisa(r.k)}`);
const yarim = rows.flatMap((r) => SIRA.filter((_, i) => !r.v[i]?.trim()).map((d) => `${r.f} [${d}] ${kisa(r.k)}`)), acik = kod.flatMap((d) => d.serbest).filter((b) => /[ğışöüçĞİŞÖÜÇ]/.test(b.metin.replaceAll('Açık Dolap', '')) && !adlar.has(b.metin.trim()) && !/src\/dil\.ts$/.test(b.dosya)).map((b) => `${b.dosya}:${b.satir} ${kisa(b.metin)}`);
for (const [ad, l] of [['Çevirisi olmayan metin', eksik], ['Bir dili boş kalmış satır', yarim], ['Kodda artık geçmeyen satır', artik], ['cev() dışında kalmış, Türkçe görünen yazı (başka dilde yazılmış cümleler de çıkabilir)', acik]] as const) console.log(`${ad}: ${l.length}${l.map((x) => `\n  ${x}`).join('')}`);
console.log(`Toplam ${rows.length} metin, diller: ${SIRA.join(', ')}`); process.exitCode = eksik.length + artik.length + yarim.length ? 1 : 0;
