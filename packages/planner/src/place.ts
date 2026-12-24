import { DEFAULT_MATERIAL, buildCabinet, moduleDef, type Cabinet, type CabinetSpec, type Material, type ModuleType, type Notice } from '@acik-dolap/engine';
import { FRONT_DEPTH, LEG, WALL_Z, WORKTOP, itemBox, overlap, wallBox, wallLength, type Box, type Item, type Project, type Room, type Wall } from './room.ts';

export const material = (p: Pick<Project, 'style'>): Material => ({ ...DEFAULT_MATERIAL, t: p.style.t, tFront: p.style.tFront, handle: p.style.handle });
export interface Problem { level: 'error' | 'warn'; item?: string; text: string }
const obstacles = (r: Room): { box: Box; text: string }[] => [
  ...r.columns.map((c) => ({ box: { min: [c.x, c.y, 0], max: [c.x + c.w, c.y + c.d, r.h] } as Box, text: 'Kolonla çakışıyor.' })),
  // kapı önünde 60 cm, pencere önünde yalnız duvara asılı dolap engellenir
  ...r.openings.map((o) => ({ box: wallBox(r, o.wall, o.x, o.x + o.w, 0, o.kind === 'door' ? 600 : 200, o.sill, o.sill + o.h), text: o.kind === 'door' ? 'Kapının önünü kapatıyor.' : 'Pencerenin önünü kapatıyor.' })),
];
const inRoom = (r: Room, i: Item) => i.x >= -0.5 && i.x + i.spec.W <= wallLength(r, i.wall) + 0.5;
export function itemProblems(p: Project, i: Item): string[] {
  const b = itemBox(p.room, i), o: string[] = [];
  if (!inRoom(p.room, i)) o.push('Duvarın dışına taşıyor.');
  if (b.max[2] > p.room.h) o.push('Tavana sığmıyor.');
  for (const q of obstacles(p.room)) if (overlap(b, q.box)) o.push(q.text);
  if (p.items.some((k) => k.id !== i.id && overlap(b, itemBox(p.room, k)))) o.push('Başka bir dolapla çakışıyor.');
  return [...new Set(o)];
}
/** Kör köşede kör taraf her zaman yakın duvar ucuna bakar */
export function orient(r: Room, i: Item): Item {
  if (!i.spec.blind) return i;
  const left = i.x + i.spec.W / 2 < wallLength(r, i.wall) / 2, side = left ? 'left' : 'right';
  if (i.spec.blind.side === side) return i;
  return { ...i, spec: { ...i.spec, blind: { ...i.spec.blind, side }, zones: i.spec.zones.map((z) => ({ ...z, hinge: left ? 'right' : 'left' })) } };
}
/** Fareyle gösterilen yere en yakın uygun konum: duvar uçlarına, komşu dolaplara ve köşe payına yapışır */
export function snap(p: Project, i: Item, rawX: number, reach = 60): Item {
  const L = wallLength(p.room, i.wall), W = i.spec.W, clamp = (x: number) => Math.max(0, Math.min(L - W, x)), raw = clamp(rawX), rest = p.items.filter((k) => k.id !== i.id), at = (x: number) => orient(p.room, { ...i, x });
  const free = (x: number) => { const q = at(x); return itemProblems({ ...p, items: rest }, q).length === 0; };
  const stops = [0, L - W];
  for (const k of rest) {
    if (k.wall === i.wall) stops.push(k.x - W, k.x + k.spec.W);
    // köşe: komşu duvardaki dolabın önünü ve kulbunu aşacak pay
    const d = k.spec.D + FRONT_DEPTH + 50;
    if ((k.wall + 1) % 4 === i.wall && k.x + k.spec.W > wallLength(p.room, k.wall) - i.spec.D - 100) stops.push(d);
    if ((i.wall + 1) % 4 === k.wall && k.x < i.spec.D + 100) stops.push(L - W - d);
  }
  for (const c of p.room.openings) if (c.wall === i.wall) stops.push(c.x - W, c.x + c.w);
  const s = stops.filter((x) => x >= -0.5 && x <= L - W + 0.5).sort((a, b) => Math.abs(a - raw) - Math.abs(b - raw)), hit = s.find((x) => Math.abs(x - raw) <= reach && free(x));
  if (hit !== undefined) return at(hit);
  const grid = clamp(Math.round(raw / 10) * 10);
  if (free(grid)) return at(grid);
  return at(s.find(free) ?? grid);
}
let n = 0;
export const uid = (pre = 'd') => `${pre}${Date.now().toString(36)}${(n++).toString(36)}`;
export const mountZ = (s: CabinetSpec) => (s.mount === 'wall' ? WALL_Z : LEG);
export function newItem(p: Project, type: ModuleType, wall: Wall, x: number, id = uid()): Item { const spec = moduleDef(type).create(); return snap(p, { id, wall, x, z: mountZ(spec), spec }, x - spec.W / 2); }
/** Boş ilk yer: önce arka duvar, sonra sağ, sol, ön */
export function firstFree(p: Project, type: ModuleType, id = uid()): Item | undefined {
  const spec = moduleDef(type).create();
  for (const wall of [0, 1, 3, 2] as Wall[]) for (let x = 0; x <= wallLength(p.room, wall) - spec.W; x += 10) { const i = orient(p.room, { id, wall, x, z: mountZ(spec), spec: structuredClone(spec) }); if (!itemProblems(p, i).length) return i; }
  return undefined;
}

