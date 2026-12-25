import { cev } from '@acik-dolap/dil';
export interface Finish { id: string; name: string; color: string; /** ahşap desenli: damar yönü önemli */ wood?: boolean }
export const PANELS: Finish[] = [
  { id: 'beyaz', name: cev('Beyaz'), color: '#f1f1ee' }, { id: 'kemik', name: cev('Kemik'), color: '#e6dfcf' }, { id: 'kum', name: cev('Kum gri'), color: '#cfcbc2' }, { id: 'antrasit', name: cev('Antrasit'), color: '#43474b' },
  { id: 'adacayi', name: cev('Adaçayı'), color: '#94a38c' }, { id: 'petrol', name: cev('Petrol mavisi'), color: '#2f5561' }, { id: 'kiremit', name: cev('Kiremit'), color: '#a9553c' }, { id: 'hardal', name: cev('Hardal'), color: '#c99a3a' },
  { id: 'mese', name: cev('Açık meşe'), color: '#c9a878', wood: true }, { id: 'ceviz', name: cev('Ceviz'), color: '#7a563b', wood: true },
];
export const WORKTOPS: Finish[] = [{ id: 'acik-tas', name: cev('Açık taş'), color: '#d9d8d3' }, { id: 'koyu-tas', name: cev('Koyu taş'), color: '#3b3d40' }, { id: 'masif', name: cev('Masif ahşap'), color: '#b98d5b', wood: true }, { id: 'beton', name: cev('Beton'), color: '#a5a49f' }];
/** Desenli kapakların kesildiği, sonradan boyanan levha */
export const RAW: Finish = { id: 'ham', name: cev('Ham MDF'), color: '#c6a981' };
/** Tezgâh arası. joint: fayansın derz rengi. Ahşap bilerek yoktur: ocağın arkasında yanar, evyede şişer. */
export const SPLASHES: (Finish & { joint?: string })[] = [{ id: 'fayans', name: cev('Beyaz fayans'), color: '#f4f4f0', joint: '#c9c8c1' }, { id: 'fayans-yesil', name: cev('Yeşil fayans'), color: '#6f8f80', joint: '#a9bdb2' }, ...WORKTOPS.filter((f) => !f.wood)];
export const splashOf = (id: string) => SPLASHES.find((f) => f.id === id) ?? SPLASHES[0]!;
export const finish = (id: string) => PANELS.find((f) => f.id === id) ?? WORKTOPS.find((f) => f.id === id) ?? (id === RAW.id ? RAW : PANELS[0]!);
/** Zemin ve duvar boyası yalnız görünüm içindir */
export interface Floor { id: string; name: string; color: string; joint: string; kind: 'parke' | 'karo' | 'duz' }
export const FLOORS: Floor[] = [{ id: 'mese', name: cev('Açık parke'), color: '#cdb491', joint: '#a98f6c', kind: 'parke' }, { id: 'ceviz-parke', name: cev('Koyu parke'), color: '#86644a', joint: '#5f4531', kind: 'parke' }, { id: 'karo', name: cev('Açık karo'), color: '#dcdad4', joint: '#b9b6ad', kind: 'karo' }, { id: 'koyu-karo', name: cev('Koyu karo'), color: '#6a6d70', joint: '#4b4e51', kind: 'karo' }, { id: 'mikro', name: cev('Beton'), color: '#b8b5ae', joint: '#b8b5ae', kind: 'duz' }];
export const PAINTS: Finish[] = [{ id: 'kirik-beyaz', name: cev('Kırık beyaz'), color: '#f3f1eb' }, { id: 'sis', name: cev('Sis grisi'), color: '#d9dcdb' }, { id: 'nane', name: cev('Nane'), color: '#cfdccf' }, { id: 'gok', name: cev('Gök mavisi'), color: '#c6d6e0' }, { id: 'toprak', name: cev('Toprak'), color: '#d9bda6' }, { id: 'gece', name: cev('Gece mavisi'), color: '#3b4a5c' }];
export const floorOf = (id: string) => FLOORS.find((f) => f.id === id) ?? FLOORS[0]!;
export const paintOf = (id: string) => PAINTS.find((f) => f.id === id) ?? PAINTS[0]!;
