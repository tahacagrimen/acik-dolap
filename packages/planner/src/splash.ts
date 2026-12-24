import { worktops } from './place.ts';
import { clip, columnBlock, itemBlock, next, prev, range, square, toWall, wallLength, walls, type Project, type Wall } from './room.ts';

/** Tezgâh ile üst dolap arasında kaplanan dikdörtgen; x duvarın solundan, z yerden */
export interface Splash { wall: Wall; x0: number; x1: number; z0: number; z1: number }
/** Üstünde dolap olmayan yerde kaplamanın tezgâhtan yüksekliği */
export const SPLASH_OPEN = 600;
/**
 * Tezgâh arası. Tezgâhın dayandığı duvarda tezgâhın üstünden başlar; üst dolabın, davlumbazın ya da pencerenin altında biter.
 * Köşede dönen tezgâhın yan duvara dayanan ucu ve iki tezgâhın arasındaki solo ocağın arkası da kaplanır.
 */
export function splashes(p: Project): Splash[] {
  if (!p.style.splash) return [];
  const r = p.room, tops = worktops(p).filter((t) => !t.island), o: Splash[] = [], blocks = p.items.filter((i) => i.off === undefined).map((i) => ({ i, b: itemBlock(p, i) }));
  for (const wall of walls(r)) {
    const L = wallLength(r, wall), spans = tops.filter((t) => t.wall === wall).map((t) => ({ x0: t.x0, x1: t.x1, z: t.z + t.t })); if (!spans.length) continue;
    const join = (x0: number, x1: number) => { const q = spans.find((s) => x0 <= s.x1 + 5 && x1 >= s.x0 - 5); if (q) { q.x0 = Math.min(q.x0, x0); q.x1 = Math.max(q.x1, x1); } };
    for (const t of tops) { if (t.wall === prev(r, wall) && square(r, wall) && t.x1 > wallLength(r, t.wall) - 2) join(0, t.y1); if (t.wall === next(r, wall) && square(r, t.wall) && t.x0 < 2) join(L - t.y1, L); }
    for (const i of p.items) if (i.wall === wall && i.off === undefined && i.spec.space === 'range') join(i.x, i.x + i.spec.W);
    spans.sort((a, b) => a.x0 - b.x0); const runs = spans.slice(0, 1); for (const s of spans.slice(1)) { const e = runs.at(-1)!; if (s.x0 <= e.x1 + 5 && Math.abs(s.z - e.z) < 1) e.x1 = Math.max(e.x1, s.x1); else runs.push(s); }
    // bu duvara değen her cisim: kendi dolapları ve köşede yandan gelenler. LED çıtası dolabın önündedir, arkası kaplanır
    const near = blocks.flatMap(({ i, b }) => { const q = b.p.map((v) => toWall(r, wall, v)), xs = q.map((v) => v[0]); return Math.min(...q.map((v) => v[1])) < 30 && Math.max(...q.map((v) => v[1])) > 30 ? [{ i, x0: Math.min(...xs), x1: Math.max(...xs), z0: i.spec.mount === 'wall' ? i.z : b.z0, z1: b.z1 }] : []; });
    // duvara bitişik kolonun arkasına fayans gelmez
    const posts = r.columns.flatMap((c) => { const q = clip(columnBlock(c, 1).p.map((v) => toWall(r, wall, v)), 1, -50, 40); return q.length > 2 ? [range(q, 0)] : []; });
    for (const s of runs) {
      const x0 = Math.max(0, s.x0), x1 = Math.min(L, s.x1), over = near.filter((q) => q.z1 > s.z + 1 && q.x0 < x1 - 1 && q.x1 > x0 + 1 && q.i.spec.space !== 'range'), holes = r.openings.filter((q) => q.wall === wall && q.sill + q.h > s.z), cabs = over.filter((q) => q.i.spec.mount === 'wall' && q.i.spec.space !== 'hood').map((q) => q.z0), open = Math.min(r.h, cabs.length ? Math.min(...cabs) : s.z + SPLASH_OPEN);
      const cut = [...new Set([x0, x1, ...over.flatMap((q) => [q.x0, q.x1]), ...holes.flatMap((q) => [q.x, q.x + q.w]), ...posts.flat()])].filter((x) => x >= x0 && x <= x1).sort((a, b) => a - b), row: Splash[] = [];
      cut.slice(1).forEach((b, k) => {
        const a = cut[k]!, m = (a + b) / 2; if (b - a < 0.5 || posts.some(([u, v]) => u < m && v > m)) return;
        const z1 = Math.min(over.some((q) => q.x0 < m && q.x1 > m) ? Infinity : open, ...over.filter((q) => q.x0 < m && q.x1 > m).map((q) => q.z0), ...holes.filter((q) => q.x < m && q.x + q.w > m).map((q) => q.sill)), e = row.at(-1);
        if (z1 - s.z < 30) return; if (e && Math.abs(e.z1 - z1) < 1 && Math.abs(e.x1 - a) < 1) e.x1 = b; else row.push({ wall, x0: a, x1: b, z0: s.z, z1 });
      });
      o.push(...row.filter((q) => q.x1 - q.x0 >= 10));
    }
  }
  return o;
}
/** Kaplanan alan, m² */
export const splashArea = (list: Splash[]) => list.reduce((a, q) => a + (q.x1 - q.x0) * (q.z1 - q.z0), 0) / 1e6;
