import type { CabinetSpec, Handle, Mat } from '@acik-dolap/engine';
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
export interface Item { id: string; wall: Wall; x: number; z: number; spec: CabinetSpec }
export interface Style { carcass: string; front: string; worktop: string; handle: Handle; t: number; tFront: number; grain: boolean }
export interface Project { v: 1; name: string; room: Room; items: Item[]; style: Style }

export const LEG = 100, WORKTOP = 38, WALL_Z = 1400, FRONT_DEPTH = 20;
export const wallLength = (r: Room, w: Wall) => (w % 2 ? r.d : r.w);
/** Dolap yerelinden odaya: y=0 ön yüz, y=D duvara dayanan arka */
export function wallFrame(r: Room, wall: Wall, x: number, D: number, z: number): Mat {
  if (wall === 0) return frame([1, 0, 0], [0, 1, 0], [0, 0, 1], [x, r.d - D, z]);
  if (wall === 1) return frame([0, -1, 0], [1, 0, 0], [0, 0, 1], [r.w - D, r.d - x, z]);
  if (wall === 2) return frame([-1, 0, 0], [0, -1, 0], [0, 0, 1], [r.w - x, D, z]);
  return frame([0, 1, 0], [-1, 0, 0], [0, 0, 1], [D, x, z]);
}
export const itemFrame = (r: Room, i: Pick<Item, 'wall' | 'x' | 'z' | 'spec'>) => wallFrame(r, i.wall, i.x, i.spec.D, i.z);
export interface Box { min: [number, number, number]; max: [number, number, number] }
/** Duvara göre verilen kutunun odadaki yeri; y0..y1 duvardan uzaklık */
export function wallBox(r: Room, wall: Wall, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Box {
  const L = { 0: [x0, r.d - y1, x1, r.d - y0], 1: [r.w - y1, r.d - x1, r.w - y0, r.d - x0], 2: [r.w - x1, y0, r.w - x0, y1], 3: [y0, x0, y1, x1] }[wall] as [number, number, number, number];
  return { min: [L[0], L[1], z0], max: [L[2], L[3], z1] };
}
export const itemBox = (r: Room, i: Item): Box => wallBox(r, i.wall, i.x, i.x + i.spec.W, 0, i.spec.D + (i.spec.zones.every((z) => z.kind === 'open') ? 0 : FRONT_DEPTH), i.spec.mount === 'wall' ? i.z : 0, i.z + i.spec.H + (i.spec.mount === 'base' ? WORKTOP : 0));
export const overlap = (a: Box, b: Box, e = 0.5) => [0, 1, 2].every((k) => a.min[k]! < b.max[k]! - e && b.min[k]! < a.max[k]! - e);
/** Odadaki noktaya en yakın duvar ve o duvardaki x */
export function nearestWall(r: Room, X: number, Y: number): { wall: Wall; x: number; dist: number } {
  return ([[0, X, r.d - Y], [1, r.d - Y, r.w - X], [2, r.w - X, Y], [3, Y, X]] as [Wall, number, number][]).map(([wall, x, dist]) => ({ wall, x, dist })).sort((a, b) => a.dist - b.dist)[0]!;
}
