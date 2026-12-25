import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parseSync } from 'rolldown/experimental';
/** Kaynak koddaki çevrilecek metinleri bulur. Yalnız testlerde ve `npm run dil` komutunda kullanılır. */
export const KOK = new URL('../../../', import.meta.url).pathname;
const YERLER = ['packages/engine/src', 'packages/planner/src', 'packages/geometry/src', 'packages/nesting/src', 'packages/exporters/src', 'apps/web/src', 'apps/web/site'];
type Dugum = { type: string; start: number; [k: string]: unknown };
export interface Bulgu { dosya: string; satir: number; metin: string }
export const dosyalar = () => YERLER.flatMap((y) => readdirSync(join(KOK, y), { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && /\.tsx?$/.test(f.name)).map((f) => relative(KOK, join(f.parentPath, f.name)).replaceAll('\\', '/'))).filter((f) => !/cekim|eklenti/.test(f)).sort();
const cocuk = (n: Dugum) => Object.values(n).flatMap((v) => (Array.isArray(v) ? v : [v])).filter((v): v is Dugum => !!v && typeof (v as Dugum).type === 'string');
const metni = (n: Dugum | undefined): string[] => (!n ? [] : n.type === 'Literal' && typeof n.value === 'string' ? [n.value] : n.type === 'ConditionalExpression' ? [...metni(n.consequent as Dugum), ...metni(n.alternate as Dugum)] : n.type === 'LogicalExpression' ? [...metni(n.left as Dugum), ...metni(n.right as Dugum)] : []);
/** anahtar: cev('…') içindeki metinler. serbest: çeviriye girmemiş, Türkçe görünen metinler. */
export function tara(dosya: string): { anahtar: Bulgu[]; serbest: Bulgu[] } {
  const src = readFileSync(join(KOK, dosya), 'utf8'), anahtar: Bulgu[] = [], serbest: Bulgu[] = [], at = (n: Dugum, metin: string): Bulgu => ({ dosya, satir: src.slice(0, n.start).split('\n').length, metin });
  const go = (n: Dugum, ic: boolean, ust?: Dugum) => {
    if (n.type.startsWith('TS') && !/TSAs|TSSatisf|TSNonNull/.test(n.type)) return; if (n.type === 'ImportDeclaration') return;
    if (n.type === 'CallExpression') {
      const c = n.callee as Dugum, args = n.arguments as Dugum[]; if (c.type === 'Identifier' && (c.name === 'cev' || c.name === 'note')) { for (const m of metni(args[0])) anahtar.push(at(n, m)); go(args[0]!, true, n); for (const a of args.slice(1)) go(a, false, n); return; }
    }
    if (n.type === 'Literal' && typeof n.value === 'string' && !ic) { if (!(ust?.type === 'JSXAttribute' && ['className', 'href', 'id', 'd'].includes((ust.name as { name: string }).name))) serbest.push(at(n, n.value)); }
    if (n.type === 'JSXText' && /\p{L}/u.test(n.value as string)) serbest.push(at(n, (n.value as string).trim()));
    if (n.type === 'TemplateElement' && !ic) serbest.push(at(n, (n.value as { cooked: string }).cooked));
    for (const k of cocuk(n)) go(k, ic && n.type !== 'CallExpression', n);
  };
  go(parseSync(dosya, src).program as unknown as Dugum, false); return { anahtar, serbest: serbest.filter((b) => /\p{L}{2}/u.test(b.metin)) };
}
