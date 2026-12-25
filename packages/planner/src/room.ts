import { cev } from '@acik-dolap/dil';
import type { CabinetSpec, DoorModel, Fittings, Handle, Mat, Vec2, Vec3 } from '@acik-dolap/engine';
import { frame } from '@acik-dolap/engine';
/**
 * Bir dolabın sırtını verdiği doğru. 0, 1, 2… odanın duvarlarıdır. FREE ve üstü duvara bağlı olmayan yöndür:
 * FREE + 90, 90 derece dönük ada demektir ve konumu odanın sabit başlangıç noktasından ölçülür; duvar oynayınca ada oynamaz.
 * Duvar x'i, duvara bakan kişinin solundan sağına ölçülür.
 */
export type Wall = number;
export const FREE = 1000;
export const isFree = (w: Wall) => w >= FREE;
export const freeWall = (deg: number): Wall => FREE + (((Math.round(deg) % 360) + 360) % 360);
export const wallLetter = (w: Wall) => String.fromCharCode(65 + (w % 26)) + (w >= 26 ? Math.floor(w / 26) : '');
export const wallName = (w: Wall) => (isFree(w) ? cev('Ada') : cev('{w} duvarı', { w: wallLetter(w) }));
/** swing: tek kanat, double: çift kanat, slide: sürgü, none: kapısız geçiş */
export type Leaf = 'swing' | 'double' | 'slide' | 'none';
export interface Opening { id: string; kind: 'door' | 'window'; wall: Wall; x: number; w: number; h: number; sill: number; leaf?: Leaf; /** odadan bakınca menteşe tarafı */ hinge?: 'left' | 'right'; /** dışarı açılır */ out?: boolean }
/** round: tesisat borusu; w çapıdır */
export interface Column { id: string; x: number; y: number; w: number; d: number; round?: boolean }
export type UtilityKind = 'water' | 'drain' | 'power' | 'gas';
export const UTILITY_NAMES: Record<UtilityKind, string> = { water: cev('Su'), drain: cev('Gider'), power: cev('Priz'), gas: cev('Gaz') };
/** w, h: dolabın arkasında açılacak yer; yoksa türünün alışılmış ölçüsü. cut false: yer açılmaz */
export interface Utility { id: string; kind: UtilityKind; wall: Wall; x: number; z: number; w?: number; h?: number; cut?: boolean }
/** pts: duvar köşeleri, üstten bakınca saat yönünde. i. duvar pts[i] ile pts[i+1] arasındadır. */
export interface Room { pts: Vec2[]; h: number; openings: Opening[]; columns: Column[]; utilities: Utility[] }
export interface Item {
  id: string;
  /** Arkasının baktığı duvar ya da serbest yön */
  wall: Wall;
  x: number; z: number; spec: CabinetSpec;
  /** Yalnız serbest duran dolapta: arkasının başlangıç doğrusuna uzaklığı */
  off?: number;
  /** Yalnız bu dolabın kapak rengi; yoksa genel renk */
  front?: string;
}
export interface Style {
  carcass: string; front: string; /** asılı dolapların kapağı; yoksa front */ frontUp?: string; /** kapak modeli; yoksa düz */ door?: DoorModel; worktop: string; /** tezgâh arası kaplaması; yoksa duvar boyalı kalır */ splash?: string; handle: Handle; t: number; tFront: number; grain: boolean;
  /** ayak yüksekliği */ leg: number; /** tezgâh kalınlığı */ top: number; fit: Fittings;
  /** LED çıtasının yüksekliği */ light: number; /** zemin ve duvar görünümü; üretimi etkilemez */ floor: string; paint: string;
}
export interface Project { v: 2; name: string; room: Room; items: Item[]; style: Style; /** Kullanıcının girdiği birim fiyatlar (TL), satın alma satırının anahtarıyla */ prices?: Record<string, number> }

/** Dolabın kapak rengi: kendi rengi, sonra asılı dolapların rengi, sonra genel renk */
export const frontOf = (s: Pick<Style, 'front' | 'frontUp'>, i: Pick<Item, 'front' | 'spec'>) => i.front ?? (i.spec.mount === 'wall' ? s.frontUp : undefined) ?? s.front;

export const WORKTOP = 38, WALL_Z = 1400, FRONT_DEPTH = 20;
export const rectangle = (w: number, d: number): Vec2[] => [[0, d], [w, d], [w, 0], [0, 0]];

