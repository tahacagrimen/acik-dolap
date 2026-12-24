import { COVER_MIN, moduleDef, type CabinetSpec, type ModuleType } from '@acik-dolap/engine';
import { FRONT_DEPTH, block, clip, columnBlock, hasHob, next, openSpans, prev, range, square, subtract, toWall, wallLength, walls, type Item, type Project, type Vec2, type Wall } from './room.ts';
import { HOOD_GAP, finishUp, itemProblems, mountZ, orient, problems } from './place.ts';

export type KitchenShape = 'I' | 'L' | 'U';
export interface AutoOptions {
  shape: KitchenShape;
  fridge: 'built' | 'free' | 'none';
  /** under: tezgâh altı ankastre, tall: boy dolabında, range: solo ocaklı fırın */
  oven: 'under' | 'tall' | 'range';
  dishwasher: boolean;
  uppers: boolean;
  /** Üst dolapların altına LED çıtası */
  light?: boolean;
}
export const DEFAULT_AUTO: AutoOptions = { shape: 'L', fridge: 'built', oven: 'under', dishwasher: true, uppers: true };

type Span = [number, number];
/** Sıradaki yer: sabit modül ya da esnek genişlikte dolaplarla dolacak aralık */
type Slot = ModuleType | 'flex';
const FILL = 50, OPEN = 18, CORNER = 1000, UPPER_CORNER = 700, MIN = 300, MAX = 900, /** ocağın yanında, üstüne görünen panelli dolap sığan yer */ END = 320, BASE_D = 560 + FRONT_DEPTH;

/** Kapı, kolon, çıkıntı ve alçak pencereler dışında kalan duvar aralıkları */
function freeSpans(p: Project, w: Wall): Span[] {
  const top = p.style.leg + 720 + p.style.top, cut: Span[] = [], into = (q: Vec2[]) => { const v = clip(q.map((k) => toWall(p.room, w, k)), 1, 1, BASE_D - 1); if (v.length > 2) cut.push(range(v, 0)); };
  for (const o of p.room.openings) {
    if (o.wall === w) { if (o.kind === 'door' || o.sill < top) cut.push([o.x, o.x + o.w]); }
    // yandaki duvarın kapısı köşeye yakınsa önü açık kalır
    else if (o.kind === 'door') into(block(p.room, o.wall, o.x, o.x + o.w, 0, 600, 0, 1).p);
  }
  for (const c of p.room.columns) into(columnBlock(c, 1).p);
  return subtract(openSpans(p.room, w, BASE_D), cut);
}
const longest = (s: Span[]) => [...s].sort((a, b) => b[1] - b[0] - a[1] + a[0])[0];
/** F genişliğini 300–900 mm arası dolaplara böler. even: hepsi birebir aynı, artan birkaç mm boş kalır */
function split(F: number, ideal = 600, even = false): number[] {
  if (F < MIN) return [];
  const n = Math.max(Math.ceil(F / MAX), Math.min(Math.floor(F / MIN), Math.round(F / ideal))), w = Math.floor(F / n);
  return Array.from({ length: n }, (_, i) => (i || even ? w : F - w * (n - 1)));
}

