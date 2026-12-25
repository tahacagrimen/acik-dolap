import { cev } from '@acik-dolap/dil';
import type { DoorModel } from '@acik-dolap/engine';
import { DEFAULT_AUTO, autoLayout, type AutoOptions } from './auto.ts';
import { finishUp, firstFree, itemProblems, toIsland } from './place.ts';
import { emptyProject } from './project.ts';
import { rectangle, type Opening, type Project, type Style, type Utility, type Vec2 } from './room.ts';
import { roomForm } from './shape.ts';

/** Projeler sayfasındaki hazır mutfaklar. Kayıtlı dosya değildir: her biri otomatik yerleşimle kurulur, kurallar değişince onlar da uyar. */
export interface Template { id: string; name: string; about: string; make: () => Project }
type Doors = { door?: DoorModel; doorUp?: DoorModel };
const win = (wall: number, x: number, w = 1200): Opening => ({ id: 'pencere', kind: 'window', wall, x, w, h: 1100, sill: 1000 }), door = (wall: number, x: number): Opening => ({ id: 'kapi', kind: 'door', wall, x, w: 900, h: 2100, sill: 0 });
const pipes = (wall: number, x: number): Utility[] => [{ id: 'su', kind: 'water', wall, x, z: 550 }, { id: 'gider', kind: 'drain', wall, x: x + 150, z: 450 }];
function build(name: string, pts: Vec2[], openings: Opening[], utilities: Utility[], style: Partial<Style>, o: Partial<AutoOptions>, { door: d, doorUp }: Doors = {}): Project {
  const p = emptyProject(); p.name = name; p.room = { pts, h: 2600, openings, columns: [], utilities }; p.style = { ...p.style, ...style, ...(d ? { door: d } : {}) };
  const q = autoLayout(p, { ...DEFAULT_AUTO, ...o }); return doorUp ? { ...q, items: q.items.map((i) => (i.spec.mount === 'wall' && !i.spec.space ? { ...i, spec: { ...i.spec, door: doorUp } } : i)) } : q;
}
/** Boş kalan ortaya, sırtı kapalı iki dolaplı ada */
function island(p: Project): Project {
  let q = p; for (const type of ['drawer', 'base2'] as const) {
    const i = firstFree({ ...q, items: [] }, type); if (!i) return p; const spec = type === 'drawer' ? { ...i.spec, W: 800 } : i.spec, n = toIsland(q, { ...i, id: `ada-${type}`, spec }); if (!n || itemProblems(q, n).length) return p; q = { ...q, items: [...q.items, n] };
  }
  return finishUp(q);
}
/** Hazır mutfağı başka kapak modeli ve rengiyle giydirir. Gövdesi kapağıyla aynı renkteyse gövde de yeni renge geçer, açıkta kalan yanlar uyumlu kalır. */
export const dress = (p: Project, { door: d, front }: { door?: DoorModel; front?: string }): Project => ({ ...p, style: { ...p.style, ...(d ? { door: d } : {}), ...(front ? { front, ...(p.style.carcass === p.style.front ? { carcass: front } : {}) } : {}) } });
export const TEMPLATES: Template[] = [
  { id: 'tek-duvar', name: cev('Tek duvar'), about: cev('Dar oda, 3,4 metrelik tek sıra. Buzdolabı solo.'), make: () => build(cev('Tek duvar mutfak'), rectangle(3400, 2200), [win(0, 850), door(2, 200)], pipes(0, 1400), { front: 'beyaz', carcass: 'beyaz', worktop: 'masif', splash: 'fayans-yesil', floor: 'karo' }, { shape: 'I', fridge: 'free', light: true }, { door: 'narrow' }) },
  { id: 'l-pencere', name: cev('L, pencere önünde evye'), about: cev('Köşeden dönen tezgâh, ankastre cihazlar.'), make: () => build(cev('L mutfak'), rectangle(4000, 3400), [win(0, 1200), door(3, 300)], [...pipes(0, 1750), { id: 'priz', kind: 'power', wall: 1, x: 800, z: 400 }], { front: 'adacayi', carcass: 'adacayi', worktop: 'masif', splash: 'fayans' }, { shape: 'L', light: true }, { door: 'slim' }) },
  { id: 'u-camli', name: cev('U, camlı üst dolaplar'), about: cev('Üç duvarı dolanan tezgâh, üstte kayıtlı cam.'), make: () => build(cev('U mutfak'), rectangle(3600, 3800), [win(0, 1200), door(2, 1350)], pipes(0, 1700), { front: 'petrol', worktop: 'acik-tas', splash: 'acik-tas', floor: 'mese', paint: 'kirik-beyaz' }, { shape: 'U', light: true }, { door: 'shaker', doorUp: 'grid' }) },
  { id: 'adali', name: cev('Adalı mutfak'), about: cev('Duvarda uzun sıra, ortada iki dolaplık ada.'), make: () => island(build(cev('Adalı mutfak'), rectangle(4600, 4200), [win(0, 1700, 1500), door(2, 300)], pipes(0, 2350), { front: 'kemik', carcass: 'kemik', worktop: 'koyu-tas', splash: 'koyu-tas', floor: 'ceviz-parke' }, { shape: 'I', oven: 'tall', light: true }, { door: 'cottage' })) },
  { id: 'kesik-kose', name: cev('Kesik köşeli oda'), about: cev('Eğik duvarlı odada iki duvara yerleşim.'), make: () => build(cev('Kesik köşeli mutfak'), roomForm('cut', 4400, 3400), [win(0, 1450), door(3, 2800)], pipes(0, 1900), { front: 'kiremit', worktop: 'acik-tas', splash: 'fayans', floor: 'karo' }, { shape: 'L', light: true }, { door: 'line' }) },
  { id: 'boy-firin', name: cev('Göz hizasında fırın'), about: cev('Boy fırın dolabı ve buzdolabı yan yana.'), make: () => build(cev('Boy fırınlı mutfak'), rectangle(4400, 3200), [win(0, 1900), door(3, 200)], pipes(0, 2400), { front: 'mese', frontUp: 'antrasit', carcass: 'antrasit', worktop: 'koyu-tas', splash: 'beton', floor: 'mikro' }, { shape: 'L', oven: 'tall', light: true }) },
];
