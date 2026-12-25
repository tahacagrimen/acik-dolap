import { cev } from '@acik-dolap/dil';
import { CUP_SCREWS, DEFAULT_FITTINGS, DOOR_NAMES, LEG, LIGHT, PASS, moduleDef, type CabinetSpec, type DoorModel, type HingeCup, type Pass } from '@acik-dolap/engine';
import { DEFAULT_AUTO, autoLayout } from './auto.ts';
import { PANELS, SPLASHES, finish, floorOf, paintOf } from './palette.ts';
import { FREE, WORKTOP, freeWall, rectangle, toWall, validShape, type Item, type Project, type Room, type Style, type Vec2 } from './room.ts';

export const DEFAULT_STYLE: Style = { carcass: 'beyaz', front: 'adacayi', worktop: 'masif', handle: 'bar', t: 18, tFront: 18, grain: false, leg: LEG, top: WORKTOP, fit: DEFAULT_FITTINGS, light: 50, floor: 'mese', paint: 'kirik-beyaz' };
export const emptyProject = (): Project => ({ v: 2, name: cev('Mutfağım'), room: { pts: rectangle(3600, 3000), h: 2600, openings: [], columns: [], utilities: [] }, items: [], style: structuredClone(DEFAULT_STYLE) });
/** Açılışta görünen örnek: pencereli duvarda evye, sağa dönen L mutfak */
export function sampleProject(): Project {
  const p = emptyProject(); p.name = cev('Örnek mutfak'); p.style.splash = 'fayans'; p.room = { pts: rectangle(4000, 3400), h: 2600, columns: [], openings: [{ id: 'pencere', kind: 'window', wall: 0, x: 1200, w: 1200, h: 1100, sill: 1000 }, { id: 'kapi', kind: 'door', wall: 3, x: 300, w: 900, h: 2100, sill: 0 }], utilities: [{ id: 'su', kind: 'water', wall: 0, x: 1750, z: 550 }, { id: 'gider', kind: 'drain', wall: 0, x: 1900, z: 450 }, { id: 'priz', kind: 'power', wall: 1, x: 800, z: 400 }] };
  return autoLayout(p, { ...DEFAULT_AUTO, light: true });
}
const num = (v: unknown, a: number, b: number) => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b;
/** 0.2 ve öncesinde oda yalnız en ve derinlikti, ada bir duvara göre ölçülüyordu */
function upgrade(x: unknown): Project {
  const p = structuredClone(x) as Project & { v: number; room: Room & { w?: number; d?: number } }, { w, d } = p.room ?? {}; if ((p.v as number) !== 1 || !p.room) return p;
  if (!num(w, 1000, 15000) || !num(d, 1000, 15000)) return { ...p, v: 2, room: { ...p.room, pts: [] } }; const { w: _w, d: _d, ...rest } = p.room, room: Room = { ...rest, pts: rectangle(w as number, d as number) };
  const items = Array.isArray(p.items) ? p.items.map((i): Item => { if (i?.off === undefined || ![0, 1, 2, 3].includes(i.wall)) return i; const wall = freeWall(-90 * i.wall), [X, off] = toWall(room, wall, cornerAt(room, i)); return { ...i, wall, x: X, off }; }) : p.items;
  return { ...p, v: 2, room, items };
}
const cornerAt = (r: Room, i: Item): Vec2 => { const a = r.pts[i.wall]!, b = r.pts[(i.wall + 1) % 4]!, L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L] as const; return [a[0] + u[0] * i.x + u[1] * i.off!, a[1] + u[1] * i.x - u[0] * i.off!]; };
const model = (v: unknown): v is DoorModel => typeof v === 'string' && Object.hasOwn(DOOR_NAMES, v);
/** Sonradan eklenen, isteğe bağlı alanlar: geçersizse dolap atılmaz, alan düşer. Etiket bağlantısı odayı taşımadığı için tesisat ve kolon payı da burada gelir. */
function extras({ door, paint, pass, setback, hang, ...s }: CabinetSpec): CabinetSpec {
  const ok = (q: Pass) => !!q && Object.hasOwn(PASS, q.kind) && num(q.x, -10, 2000) && num(q.z, -10, 3000) && num(q.w, 20, 1500) && num(q.h, 20, 1500), list = Array.isArray(pass) ? pass.filter(ok).slice(0, 12).map(({ kind, x, z, w, h }) => ({ kind, x, z, w, h })) : [];
  return { ...s, ...(model(door) ? { door } : {}), ...(paint === true ? { paint } : {}), ...(list.length ? { pass: list } : {}), ...(num(setback, 1, 700) ? { setback: setback! } : {}), ...(Array.isArray(hang) && num(hang[0], -10, 2000) && num(hang[1], hang[0], 2000) ? { hang: [hang[0], hang[1]] as [number, number] } : {}) };
}
/** Dosyadan ya da bağlantıdan gelen veriyi kabul etmeden önce denetler */
export function parseProject(x: unknown): Project {
  const bad = (m: string): never => { throw new Error(cev('Proje dosyası okunamadı: {m}', { m })); }; if (!x || typeof x !== 'object') bad(cev('biçim tanınmıyor'));
  const p = upgrade(x); if ((p.v as number) !== 2) bad(cev('biçim tanınmıyor'));
  const r = p.room; if (!r || !Array.isArray(r.pts) || r.pts.length > 40 || r.pts.some((v) => !Array.isArray(v) || v.length !== 2 || v.some((n) => !num(n, -50_000, 50_000))) || !validShape(r.pts) || !num(r.h, 1800, 5000)) bad(cev('oda ölçüleri geçersiz'));
  const n = r.pts.length, wall = (w: unknown) => Number.isInteger(w) && num(w, 0, n - 1);
  for (const k of ['openings', 'columns', 'utilities'] as const) if (!Array.isArray(r[k]) || r[k].length > 100) bad(cev('oda bilgisi eksik'));
  for (const o of r.openings) if (!wall(o.wall) || !['door', 'window'].includes(o.kind) || !num(o.x, -1, 25_000) || !num(o.w, 100, 8000) || !num(o.h, 100, 5000) || !num(o.sill, 0, 3000) || (o.leaf !== undefined && !['swing', 'double', 'slide', 'none'].includes(o.leaf))) bad(cev('kapı ya da pencere geçersiz'));
  for (const c of r.columns) if (!num(c.x, -50_000, 50_000) || !num(c.y, -50_000, 50_000) || !num(c.w, 20, 3000) || !num(c.d, 20, 3000)) bad(cev('kolon geçersiz')); else if (c.round === true) c.d = c.w; else delete c.round;
  for (const u of r.utilities) if (!wall(u.wall) || !num(u.x, -1, 25_000) || !num(u.z, 0, 5000)) bad(cev('tesisat geçersiz'));
  for (const u of r.utilities) { if (!Object.hasOwn(PASS, u.kind)) bad(cev('tesisat geçersiz')); if (!num(u.w, 60, 800)) delete u.w; if (!num(u.h, 60, 800)) delete u.h; if (u.cut !== false) delete u.cut; }
  if (!Array.isArray(p.items) || p.items.length > 200) bad(cev('dolap listesi geçersiz'));
  for (const i of p.items) {
    const s = i.spec, free = i.off !== undefined; if (!(free ? Number.isInteger(i.wall) && num(i.wall, FREE, FREE + 359) : wall(i.wall)) || !num(i.x, free ? -50_000 : -1, 50_000) || !num(i.z, 0, 3000) || !s || !num(s.W, 20, 2000) || !num(s.D, 100, 1000) || !num(s.H, 50, 3000) || !['base', 'wall', 'tall'].includes(s.mount) || !moduleDef(s.type) || (free && !num(i.off, -50_000, 50_000))) bad(cev('dolap geçersiz'));
    if (s.space !== undefined && s.space !== moduleDef(s.type).create().space) bad(cev('cihaz yeri geçersiz'));
    if (!Array.isArray(s.zones) || !s.zones.length || s.zones.length > 8 || s.zones.filter((z) => z.h === 'auto').length !== 1) bad(cev('dolap bölmeleri geçersiz'));
    for (const z of s.zones) if (!(z.h === 'auto' || num(z.h, 20, 3000)) || !num(z.shelves ?? 0, 0, 12) || !num(z.drawers ?? 1, 1, 10)) bad(cev('dolap bölmesi geçersiz'));
  }
  const st = { ...structuredClone(DEFAULT_STYLE), ...p.style }, fit = { ...DEFAULT_FITTINGS, ...st.fit }; for (const k of ['carcass', 'front', 'worktop'] as const) st[k] = finish(st[k]).id;
  const panel = (v: unknown) => PANELS.some((f) => f.id === v); if (!panel(st.frontUp) || st.frontUp === st.front) delete st.frontUp;
  if (!model(st.door) || st.door === 'flat') delete st.door;
  if (!SPLASHES.some((f) => f.id === st.splash)) delete st.splash;
  if (!num(st.t, 10, 30) || !num(st.tFront, 10, 30)) bad(cev('levha kalınlığı geçersiz'));
  if (!num(st.light, LIGHT.min, LIGHT.max)) st.light = DEFAULT_STYLE.light;
  st.floor = floorOf(st.floor).id; st.paint = paintOf(st.paint).id;
  if (!num(st.leg, 50, 250) || !num(st.top, 10, 80)) bad(cev('ayak ya da tezgâh ölçüsü geçersiz'));
  if (!num(fit.slideSide, 8, 25) || !Array.isArray(fit.slideHoles) || fit.slideHoles.length > 12 || fit.slideHoles.some((v) => !num(v, 10, 600))) bad(cev('ray ölçüleri geçersiz'));
  if (!(fit.hingeCup in CUP_SCREWS)) fit.hingeCup = DEFAULT_FITTINGS.hingeCup satisfies HingeCup;
  if (!['bar', 'knob', 'push'].includes(st.handle)) st.handle = 'bar';
  const prices = Object.fromEntries(Object.entries(p.prices && typeof p.prices === 'object' ? p.prices : {}).filter(([k, v]) => k.length < 60 && num(v, 0, 1e7)).slice(0, 100));
  return { v: 2, name: String(p.name ?? cev('Mutfağım')).slice(0, 80), room: r, items: p.items.map(({ front, ...i }) => ({ ...i, id: String(i.id), spec: extras(i.spec), ...(panel(front) ? { front: front! } : {}) })), style: { ...st, fit, grain: !!st.grain }, ...(Object.keys(prices).length ? { prices } : {}) };
}