export function autoLayout(p: Project, o: AutoOptions): Project {
  const best = plans(p, o).map(([main, side]) => { const q = build(p, o, main, side); return { q, s: score(q, o) }; }).sort((a, b) => b.s - a.s)[0]!;
  return best.q;
}
type Plan = [Wall, Wall[]];
/** Dik köşesi olan duvarlar L ve U için, yeterince uzun her duvar tek sıra için denenir */
function plans({ room: r }: Project, o: AutoOptions): Plan[] {
  const long = walls(r).filter((w) => wallLength(r, w) >= 900).sort((a, b) => wallLength(r, b) - wallLength(r, a)).slice(0, 8).sort((a, b) => a - b), one = (long.length ? long : [0]).map((w): Plan => [w, []]);
  const l = long.flatMap((w): Plan[] => [...(square(r, next(r, w)) ? [[w, [next(r, w)]] as Plan] : []), ...(square(r, w) ? [[w, [prev(r, w)]] as Plan] : [])]), u = long.filter((w) => square(r, w) && square(r, next(r, w)) && r.pts.length > 3).map((w): Plan => [w, [prev(r, w), next(r, w)]]);
  return o.shape === 'U' && u.length ? u : o.shape !== 'I' && l.length ? l : one;
}
function score(p: Project, o: AutoOptions): number {
  const has = (f: (s: CabinetSpec) => boolean) => Number(p.items.some((i) => f(i.spec))), want = has((s) => s.type === 'sink') * 6 + has(hasHob) * 6 + has((s) => s.space === 'fridge' || s.type === 'fridge') * Number(o.fridge !== 'none') * 4 + has((s) => s.space === 'dishwasher') * Number(o.dishwasher) * 3 + has((s) => s.zones.some((z) => z.kind === 'oven') || s.space === 'range') * 4;
  const walls = new Set(p.items.filter((i) => i.spec.mount === 'base').map((i) => i.wall)).size, list = problems(p);
  const sink = p.items.find((i) => i.spec.type === 'sink'), win = sink && p.room.openings.some((w) => w.kind === 'window' && w.wall === sink.wall && Math.abs(w.x + w.w / 2 - sink.x - sink.spec.W / 2) < 300);
  const water = sink && p.room.utilities.some((u) => u.kind === 'water' && u.wall === sink.wall && Math.abs(u.x - sink.x - sink.spec.W / 2) < 600);
  return want * 1000 + walls * 1500 + p.items.filter((i) => i.spec.mount === 'base').reduce((a, i) => a + i.spec.W, 0) / 10 + (win ? 1200 : 0) + (water ? 2500 : 0) - list.filter((q) => q.level === 'error').length * 20_000 - list.filter((q) => q.level === 'warn' && /yer kalıyor|bitişik|pencerenin/.test(q.text)).length * 900 - list.filter((q) => q.from === 'layout' && q.level !== 'error').length * 150;
}
function build(room: Project, o: AutoOptions, main: Wall, sides: Wall[]): Project {
  const p: Project = { ...room, items: [] }; let n = 0;
  const put = (type: ModuleType, wall: Wall, x: number, W?: number, f?: (i: Item) => void): boolean => {
    const spec = moduleDef(type).create(W), i: Item = { id: `o${++n}`, wall, x: Math.round(x * 10) / 10, z: mountZ(spec, p.style), spec }; f?.(i);
    const q = orient(p.room, i); if (itemProblems(p, q).length) return false; p.items.push(q); return true;
  };
  // köşeler: köşe dolabı ana duvarda durur, yan sıra onun önünden başlar
  const span = new Map<Wall, Span>(), open = new Map<Wall, [boolean, boolean]>();
  for (const w of [main, ...sides]) { const s = longest(freeSpans(p, w)); if (s) span.set(w, [...s]); }
  const m = span.get(main); if (!m) return p;
  for (const s of sides) {
    const q = span.get(s), L = wallLength(p.room, main), S = wallLength(p.room, s), after = next(p.room, main) === s; if (!q) continue;
    const reaches = after ? m[1] >= L - 1 && q[0] <= 1 : m[0] <= 1 && q[1] >= S - 1;
    if (!reaches || q[1] - q[0] < BASE_D + FILL + 600 || m[1] - m[0] < CORNER + 900 || !put('corner', main, after ? L - CORNER : 0)) { span.delete(s); continue; }
    if (after) { m[1] = L - CORNER; q[0] = BASE_D + FILL; } else { m[0] = CORNER; q[1] = S - BASE_D - FILL; }
    open.set(main, [after ? open.get(main)?.[0] ?? true : false, after ? false : open.get(main)?.[1] ?? true]); open.set(s, after ? [false, true] : [true, false]);
  }
  const run = (w: Wall, slots: Slot[], sinkWall: boolean) => {
    const s = span.get(w); if (!s) return; const L = wallLength(p.room, w), [ol, or] = open.get(w) ?? [true, true];
    fill(p, put, w, [s[0] + (ol ? (s[0] < 1 ? FILL : OPEN) : 0), s[1] - (or ? (s[1] > L - 1 ? FILL : OPEN) : 0)], slots, sinkWall, w === main && !or);
  };
  const cold: Slot[] = [...(o.fridge === 'built' ? ['fridge' as const] : o.fridge === 'free' ? ['fridgeFree' as const] : []), ...(o.oven === 'tall' ? ['tallOven' as const] : [])], wash: Slot[] = ['flex', 'sink', ...(o.dishwasher ? ['dishwasher' as const] : [])], cook: Slot[] = ['flex', o.oven === 'range' ? 'range' : o.oven === 'under' ? 'oven' : 'drawer', 'flex'];
  const live = sides.filter((s) => span.has(s)), side = live.find((s) => next(p.room, main) === s) ?? live[0], other = live.find((s) => s !== side), left = side !== undefined && next(p.room, main) !== side;
  if (side === undefined) run(main, [...cold, ...wash, ...cook], true);
  else {
    const mainRow = other === undefined ? [...cold, ...wash, 'flex' as const] : [...wash, 'flex' as const];
    run(main, left ? mainRow.reverse() : mainRow, true); run(side, cook, false);
    if (other !== undefined) run(other, next(p.room, main) === other ? ['flex', ...cold.reverse()] : [...cold, 'flex'], false);
  }
  if (o.uppers) uppers(p, put);
  if (o.uppers && o.light) for (const i of p.items) if (i.spec.mount === 'wall' && !i.spec.space) i.spec.light = true;
  return finishUp(p);
}
/** Sabit modülleri sırayla koyar; kalan genişliği, evyeyi pencereye ve ocağı uçlardan uzağa getirecek biçimde esnek dolaplara böler. Sığmayanlar sondan bırakılır. */
function fill(p: Project, put: (t: ModuleType, w: Wall, x: number, W?: number, f?: (i: Item) => void) => boolean, wall: Wall, [x0, x1]: Span, slots: Slot[], sinkWall: boolean, tight: boolean) {
  const isTall = (s?: Slot) => s === 'fridge' || s === 'tallOven', tF = p.style.tFront;
  /** Boy dolabının alçak komşuya ya da solo buzdolabına bakan yanı üstte açıkta kalır */
  // ince kapak levhasından görünen panel yapılmaz
  const bare = (i: number, l: Slot[]) => (tF < COVER_MIN ? { left: false, right: false } : { left: i > 0 && !isTall(l[i - 1]), right: i < l.length - 1 && !isTall(l[i + 1]) });
  const W = (s: Slot, i: number, l: Slot[]) => (s === 'flex' ? 0 : moduleDef(s).create().W + (isTall(s) ? (Number(bare(i, l).left) + Number(bare(i, l).right)) * tF : 0)), sum = (l: Slot[]) => l.reduce((a, s, i) => a + W(s, i, l), 0), keep = ['sink', 'oven', 'range', 'drawer', 'fridge', 'fridgeFree', 'tallOven', 'dishwasher'];
  let list = [...slots], F = x1 - x0 - sum(list);
  while (F < 0) { const drop = [...list].filter((s) => s !== 'flex').sort((a, b) => keep.indexOf(b) - keep.indexOf(a))[0]; if (!drop) return; list = list.filter((s) => s !== drop); F = x1 - x0 - sum(list); }
  const flex = list.flatMap((s, i) => (s === 'flex' ? [i] : [])), win = p.room.openings.find((o) => o.wall === wall && o.kind === 'window'), water = p.room.utilities.find((u) => u.wall === wall && u.kind === 'water'), aim = water?.x ?? (win ? win.x + win.w / 2 : (x0 + x1) / 2);
  let best: { cost: number; f: number[] } | undefined;
  const test = (f: number[]) => {
    let x = x0, sink = NaN, hob = NaN, cost = 0; const at = list.map((s, i) => { const w = s === 'flex' ? f[flex.indexOf(i)]! : W(s, i, list), a = x; x += w; return [a, x] as const; });
    list.forEach((s, i) => { const [a, b] = at[i]!; if (s === 'sink') sink = (a + b) / 2; if (s === 'oven' || s === 'range' || s === 'drawer') { hob = (a + b) / 2; cost += Math.max(0, END - (a - x0)) * 2 + Math.max(0, END - (x1 - b)) * 2; const next = [list.slice(0, i).reverse().find((_, k) => at[i - 1 - k]![1] - at[i - 1 - k]![0] > 0), list.slice(i + 1).find((_, k) => at[i + 1 + k]![1] - at[i + 1 + k]![0] > 0)]; if (next.some((q) => q === 'fridge' || q === 'fridgeFree' || q === 'tallOven')) cost += 1500; } });
    if (sinkWall && !Number.isNaN(sink)) cost += Math.abs(sink - aim); if (!Number.isNaN(sink) && !Number.isNaN(hob)) cost += Math.max(0, 900 - Math.abs(sink - hob)) * 1.5;
    cost += f.filter((v) => v > 0).length * 5; if (!best || cost < best.cost) best = { cost, f };
  };
  const step = Math.max(10, Math.ceil(F / 90 / 10) * 10), ok = (v: number) => v === 0 || v >= MIN;
  const walk = (k: number, left: number, f: number[]) => { if (k === flex.length - 1) { if (ok(left)) test([...f, left]); return; } for (let v = 0; v <= left; v = v ? v + step : MIN) walk(k + 1, left - v, [...f, v]); };
  if (flex.length && F >= MIN) walk(0, F, []);
  // aynı genişlikte dolaplar aynı parçayı paylaşır; artan milimetreler köşe dolabı olmayan uçtaki dolguya kalır
  const f = best?.f ?? flex.map(() => 0), rest = f.reduce((a, v) => a + v - split(v, 600, true).reduce((b, w) => b + w, 0), 0); let x = x0 + (best ? (tight ? rest : 0) : Math.max(0, F - 150)), drawers = 0;
  list.forEach((s, i) => {
    if (s !== 'flex') { put(s, wall, x, undefined, (q) => { if (s === 'drawer') q.spec.hob = true; if (isTall(s)) { const c = bare(i, list); q.spec.covers = { ...(c.left ? { left: true } : {}), ...(c.right ? { right: true } : {}) }; q.spec.W = W(s, i, list); } }); x += W(s, i, list); return; }
    for (const w of split(f[flex.indexOf(i)]!, 600, true)) { const type: ModuleType = w >= 400 && drawers++ % 2 === 0 ? 'drawer' : w >= 600 ? 'base2' : 'base1'; put(type, wall, x, w, (q) => { if (type === 'drawer') q.spec.zones[0]!.split = 'topSmall'; }); x += w; }
  });
}
/** Alt sıranın üstüne pencereleri atlayarak üst dolap, ocağın üstüne davlumbaz koyar. Üst hiza boy dolabıyla aynıdır. */
function uppers(p: Project, put: (t: ModuleType, w: Wall, x: number, W?: number, f?: (i: Item) => void) => boolean) {
  const tall = p.items.find((i) => i.spec.mount === 'tall' && !i.spec.space), H = 720, z = Math.min(p.room.h - H - 20, tall ? tall.z + tall.spec.H - H : 1450), low = p.style.leg + 720 + p.style.top; if (z < low + 450) return;
  const spans = new Map<Wall, Span[]>(), corners = p.items.filter((i) => i.spec.type === 'corner');
  for (const w of walls(p.room)) { const s: Span[] = []; for (const i of p.items.filter((k) => k.wall === w && k.spec.mount === 'base').sort((a, b) => a.x - b.x)) { const l = s.at(-1); if (l && i.x - l[1] < 1) l[1] = i.x + i.spec.W; else s.push([i.x, i.x + i.spec.W]); } spans.set(w, s); }
  const window = (w: Wall, a: number, b: number) => p.room.openings.some((o) => o.wall === w && o.sill + o.h > z - 50 && o.x < b && o.x + o.w > a), blocked = (w: Wall): Span[] => p.room.openings.filter((o) => o.wall === w && o.sill + o.h > z).map((o): Span => [o.x - 20, o.x + o.w + 20]);
  for (const c of corners) {
    const L = wallLength(p.room, c.wall), right = c.x > 1, w = right ? next(p.room, c.wall) : prev(p.room, c.wall), W = wallLength(p.room, w), reach = 320 + FRONT_DEPTH + FILL, own = spans.get(c.wall)!, nb = spans.get(w)!;
    const x = right ? L - UPPER_CORNER : 0; if (window(c.wall, x, x + UPPER_CORNER) || !put('wallCorner', c.wall, x, UPPER_CORNER, (i) => { i.z = z; })) continue;
    for (const s of own) if (s[0] < x + UPPER_CORNER && s[1] > x) { if (right) s[1] = x; else s[0] = x + UPPER_CORNER; }
    const e = right ? nb.find((s) => s[0] < BASE_D + FILL + 5) : nb.find((s) => s[1] > W - BASE_D - FILL - 5); if (e) { if (right) e[0] = reach; else e[1] = W - reach; }
  }
  for (const h of p.items.filter((i) => hasHob(i.spec))) { const hz = low + HOOD_GAP; put('hood', h.wall, h.x + (h.spec.W - 600) / 2, 600, (i) => { i.z = hz; i.spec.H = Math.max(200, z + H - hz); }); }
  /** Bu uçta yanı kapatan bir dolap var mı; yoksa görünen panelin payı bırakılır */
  const closed = (w: Wall, x: number) => p.items.some((k) => k.wall === w && ((k.spec.mount === 'tall' && !k.spec.space) || k.spec.type === 'wallCorner') && (Math.abs(k.x - x) < 1 || Math.abs(k.x + k.spec.W - x) < 1));
  for (const [w, list] of spans) {
    const cut = [...blocked(w), ...p.items.filter((i) => i.wall === w && (i.spec.space === 'hood' || hasHob(i.spec))).map((i): Span => [i.x, i.x + i.spec.W])];
    let parts = list; for (const [a, b] of cut) parts = parts.flatMap(([s, e]): Span[] => (b <= s || a >= e ? [[s, e]] : [...(a - s >= MIN ? [[s, a] as Span] : []), ...(e - b >= MIN ? [[b, e] as Span] : [])]));
    for (const [s, e] of parts) { const at0 = s < FILL + 1 ? FILL : s, end = e > wallLength(p.room, w) - FILL - 1 ? wallLength(p.room, w) - FILL : e, a = s < FILL + 1 || closed(w, s) ? at0 : at0 + p.style.tFront, b = end !== e || closed(w, e) ? end : end - p.style.tFront; let x = a; for (const v of split(b - a, 550)) { put('wall', w, x, v, (i) => { i.z = z; }); x += v; } }
  }
}
