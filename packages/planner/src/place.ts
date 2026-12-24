import { DEFAULT_MATERIAL, buildCabinet, limitsOf, moduleDef, type Cabinet, type CabinetSpec, type Material, type ModuleType } from '@acik-dolap/engine';
import { FRONT_DEPTH, WALL_Z, hasHob, hasPlinth, hasTop, itemBox, overlap, toWall, wallBox, wallLength, wallReach, type Box, type Item, type Project, type Room, type Wall } from './room.ts';

export const material = (p: Pick<Project, 'style'>): Material => { const s = p.style; return { ...DEFAULT_MATERIAL, t: s.t, tFront: s.tFront, handle: s.handle, leg: s.leg, fit: s.fit }; };
/** hint: üretime engel değildir, düzeltme önerisidir */
export interface Problem { level: 'error' | 'warn' | 'hint'; item?: string; text: string; /** layout: yerleşimle ilgili, tasarım ekranında gösterilir. part: üretimden önce bilinmesi gereken */ from: 'layout' | 'part' }
const obstacles = (r: Room): { box: Box; text: string }[] => [
  ...r.columns.map((c) => ({ box: { min: [c.x, c.y, 0], max: [c.x + c.w, c.y + c.d, r.h] } as Box, text: 'Kolonla çakışıyor.' })),
  // kapı önünde 60 cm, pencere önünde yalnız duvara asılı dolap engellenir
  ...r.openings.map((o) => ({ box: wallBox(r, o.wall, o.x, o.x + o.w, 0, o.kind === 'door' ? 600 : 200, o.sill, o.sill + o.h), text: o.kind === 'door' ? 'Kapının önünü kapatıyor.' : 'Pencerenin önünü kapatıyor.' })),
];
const inRoom = (r: Room, i: Item) => i.x >= -0.5 && i.x + i.spec.W <= wallLength(r, i.wall) + 0.5 && (i.off ?? 0) >= 0 && (i.off ?? 0) + i.spec.D <= wallReach(r, i.wall) + 0.5;
export function itemProblems(p: Project, i: Item): string[] {
  const b = itemBox(p, i), o: string[] = [];
  if (!inRoom(p.room, i)) o.push(i.off ? 'Odanın dışına taşıyor.' : 'Duvarın dışına taşıyor.');
  if (b.max[2] > p.room.h) o.push('Tavana sığmıyor.');
  if (i.off !== undefined && i.spec.mount !== 'base') o.push('Adaya yalnız alt dolap konur.');
  for (const q of obstacles(p.room)) if (overlap(b, q.box)) o.push(q.text);
  if (p.items.some((k) => k.id !== i.id && overlap(b, itemBox(p, k)))) o.push('Başka bir dolapla çakışıyor.');
  return [...new Set(o)];
}
/** Kör köşede kör taraf her zaman yakın duvar ucuna bakar */
export function orient(r: Room, i: Item): Item {
  if (!i.spec.blind) return i;
  const left = i.x + i.spec.W / 2 < wallLength(r, i.wall) / 2, side = left ? 'left' : 'right';
  if (i.spec.blind.side === side) return i;
  return { ...i, spec: { ...i.spec, blind: { ...i.spec.blind, side }, zones: i.spec.zones.map((z) => ({ ...z, hinge: left ? 'right' : 'left' })) } };
}
const sameRow = (a: Item, b: Item) => a.wall === b.wall && Math.abs((a.off ?? 0) - (b.off ?? 0)) < 1;
/** Fareyle gösterilen yere en yakın uygun konum: duvar uçlarına, komşu dolaplara ve köşe payına yapışır */
export function snap(p: Project, i: Item, rawX: number, reach = 60, rawOff?: number): Item {
  if (i.off !== undefined) return snapIsland(p, i, rawX, reach, rawOff ?? i.off);
  const L = wallLength(p.room, i.wall), W = i.spec.W, clamp = (x: number) => Math.max(0, Math.min(L - W, x)), raw = clamp(rawX), rest = p.items.filter((k) => k.id !== i.id), at = (x: number) => orient(p.room, { ...i, x });
  const free = (x: number) => itemProblems({ ...p, items: rest }, at(x)).length === 0, high = i.spec.mount === 'wall';
  const stops = [0, L - W];
  for (const k of rest) {
    if (k.off !== undefined) continue;
    if (k.wall === i.wall) stops.push(k.x - W, k.x + k.spec.W);
    // köşe: komşu duvardaki dolabın önünü ve kulbunu aşacak pay; dolgu parçası bu payın içine girer
    if (high !== (k.spec.mount === 'wall')) continue;
    const front = k.spec.D + FRONT_DEPTH, d = i.spec.space === 'filler' ? front : front + 50;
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
/** Ada: aynı sıradaki ya da sırt sırta duran dolaba yapışır, yoksa 10 mm adımlarla serbest durur */
function snapIsland(p: Project, i: Item, rawX: number, reach: number, rawOff: number): Item {
  const L = wallLength(p.room, i.wall), R = wallReach(p.room, i.wall), W = i.spec.W, D = i.spec.D, near = (v: number, max: number, stops: number[]) => { const c = Math.max(0, Math.min(max, v)), s = stops.filter((q) => q >= 0 && q <= max && Math.abs(q - c) <= reach).sort((a, b) => Math.abs(a - c) - Math.abs(b - c))[0]; return s ?? Math.round(c / 10) * 10; };
  const isles = p.items.filter((k) => k.id !== i.id && k.off !== undefined), row = isles.filter((k) => k.wall === i.wall), back = isles.filter((k) => (k.wall + 2) % 4 === i.wall);
  const off = near(rawOff, R - D, [...row.map((k) => k.off!), ...back.map((k) => R - k.off!)]);
  const x = near(rawX, L - W, [...row.filter((k) => Math.abs(k.off! - off) < 1).flatMap((k) => [k.x - W, k.x + k.spec.W]), ...back.flatMap((k) => [L - k.x - k.spec.W, L - k.x - W])]);
  return { ...i, x, off };
}
let n = 0;
export const uid = (pre = 'd') => `${pre}${Date.now().toString(36)}${(n++).toString(36)}`;
/** Dolabın altının yerden yüksekliği. Solo buzdolabı yere, davlumbaz ocağın güvenlik payına oturur. */
export const mountZ = (s: CabinetSpec, style: Pick<Project['style'], 'leg' | 'top'>) => (s.space === 'fridge' ? 0 : s.space === 'hood' ? style.leg + 720 + style.top + HOOD_GAP : s.mount === 'wall' ? WALL_Z : style.leg);
export function newItem(p: Project, type: ModuleType, wall: Wall, x: number, id = uid()): Item {
  const spec = moduleDef(type).create();
  if (type === 'filler') adoptNeighbour(p, spec, wall, x);
  return snap(p, { id, wall, x, z: mountZ(spec, p.style), spec }, x - spec.W / 2);
}
/** Dolgu parçası yanındaki dolabın boyunu ve derinliğini alır */
function adoptNeighbour(p: Project, spec: CabinetSpec, wall: Wall, x: number) {
  const k = p.items.filter((q) => q.wall === wall && q.off === undefined && q.spec.mount !== 'wall' && !(q.spec.space && q.spec.space !== 'dishwasher')).sort((a, b) => dist(a, x) - dist(b, x))[0];
  if (k && dist(k, x) < 600) Object.assign(spec, { mount: k.spec.mount, D: k.spec.D, H: k.spec.H });
}
const dist = (i: Item, x: number) => Math.max(i.x - x, x - i.x - i.spec.W, 0);
/** Kimsenin kapağını kapatmayan ilk boş yer: önce arka duvar, sonra sağ, sol, ön. Davlumbaz önce ocağın üstünü arar. */
export function firstFree(p: Project, type: ModuleType, id = uid()): Item | undefined {
  const spec = moduleDef(type).create();
  if (type === 'hood') for (const k of p.items.filter((q) => hasHob(q.spec) && q.off === undefined)) { const i: Item = { id, wall: k.wall, x: Math.max(0, k.x + (k.spec.W - spec.W) / 2), z: k.z + k.spec.H + p.style.top + HOOD_GAP, spec }; if (!itemProblems(p, i).length) return i; }
  if (type === 'filler') { const q = gaps(p)[0]; if (q) return fillerFor(q, id); }
  let spare: Item | undefined; for (const wall of [0, 1, 3, 2] as Wall[]) for (let x = 0; x <= wallLength(p.room, wall) - spec.W; x += 10) { const i = orient(p.room, { id, wall, x, z: mountZ(spec, p.style), spec: structuredClone(spec) }); if (itemProblems(p, i).length) continue; if (opens(p, i)) return i; spare ??= i; }
  return spare;
}
/** Dolabın ve komşularının kapağı açılabiliyor mu: önlerinde en az 600 mm boş */
const opens = (p: Project, i: Item) => { if (i.spec.mount === 'wall') return true; const q = { ...p, items: [...p.items, i] }; return q.items.every((k) => k.spec.mount === 'wall' || k.spec.space === 'filler' || frontGap(q, k) >= 600 || (k.id !== i.id && frontGap(p, k) < 600)); };

const cache = new Map<string, Cabinet>();
/** Aynı özellikteki dolap bir kez hesaplanır */
export function cabinetOf(p: Pick<Project, 'style'>, spec: CabinetSpec): Cabinet {
  const m = material(p), k = JSON.stringify([spec, m]); let c = cache.get(k);
  if (!c) { c = buildCabinet(spec, m); if (cache.size > 400) cache.clear(); cache.set(k, c); }
  return c;
}

/** Ocağın üstünde davlumbaz ve dolap için en az boşluk; cihaz kılavuzu daha fazlasını isteyebilir */
export const HOOD_GAP = 650, HOB_CABINET_GAP = 760, AISLE = 900, SPLASH = 450;
/** Dolabın önündeki en yakın engele uzaklık. Kör köşede yalnız kapağın önü sayılır. */
export function frontGap(p: Project, i: Item): number {
  const f = (i.off ?? 0) + i.spec.D + FRONT_DEPTH, b = i.spec.blind, x0 = i.x + (b?.side === 'left' ? b.w : 0) + 60, x1 = i.x + i.spec.W - (b?.side === 'right' ? b.w : 0) - 60;
  const boxes = [...p.items.filter((k) => k.id !== i.id && k.spec.mount !== 'wall').map((k) => itemBox(p, k)), ...p.room.columns.map((c): Box => ({ min: [c.x, c.y, 0], max: [c.x + c.w, c.y + c.d, p.room.h] }))].map((q) => toWall(p.room, i.wall, q));
  return Math.min(wallReach(p.room, i.wall) - f, ...boxes.filter((q) => q.x0 < x1 && q.x1 > x0 && q.y1 > f + 1).map((q) => Math.max(0, q.y0 - f)));
}
export function problems(p: Project): Problem[] {
  const o: Problem[] = [], label = labels(p), add = (level: Problem['level'], i: Item, t: string, from: Problem['from'] = 'layout') => o.push({ level, item: i.id, text: `${label.get(i.id)}: ${t}`, from }), mm = (v: number) => `${Math.round(v)} mm`;
  for (const i of p.items) {
    for (const t of itemProblems(p, i)) add('error', i, t);
    for (const q of cabinetOf(p, i.spec).notices) if (q.level !== 'info') add(q.level, i, q.text, 'part');
  }
  const near = (i: Item, kind: string) => !p.room.utilities.some((u) => u.kind === kind) || p.room.utilities.some((u) => u.kind === kind && u.wall === i.wall && u.x > i.x - 300 && u.x < i.x + i.spec.W + 300);
  const above = (i: Item) => p.items.filter((k) => k.spec.mount === 'wall' && k.wall === i.wall && k.x < i.x + i.spec.W - 5 && k.x + k.spec.W > i.x + 5);
  for (const i of p.items) {
    const s = i.spec; if (s.space === 'filler') continue;
    if (s.type === 'sink' && !near(i, 'water')) add('warn', i, 'Evye dolabı su çıkışından uzak.');
    if (s.mount !== 'wall' && !itemProblems(p, i).length) for (const d of p.room.openings) if (d.kind === 'door' && overlap(itemBox(p, i), wallBox(p.room, d.wall, d.x, d.x + d.w, 600, d.w, 0, d.h))) add('warn', i, `Kapının ${mm(d.w)} önüne giriyor. Kapı içeri açılıyorsa dolaba çarpar.`);
    if (s.mount !== 'wall') { const g = frontGap(p, i); if (g < AISLE) add('warn', i, `Önünde ${mm(g)} yer kalıyor. Rahat çalışmak için en az ${AISLE} mm bırak.`); }
    if (s.mount === 'base' && i.off === undefined) {
      const top = i.z + s.H + p.style.top, up = above(i).filter((k) => k.spec.space !== 'filler');
      if (hasHob(s)) {
        for (const k of up) { const g = k.z - top, hood = k.spec.space === 'hood', covered = !hood && up.some((q) => q.spec.space === 'hood' && q.z < k.z), min = hood ? HOOD_GAP : HOB_CABINET_GAP; if (!covered && g < min) add('warn', k, `Ocağın ${mm(g)} üstünde. ${hood ? 'Davlumbaz' : 'Dolap'} için en az ${min} mm bırak ve ocağın kılavuzuna bak.`); }
        if (p.items.some((k) => k.spec.mount === 'tall' && sameRow(k, i) && (Math.abs(k.x - i.x - s.W) < 5 || Math.abs(k.x + k.spec.W - i.x) < 5))) add('warn', i, 'Ocak boy dolabına bitişik. Isıdan korumak için araya tezgâh bırak.');
        if (p.room.openings.some((w) => w.kind === 'window' && w.wall === i.wall && w.x < i.x + s.W - 50 && w.x + w.w > i.x + 50)) add('warn', i, 'Ocak pencerenin önünde. Perde ve açılan kanat için tehlikeli olabilir.');
      } else for (const k of up) { const g = k.z - top; if (k.spec.space !== 'hood' && g < SPLASH) add('warn', k, `Tezgâhla arasında ${mm(g)} var. En az ${SPLASH} mm bırak.`); }
    }
  }
  for (const g of gaps(p)) add('hint', g.next, `Yanında ${mm(g.x1 - g.x0)} boşluk var. Dolgu parçasıyla kapat.`);
  const open = p.items.filter((i) => exposed(p, i).length); if (open.length) o.push({ level: 'hint', from: 'layout', item: open[0]!.id, text: `${open.map((i) => label.get(i.id)).join(', ')}: Açıkta kalan yan gövde renginde görünüyor. Görünen yan paneli ekle.` });
  return o;
}
/** D1, D2 dolaplar; C1 cihaz yerleri; K1 dolgu parçaları. Aynı düzen hep aynı numarayı verir. */
export function labels(p: Pick<Project, 'items'>): Map<string, string> {
  const count: Record<string, number> = {}, kind = (s: CabinetSpec) => (s.space === 'filler' ? 'K' : s.space ? 'C' : 'D');
  return new Map([...p.items].sort((a, b) => Number(a.off !== undefined) - Number(b.off !== undefined) || a.wall - b.wall || (a.off ?? 0) - (b.off ?? 0) || Number(a.spec.mount === 'wall') - Number(b.spec.mount === 'wall') || a.x - b.x).map((i) => { const k = kind(i.spec); count[k] = (count[k] ?? 0) + 1; return [i.id, `${k}${count[k]}`]; }));
}

// ---------------------------------------------------------------- sıralar, tezgâh, baza
export interface Run { wall: Wall; off: number; x0: number; x1: number; D: number; H: number; items: Item[] }
/** Yan yana duran yer dolaplarını birleştirir. Baza görünen yan panelde kesilir. */
export function runs(p: Project, use: (s: CabinetSpec) => boolean, plinth = false): Run[] {
  const o: Run[] = [], tF = p.style.tFront;
  for (const i of p.items.filter((k) => use(k.spec)).sort((a, b) => a.wall - b.wall || (a.off ?? 0) - (b.off ?? 0) || a.x - b.x)) {
    const l = o.at(-1), last = l?.items.at(-1), c = plinth ? i.spec.covers : undefined, off = i.off ?? 0, x0 = i.x + (c?.left ? tF : 0), x1 = i.x + i.spec.W - (c?.right ? tF : 0);
    const joins = l && last && l.wall === i.wall && Math.abs(l.off - off) < 1 && i.x - last.x - last.spec.W < 80 && Math.abs(l.D - i.spec.D) < 1 && (plinth || Math.abs(l.H - i.spec.H) < 1) && !c?.left && !(plinth && last.spec.covers?.right);
    if (joins) { l.x1 = x1; l.items.push(i); } else o.push({ wall: i.wall, off, x0, x1, D: i.spec.D, H: i.spec.H, items: [i] });
  }
  return o;
}
/** Köşede birbirine dönen sıraları birleştirir. reach: komşu sıranın duvardan uzaklığı (tezgâh önü ya da baza yüzü) */
function meetCorners(p: Project, all: Run[], reach: (r: Run) => number, trim: boolean): Run[] {
  const base = all.filter((r) => !r.off).map((r) => ({ ...r })), len = (r: Run) => wallLength(p.room, r.wall);
  return all.map((r) => {
    const o = { ...r }, L = len(r); if (r.off) return o;
    const prev = base.find((q) => (q.wall + 1) % 4 === r.wall && q.x1 > len(q) - 5), next = base.find((q) => (r.wall + 1) % 4 === q.wall && q.x0 < 5);
    if (prev && r.x0 >= prev.D && r.x0 < prev.D + 130) o.x0 = reach(prev);
    if (next && r.x1 <= L - next.D && r.x1 > L - next.D - 130) o.x1 = L - reach(next);
    // köşeyi dolduran sıranın bazası, dönen sıranın arkasında kalan bölümde gerekmez
    if (trim) { const q = base.find((k) => (r.wall + 1) % 4 === k.wall && k.x0 >= r.D && k.x0 < r.D + 130), s = base.find((k) => (k.wall + 1) % 4 === r.wall && k.x1 <= len(k) - r.D && k.x1 > len(k) - r.D - 130); if (q && r.x1 > L - 5) o.x1 = L - reach(q); if (s && r.x0 < 5) o.x0 = reach(s); }
    return o;
  });
}
export const OVERHANG = 40, PLINTH_BACK = 50;
export interface TopCut { kind: 'sink' | 'hob'; /** tezgâhın sol ucundan merkeze */ x: number; item: string; W: number }
/** Tek parça tezgâh: y0–y1 duvardan uzaklık, z alt yüzün yerden yüksekliği */
export interface Top { wall: Wall; x0: number; x1: number; y0: number; y1: number; z: number; t: number; cuts: TopCut[]; island: boolean; /** uçlardaki köşe birleşimi */ joint: { left: boolean; right: boolean } }
export function worktops(p: Project): Top[] {
  const all = runs(p, hasTop), met = meetCorners(p, all, (r) => r.D + OVERHANG, false);
  return met.map((r, k) => {
    // sırt sırta duran adalarda arka taşma yapılmaz
    const rear = r.off && !all.some((q) => q !== all[k] && q.off && (q.wall + 2) % 4 === r.wall && Math.abs(q.off - (wallReach(p.room, r.wall) - r.off)) < OVERHANG) ? Math.min(OVERHANG, r.off) : 0;
    const cuts = r.items.flatMap((i): TopCut[] => { const c = { x: i.x + i.spec.W / 2 - r.x0, item: i.id, W: i.spec.W }; return [...(i.spec.type === 'sink' ? [{ kind: 'sink' as const, ...c }] : []), ...(i.spec.hob ? [{ kind: 'hob' as const, ...c }] : [])]; });
    return { wall: r.wall, x0: r.x0, x1: r.x1, y0: r.off - rear, y1: r.off + r.D + OVERHANG, z: r.items[0]!.z + r.H, t: p.style.top, cuts, island: r.off > 0, joint: { left: r.x0 !== all[k]!.x0, right: r.x1 !== all[k]!.x1 } };
  });
}
export const plinthRuns = (p: Project) => meetCorners(p, runs(p, hasPlinth, true), (r) => r.D - PLINTH_BACK, true).filter((r) => r.x1 - r.x0 > 20);

// ---------------------------------------------------------------- boşluk ve açık yan
export interface Gap { wall: Wall; x0: number; x1: number; /** boyu ve derinliği alınacak komşu */ next: Item }
/** Dolap ile duvar, köşe ya da başka dolap arasında dolguyla kapatılacak 30–200 mm boşluklar */
export function gaps(p: Project): Gap[] {
  const o: Gap[] = [];
  for (const wall of [0, 1, 2, 3] as Wall[]) for (const high of [false, true]) {
    const level = (i: Item) => i.off === undefined && (i.spec.mount === 'wall') === high && i.spec.space !== 'hood', row = p.items.filter((i) => i.wall === wall && level(i)).sort((a, b) => a.x - b.x), L = wallLength(p.room, wall); if (!row.length) continue;
    const corner = (w: Wall, end: boolean) => Math.max(0, ...p.items.filter((k) => k.wall === w && level(k) && (end ? k.x + k.spec.W > wallLength(p.room, w) - 400 : k.x < 400)).map((k) => k.spec.D + FRONT_DEPTH));
    const lo = corner(((wall + 3) % 4) as Wall, true), hi = L - corner(((wall + 1) % 4) as Wall, false), plain = (i: Item) => !i.spec.space || i.spec.space === 'dishwasher';
    const push = (x0: number, x1: number, a?: Item, b?: Item) => { const c = [a, b].filter((i): i is Item => !!i && plain(i)).sort((q, r) => q.spec.H - r.spec.H)[0]; if (c && x1 - x0 >= 29.5 && x1 - x0 <= 200 && !p.room.openings.some((w) => w.wall === wall && w.kind === 'door' && w.x < x1 && w.x + w.w > x0)) o.push({ wall, x0, x1, next: c }); };
    if (row[0]!.x >= lo) push(lo, row[0]!.x, undefined, row[0]);
    row.slice(1).forEach((b, k) => push(row[k]!.x + row[k]!.spec.W, b.x, row[k], b));
    const e = row.at(-1)!; if (e.x + e.spec.W <= hi) push(e.x + e.spec.W, hi, e);
  }
  return o;
}
export function fillerFor(g: Gap, id = uid('f')): Item { const s = moduleDef('filler').create(Math.round((g.x1 - g.x0) * 10) / 10), k = g.next; return { id, wall: g.wall, x: g.x0, z: k.z, spec: { ...s, mount: k.spec.mount, D: k.spec.D, H: k.spec.H } }; }
export type Side = 'left' | 'right';
/** Odadan görünen, komşusu ya da duvarı olmayan yanlar */
export function exposed(p: Project, i: Item): Side[] {
  if (i.spec.space) return [];
  const L = wallLength(p.room, i.wall), z1 = i.z + i.spec.H;
  const shut = (x: number, left: boolean) => (!i.off && (left ? x < 30 : x > L - 30)) || p.items.some((k) => k !== i && sameRow(k, i) && Math.abs((left ? k.x + k.spec.W : k.x) - x) < 5 && k.spec.D > i.spec.D - 60 && (k.spec.mount === 'wall' ? k.z : 0) <= Math.max(i.z, p.style.leg) + 5 && k.z + k.spec.H >= z1 - 5);
  return (['left', 'right'] as const).filter((s) => !i.spec.covers?.[s] && i.spec.blind?.side !== s && !shut(s === 'left' ? i.x : i.x + i.spec.W, s === 'left'));
}
/** Cihaz taşıyan gövde daraltılamaz */
const FIXED_BODY = new Set<ModuleType>(['oven', 'tallOven', 'fridge']);
/** Görünen paneli açar ya da kapatır. Yer varsa dolap dışa doğru büyür, yoksa gövde panel kadar daralır; o da olmazsa undefined. */
export function withCover(p: Project, i: Item, side: Side | 'back', on: boolean): Item | undefined {
  const tF = p.style.tFront, s = structuredClone(i.spec), d = on ? tF : -tF; s.covers = { ...s.covers, [side]: on };
  if (side === 'back') { s.D += d; return { ...i, spec: s, ...(i.off !== undefined ? { off: Math.max(0, i.off - d) } : {}) }; }
  const grown: Item = { ...i, x: side === 'left' ? i.x - d : i.x, spec: { ...s, W: s.W + d } }, rest = { ...p, items: p.items.filter((k) => k.id !== i.id) };
  if (s.backCutout) grown.spec.backCutout = { ...s.backCutout };
  if (!on || !itemProblems(rest, grown).length) return grown;
  if (FIXED_BODY.has(s.type) || s.W - tF < limitsOf(s).W[0]) return undefined;
  if (s.backCutout) s.backCutout.w -= tF;
  return { ...i, spec: s };
}
/** Bütün boşluklara dolgu, bütün açık yanlara panel koyar */
export function finishUp(p: Project): Project {
  let q: Project = { ...p, items: p.items.map((i) => i) };
  for (const g of gaps(q)) { const f = fillerFor(g); if (!itemProblems(q, f).length) q = { ...q, items: [...q.items, f] }; }
  for (const { id } of q.items) for (const side of exposed(q, q.items.find((i) => i.id === id)!)) {
    const i = q.items.find((k) => k.id === id)!, c = withCover(q, i, side, true); if (!c || cabinetOf(q, c.spec).notices.some((x) => x.level === 'error')) continue;
    q = { ...q, items: q.items.map((k) => (k.id === id ? c : k)) };
  }
  return q;
}

// ---------------------------------------------------------------- tek dolaba uygulanan işlemler
/** Dış genişliği değiştirir; kör köşe ve evye penceresi yeni gövdeye göre yenilenir */
export function setWidth(s: CabinetSpec, W: number, tFront: number) {
  const body = W - (s.covers?.left ? tFront : 0) - (s.covers?.right ? tFront : 0), n = moduleDef(s.type).create(body); s.W = W;
  if (n.blind && s.blind) s.blind = { side: s.blind.side, w: n.blind.w };
  if (n.backCutout && s.type === 'sink') s.backCutout = n.backCutout;
}
/** Ayak ya da tezgâh değişince yerdeki dolaplar ve ocağın üstündeki davlumbaz birlikte kayar */
export function setHeights(p: Project, h: Partial<Pick<Project['style'], 'leg' | 'top'>>): Project {
  const style = { ...p.style, ...h }, d = style.leg + style.top - p.style.leg - p.style.top;
  return { ...p, style, items: p.items.map((i) => (i.spec.space === 'hood' ? { ...i, z: i.z + d } : i.spec.mount === 'wall' ? i : { ...i, z: mountZ(i.spec, style) })) };
}
/** Dolabı başka duvara taşır; yer yoksa undefined */
export function moveToWall(p: Project, i: Item, wall: Wall): Item | undefined {
  const { off: _, ...rest } = i, n = snap(p, { ...rest, wall }, (wallLength(p.room, wall) - i.spec.W) / 2, 1e6); return itemProblems(p, n).length ? undefined : n;
}
/** Duvardaki dolabı odanın ortasına, arkası görünen panelle alır. Hem adanın hem duvardaki dolapların önünde geçiş kalan yeri, gerekirse yönünü çevirerek arar. */
export function toIsland(p: Project, i: Item): Item | undefined {
  if (i.spec.mount !== 'base' || i.spec.space || i.spec.blind) return undefined;
  const all = withCover(p, { ...i, off: 0 }, 'back', true)!, D = all.spec.D, W = i.spec.W, rest = p.items.filter((k) => k.id !== i.id), low = rest.filter((k) => k.spec.mount !== 'wall');
  let best: { i: Item; gap: number } | undefined;
  for (const wall of [...new Set<Wall>([i.wall, 0, 1, 2, 3])]) {
    const R = wallReach(p.room, wall), L = wallLength(p.room, wall), isle = rest.filter((k) => k.off !== undefined && k.wall === wall), xs = [...(wall === i.wall ? [i.x] : []), (L - W) / 2, ...Array.from({ length: Math.max(0, Math.floor((L - W) / 100) + 1) }, (_, k) => k * 100)].map((x) => Math.round(x / 10) * 10);
    const tries: [number, number][] = [...isle.flatMap((k): [number, number][] => [[k.x + k.spec.W, k.off!], [k.x - W, k.off!]]), ...[(R - D) / 2, 1600, 1500, 1400, 1300, R - D - AISLE - FRONT_DEPTH].flatMap((off): [number, number][] => xs.map((x) => [x, Math.round(off / 10) * 10]))];
    for (const [x, off] of tries) {
      const n: Item = { ...all, wall, x, off }; if (x < 0 || off < 0 || itemProblems(p, n).length) continue;
      const q = { ...p, items: [...rest, n] }; let gap = Math.min(AISLE, toWallGap(p, n), frontGap(p, n)); for (const k of low) { if (best && gap <= best.gap) break; if (k.off === undefined || k.wall !== wall) gap = Math.min(gap, frontGap(q, k)); }
      if (gap >= AISLE) return n; if (!best || gap > best.gap) best = { i: n, gap };
    }
  }
  return best?.i;
}
/** Adanın arkasındaki geçiş */
const toWallGap = (p: Project, i: Item) => Math.min(i.off ?? 0, ...p.items.filter((k) => k.id !== i.id && k.spec.mount !== 'wall').map((k) => toWall(p.room, i.wall, itemBox(p, k))).filter((q) => q.x0 < i.x + i.spec.W && q.x1 > i.x && q.y0 < i.off!).map((q) => Math.max(0, i.off! - q.y1)));
export function fromIsland(p: Project, i: Item): Item | undefined {
  const c = i.spec.covers?.back ? withCover(p, i, 'back', false)! : i; return moveToWall(p, c, i.wall) ?? ([0, 1, 2, 3] as Wall[]).map((w) => moveToWall(p, c, w)).find((n) => n);
}
