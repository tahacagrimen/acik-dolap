import { cev } from '@acik-dolap/dil';
import { COVER_MIN, DEFAULT_MATERIAL, buildCabinet, limitsOf, moduleDef, type Cabinet, type CabinetSpec, type Material, type ModuleType, type Vec2 } from '@acik-dolap/engine';
import { FRONT_DEPTH, UTILITY_NAMES, WALL_Z, at, angleOf, block, bounds, clip, columnBlock, corner, fits, freeWall, hasHob, hasPlinth, hasTop, inside, itemBlock, line, nearWalls, next, openSpans, overlap, prev, range, square, swing, toWall, wallLength, walls, type Block, type Item, type Project, type Room, type Wall } from './room.ts';
import { specOf, yieldTo } from './fit.ts';

export const material = (p: Pick<Project, 'style'>): Material => { const s = p.style; return { ...DEFAULT_MATERIAL, t: s.t, tFront: s.tFront, handle: s.handle, leg: s.leg, fit: s.fit }; };
/** hint: üretime engel değildir, düzeltme önerisidir */
export interface Problem { level: 'error' | 'warn' | 'hint'; item?: string; text: string; /** layout: yerleşimle ilgili, tasarım ekranında gösterilir. part: üretimden önce bilinmesi gereken */ from: 'layout' | 'part' }
function obstacles(r: Room): { b: Block; text: string }[] {
  // kapı önünde 60 cm, pencere önünde yalnız pencereyi kapatan dolap engellenir
  return r.openings.map((q) => ({ b: block(r, q.wall, q.x, q.x + q.w, 0, q.kind === 'door' ? 600 : 200, q.sill, q.sill + q.h), text: q.kind === 'door' ? cev('Kapının önünü kapatıyor.') : cev('Pencerenin önünü kapatıyor.') }));
}
const base = (r: Room, i: Item): Vec2[] => { const o = i.off ?? 0; return [at(r, i.wall, i.x, o), at(r, i.wall, i.x + i.spec.W, o), at(r, i.wall, i.x + i.spec.W, o + i.spec.D), at(r, i.wall, i.x, o + i.spec.D)]; };
const inRoom = (r: Room, i: Item) => (i.off !== undefined || (i.x >= -0.5 && i.x + i.spec.W <= wallLength(r, i.wall) + 0.5)) && fits(r, base(r, i));
export function itemProblems(p: Project, i: Item): string[] {
  const b = itemBlock(p, i), o: string[] = [];
  if (!inRoom(p.room, i)) o.push(i.off !== undefined ? cev('Odanın dışına taşıyor.') : cev('Duvarın dışına taşıyor.'));
  if (b.z1 > p.room.h) o.push(cev('Tavana sığmıyor.'));
  if (i.off !== undefined && i.spec.mount !== 'base') o.push(cev('Duvardan ayrı yalnız alt dolap durabilir.'));
  for (const q of obstacles(p.room)) if (overlap(b, q.b)) o.push(q.text);
  // kolon engel değildir: yer varsa dolabın gövdesi kolonun önünde biter
  const y = p.room.columns.length ? yieldTo(p.room, i).why : undefined; if (y) o.push(y);
  if (p.items.some((k) => k.id !== i.id && overlap(b, itemBlock(p, k)))) o.push(cev('Başka bir dolapla çakışıyor.'));
  return [...new Set(o)];
}
/** Bir çizgiden bir yöne doğru, lo–hi şeridindeki ilk engele uzaklık. axis 0: duvar boyunca, 1: duvardan odaya */
export function clearance(p: Project, w: Wall, axis: 0 | 1, dir: 1 | -1, from: number, lo: number, hi: number, z0: number, z1: number, skip?: string): number {
  let best = Infinity; const test = (pts: Vec2[]) => { const q = clip(pts.map((v) => toWall(p.room, w, v)), axis ? 0 : 1, lo, hi); if (q.length < 2) return; const [a, b] = range(q, axis), n = dir > 0 ? a - from : from - b, f = dir > 0 ? b - from : from - a; if (f > 1) best = Math.min(best, Math.max(0, n)); };
  for (const k of p.items) if (k.id !== skip) { const b = itemBlock(p, k); if (b.z0 < z1 && b.z1 > z0) test(b.p); }
  for (const c of p.room.columns) test(columnBlock(c, p.room.h).p);
  p.room.pts.forEach((a, i) => test([a, p.room.pts[(i + 1) % p.room.pts.length]!]));
  return best;
}
export type Gaps = Record<'left' | 'right' | 'front' | 'back', number>;
/** Dolabın dört yanındaki boşluklar */
export function gapsAround(p: Project, i: Item): Gaps {
  const o = i.off ?? 0, b = itemBlock(p, i), z: [number, number] = [b.z0 + 5, b.z1 - 5], f = (axis: 0 | 1, dir: 1 | -1, from: number, lo: number, hi: number) => clearance(p, i.wall, axis, dir, from, lo + 5, hi - 5, ...z, i.id);
  return { left: f(0, -1, i.x, o, o + i.spec.D), right: f(0, 1, i.x + i.spec.W, o, o + i.spec.D), front: f(1, 1, o + i.spec.D, i.x, i.x + i.spec.W), back: i.off === undefined ? 0 : f(1, -1, o, i.x, i.x + i.spec.W) };
}
/** Kör köşede kör taraf her zaman yakın duvar ucuna bakar */
export function orient(r: Room, i: Item): Item {
  if (!i.spec.blind || i.off !== undefined) return i;
  const left = square(r, i.wall) !== square(r, next(r, i.wall)) ? square(r, i.wall) : i.x + i.spec.W / 2 < wallLength(r, i.wall) / 2, side = left ? 'left' : 'right';
  if (i.spec.blind.side === side) return i;
  return { ...i, spec: { ...i.spec, blind: { ...i.spec.blind, side }, zones: i.spec.zones.map((z) => ({ ...z, hinge: left ? 'right' : 'left' })) } };
}
const sameRow = (a: Item, b: Item) => a.wall === b.wall && Math.abs((a.off ?? 0) - (b.off ?? 0)) < 1;
const high = (i: Item) => i.spec.mount === 'wall';
/** Dolabın sol kenarının yapışabileceği yerler. soft: karşı sıradaki dolabın kenarı ve cihazın ortası gibi zayıf çekimler */
export function stopsOf(p: Project, i: Item): { hard: number[]; soft: number[] } {
  const r = p.room, L = wallLength(r, i.wall), W = i.spec.W, hard: number[] = [], soft: number[] = [];
  for (const [a, b] of openSpans(r, i.wall, i.spec.D)) hard.push(a, b - W);
  for (const k of p.items) {
    if (k.id === i.id) continue;
    if (k.wall === i.wall) { if (high(k) === high(i)) hard.push(k.x - W, k.x + k.spec.W); else if (i.spec.space === 'hood' ? hasHob(k.spec) : k.spec.space === 'hood' && hasHob(i.spec)) hard.push(k.x + (k.spec.W - W) / 2); else soft.push(k.x, k.x + k.spec.W, k.x - W, k.x + k.spec.W - W); continue; }
    // köşe ve yarımada: komşunun önünü ve kulbunu aşacak pay; dolgu parçası bu payın içine girer
    if (high(k) !== high(i)) continue; const o = k.off ?? 0, q = clip(block(r, k.wall, k.x, k.x + k.spec.W, o, o + k.spec.D + FRONT_DEPTH + (i.spec.space === 'filler' ? 0 : 50), 0, 1).p.map((v) => toWall(r, i.wall, v)), 1, 1, i.spec.D + 69); if (q.length < 3) continue;
    const [a, b] = range(q, 0); hard.push(b, a - W);
  }
  for (const c of r.openings) if (c.wall === i.wall) { hard.push(c.x - W, c.x + c.w); if (c.kind === 'window' && (i.spec.type === 'sink' || !high(i))) soft.push(c.x + (c.w - W) / 2); }
  for (const c of r.columns) { const q = clip(columnBlock(c, 1).p.map((v) => toWall(r, i.wall, v)), 1, 1, i.spec.D); if (q.length > 2) { const [a, b] = range(q, 0); hard.push(b, a - W); } }
  const ok = (x: number) => x >= -0.5 && x <= L - W + 0.5; return { hard: hard.filter(ok), soft: soft.filter(ok) };
}
/** Gösterilen yere en yakın uygun konum: duvar uçlarına, komşu dolaplara ve köşe payına yapışır */
export function snap(p: Project, i: Item, rawX: number, reach = 60, rawOff?: number): Item {
  if (i.off !== undefined) return snapFree(p, i, rawX, reach, rawOff ?? i.off);
  const L = wallLength(p.room, i.wall), W = i.spec.W, clamp = (x: number) => Math.max(0, Math.min(L - W, x)), raw = clamp(rawX), q = { ...p, items: p.items.filter((k) => k.id !== i.id) }, put = (x: number) => orient(p.room, { ...i, x });
  const free = (x: number) => itemProblems(q, put(x)).length === 0, by = (a: number, b: number) => Math.abs(a - raw) - Math.abs(b - raw), { hard, soft } = stopsOf(q, i), s = hard.sort(by);
  const hit = s.find((x) => Math.abs(x - raw) <= reach && free(x)) ?? soft.sort(by).find((x) => Math.abs(x - raw) <= reach / 2 && free(x)); if (hit !== undefined) return put(hit);
  const grid = clamp(Math.round(raw / 10) * 10); return put(free(grid) ? grid : s.find(free) ?? grid);
}
/** Serbest duran dolap: yakındaki dolapların, kolonların ve duvarların kenarlarına kendi yönünde yapışır */
export function snapFree(p: Project, i: Item, rawX: number, reach: number, rawOff: number): Item {
  const r = p.room, W = i.spec.W, D = i.spec.D, a = angleOf(r, i.wall), par = (w: Wall) => { const d = (((angleOf(r, w) - a) % 90) + 90) % 90; return d < 0.5 || d > 89.5; }, box = (q: Vec2[]) => { const v = q.map((k) => toWall(r, i.wall, k)); return [range(v, 0), range(v, 1)] as const; };
  const hit = (v: number, stops: number[]) => { const s = stops.filter((q) => Math.abs(q - v) <= reach).sort((m, n) => Math.abs(m - v) - Math.abs(n - v))[0]; return s ?? Math.round(v / 10) * 10; };
  const boxes = [...p.items.filter((k) => k.id !== i.id && !high(k) && par(k.wall)).map((k) => box(base(r, k))), ...r.columns.filter(() => par(freeWall(0))).map((c) => box(columnBlock(c, 1).p))], edges = walls(r).filter(par).map((w) => box([r.pts[w]!, r.pts[next(r, w)]!]));
  const near = (s: readonly [number, number], lo: number, hi: number) => s[0] < hi + reach && s[1] > lo - reach, X = [rawX, rawX + W] as const, Y = [rawOff, rawOff + D] as const;
  const off = hit(rawOff, [...boxes.filter((b) => near(b[0], ...X)).flatMap(([, y]) => [y[0], y[1], y[0] - D, y[1] - D]), ...edges.filter((b) => b[1][1] - b[1][0] < 1 && near(b[0], ...X)).flatMap(([, y]) => [y[0], y[0] - D])]);
  const x = hit(rawX, [...boxes.filter((b) => near(b[1], off, off + D)).flatMap(([q]) => [q[0], q[1], q[0] - W, q[1] - W]), ...edges.filter((b) => b[0][1] - b[0][0] < 1 && near(b[1], ...Y)).flatMap(([q]) => [q[0], q[0] - W])]);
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
  let spare: Item | undefined; for (const wall of [...new Set([0, 1, prev(p.room, 0), ...walls(p.room)])]) for (let x = 0; x <= wallLength(p.room, wall) - spec.W; x += 10) { const i = orient(p.room, { id, wall, x, z: mountZ(spec, p.style), spec: structuredClone(spec) }); if (itemProblems(p, i).length) continue; if (opens(p, i) && !yieldTo(p.room, i).setback) return i; spare ??= i; }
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
/** Odadaki dolabın üretilecek hali: tesisat açıklıkları, kolon payı ve kapak modeli dahil */
export const cabinetIn = (p: Pick<Project, 'room' | 'items' | 'style'>, i: Item, painted?: Set<string>): Cabinet => cabinetOf(p, specOf(p, i, painted));

/** Ocağın üstünde davlumbaz ve dolap için en az boşluk; cihaz kılavuzu daha fazlasını isteyebilir */
export const HOOD_GAP = 650, HOB_CABINET_GAP = 760, AISLE = 900, SPLASH = 450;
/** Dolabın önündeki en yakın engele uzaklık. Kör köşede yalnız kapağın önü sayılır. Üst dolabın altında kalan yer boş sayılır. */
export function frontGap(p: Project, i: Item): number {
  const f = (i.off ?? 0) + i.spec.D + FRONT_DEPTH, b = i.spec.blind, x0 = i.x + (b?.side === 'left' ? b.w : 0) + 60, x1 = i.x + i.spec.W - (b?.side === 'right' ? b.w : 0) - 60;
  return clearance({ ...p, items: p.items.filter((k) => k.spec.mount !== 'wall') }, i.wall, 1, 1, f, Math.min(x0, x1 - 1), x1, 0, p.room.h, i.id);
}
export function problems(p: Project): Problem[] {
  const o: Problem[] = [], label = labels(p), add = (level: Problem['level'], i: Item, t: string, from: Problem['from'] = 'layout') => o.push({ level, item: i.id, text: `${label.get(i.id)}: ${t}`, from }), mm = (v: number) => `${Math.round(v)} mm`;
  for (const i of p.items) {
    for (const t of itemProblems(p, i)) add('error', i, t);
    for (const q of cabinetIn(p, i).notices) if (q.level !== 'info') add(q.level, i, q.text, q.code.startsWith('pass') ? 'layout' : 'part');
    // köşedeki dolabın yan paneli komşu duvardaki tesisatı örter; vidaların geçtiği bu panelde yer açılmaz
    if (!i.spec.space && i.off === undefined) { const b = itemBlock(p, i); for (const u of p.room.utilities) if (u.cut !== false && u.wall !== i.wall && u.z > b.z0 && u.z < b.z1 && inside(b.p, at(p.room, u.wall, u.x, 15))) add('warn', i, cev('{a} bu dolabın yan panelinin arkasında kalıyor, orada yer açılamaz. Dolabı ya da tesisatı kaydır.', { a: UTILITY_NAMES[u.kind] })); }
  }
  const near = (i: Item, kind: string) => !p.room.utilities.some((u) => u.kind === kind) || p.room.utilities.some((u) => u.kind === kind && u.wall === i.wall && u.x > i.x - 300 && u.x < i.x + i.spec.W + 300);
  const above = (i: Item) => p.items.filter((k) => k.spec.mount === 'wall' && k.wall === i.wall && k.x < i.x + i.spec.W - 5 && k.x + k.spec.W > i.x + 5);
  for (const i of p.items) {
    const s = i.spec; if (s.space === 'filler') continue;
    if (s.type === 'sink' && !near(i, 'water')) add('warn', i, cev('Evye dolabı su çıkışından uzak.'));
    if (s.mount !== 'wall' && !itemProblems(p, i).length) for (const d of p.room.openings) if (swing(d) > 600 && overlap(itemBlock(p, i), block(p.room, d.wall, d.x, d.x + d.w, 600, swing(d), 0, d.h))) add('warn', i, cev('Kapının açılma alanına giriyor. Kapıyı dışa ya da öteki yana aç, yoksa dolaba çarpar.'));
    if (s.mount !== 'wall') { const g = frontGap(p, i); if (g < AISLE) add('warn', i, cev('Önünde {g} yer kalıyor. Rahat çalışmak için en az {AISLE} mm bırak.', { g: mm(g), AISLE })); }
    if (s.mount === 'base' && i.off === undefined) {
      const top = i.z + s.H + p.style.top, up = above(i).filter((k) => k.spec.space !== 'filler');
      if (hasHob(s)) {
        for (const k of up) { const g = k.z - top, hood = k.spec.space === 'hood', covered = !hood && up.some((q) => q.spec.space === 'hood' && q.z < k.z), min = hood ? HOOD_GAP : HOB_CABINET_GAP; if (!covered && g < min) add('warn', k, cev('Ocağın {g} üstünde. {a} için en az {min} mm bırak ve ocağın kılavuzuna bak.', { g: mm(g), a: hood ? cev('Davlumbaz') : cev('Dolap'), min })); }
        if (p.items.some((k) => k.spec.mount === 'tall' && sameRow(k, i) && (Math.abs(k.x - i.x - s.W) < 5 || Math.abs(k.x + k.spec.W - i.x) < 5))) add('warn', i, cev('Ocak boy dolabına bitişik. Isıdan korumak için araya tezgâh bırak.'));
        if (p.room.openings.some((w) => w.kind === 'window' && w.wall === i.wall && w.x < i.x + s.W - 50 && w.x + w.w > i.x + 50)) add('warn', i, cev('Ocak pencerenin önünde. Perde ve açılan kanat için tehlikeli olabilir.'));
      } else for (const k of up) { const g = k.z - top; if (k.spec.space !== 'hood' && g < SPLASH) add('warn', k, cev('Tezgâhla arasında {g} var. En az {SPLASH} mm bırak.', { g: mm(g), SPLASH })); }
    }
  }
  for (const g of gaps(p)) add('hint', g.next, cev('Yanında {a} boşluk var. Dolgu parçasıyla kapat.', { a: mm(g.x1 - g.x0) }));
  const open = p.items.filter((i) => exposed(p, i).length); if (open.length) o.push({ level: 'hint', from: 'layout', item: open[0]!.id, text: cev('{a}: Açıkta kalan yan gövde renginde görünüyor. Görünen yan paneli ekle.', { a: open.map((i) => label.get(i.id)).join(', ') }) });
  return o;
}
/** D1, D2 dolaplar; C1 cihaz yerleri; K1 dolgu parçaları. Aynı düzen hep aynı numarayı verir. */
export function labels(p: Pick<Project, 'items'>): Map<string, string> {
  const count: Record<string, number> = {}, kind = (s: CabinetSpec) => (s.space === 'filler' ? 'K' : s.space ? 'C' : 'D');
  return new Map([...p.items].sort((a, b) => Number(a.off !== undefined) - Number(b.off !== undefined) || a.wall - b.wall || (a.off ?? 0) - (b.off ?? 0) || Number(a.spec.mount === 'wall') - Number(b.spec.mount === 'wall') || a.x - b.x).map((i) => { const k = kind(i.spec); count[k] = (count[k] ?? 0) + 1; return [i.id, `${k}${count[k]}`]; }));
}

// ---------------------------------------------------------------- sıralar, tezgâh, baza
export interface Run { wall: Wall; off?: number; x0: number; x1: number; D: number; H: number; items: Item[] }
/** Yan yana duran dolapları birleştirir. Baza görünen yan panelde kesilir; LED çıtası aynı yükseklikte asılan dolaplarda sürer. */
export function runs(p: Project, use: (s: CabinetSpec) => boolean, kind: 'top' | 'plinth' | 'light' = 'top'): Run[] {
  const o: Run[] = [], tF = p.style.tFront, plinth = kind === 'plinth';
  for (const i of p.items.filter((k) => use(k.spec)).sort((a, b) => a.wall - b.wall || (a.off ?? 0) - (b.off ?? 0) || (kind === 'light' ? a.z - b.z : 0) || a.x - b.x)) {
    const l = o.at(-1), last = l?.items.at(-1), c = plinth ? i.spec.covers : undefined, x0 = i.x + (c?.left ? tF : 0), x1 = i.x + i.spec.W - (c?.right ? tF : 0);
    const joins = l && last && sameRow(last, i) && i.x - last.x - last.spec.W < 80 && Math.abs(l.D - i.spec.D) < 1 && (kind !== 'top' || Math.abs(l.H - i.spec.H) < 1) && (kind !== 'light' || Math.abs(last.z - i.z) < 1) && !c?.left && !(plinth && last.spec.covers?.right);
    if (joins) { l.x1 = x1; l.items.push(i); } else o.push({ wall: i.wall, ...(i.off === undefined ? {} : { off: i.off }), x0, x1, D: i.spec.D, H: i.spec.H, items: [i] });
  }
  return o;
}
/** Köşeye bağlanmış sıra. f0, f1 ön kenarın uçlarıdır; açılı köşede arka kenardan ayrılır. */
export interface Edge extends Run { f0: number; f1: number; meets: { left: boolean; right: boolean } }
/** Köşede birbirine dönen sıraları birleştirir. reach: sıranın ön kenarının duvardan uzaklığı. Dik köşede biri ötekinin önüne dayanır, açılı köşede ikisi açıortaydan kesilir. */
function meetCorners(p: Project, all: Run[], reach: (r: Run) => number, trim: boolean): Edge[] {
  const R = p.room, onWall = all.filter((r) => r.off === undefined);
  return all.map((r) => {
    const o: Edge = { ...r, f0: r.x0, f1: r.x1, meets: { left: false, right: false } }; if (r.off !== undefined) return o; const L = wallLength(R, r.wall), me = line(R, r.wall);
    for (const right of [false, true]) {
      const k = right ? next(R, r.wall) : r.wall, w = right ? k : prev(R, r.wall), deg = corner(R, k), a = right ? L - r.x1 : r.x0, far = (q: Run) => (right ? q.x0 : wallLength(R, w) - q.x1), qs = onWall.filter((q) => q !== r && q.wall === w);
      let back: number | undefined, front: number | undefined;
      if (square(R, k)) {
        const q = qs.find((v) => (far(v) < 5 && a >= v.D && a < v.D + 130) || (trim && a < 5 && far(v) >= r.D && far(v) < r.D + 130)); if (q) back = front = reach(q);
      } else {
        const lim = (D: number) => (deg < 175 ? D / Math.tan((deg * Math.PI) / 360) + 130 : 60), q = qs.find((v) => a < lim(v.D) && far(v) < lim(r.D));
        if (q && Math.abs(deg - 180) <= 5) back = front = 0;
        else if (q) { const l = line(R, w), s = right ? -1 : 1, nn = me.n[0] * l.n[0] + me.n[1] * l.n[1], un = me.u[0] * l.n[0] + me.u[1] * l.n[1]; back = 0; front = (reach(q) - reach(r) * nn) / (un * s); }
      }
      if (back === undefined || front === undefined) continue;
      if (right) { o.x1 = L - back; o.f1 = L - front; o.meets.right = true; } else { o.x0 = back; o.f0 = front; o.meets.left = true; }
    }
    return o;
  });
}
export const OVERHANG = 40, PLINTH_BACK = 50;
export interface TopCut { kind: 'sink' | 'hob'; /** tezgâhın sol arka ucundan merkeze */ x: number; item: string; W: number }
/** Tek parça tezgâh: y0–y1 duvardan uzaklık, z alt yüzün yerden yüksekliği. f0, f1 ön kenarın uçları */
export interface Top { /** tezgâhın içinden geçen kolonlar; tezgâhın sol arka ucundan */ columns: { x0: number; x1: number; y0: number; y1: number; round: boolean }[]; wall: Wall; x0: number; x1: number; f0: number; f1: number; y0: number; y1: number; z: number; t: number; cuts: TopCut[]; island: boolean; /** uçlardaki köşe birleşimi */ joint: { left: boolean; right: boolean } }
export function worktops(p: Project): Top[] {
  const all = runs(p, hasTop), isles = all.filter((r) => r.off !== undefined);
  return meetCorners(p, all, (r) => r.D + OVERHANG, false).map((r) => {
    // adanın arkası bir dolaba ya da duvara dayanıyorsa arka taşma yapılmaz
    const rear = r.off === undefined || isles.some((q) => q.wall === freeWall(r.wall - 1000 + 180) && Math.abs(q.off! + r.off!) < OVERHANG && -q.x1 < r.x1 && -q.x0 > r.x0) ? 0 : Math.min(OVERHANG, clearance({ ...p, items: [] }, r.wall, 1, -1, r.off, r.x0 + 5, r.x1 - 5, 0, 1000));
    const cuts = r.items.flatMap((i): TopCut[] => { const c = { x: i.x + i.spec.W / 2 - r.x0, item: i.id, W: i.spec.W }; return [...(i.spec.type === 'sink' ? [{ kind: 'sink' as const, ...c }] : []), ...(i.spec.hob ? [{ kind: 'hob' as const, ...c }] : [])]; }), off = r.off ?? 0;
    const y0 = off - rear, y1 = off + r.D + OVERHANG, columns = p.room.columns.flatMap((c) => { const q = clip(clip(columnBlock(c, 1).p.map((v) => toWall(p.room, r.wall, v)), 0, r.x0, r.x1), 1, y0, y1); if (q.length < 3) return []; const [a, b] = range(q, 0), [d, e] = range(q, 1); return b - a < 1 || e - d < 1 ? [] : [{ x0: a - r.x0, x1: b - r.x0, y0: d - y0, y1: e - y0, round: !!c.round }]; });
    return { columns, wall: r.wall, x0: r.x0, x1: r.x1, f0: r.f0, f1: r.f1, y0: off - rear, y1: off + r.D + OVERHANG, z: r.items[0]!.z + r.H, t: p.style.top, cuts, island: r.off !== undefined, joint: r.meets };
  });
}
export const plinthRuns = (p: Project) => meetCorners(p, runs(p, hasPlinth, 'plinth'), (r) => r.D - PLINTH_BACK, true).filter((r) => r.f1 - r.f0 > 20);
/** Altında LED çıtası olan üst dolap sıraları; aradaki dolgu parçasının altından da geçer */
export const lightRuns = (p: Project) => meetCorners(p, runs(p, (s) => s.mount === 'wall' && (!!s.light || s.space === 'filler'), 'light').filter((r) => r.items.some((i) => i.spec.light)), (r) => r.D, true).filter((r) => r.f1 - r.f0 > 100);

// ---------------------------------------------------------------- boşluk ve açık yan
export interface Gap { wall: Wall; x0: number; x1: number; /** boyu ve derinliği alınacak komşu */ next: Item }
/** Dolap ile duvar, köşe ya da başka dolap arasında dolguyla kapatılacak 30–200 mm boşluklar */
export function gaps(p: Project): Gap[] {
  const o: Gap[] = [];
  for (const wall of walls(p.room)) for (const up of [false, true]) {
    const level = (i: Item) => i.off === undefined && high(i) === up && i.spec.space !== 'hood', row = p.items.filter((i) => i.wall === wall && level(i)).sort((a, b) => a.x - b.x), L = wallLength(p.room, wall); if (!row.length) continue;
    const reachOf = (w: Wall, end: boolean) => Math.max(0, ...p.items.filter((k) => k.wall === w && level(k) && (end ? k.x + k.spec.W > wallLength(p.room, w) - 400 : k.x < 400)).map((k) => k.spec.D + FRONT_DEPTH));
    const lo = square(p.room, wall) ? reachOf(prev(p.room, wall), true) : NaN, hi = square(p.room, next(p.room, wall)) ? L - reachOf(next(p.room, wall), false) : NaN, plain = (i: Item) => !i.spec.space || i.spec.space === 'dishwasher';
    const push = (x0: number, x1: number, a?: Item, b?: Item) => { const c = [a, b].filter((i): i is Item => !!i && plain(i)).sort((q, r) => q.spec.H - r.spec.H)[0]; if (c && x1 - x0 >= 29.5 && x1 - x0 <= 200 && !p.room.openings.some((w) => w.wall === wall && w.kind === 'door' && w.x < x1 && w.x + w.w > x0)) o.push({ wall, x0, x1, next: c }); };
    if (row[0]!.x >= lo) push(lo, row[0]!.x, undefined, row[0]);
    row.slice(1).forEach((b, k) => push(row[k]!.x + row[k]!.spec.W, b.x, row[k], b));
    const e = row.at(-1)!; if (e.x + e.spec.W <= hi) push(e.x + e.spec.W, hi, e);
  }
  return o;
}
export function fillerFor(g: Gap, id = uid('f')): Item { const s = moduleDef('filler').create(Math.round((g.x1 - g.x0) * 10) / 10), k = g.next; return { id, wall: g.wall, x: g.x0, z: k.z, ...(k.front ? { front: k.front } : {}), spec: { ...s, mount: k.spec.mount, D: k.spec.D, H: k.spec.H } }; }
export type Side = 'left' | 'right';
/** Odadan görünen, komşusu ya da duvarı olmayan yanlar */
export function exposed(p: Project, i: Item): Side[] {
  if (i.spec.space || p.style.tFront < COVER_MIN) return [];
  const L = wallLength(p.room, i.wall), z1 = i.z + i.spec.H;
  const shut = (x: number, left: boolean) => (i.off === undefined && (left ? x < 30 && square(p.room, i.wall) : x > L - 30 && square(p.room, next(p.room, i.wall)))) || p.items.some((k) => k !== i && sameRow(k, i) && Math.abs((left ? k.x + k.spec.W : k.x) - x) < 5 && k.spec.D > i.spec.D - 60 && (high(k) ? k.z : 0) <= Math.max(i.z, p.style.leg) + 5 && k.z + k.spec.H >= z1 - 5);
  return (['left', 'right'] as const).filter((s) => !i.spec.covers?.[s] && i.spec.blind?.side !== s && !shut(s === 'left' ? i.x : i.x + i.spec.W, s === 'left'));
}
/** Cihaz taşıyan gövde daraltılamaz */
const FIXED_BODY = new Set<ModuleType>(['oven', 'tallOven', 'fridge']);
/** Görünen paneli açar ya da kapatır. Yer varsa dolap dışa doğru büyür, yoksa gövde panel kadar daralır; o da olmazsa undefined. */
export function withCover(p: Project, i: Item, side: Side | 'back', on: boolean): Item | undefined {
  const tF = p.style.tFront, s = structuredClone(i.spec), d = on ? tF : -tF; s.covers = { ...s.covers, [side]: on };
  if (side === 'back') { s.D += d; return { ...i, spec: s, ...(i.off !== undefined ? { off: i.off - d } : {}) }; }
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
    const i = q.items.find((k) => k.id === id)!, c = withCover(q, i, side, true); if (!c || cabinetIn(q, c).notices.some((x) => x.level === 'error')) continue;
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
/** Duvardaki dolabı duvardan ayırır; yerini korur */
export const detach = (r: Room, i: Item): Item => { if (i.off !== undefined) return i; const wall = freeWall(angleOf(r, i.wall)), [x, off] = toWall(r, wall, at(r, i.wall, i.x, 0)); return { ...i, wall, x, off }; };
/** Serbest dolabı ortası yerinde kalacak biçimde döndürür */
export function turn(r: Room, i: Item, deg: number): Item {
  const f = detach(r, i), wall = freeWall(angleOf(r, f.wall) + deg), c = at(r, f.wall, f.x + f.spec.W / 2, f.off! + f.spec.D / 2), [x, y] = toWall(r, wall, c); return { ...f, wall, x: Math.round((x - f.spec.W / 2) * 10) / 10, off: Math.round((y - f.spec.D / 2) * 10) / 10 };
}
/** Duvardaki dolabı odanın ortasına, arkası görünen panelle alır. Hem adanın hem duvardaki dolapların önünde geçiş kalan yeri, gerekirse yönünü çevirerek arar. */
export function toIsland(p: Project, i: Item): Item | undefined {
  if (i.spec.mount !== 'base' || i.spec.space || i.spec.blind) return undefined;
  const all = withCover(p, detach(p.room, i), 'back', true)!, D = all.spec.D, W = i.spec.W, rest = p.items.filter((k) => k.id !== i.id), q = { ...p, items: rest }, low = rest.filter((k) => !high(k)), b = bounds(p.room), a = angleOf(p.room, all.wall), isles = low.filter((k) => k.off !== undefined), box: Vec2[] = [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]];
  let best: { i: Item; gap: number } | undefined;
  for (const deg of [0, 180, 90, 270]) {
    const wall = freeWall(a + deg), v = box.map((k) => toWall(p.room, wall, k)), [X0, X1] = range(v, 0), [Y0, Y1] = range(v, 1), mx = (X0 + X1 - W) / 2, my = (Y0 + Y1 - D) / 2, tries: [number, number][] = isles.filter((k) => k.wall === wall).flatMap((k): [number, number][] => [[k.x + k.spec.W, k.off!], [k.x - W, k.off!]]);
    for (let y = Math.ceil(Y0 / 100) * 100; y <= Y1 - D; y += 100) for (let x = Math.ceil(X0 / 100) * 100; x <= X1 - W; x += 100) tries.push([x, y]);
    const own = tries.splice(0, isles.filter((k) => k.wall === wall).length * 2); tries.sort((m, n) => Math.hypot(m[0] - mx, m[1] - my) - Math.hypot(n[0] - mx, n[1] - my));
    for (const [x, off] of [...own, ...tries]) {
      const n: Item = { ...all, wall, x, off }; if (itemProblems(q, n).length) continue; const back = clearance(q, wall, 1, -1, off, x + 5, x + W - 5, 0, 1000);
      let gap = Math.min(AISLE, back < 1 ? AISLE : back, frontGap(q, n)); if (best && gap <= best.gap) continue; const w = { ...p, items: [...rest, n] }; for (const k of low) { if (best && gap <= best.gap) break; if (k.spec.space !== 'filler' && k.wall !== wall) gap = Math.min(gap, frontGap(w, k)); }
      if (gap >= AISLE) return n; if (!best || gap > best.gap) best = { i: n, gap };
    }
  }
  return best?.i;
}
export function fromIsland(p: Project, i: Item): Item | undefined {
  const c = i.spec.covers?.back ? withCover(p, i, 'back', false)! : i, m = at(p.room, i.wall, i.x + i.spec.W / 2, (i.off ?? 0) + i.spec.D / 2); for (const w of nearWalls(p.room, m)) { const { off: _, ...rest } = c, n = snap(p, { ...rest, wall: w.wall }, w.x - i.spec.W / 2, 100); if (!itemProblems(p, n).length) return n; }
  return undefined;
}
