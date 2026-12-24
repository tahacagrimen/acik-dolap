export interface Finish { id: string; name: string; color: string; /** ahşap desenli: damar yönü önemli */ wood?: boolean }
export const PANELS: Finish[] = [
  { id: 'beyaz', name: 'Beyaz', color: '#f1f1ee' }, { id: 'kemik', name: 'Kemik', color: '#e6dfcf' }, { id: 'kum', name: 'Kum gri', color: '#cfcbc2' }, { id: 'antrasit', name: 'Antrasit', color: '#43474b' },
  { id: 'adacayi', name: 'Adaçayı', color: '#94a38c' }, { id: 'petrol', name: 'Petrol mavisi', color: '#2f5561' }, { id: 'kiremit', name: 'Kiremit', color: '#a9553c' }, { id: 'hardal', name: 'Hardal', color: '#c99a3a' },
  { id: 'mese', name: 'Açık meşe', color: '#c9a878', wood: true }, { id: 'ceviz', name: 'Ceviz', color: '#7a563b', wood: true },
];
export const WORKTOPS: Finish[] = [{ id: 'acik-tas', name: 'Açık taş', color: '#d9d8d3' }, { id: 'koyu-tas', name: 'Koyu taş', color: '#3b3d40' }, { id: 'masif', name: 'Masif ahşap', color: '#b98d5b', wood: true }, { id: 'beton', name: 'Beton', color: '#a5a49f' }];
/** Desenli kapakların kesildiği, sonradan boyanan levha */
export const RAW: Finish = { id: 'ham', name: 'Ham MDF', color: '#c6a981' };
/** Tezgâh arası. joint: fayansın derz rengi. Ahşap bilerek yoktur: ocağın arkasında yanar, evyede şişer. */
export const SPLASHES: (Finish & { joint?: string })[] = [{ id: 'fayans', name: 'Beyaz fayans', color: '#f4f4f0', joint: '#c9c8c1' }, { id: 'fayans-yesil', name: 'Yeşil fayans', color: '#6f8f80', joint: '#a9bdb2' }, ...WORKTOPS.filter((f) => !f.wood)];
export const splashOf = (id: string) => SPLASHES.find((f) => f.id === id) ?? SPLASHES[0]!;
export const finish = (id: string) => PANELS.find((f) => f.id === id) ?? WORKTOPS.find((f) => f.id === id) ?? (id === RAW.id ? RAW : PANELS[0]!);
/** Zemin ve duvar boyası yalnız görünüm içindir */
export interface Floor { id: string; name: string; color: string; joint: string; kind: 'parke' | 'karo' | 'duz' }
export const FLOORS: Floor[] = [{ id: 'mese', name: 'Açık parke', color: '#cdb491', joint: '#a98f6c', kind: 'parke' }, { id: 'ceviz-parke', name: 'Koyu parke', color: '#86644a', joint: '#5f4531', kind: 'parke' }, { id: 'karo', name: 'Açık karo', color: '#dcdad4', joint: '#b9b6ad', kind: 'karo' }, { id: 'koyu-karo', name: 'Koyu karo', color: '#6a6d70', joint: '#4b4e51', kind: 'karo' }, { id: 'mikro', name: 'Beton', color: '#b8b5ae', joint: '#b8b5ae', kind: 'duz' }];
export const PAINTS: Finish[] = [{ id: 'kirik-beyaz', name: 'Kırık beyaz', color: '#f3f1eb' }, { id: 'sis', name: 'Sis grisi', color: '#d9dcdb' }, { id: 'nane', name: 'Nane', color: '#cfdccf' }, { id: 'gok', name: 'Gök mavisi', color: '#c6d6e0' }, { id: 'toprak', name: 'Toprak', color: '#d9bda6' }, { id: 'gece', name: 'Gece mavisi', color: '#3b4a5c' }];
export const floorOf = (id: string) => FLOORS.find((f) => f.id === id) ?? FLOORS[0]!;
export const paintOf = (id: string) => PAINTS.find((f) => f.id === id) ?? PAINTS[0]!;
