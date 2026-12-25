import { cev, kucult } from '@acik-dolap/dil';
import { PASS, SHALLOW, isPattern, type CabinetSpec, type DoorModel, type Pass } from '@acik-dolap/engine';
import { finish } from './palette.ts';
import { clip, columnBlock, frontOf, range, toWall, type Column, type Item, type Project, type Room, type Style, type Utility } from './room.ts';

/**
 * ODAYA UYDURMA. Dolabın kullanıcı tarafından seçilen ölçüsüne odadan gelen işler eklenir:
 * arkadaki tesisatın yeri, kolonun önünde kısalan gövde ve genel kapak modeli. Üretilen, çizilen ve etikete yazılan dolap budur.
 */

/** Dolabın kapak modeli: kendi modeli, yoksa genel model. Ahşap desenli levha boyanmadığı için desen işlenmez. */
export function doorOf(s: Pick<Style, 'front' | 'frontUp' | 'door'>, i: Pick<Item, 'front' | 'spec'>): DoorModel { const m = wantedDoor(s, i); return isPattern(m) && finish(frontOf(s, i)).wood ? 'flat' : m; }
const hasFront = (s: CabinetSpec) => (s.space ? s.space === 'filler' || !!s.panel : s.zones.some((z) => z.kind !== 'open' && z.kind !== 'oven') || !!s.blind || !!(s.covers?.left || s.covers?.right || s.covers?.back));
const hasDoor = (s: CabinetSpec) => (s.space ? !!s.panel : s.zones.some((z) => z.kind !== 'open' && z.kind !== 'oven' && z.kind !== 'blank'));
/** Boyanacak kapak renkleri: bir dolapta desen varsa o renkteki bütün parçalar ham MDF'den kesilip birlikte boyanır, yoksa ton tutmaz */
export const paintedColors = (p: Pick<Project, 'items' | 'style'>): Set<string> => new Set(p.items.filter((i) => hasDoor(i.spec) && isPattern(doorOf(p.style, i))).map((i) => frontOf(p.style, i)));

