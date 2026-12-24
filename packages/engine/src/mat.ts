import type { Mat, Vec3 } from './types.ts';
export const IDENTITY: Mat = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
export const apply = (m: Mat, [x, y, z]: Vec3): Vec3 => [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]];
export const axis = (m: Mat, i: 0 | 1 | 2): Vec3 => [m[i], m[4 + i]!, m[8 + i]!];
/** a ∘ b : önce b, sonra a */
export function mul(a: Mat, b: Mat): Mat {
  const o: number[] = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
    let v = c === 3 ? a[r * 4 + 3]! : 0;
    for (let k = 0; k < 3; k++) v += a[r * 4 + k]! * b[k * 4 + c]!;
    o.push(v);
  }
  return o as Mat;
}
export const move = (x: number, y: number, z: number): Mat => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z];
/** Sütunlarda parçanın yerel eksenlerinin dünya yönleri, son sütunda başlangıç noktası */
export const frame = (ex: Vec3, ey: Vec3, ez: Vec3, o: Vec3): Mat => [ex[0], ey[0], ez[0], o[0], ex[1], ey[1], ez[1], o[1], ex[2], ey[2], ez[2], o[2]];
/** Eksene paralel dönüşümlerde kutunun dünya sınırları */
export function aabb(m: Mat, size: Vec3): { min: Vec3; max: Vec3 } { const a = apply(m, [0, 0, 0]), b = apply(m, size); return { min: a.map((v, i) => Math.min(v, b[i]!)) as Vec3, max: a.map((v, i) => Math.max(v, b[i]!)) as Vec3 }; }