const cache = new Map<string, Cabinet>();
/** Aynı özellikteki dolap bir kez hesaplanır */
export function cabinetOf(p: Pick<Project, 'style'>, spec: CabinetSpec): Cabinet {
  const m = material(p), k = JSON.stringify([spec, m]); let c = cache.get(k);
  if (!c) { c = buildCabinet(spec, m); if (cache.size > 400) cache.clear(); cache.set(k, c); }
  return c;
}
export function problems(p: Project): Problem[] {
  const o: Problem[] = [], label = labels(p);
  for (const i of p.items) {
    for (const t of itemProblems(p, i)) o.push({ level: 'error', item: i.id, text: `${label.get(i.id)}: ${t}` });
    for (const q of cabinetOf(p, i.spec).notices) if (q.level !== 'info') o.push({ level: q.level as Exclude<Notice['level'], 'info'>, item: i.id, text: `${label.get(i.id)}: ${q.text}` });
  }
  const near = (i: Item, kinds: string[]) => p.room.utilities.some((u) => kinds.includes(u.kind) && u.wall === i.wall && u.x > i.x - 300 && u.x < i.x + i.spec.W + 300);
  for (const i of p.items) if (i.spec.type === 'sink' && p.room.utilities.some((u) => u.kind === 'water') && !near(i, ['water'])) o.push({ level: 'warn', item: i.id, text: `${label.get(i.id)}: Evye dolabı su çıkışından uzak.` });
  return o;
}
/** D1, D2 ... duvar sırasına göre; aynı düzen hep aynı numarayı verir */
export function labels(p: Pick<Project, 'items'>): Map<string, string> {
  return new Map([...p.items].sort((a, b) => a.wall - b.wall || Number(a.spec.mount === 'wall') - Number(b.spec.mount === 'wall') || a.x - b.x).map((i, k) => [i.id, `D${k + 1}`]));
}
export interface Run { wall: Wall; x0: number; x1: number; D: number; H: number; kind: 'base' | 'tall' }
/** Yan yana duran yer dolaplarını birleştirir. tezgâh için yalnız alt dolaplar, baza için boy dolapları da */
export function runs(p: Project, withTall: boolean): Run[] {
  const o: Run[] = [];
  for (const wall of [0, 1, 2, 3] as Wall[]) for (const i of p.items.filter((k) => k.wall === wall && k.spec.mount !== 'wall' && (withTall || k.spec.mount === 'base')).sort((a, b) => a.x - b.x)) {
    const l = o.at(-1);
    if (l && l.wall === wall && i.x - l.x1 < 80 && Math.abs(l.D - i.spec.D) < 1 && (withTall || Math.abs(l.H - i.spec.H) < 1)) l.x1 = i.x + i.spec.W; else o.push({ wall, x0: i.x, x1: i.x + i.spec.W, D: i.spec.D, H: i.spec.H, kind: i.spec.mount as Run['kind'] });
  }
  return o;
}
/** Köşede birbirine dönen sıraları birleştirir. reach: komşu sıranın duvardan uzaklığı (tezgâh önü ya da baza yüzü) */
function meetCorners(p: Project, all: Run[], reach: (r: Run) => number, trim: boolean): Run[] {
  const base = all.map((r) => ({ ...r }));
  return all.map((r) => {
    const o = { ...r }, L = wallLength(p.room, r.wall), prev = base.find((q) => (q.wall + 1) % 4 === r.wall && q.x1 > wallLength(p.room, q.wall) - 5), next = base.find((q) => (r.wall + 1) % 4 === q.wall && q.x0 < 5);
    if (prev && r.x0 >= prev.D && r.x0 < prev.D + 130) o.x0 = reach(prev);
    if (next && r.x1 <= L - next.D && r.x1 > L - next.D - 130) o.x1 = L - reach(next);
    // köşeyi dolduran sıranın bazası, dönen sıranın arkasında kalan bölümde gerekmez
    if (trim) { const q = base.find((k) => (r.wall + 1) % 4 === k.wall && k.x0 >= r.D && k.x0 < r.D + 130), s = base.find((k) => (k.wall + 1) % 4 === r.wall && k.x1 <= wallLength(p.room, k.wall) - r.D && k.x1 > wallLength(p.room, k.wall) - r.D - 130); if (q && r.x1 > L - 5) o.x1 = L - reach(q); if (s && r.x0 < 5) o.x0 = reach(s); }
    return o;
  });
}
export const OVERHANG = 40, PLINTH_BACK = 50;
export const worktops = (p: Project) => meetCorners(p, runs(p, false), (r) => r.D + OVERHANG, false);
export const plinthRuns = (p: Project) => meetCorners(p, runs(p, true), (r) => r.D - PLINTH_BACK, true);
export { WORKTOP };