/** Kapağı camlanabilir: menteşeli kapağı olan dolap */
export const canGlaze = (s: CabinetSpec) => !s.space && s.zones.some((z) => z.kind === 'door');
/** Dolabın istenen modeli; ahşap desende uygulanamasa da seçili görünür */
export const wantedDoor = (s: Pick<Style, 'door'>, i: Pick<Item, 'spec'>): DoorModel => i.spec.door ?? s.door ?? 'flat';
/** Tesisatın arkalıkta açılacak ölçüsü */
export const openingOf = (u: Utility): [number, number] => [u.w ?? PASS[u.kind].size[0], u.h ?? PASS[u.kind].size[1]];
/** Dolabın arkasında kalan tesisat */
export const behind = (r: Room, i: Item): Utility[] => (i.off !== undefined || i.spec.space ? [] : r.utilities.filter((u) => u.wall === i.wall && u.x > i.x && u.x < i.x + i.spec.W && u.z > i.z && u.z < i.z + i.spec.H));
export function passesOf(r: Room, i: Item): Pass[] {
  return behind(r, i).filter((u) => u.cut !== false).map((u) => { const [w, h] = openingOf(u); return { kind: u.kind, x: Math.round((u.x - i.x) * 10) / 10, z: Math.round((u.z - i.z) * 10) / 10, w, h }; });
}
/** why: dolap bu kolona uyarlanamaz; pipe: gövdeyi kısaltan bir boru */
export interface Yield { setback: number; pipe?: boolean; hang?: [number, number]; why?: string }
/** Kolonun, dolabın durduğu şeride giren bölümü; dolabın solundan ve duvardan ölçülür */
export function columnIn(r: Room, i: Pick<Item, 'wall' | 'x' | 'spec'>, c: Column): { x0: number; x1: number; y1: number } | undefined {
  const q = clip(clip(columnBlock(c, 1).p.map((v) => toWall(r, i.wall, v)), 0, i.x + 0.5, i.x + i.spec.W - 0.5), 1, 0.5, i.spec.D + 20); if (q.length < 3) return undefined;
  const [a, b] = range(q, 0), [, y1] = range(q, 1); return b - a < 0.5 ? undefined : { x0: a - i.x, x1: b - i.x, y1 };
}
/** İçindeki cihaz ya da çekmece gövdeden belli bir derinlik ister */
const depthFor = (s: CabinetSpec): [number, string] => (s.zones.some((z) => z.kind === 'oven' || z.kind === 'fridge') ? [555, cev('Ankastre cihaz')] : s.top === 'rails' || s.hob ? [500, cev('Evye ya da ocak')] : s.zones.some((z) => z.kind === 'drawers') ? [290, cev('Çekmece rayı')] : [SHALLOW[s.mount], cev('Gövde')]);
/** Kolonun ve sıvasının önünde bırakılan boşluk. Kolona asılan üst dolap kolona dayanır. */
const AIR = 10;
export function yieldTo(r: Room, i: Item): Yield {
  let setback = 0, hang: Yield['hang'], pipe = false;
  for (const c of r.columns) {
    const q = columnIn(r, i, c); if (!q) continue; const s = i.spec;
    // dolgu parçasının yalnız ön paneli vardır
    if (s.space === 'filler' && q.y1 < s.D - 60) continue;
    if (i.off !== undefined || s.space) return { setback: 0, why: cev('{a} çakışıyor.', { a: c.round ? cev('Boruyla') : cev('Kolonla') }) };
    if (s.mount === 'wall') { const mid = s.W / 2; if (q.x1 - q.x0 < 250 || mid < q.x0 + 50 || mid > q.x1 - 50) return { setback: 0, why: cev('{a} çakışıyor. {a2}', { a: c.round ? cev('Boruyla') : cev('Kolonla'), a2: c.round || c.w < 250 ? cev('Önüne asılırsa vidası duvara ulaşmaz. Dolabı yana kaydır, aradaki boşluğu dolgu parçasıyla kapat.') : cev('Dolabı kolonun yanına al ya da ortasını kolona denk getirip önüne as.') }) }; hang = [Math.round(q.x0), Math.round(q.x1)]; }
    const need = Math.ceil(q.y1 + (s.mount === 'wall' ? 0 : AIR)); if (need > setback) { setback = need; pipe = !!c.round; }
  }
  if (!setback) return { setback: 0 };
  const [min, what] = depthFor(i.spec), left = i.spec.D - setback; if (left < min) return { setback: 0, why: cev('{a} çakışıyor. Önünde {a2} mm kalıyor; {a3} için en az {min} mm gerekir.', { a: pipe ? cev('Boruyla') : cev('Kolonla'), a2: Math.max(0, Math.round(left)), a3: kucult(what), min }) };
  return { setback, ...(pipe ? { pipe } : {}), ...(hang ? { hang } : {}) };
}
/** Yerdeki dolap bu kolonun önünde durabilir mi; dolabın yeri değişmeden bilinir */
export function canYield(r: Room, i: Item, c: Column): boolean { if (i.off !== undefined || i.spec.mount === 'wall' || i.spec.space) return false; const [, y1] = range(columnBlock(c, 1).p.map((v) => toWall(r, i.wall, v)), 1); return i.spec.D - y1 - AIR >= depthFor(i.spec)[0]; }

/** Üretilecek dolap */
export function specOf(p: Pick<Project, 'room' | 'items' | 'style'>, i: Item, painted = paintedColors(p)): CabinetSpec {
  const { door: _d, paint: _p, pass: _a, setback: _s, hang: _h, ...s } = i.spec, door = doorOf(p.style, i), pass = passesOf(p.room, i), y = yieldTo(p.room, i);
  return { ...s, ...(door !== 'flat' && hasDoor(i.spec) ? { door } : {}), ...(painted.has(frontOf(p.style, i)) && hasFront(i.spec) ? { paint: true } : {}), ...(pass.length ? { pass } : {}), ...(y.setback ? { setback: y.setback } : {}), ...(y.hang ? { hang: y.hang } : {}) };
}
