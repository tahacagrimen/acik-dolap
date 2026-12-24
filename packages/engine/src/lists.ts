import { GLASS } from './doors.ts';
import type { Banding, Cabinet, Material, Op, Part, Vec2 } from './types.ts';

/** Kanal merkezinin parça kenarını en çok geçebileceği pay: komşu parçaya değmez, kenarda tam genişlik bırakır */
export const OVERRUN = 2;
/** Kenar bandı düşülmüş kesim ölçüsü ve buna göre kaydırılmış işlemler. CNC bu parçayı görür. */
export interface CutPart { part: Part; w: number; h: number; t: number; ops: Op[]; band: number }
export function cutPart(p: Part, m: Material): CutPart {
  const band = p.stock === 'front' ? m.bandFront : m.bandCarcass, k = (e: keyof Banding) => (p.banding[e] ? band : 0);
  const sx = -k('x0'), sy = -k('y0'), q = ([x, y]: Vec2): Vec2 => [x + sx, y + sy];
  const w = p.size[0] - k('x0') - k('x1'), h = p.size[1] - k('y0') - k('y1'), c = ([x, y]: Vec2): Vec2 => [Math.max(-OVERRUN, Math.min(w + OVERRUN, x)), Math.max(-OVERRUN, Math.min(h + OVERRUN, y))];
  return { part: p, w, h, t: p.size[2], band, ops: p.ops.map((o) => (o.kind === 'line' ? { ...o, a: c(q(o.a)), b: c(q(o.b)) } : { ...o, at: q(o.at) })) };
}
/** Parçanın çekilecek bant boyu (mm) */
export const bandLength = (p: Part) => (Number(p.banding.x0) + Number(p.banding.x1)) * p.size[1] + (Number(p.banding.y0) + Number(p.banding.y1)) * p.size[0];
/** Yaklaşık ağırlık: levha 730, cam 2500 kg/m³. Kesilip çıkan pencereler düşülür. */
export const weight = (c: Cabinet) => c.parts.reduce((a, p) => a + p.qty * p.size[2] * (p.size[0] * p.size[1] - p.ops.reduce((q, o) => q + (o.kind === 'cutout' ? o.size[0] * o.size[1] : 0), 0)), 0) * 730e-9 + c.panes.reduce((a, q) => a + q.size[0] * q.size[1] * GLASS.t, 0) * 2500e-9;
