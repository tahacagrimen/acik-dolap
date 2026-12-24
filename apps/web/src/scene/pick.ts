import { nearestWall, toWall, type Room, type Wall } from '@acik-dolap/planner';
import { Raycaster, Vector2, type Camera } from 'three';
/** Sahne hazır olunca doldurulur; palet sürüklemesi de aynı hesabı kullanır */
export const view: { camera?: Camera; canvas?: HTMLCanvasElement; tags?: HTMLElement; /** sahnenin o anki görüntüsü */ photo?: () => Promise<Blob | null> } = {};
const ray = new Raycaster();
function cast(cx: number, cy: number, r: Room) {
  const { camera, canvas } = view; if (!camera || !canvas) return undefined;
  const b = canvas.getBoundingClientRect(); if (cx < b.left || cx > b.right || cy < b.top || cy > b.bottom) return undefined;
  ray.setFromCamera(new Vector2(((cx - b.left) / b.width) * 2 - 1, 1 - ((cy - b.top) / b.height) * 2), camera);
  const { origin: o, direction: d } = ray.ray; return { O: [o.x * 1000 + r.w / 2, r.d / 2 - o.z * 1000, o.y * 1000] as const, V: [d.x, -d.z, d.y] as const };
}
/** Adadaki dolap zeminde sürüklenir: duvar boyunca x, duvardan uzaklık y */
export function pickFloor(cx: number, cy: number, r: Room, wall: Wall): { x: number; y: number } | undefined {
  const c = cast(cx, cy, r); if (!c || c.V[2] > -1e-6) return undefined;
  const t = -c.O[2] / c.V[2], X = c.O[0] + c.V[0] * t, Y = c.O[1] + c.V[1] * t, q = toWall(r, wall, { min: [X, Y, 0], max: [X, Y, 0] }); return { x: q.x0, y: q.y0 };
}
/**
 * Fare ışınının odadan çıktığı yer: duvarsa o duvar, zeminse en yakın duvar. Zeminde `keep` duvarı 700 mm kayrılır;
 * yoksa sürüklenen dolap köşeye yaklaşınca, görünmeyen ön duvara atlıyor.
 */
export function pick(cx: number, cy: number, r: Room, keep: Wall = 0): { wall: Wall; x: number } | undefined {
  const c = cast(cx, cy, r); if (!c) return undefined;
  const { O, V } = c, hits: [number, Wall | 'zemin'][] = [];
  if (V[0] > 1e-6) hits.push([(r.w - O[0]) / V[0], 1]); if (V[0] < -1e-6) hits.push([-O[0] / V[0], 3]); if (V[1] > 1e-6) hits.push([(r.d - O[1]) / V[1], 0]); if (V[1] < -1e-6) hits.push([-O[1] / V[1], 2]); if (V[2] < -1e-6) hits.push([-O[2] / V[2], 'zemin']);
  const h = hits.filter(([t]) => t > 0).sort((a, q) => a[0] - q[0])[0]; if (!h) return undefined;
  const X = Math.max(0, Math.min(r.w, O[0] + V[0] * h[0])), Y = Math.max(0, Math.min(r.d, O[1] + V[1] * h[0]));
  const along = [X, r.d - Y, r.w - X, Y]; if (h[1] !== 'zemin') return { wall: h[1], x: along[h[1]]! };
  const away = [r.d - Y, r.w - X, Y, X], near = nearestWall(r, X, Y); return away[keep]! < away[near.wall]! + 700 ? { wall: keep, x: along[keep]! } : near;
}
