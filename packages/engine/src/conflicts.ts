import { cev } from '@acik-dolap/dil';
import { thinSpots } from './doors.ts';
import type { Cabinet, HoleOp, Op, Part, Vec2 } from './types.ts';
const segDist = ([x, y]: Vec2, a: Vec2, b: Vec2) => { const dx = b[0] - a[0], dy = b[1] - a[1], q = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a[0] - q * dx, y - a[1] - q * dy); };
type Panel = Pick<Part, 'size' | 'ops'>;
/** Bir deliğin parça kenarına ve verilen işlemlere fazla yaklaştığı yerler */
/** İşlem adları kodda kimlik olarak kullanıldığından Türkçe durur, yalnız yazılırken çevrilir */
export const pair = (a: string, b: string) => cev('{a} ile {b}', { a: cev(a), b: cev(b) });
export function holeHits(a: HoleOp, size: Panel['size'], ops: Op[], min = 2): string[] {
  const [x, y] = a.at, bad: string[] = [];
  if (Math.min(x, y, size[0] - x, size[1] - y) - a.d / 2 < min) bad.push(cev('{name} kenara çok yakın', { name: cev(a.name) }));
  for (const o of ops) {
    if (o === a) continue;
    if (o.kind === 'hole') { const d = Math.hypot(x - o.at[0], y - o.at[1]); if (d > 0.01 && d - (a.d + o.d) / 2 < min) bad.push(pair(...([a.name, o.name].sort() as [string, string]))); }
    if (o.kind === 'line' && a.name !== 'Pilot' && segDist(a.at, o.a, o.b) - (a.d + o.tool) / 2 < min) bad.push(pair(a.name, o.name));
    if (o.kind === 'cutout') { const dx = Math.max(o.at[0] - x, 0, x - o.at[0] - o.size[0]), dy = Math.max(o.at[1] - y, 0, y - o.at[1] - o.size[1]); if (Math.hypot(dx, dy) - a.d / 2 < min * 2) bad.push(pair(a.name, o.name)); }
  }
  return bad;
}
/** Birbirine ya da kenara fazla yaklaşan işlemler. Pilotun kendi yuvası ve aynı merkezli kademeli delikler sayılmaz. */
export function opConflicts(p: Part, min = 2): string[] {
  const bad = new Set<string>();
  for (const o of p.ops) if (o.kind === 'hole') for (const h of holeHits(o, p.size, p.ops, min)) bad.add(h);
  for (const c of p.ops) if (c.kind === 'cutout') {
    if (Math.min(c.at[0], c.at[1], p.size[0] - c.at[0] - c.size[0], p.size[1] - c.at[1] - c.size[1]) < 60) bad.add(cev('{name} kenara çok yakın', { name: cev(c.name) }));
    for (const l of p.ops) if (l.kind === 'line' && l.name !== 'Cam yuvası') { const x0 = Math.min(l.a[0], l.b[0]) - l.tool / 2 - min, x1 = Math.max(l.a[0], l.b[0]) + l.tool / 2 + min, y0 = Math.min(l.a[1], l.b[1]) - l.tool / 2 - min, y1 = Math.max(l.a[1], l.b[1]) + l.tool / 2 + min; if (x0 < c.at[0] + c.size[0] && x1 > c.at[0] && y0 < c.at[1] + c.size[1] && y1 > c.at[1]) bad.add(pair(c.name, l.name)); }
  }
  for (const x of thinSpots(p)) bad.add(x);
  return [...bad];
}
export const conflicts = (c: Pick<Cabinet, 'parts'>) => c.parts.flatMap((p) => opConflicts(p).map((x) => `${p.name}: ${x}`));
/** Hedefe en yakın, hiçbir işleme `min` mm'den fazla yaklaşmayan delik yeri. `free` ek yasak bölgeler içindir. Deliğin adı önemsizdir, yalnız çakışma var mı diye bakılır. */
export function nearestSpot(p: Panel, target: Vec2, d: number, free: (q: Vec2) => boolean = () => true, min = 6, reach = 220): Vec2 | undefined {
  const step = 8, n = Math.floor(reach / step), spots: { q: Vec2; r: number }[] = [];
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) spots.push({ q: [target[0] + i * step, target[1] + j * step], r: Math.hypot(i, j) });
  spots.sort((a, b) => a.r - b.r);
  return spots.find(({ q }) => Math.min(q[0], q[1], p.size[0] - q[0], p.size[1] - q[1]) > 25 && free(q) && !holeHits({ kind: 'hole', name: 'Duvar deliği', at: q, d, depth: 0, through: true }, p.size, p.ops, min).length)?.q;
}
