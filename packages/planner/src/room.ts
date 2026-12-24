import type { CabinetSpec, Fittings, Handle, Mat } from '@acik-dolap/engine';
import { frame } from '@acik-dolap/engine';
/** 0 arka, 1 sağ, 2 ön, 3 sol. Duvar x'i, duvara bakan kişinin solundan sağına ölçülür. */
export type Wall = 0 | 1 | 2 | 3;
export const WALL_NAMES = ['Arka duvar', 'Sağ duvar', 'Ön duvar', 'Sol duvar'] as const;
export interface Opening { id: string; kind: 'door' | 'window'; wall: Wall; x: number; w: number; h: number; sill: number }
export interface Column { id: string; x: number; y: number; w: number; d: number }
export type UtilityKind = 'water' | 'drain' | 'power' | 'gas';
export const UTILITY_NAMES: Record<UtilityKind, string> = { water: 'Su', drain: 'Gider', power: 'Priz', gas: 'Gaz' };
export interface Utility { id: string; kind: UtilityKind; wall: Wall; x: number; z: number }
export interface Room { w: number; d: number; h: number; openings: Opening[]; columns: Column[]; utilities: Utility[] }
export interface Item {
  id: string;
  /** Arkasının baktığı duvar */
  wall: Wall;
  x: number; z: number; spec: CabinetSpec;
  /** Ada: arkanın duvardan uzaklığı. Yoksa dolap duvara dayanır. */
  off?: number;
}
export interface Style { carcass: string; front: string; worktop: string; handle: Handle; t: number; tFront: number; grain: boolean; /** ayak yüksekliği */ leg: number; /** tezgâh kalınlığı */ top: number; fit: Fittings }
export interface Project { v: 1; name: string; room: Room; items: Item[]; style: Style; /** Kullanıcının girdiği birim fiyatlar (TL), satın alma satırının anahtarıyla */ prices?: Record<string, number> }

export const WORKTOP = 38, WALL_Z = 1400, FRONT_DEPTH = 20;
export const wallLength = (r: Room, w: Wall) => (w % 2 ? r.d : r.w);
/** Duvardan karşı duvara uzaklık */
export const wallReach = (r: Room, w: Wall) => (w % 2 ? r.w : r.d);
/** Dolap yerelinden odaya: y=0 ön yüz, y=D duvara dayanan arka */
export function wallFrame(r: Room, wall: Wall, x: number, D: number, z: number): Mat {
  if (wall === 0) return frame([1, 0, 0], [0, 1, 0], [0, 0, 1], [x, r.d - D, z]);
  if (wall === 1) return frame([0, -1, 0], [1, 0, 0], [0, 0, 1], [r.w - D, r.d - x, z]);
  if (wall === 2) return frame([-1, 0, 0], [0, -1, 0], [0, 0, 1], [r.w - x, D, z]);
  return frame([0, 1, 0], [-1, 0, 0], [0, 0, 1], [D, x, z]);
}
export const itemFrame = (r: Room, i: Pick<Item, 'wall' | 'x' | 'z' | 'spec' | 'off'>) => wallFrame(r, i.wall, i.x, i.spec.D + (i.off ?? 0), i.z);
/** Üstünden tezgâh geçen yer dolabı ya da cihaz */
export const hasTop = (s: CabinetSpec) => s.mount === 'base' && s.space !== 'range';
export const hasPlinth = (s: CabinetSpec) => s.mount !== 'wall' && !(s.space && ['washer', 'range', 'fridge'].includes(s.space));
/** Tezgâhta ocak ya da solo ocaklı fırın */
export const hasHob = (s: CabinetSpec) => !!s.hob || s.space === 'range';
export interface Box { min: [number, number, number]; max: [number, number, number] }
/** Duvara göre verilen kutunun odadaki yeri; y0..y1 duvardan uzaklık */
export function wallBox(r: Room, wall: Wall, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Box {
  const L = { 0: [x0, r.d - y1, x1, r.d - y0], 1: [r.w - y1, r.d - x1, r.w - y0, r.d - x0], 2: [r.w - x1, y0, r.w - x0, y1], 3: [y0, x0, y1, x1] }[wall] as [number, number, number, number];
  return { min: [L[0], L[1], z0], max: [L[2], L[3], z1] };
}
/** wallBox'ın tersi: odadaki kutuyu duvar koordinatına (x duvar boyunca, y duvardan uzaklık) çevirir */
export function toWall(r: Room, wall: Wall, b: Box): { x0: number; x1: number; y0: number; y1: number } {
  const [X0, Y0] = b.min, [X1, Y1] = b.max;
  if (wall === 0) return { x0: X0, x1: X1, y0: r.d - Y1, y1: r.d - Y0 };
  if (wall === 1) return { x0: r.d - Y1, x1: r.d - Y0, y0: r.w - X1, y1: r.w - X0 };
  if (wall === 2) return { x0: r.w - X1, x1: r.w - X0, y0: Y0, y1: Y1 };
  return { x0: Y0, x1: Y1, y0: X0, y1: X1 };
}
export function itemBox({ room, style }: Pick<Project, 'room' | 'style'>, i: Item): Box {
  const o = i.off ?? 0, s = i.spec, front = s.space === 'fridge' || s.space === 'hood' || (!s.space && s.zones.every((z) => z.kind === 'open')) ? 0 : FRONT_DEPTH;
  return wallBox(room, i.wall, i.x, i.x + s.W, o, o + s.D + front, s.mount === 'wall' ? i.z : 0, i.z + s.H + (s.mount === 'base' ? style.top : 0));
}
export const overlap = (a: Box, b: Box, e = 0.5) => [0, 1, 2].every((k) => a.min[k]! < b.max[k]! - e && b.min[k]! < a.max[k]! - e);
/** Odadaki noktaya en yakın duvar ve o duvardaki x */
export function nearestWall(r: Room, X: number, Y: number): { wall: Wall; x: number; dist: number } {
  return ([[0, X, r.d - Y], [1, r.d - Y, r.w - X], [2, r.w - X, Y], [3, Y, X]] as [Wall, number, number][]).map(([wall, x, dist]) => ({ wall, x, dist })).sort((a, b) => a.dist - b.dist)[0]!;
}
