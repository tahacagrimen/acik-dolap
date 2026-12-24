import { CUP_SCREWS, DEFAULT_FITTINGS, LEG, moduleDef, type HingeCup } from '@acik-dolap/engine';
import { DEFAULT_AUTO, autoLayout } from './auto.ts';
import { finish } from './palette.ts';
import { WORKTOP, type Project, type Style } from './room.ts';

export const DEFAULT_STYLE: Style = { carcass: 'beyaz', front: 'adacayi', worktop: 'masif', handle: 'bar', t: 18, tFront: 18, grain: false, leg: LEG, top: WORKTOP, fit: DEFAULT_FITTINGS };
export const emptyProject = (): Project => ({ v: 1, name: 'Mutfağım', room: { w: 3600, d: 3000, h: 2600, openings: [], columns: [], utilities: [] }, items: [], style: structuredClone(DEFAULT_STYLE) });
/** Açılışta görünen örnek: pencereli duvarda evye, sağa dönen L mutfak */
export function sampleProject(): Project {
  const p = emptyProject(); p.name = 'Örnek mutfak'; p.room = { w: 4000, d: 3400, h: 2600, columns: [], openings: [{ id: 'pencere', kind: 'window', wall: 0, x: 1200, w: 1200, h: 1100, sill: 1000 }, { id: 'kapi', kind: 'door', wall: 3, x: 300, w: 900, h: 2100, sill: 0 }], utilities: [{ id: 'su', kind: 'water', wall: 0, x: 1750, z: 550 }, { id: 'gider', kind: 'drain', wall: 0, x: 1900, z: 450 }, { id: 'priz', kind: 'power', wall: 1, x: 1000, z: 400 }] };
  return autoLayout(p, DEFAULT_AUTO);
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
    const s = i.spec; if (![0, 1, 2, 3].includes(i.wall) || !num(i.x, -1, 15000) || !num(i.z, 0, 3000) || !s || !num(s.W, 20, 2000) || !num(s.D, 100, 1000) || !num(s.H, 50, 3000) || !['base', 'wall', 'tall'].includes(s.mount) || !moduleDef(s.type) || (i.off !== undefined && !num(i.off, 0, 15000))) bad('dolap geçersiz');
    if (s.space !== undefined && s.space !== moduleDef(s.type).create().space) bad('cihaz yeri geçersiz');
    if (!Array.isArray(s.zones) || !s.zones.length || s.zones.length > 8 || s.zones.filter((z) => z.h === 'auto').length !== 1) bad('dolap bölmeleri geçersiz');
    for (const z of s.zones) if (!(z.h === 'auto' || num(z.h, 20, 3000)) || !num(z.shelves ?? 0, 0, 12) || !num(z.drawers ?? 1, 1, 10)) bad('dolap bölmesi geçersiz');
  }
  const st = { ...structuredClone(DEFAULT_STYLE), ...p.style }, fit = { ...DEFAULT_FITTINGS, ...st.fit }; for (const k of ['carcass', 'front', 'worktop'] as const) st[k] = finish(st[k]).id;
  if (!num(st.t, 10, 30) || !num(st.tFront, 10, 30)) bad('levha kalınlığı geçersiz');
  if (!num(st.leg, 50, 250) || !num(st.top, 10, 80)) bad('ayak ya da tezgâh ölçüsü geçersiz');
  if (!num(fit.slideSide, 8, 25) || !Array.isArray(fit.slideHoles) || fit.slideHoles.length > 12 || fit.slideHoles.some((v) => !num(v, 10, 600))) bad('ray ölçüleri geçersiz');
  if (!(fit.hingeCup in CUP_SCREWS)) fit.hingeCup = DEFAULT_FITTINGS.hingeCup satisfies HingeCup;
  if (!['bar', 'knob', 'push'].includes(st.handle)) st.handle = 'bar';
  const prices = Object.fromEntries(Object.entries(p.prices && typeof p.prices === 'object' ? p.prices : {}).filter(([k, v]) => k.length < 60 && num(v, 0, 1e7)).slice(0, 100));
  return { v: 1, name: String(p.name ?? 'Mutfağım').slice(0, 80), room: r, items: p.items.map((i) => ({ ...i, id: String(i.id) })), style: { ...st, fit, grain: !!st.grain }, ...(Object.keys(prices).length ? { prices } : {}) };
}
