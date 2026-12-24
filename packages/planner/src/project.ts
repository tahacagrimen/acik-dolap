import { moduleDef, type ModuleType } from '@acik-dolap/engine';
import { mountZ, orient } from './place.ts';
import { finish } from './palette.ts';
import type { Item, Project, Style, Wall } from './room.ts';

export const DEFAULT_STYLE: Style = { carcass: 'beyaz', front: 'adacayi', worktop: 'masif', handle: 'bar', t: 18, tFront: 18, grain: false };
export const emptyProject = (): Project => ({ v: 1, name: 'Mutfağım', room: { w: 3600, d: 3000, h: 2600, openings: [], columns: [], utilities: [] }, items: [], style: { ...DEFAULT_STYLE } });
/** Açılışta görünen örnek: tek duvarda pencereli, sağa dönen L mutfak */
export function sampleProject(): Project {
  const p = emptyProject(); p.name = 'Örnek mutfak'; p.room = { w: 3800, d: 3200, h: 2600, columns: [], openings: [{ id: 'pencere', kind: 'window', wall: 0, x: 1250, w: 1200, h: 1100, sill: 1000 }, { id: 'kapi', kind: 'door', wall: 3, x: 300, w: 900, h: 2100, sill: 0 }], utilities: [{ id: 'su', kind: 'water', wall: 0, x: 1750, z: 550 }, { id: 'gider', kind: 'drain', wall: 0, x: 1900, z: 450 }, { id: 'priz', kind: 'power', wall: 1, x: 1000, z: 400 }] };
  const add = (type: ModuleType, wall: Wall, x: number, W?: number, f?: (i: Item) => void) => { const spec = moduleDef(type).create(W), i: Item = { id: `o${p.items.length + 1}`, wall, x, z: mountZ(spec), spec }; f?.(i); p.items.push(orient(p.room, i)); };
  add('fridge', 0, 0); add('drawer', 0, 600); add('sink', 0, 1200); add('base2', 0, 2000); add('corner', 0, 2800);
  add('oven', 1, 630); add('drawer', 1, 1230, 450); add('base1', 1, 1680, 450);
  add('wall', 0, 600, 600); add('wall', 0, 2500, 450); add('wall', 0, 2950, 450); add('wall', 1, 630, 600); add('wall', 1, 1230, 450); add('wall', 1, 1680, 450);
  return p;
}
const num = (v: unknown, a: number, b: number) => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b;
/** Dosyadan ya da bağlantıdan gelen veriyi kabul etmeden önce denetler */
export function parseProject(x: unknown): Project {
  const p = x as Project, bad = (m: string) => { throw new Error(`Proje dosyası okunamadı: ${m}`); };
  if (!p || typeof p !== 'object' || p.v !== 1) bad('biçim tanınmıyor');
  const r = p.room; if (!r || !num(r.w, 1000, 15000) || !num(r.d, 1000, 15000) || !num(r.h, 1800, 5000)) bad('oda ölçüleri geçersiz');
  for (const k of ['openings', 'columns', 'utilities'] as const) if (!Array.isArray(r[k]) || r[k].length > 100) bad('oda bilgisi eksik');
  for (const o of r.openings) if (![0, 1, 2, 3].includes(o.wall) || !num(o.x, 0, 15000) || !num(o.w, 100, 6000) || !num(o.h, 100, 5000) || !num(o.sill, 0, 3000)) bad('kapı ya da pencere geçersiz');
  for (const c of r.columns) if (!num(c.x, 0, 15000) || !num(c.y, 0, 15000) || !num(c.w, 50, 3000) || !num(c.d, 50, 3000)) bad('kolon geçersiz');
  for (const u of r.utilities) if (![0, 1, 2, 3].includes(u.wall) || !num(u.x, 0, 15000) || !num(u.z, 0, 5000)) bad('tesisat geçersiz');
  if (!Array.isArray(p.items) || p.items.length > 200) bad('dolap listesi geçersiz');
  for (const i of p.items) {
    const s = i.spec; if (![0, 1, 2, 3].includes(i.wall) || !num(i.x, -1, 15000) || !num(i.z, 0, 3000) || !s || !num(s.W, 100, 2000) || !num(s.D, 100, 1000) || !num(s.H, 100, 3000) || !['base', 'wall', 'tall'].includes(s.mount) || !moduleDef(s.type)) bad('dolap geçersiz');
    if (!Array.isArray(s.zones) || !s.zones.length || s.zones.length > 8 || s.zones.filter((z) => z.h === 'auto').length !== 1) bad('dolap bölmeleri geçersiz');
    for (const z of s.zones) if (!(z.h === 'auto' || num(z.h, 20, 3000)) || !num(z.shelves ?? 0, 0, 12) || !num(z.drawers ?? 1, 1, 10)) bad('dolap bölmesi geçersiz');
  }
  const st = { ...DEFAULT_STYLE, ...p.style }; for (const k of ['carcass', 'front', 'worktop'] as const) st[k] = finish(st[k]).id;
  if (!num(st.t, 10, 30) || !num(st.tFront, 10, 30)) bad('levha kalınlığı geçersiz');
  if (!['bar', 'knob', 'push'].includes(st.handle)) st.handle = 'bar';
  return { v: 1, name: String(p.name ?? 'Mutfağım').slice(0, 80), room: r, items: p.items.map((i) => ({ ...i, id: String(i.id) })), style: { ...st, grain: !!st.grain } };
}
