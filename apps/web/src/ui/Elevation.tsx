import { aabb, pocketPath, type Cabinet } from '@acik-dolap/engine';
import { useMemo } from 'react';
/** Dolabın ön görünüşü. Kapaktaki kesik çizgiler, mimari çizimdeki gibi menteşe tarafında birleşir. */
export function Elevation({ cabinet: c, scale, className }: { cabinet: Cabinet; scale: number; className?: string }) {
  const s = useMemo(() => {
    const { W, H } = c.spec, parts = new Map(c.parts.map((p) => [p.key, p])), out: string[] = [], y = (z: number) => H - z, L = (d: string, k = '') => out.push(`<path d="${d}" ${k}/>`), fronts = c.instances.filter((i) => i.group === 'front');
    for (const i of c.instances.filter((q) => q.group === 'shelf' || (q.group === 'carcass' && q.id.startsWith('sabit')))) { const b = aabb(i.m, parts.get(i.part)!.size); L(`M${b.min[0]} ${y(b.min[2])}H${b.max[0]}V${y(b.max[2])}H${b.min[0]}Z`, 'class="ic"'); }
    for (const i of c.instances.filter((q) => q.group === 'cover' && q.id !== 'gorunen_arka')) { const b = aabb(i.m, parts.get(i.part)!.size); L(`M${b.min[0]} ${y(Math.max(0, b.min[2]))}H${b.max[0]}V${y(b.max[2])}H${b.min[0]}Z`, 'class="on"'); }
    const R = (x0: number, z0: number, w: number, h: number, k: string) => L(`M${x0} ${y(z0)}h${w}v${-h}h${-w}Z`, `class="${k}"`), O = (cx: number, cz: number, r: number, k: string) => L(`M${cx - r} ${y(cz)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`, `class="${k}"`);
    for (const g of c.ghosts) {
      const [x, , z0] = g.at, [w, , h0] = g.size, z = Math.max(0, z0), h = Math.min(H, z0 + h0) - z;
      if (g.kind === 'oven' || g.kind === 'range') { R(x, z, w, h, 'cihaz'); R(x + 60, z + 70, w - 120, h - 210, 'cam'); if (g.kind === 'range') for (const k of [0.2, 0.4, 0.6, 0.8]) O(x + w * k, z + h - 70, 16, 'cam'); }
      else if (g.kind === 'washer') { R(x, z, w, h, 'cihaz'); O(x + w / 2, z + h * 0.45, w * 0.3, 'cam'); }
      else if (g.kind === 'dishwasher' && !c.spec.panel) { R(x, z, w, h, 'cihaz'); R(x + 60, z + h - 100, w - 120, 24, 'cam'); }
      else if (g.kind === 'hood' || (g.kind === 'fridge' && c.spec.space)) { R(x, z, w, h, 'cihaz'); if (g.kind === 'fridge') L(`M${x} ${y(z + h * 0.36)}h${w}`, 'class="ic"'); }
    }
    for (const i of fronts) {
      const p = parts.get(i.part)!, b = aabb(i.m, p.size), [x0, x1, y0, y1] = [b.min[0], b.max[0], y(b.max[2]), y(b.min[2])]; L(`M${x0} ${y0}H${x1}V${y1}H${x0}Z`, 'class="on"');
      for (const o of p.ops) if (o.kind === 'cutout') L(`M${x1 - o.at[0] - o.size[0]} ${y1 - o.at[1] - o.size[1]}h${o.size[0]}v${o.size[1]}h${-o.size[0]}Z`, 'class="cam"');
      for (const o of p.face ?? []) if (o.kind === 'pocket') L(`M${pocketPath(o, 0, 20).map(([a, b]) => `${x0 + a} ${y1 - b}`).join('L')}Z`, 'class="ic"'); else L(`M${x0 + o.a[0]} ${Math.min(y1, y1 - o.a[1])}L${x0 + o.b[0]} ${Math.max(y0, y1 - o.b[1])}`, 'class="ic"');
      const cup = p.ops.find((o) => o.name === 'Menteşe tası'); if (cup?.kind === 'hole' && Math.min(cup.at[0], p.size[0] - cup.at[0]) > 23) L(`M${x0} ${y1}L${(x0 + x1) / 2} ${y0}L${x1} ${y1}`, 'class="aci"'); else if (cup?.kind === 'hole') { const left = cup.at[0] > p.size[0] / 2, hx = left ? x0 : x1, ox = left ? x1 : x0; L(`M${ox} ${y0}L${hx} ${(y0 + y1) / 2}L${ox} ${y1}`, 'class="aci"'); }
      const h = p.ops.filter((o) => o.name === 'Kulp deliği').flatMap((o) => (o.kind === 'hole' ? [[x1 - o.at[0], y1 - o.at[1]] as const] : [])); if (h.length) L(`M${h[0]!.join(' ')}L${h.at(-1)!.map((v, q) => v + (h.length === 1 && !q ? 1 : 0)).join(' ')}`, 'class="kulp"');
    }
    return `${c.spec.space ? '' : `<path d="M0 0H${W}V${H}H0Z" class="govde"/>`}${out.join('')}`;
  }, [c]);
  const { W, H } = c.spec;
  return <svg className={`onden ${className ?? ''}`} viewBox={`-8 -8 ${W + 16} ${H + 16}`} width={(W + 16) * scale} height={(H + 16) * scale} aria-hidden="true" dangerouslySetInnerHTML={{ __html: s }} />;
}
