export interface Finish { id: string; name: string; color: string; /** ahşap desenli: damar yönü önemli */ wood?: boolean }
export const PANELS: Finish[] = [
  { id: 'beyaz', name: 'Beyaz', color: '#f1f1ee' }, { id: 'kemik', name: 'Kemik', color: '#e6dfcf' }, { id: 'kum', name: 'Kum gri', color: '#cfcbc2' }, { id: 'antrasit', name: 'Antrasit', color: '#43474b' },
  { id: 'adacayi', name: 'Adaçayı', color: '#94a38c' }, { id: 'petrol', name: 'Petrol mavisi', color: '#2f5561' }, { id: 'kiremit', name: 'Kiremit', color: '#a9553c' }, { id: 'hardal', name: 'Hardal', color: '#c99a3a' },
  { id: 'mese', name: 'Açık meşe', color: '#c9a878', wood: true }, { id: 'ceviz', name: 'Ceviz', color: '#7a563b', wood: true },
];
export const WORKTOPS: Finish[] = [{ id: 'acik-tas', name: 'Açık taş', color: '#d9d8d3' }, { id: 'koyu-tas', name: 'Koyu taş', color: '#3b3d40' }, { id: 'masif', name: 'Masif ahşap', color: '#b98d5b', wood: true }, { id: 'beton', name: 'Beton', color: '#a5a49f' }];
export const finish = (id: string) => PANELS.find((f) => f.id === id) ?? WORKTOPS.find((f) => f.id === id) ?? PANELS[0]!;
