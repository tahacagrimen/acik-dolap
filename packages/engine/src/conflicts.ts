import type { Cabinet, Op, Part, Vec2 } from './types.ts';
const segDist = ([x, y]: Vec2, a: Vec2, b: Vec2) => { const dx = b[0] - a[0], dy = b[1] - a[1], q = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a[0] - q * dx, y - a[1] - q * dy); };
/** Birbirine ya da kenara fazla yaklaşan işlemler. Pilotun kendi yuvası ve aynı merkezli kademeli delikler sayılmaz. */
export function opConflicts(p: Part, min = 2): string[] {
  const bad = new Set<string>(), holes = p.ops.filter((o): o is Extract<Op, { kind: 'hole' }> => o.kind === 'hole');
  holes.forEach((a, i) => {
    const [x, y] = a.at, e = Math.min(x, y, p.size[0] - x, p.size[1] - y) - a.d / 2;
    if (e < min) bad.add(`${a.name} kenara çok yakın`);
    for (const b of holes.slice(i + 1)) { const d = Math.hypot(x - b.at[0], y - b.at[1]); if (d > 0.01 && d - (a.d + b.d) / 2 < min) bad.add([a.name, b.name].sort().join(' ile ')); }
    for (const l of p.ops) {
      if (l.kind === 'line' && a.name !== 'Pilot' && segDist(a.at, l.a, l.b) - (a.d + l.tool) / 2 < min) bad.add(`${a.name} ile ${l.name}`);
      if (l.kind === 'cutout') { const dx = Math.max(l.at[0] - x, 0, x - l.at[0] - l.size[0]), dy = Math.max(l.at[1] - y, 0, y - l.at[1] - l.size[1]); if (Math.hypot(dx, dy) - a.d / 2 < min * 2) bad.add(`${a.name} ile ${l.name}`); }
    }
  });
  for (const c of p.ops) if (c.kind === 'cutout') {
    if (Math.min(c.at[0], c.at[1], p.size[0] - c.at[0] - c.size[0], p.size[1] - c.at[1] - c.size[1]) < 60) bad.add(`${c.name} kenara çok yakın`);
    for (const l of p.ops) if (l.kind === 'line') { const x0 = Math.min(l.a[0], l.b[0]) - l.tool / 2 - min, x1 = Math.max(l.a[0], l.b[0]) + l.tool / 2 + min, y0 = Math.min(l.a[1], l.b[1]) - l.tool / 2 - min, y1 = Math.max(l.a[1], l.b[1]) + l.tool / 2 + min; if (x0 < c.at[0] + c.size[0] && x1 > c.at[0] && y0 < c.at[1] + c.size[1] && y1 > c.at[1]) bad.add(`${c.name} ile ${l.name}`); }
  }
  return [...bad];
}
export const conflicts = (c: Pick<Cabinet, 'parts'>) => c.parts.flatMap((p) => opConflicts(p).map((x) => `${p.name}: ${x}`));