// ---------------------------------------------------------------- doğrular
/** o: soldaki uç, u: sola bakmadan sağa, n: duvardan odaya */
export interface Line { o: Vec2; u: Vec2; n: Vec2; L: number }
type Shape = Pick<Room, 'pts'>;
const cache = new WeakMap<Vec2[], Line[]>(), tidy = (v: number) => Math.round(v * 1e12) / 1e12;
export function line(r: Shape, w: Wall): Line {
  if (isFree(w)) { const a = ((w - FREE) * Math.PI) / 180, u: Vec2 = [tidy(Math.cos(a)), tidy(Math.sin(a))]; return { o: [0, 0], u, n: [u[1], -u[0]], L: Infinity }; }
  let l = cache.get(r.pts);
  if (!l) { l = r.pts.map((a, i) => { const b = r.pts[(i + 1) % r.pts.length]!, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9, u: Vec2 = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; return { o: a, u, n: [u[1], -u[0]], L }; }); cache.set(r.pts, l); }
  return l[w]!;
}
export const walls = (r: Shape): Wall[] => r.pts.map((_, i) => i);
export const next = (r: Shape, w: Wall): Wall => (w + 1) % r.pts.length;
export const prev = (r: Shape, w: Wall): Wall => (w + r.pts.length - 1) % r.pts.length;
export const wallLength = (r: Shape, w: Wall) => line(r, w).L;
export const angleOf = (r: Shape, w: Wall) => { const { u } = line(r, w); return (Math.atan2(u[1], u[0]) * 180) / Math.PI; };
/** k. köşenin oda içinden açısı (derece); 90 düz köşe, 270 dışa dönen köşe */
export function corner(r: Shape, k: number): number { const a = line(r, prev(r, k)).u, b = line(r, k).u; return 180 + (Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]) * 180) / Math.PI; }
/** İki sıranın dik buluştuğu iç köşe */
export const square = (r: Shape, k: number) => Math.abs(corner(r, k) - 90) < 1;
/** Duvar koordinatındaki noktanın odadaki yeri; y duvardan uzaklık */
export const at = (r: Shape, w: Wall, x: number, y: number): Vec2 => { const l = line(r, w); return [l.o[0] + l.u[0] * x + l.n[0] * y, l.o[1] + l.u[1] * x + l.n[1] * y]; };
export const toWall = (r: Shape, w: Wall, [X, Y]: Vec2): Vec2 => { const l = line(r, w), a = X - l.o[0], b = Y - l.o[1]; return [a * l.u[0] + b * l.u[1], a * l.n[0] + b * l.n[1]]; };
/** Dolap yerelinden odaya: y=0 ön yüz, y=D duvara dayanan arka. D: ön yüzün duvardan uzaklığı */
export function wallFrame(r: Shape, w: Wall, x: number, D: number, z: number): Mat { const l = line(r, w), [X, Y] = at(r, w, x, D); return frame([l.u[0], l.u[1], 0], [-l.n[0], -l.n[1], 0], [0, 0, 1], [X, Y, z]); }
export const itemFrame = (r: Shape, i: Pick<Item, 'wall' | 'x' | 'z' | 'spec' | 'off'>) => wallFrame(r, i.wall, i.x, i.spec.D + (i.off ?? 0), i.z);

/** Üstünden tezgâh geçen yer dolabı ya da cihaz */
export const hasTop = (s: CabinetSpec) => s.mount === 'base' && s.space !== 'range';
export const hasPlinth = (s: CabinetSpec) => s.mount !== 'wall' && !(s.space && ['washer', 'range', 'fridge'].includes(s.space));
/** Tezgâhta ocak ya da solo ocaklı fırın */
export const hasHob = (s: CabinetSpec) => !!s.hob || s.space === 'range';

// ---------------------------------------------------------------- katı bloklar
/** Tabanı dışbükey çokgen, yanları dik cisim. box: tabanı saran dikdörtgen */
export interface Block { p: Vec2[]; z0: number; z1: number; box: [number, number, number, number] }
export function solid(p: Vec2[], z0: number, z1: number): Block { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const [x, y] of p) { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; } return { p, z0, z1, box: [a, b, c, d] }; }
/** Duvara göre verilen kutu; y0..y1 duvardan uzaklık */
export const block = (r: Shape, w: Wall, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Block => solid([at(r, w, x0, y0), at(r, w, x1, y0), at(r, w, x1, y1), at(r, w, x0, y1)], z0, z1);
/** Kolonun üstten biçimi: köşeli ya da boru */
export const columnShape = (c: Column): Vec2[] => (c.round ? Array.from({ length: 24 }, (_, k): Vec2 => { const a = (k * Math.PI) / 12, q = c.w / 2; return [c.x + q + q * Math.cos(a), c.y + q + q * Math.sin(a)]; }) : columnBlock(c, 1).p);
export const columnBlock = (c: Column, h: number): Block => solid([[c.x, c.y], [c.x + c.w, c.y], [c.x + c.w, c.y + c.d], [c.x, c.y + c.d]], 0, h);
const frontless = (s: CabinetSpec) => s.space === 'fridge' || s.space === 'hood' || (!s.space && s.zones.every((z) => z.kind === 'open'));
export function itemBlock({ room, style }: Pick<Project, 'room' | 'style'>, i: Item): Block {
  const o = i.off ?? 0, s = i.spec;
  return block(room, i.wall, i.x, i.x + s.W, o, o + s.D + (frontless(s) ? 0 : FRONT_DEPTH), (s.mount === 'wall' ? i.z : 0) - (s.light ? style.light : 0), i.z + s.H + (s.mount === 'base' ? style.top : 0));
}
/** Ayıran eksen bulunamazsa iki cisim iç içedir. e: yok sayılan temas payı */
export function overlap(a: Block, b: Block, e = 0.5): boolean {
  if (a.z0 >= b.z1 - e || b.z0 >= a.z1 - e || a.box[0] >= b.box[2] - e || b.box[0] >= a.box[2] - e || a.box[1] >= b.box[3] - e || b.box[1] >= a.box[3] - e) return false;
  for (const q of [a.p, b.p]) for (let i = 0; i < q.length; i++) {
    const s = q[i]!, t = q[(i + 1) % q.length]!, l = Math.hypot(t[0] - s[0], t[1] - s[1]); if (l < 1e-6) continue; const nx = (t[1] - s[1]) / l, ny = (s[0] - t[0]) / l;
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity; for (const v of a.p) { const d = v[0] * nx + v[1] * ny; if (d < a0) a0 = d; if (d > a1) a1 = d; } for (const v of b.p) { const d = v[0] * nx + v[1] * ny; if (d < b0) b0 = d; if (d > b1) b1 = d; }
    if (a0 >= b1 - e || b0 >= a1 - e) return false;
  }
  return true;
}
/** Çokgenin k ekseninde lo–hi arasında kalan parçası */
export function clip(p: Vec2[], k: 0 | 1, lo: number, hi: number): Vec2[] {
  let q = p; for (const [s, v] of [[1, lo], [-1, -hi]] as const) { const o: Vec2[] = []; q.forEach((a, i) => { const b = q[(i + 1) % q.length]!, da = s * a[k] - v, db = s * b[k] - v; if (da >= 0) o.push(a); if (da >= 0 !== db >= 0) { const t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }); q = o; }
  return q;
}
export const range = (p: Vec2[], k: 0 | 1): [number, number] => [Math.min(...p.map((v) => v[k])), Math.max(...p.map((v) => v[k]))];

// ---------------------------------------------------------------- oda
export function inside(pts: Vec2[], [X, Y]: Vec2): boolean { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i]!, [xj, yj] = pts[j]!; if (yi > Y !== yj > Y && X < ((xj - xi) * (Y - yi)) / (yj - yi) + xi) c = !c; } return c; }
/** Dışbükey tabanın tamamı odanın içinde mi (1 mm pay ile) */
export function fits(r: Shape, p: Vec2[]): boolean {
  const cx = p.reduce((a, v) => a + v[0], 0) / p.length, cy = p.reduce((a, v) => a + v[1], 0) / p.length; if (!inside(r.pts, [cx, cy])) return false;
  const q = p.map((v): Vec2 => { const d = Math.hypot(v[0] - cx, v[1] - cy), k = Math.max(0, 1 - 1.5 / d); return [cx + (v[0] - cx) * k, cy + (v[1] - cy) * k]; }), turn = Math.sign(area(q)) || 1;
  return r.pts.every((a, i) => { // duvar parçası küçültülmüş tabanın içinden geçmemeli
    const b = r.pts[(i + 1) % r.pts.length]!; let t0 = 0, t1 = 1;
    for (let k = 0; k < q.length; k++) { const s = q[k]!, e = q[(k + 1) % q.length]!, nx = (e[1] - s[1]) * turn, ny = (s[0] - e[0]) * turn, da = (a[0] - s[0]) * nx + (a[1] - s[1]) * ny, db = (b[0] - s[0]) * nx + (b[1] - s[1]) * ny; if (da > 0 && db > 0) return true; if (da <= 0 && db <= 0) continue; const t = da / (da - db); if (da > 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t); if (t0 >= t1) return true; }
    return false;
  });
}
/** Saat yönünün tersinde pozitif */
export const area = (p: Vec2[]) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]!; return s + a[0] * b[1] - a[1] * b[0]; }, 0) / 2;
export interface Bounds { x0: number; y0: number; x1: number; y1: number; w: number; d: number; cx: number; cy: number }
export function bounds(r: Shape): Bounds { const [x0, x1] = range(r.pts, 0), [y0, y1] = range(r.pts, 1); return { x0, y0, x1, y1, w: x1 - x0, d: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 }; }
const cross = (a: Vec2, b: Vec2, c: Vec2) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
/** Duvarlar birbirini kesmiyor, çok kısa duvar yok */
export function validShape(pts: Vec2[]): boolean {
  const n = pts.length; if (n < 3 || n > 40 || -area(pts) < 1e6) return false; const [x0, x1] = range(pts, 0), [y0, y1] = range(pts, 1); if (x1 - x0 > 25_000 || y1 - y0 > 25_000) return false;
  for (let i = 0; i < n; i++) {
    const a = pts[i]!, b = pts[(i + 1) % n]!; if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 20) return false;
    for (let j = i + 1; j < n; j++) { const c = pts[j]!, d = pts[(j + 1) % n]!; if (j === i + 1 || (i === 0 && j === n - 1)) { /* komşu duvarlar: geri katlanmasın */ const [p, q, s] = j === i + 1 ? [a, b, d] : [c, a, b]; if (Math.abs(cross(p, q, s)) < 1e-6 * Math.hypot(q[0] - p[0], q[1] - p[1]) && (q[0] - p[0]) * (s[0] - q[0]) + (q[1] - p[1]) * (s[1] - q[1]) < 0) return false; continue; } const e = 1e-6, s = [cross(a, b, c), cross(a, b, d), cross(c, d, a), cross(c, d, b)]; if (s.every((v) => Math.abs(v) < e)) { /* aynı doğru üstünde: aralıklar kesişmemeli */ const q = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]) ? 0 : 1; if (Math.max(Math.min(a[q], b[q]), Math.min(c[q], d[q])) <= Math.min(Math.max(a[q], b[q]), Math.max(c[q], d[q]))) return false; } else if (s[0]! * s[1]! <= 0 && s[2]! * s[3]! <= 0) return false; }
  }
  return true;
}
/** Bir noktanın duvarlara uzaklığı, yakından uzağa */
export function nearWalls(r: Shape, P: Vec2): { wall: Wall; x: number; dist: number }[] {
  return walls(r).map((wall) => { const L = wallLength(r, wall), [x, y] = toWall(r, wall, P), dx = Math.max(-x, 0, x - L); return { wall, x: Math.max(0, Math.min(L, x)), dist: Math.hypot(dx, y) }; }).sort((a, b) => a.dist - b.dist);
}
/** Duvar boyunca, önünde `depth` kadar yer olan aralıklar: eğik komşu duvar ve çıkıntılar düşülür */
export function openSpans(r: Shape, w: Wall, depth: number): [number, number][] {
  const L = wallLength(r, w), cut: [number, number][] = [];
  for (const k of walls(r)) if (k !== w) { const q = clip([r.pts[k]!, r.pts[next(r, k)]!].map((v) => toWall(r, w, v)), 1, 1, depth - 1); if (q.length < 2) continue; const [a, b] = range(q, 0); if (b > 0.5 && a < L - 0.5) cut.push([k === prev(r, w) ? 0 : a, k === next(r, w) ? L : b]); }
  return subtract([[0, L]], cut);
}
export function subtract(spans: [number, number][], cut: [number, number][]): [number, number][] { let o = spans; for (const [a, b] of cut) o = o.flatMap(([s, e]): [number, number][] => (b <= s || a >= e ? [[s, e]] : [...(a > s ? [[s, a] as [number, number]] : []), ...(b < e ? [[b, e] as [number, number]] : [])])); return o; }
/** Duvar kalınlığı için köşeleri dışa kaydırır; sivri köşede uç uzamaz */
export function outline(r: Shape, d: number): Vec2[] {
  return r.pts.map((P, k): Vec2 => { const a = line(r, prev(r, k)).n, b = line(r, k).n, m: Vec2 = [a[0] + b[0], a[1] + b[1]], q = m[0] * m[0] + m[1] * m[1], s = q < 0.35 ? d / Math.sqrt(Math.max(q, 1e-6)) * 1.7 : (2 * d) / q; return [P[0] - m[0] * s, P[1] - m[1] * s]; });
}
/** Kapının açılırken taradığı derinlik */
export const swing = (o: Opening) => (o.kind !== 'door' || o.out || o.leaf === 'slide' || o.leaf === 'none' ? 0 : o.leaf === 'double' ? o.w / 2 : o.w);
export type { Vec2, Vec3 };
