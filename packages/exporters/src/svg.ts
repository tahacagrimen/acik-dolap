import { cev } from '@acik-dolap/dil';
import { pocketPath, type CutPart, type Part, type Vec2 } from '@acik-dolap/engine';
import { toSheet } from '@acik-dolap/nesting';
import { shapeOf, type Production, type StockPlan } from '@acik-dolap/planner';
import { num as n } from './text.ts';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export const DEPTH_COLORS = { shallow: '#8fb2ff', channel: '#1f3fd8', drill: '#d9480f', through: '#14181f' } as const;
export const opColor = (o: CutPart['ops'][number]) => (o.kind === 'cutout' || o.through ? DEPTH_COLORS.through : o.kind === 'hole' ? DEPTH_COLORS.drill : o.depth <= 4 ? DEPTH_COLORS.shallow : DEPTH_COLORS.channel);
/** Parçanın işlemleri; y ekseni yukarı bakacak şekilde f ile çevrilir */
export function opsSvg(c: CutPart, f: (p: Vec2) => Vec2): string {
  return c.ops.map((o) => {
    const col = opColor(o);
    if (o.kind === 'line') { const [a, b] = [f(o.a), f(o.b)]; return `<line x1="${n(a[0], 2)}" y1="${n(a[1], 2)}" x2="${n(b[0], 2)}" y2="${n(b[1], 2)}" stroke="${col}" stroke-width="${o.tool}" stroke-linecap="round"/>`; }
    if (o.kind === 'hole') { const p = f(o.at); return `<circle cx="${n(p[0], 2)}" cy="${n(p[1], 2)}" r="${o.d / 2}" fill="${col}"/>`; }
    const p = f(o.at), q = f([o.at[0] + o.size[0], o.at[1] + o.size[1]]); return `<rect x="${n(Math.min(p[0], q[0]), 2)}" y="${n(Math.min(p[1], q[1]), 2)}" width="${n(Math.abs(p[0] - q[0]), 2)}" height="${n(Math.abs(p[1] - q[1]), 2)}" fill="#fff" stroke="${col}" stroke-width="2"/>`;
  }).join('');
}
export function partSvg(c: CutPart, title: string): string {
  const m = 20, id = `k${Math.round(c.w)}${Math.round(c.h)}`, f = ([x, y]: Vec2): Vec2 => [x, c.h - y];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-m} ${-m} ${n(c.w + 2 * m, 2)} ${n(c.h + 2 * m, 2)}" width="${n(c.w + 2 * m, 2)}mm" height="${n(c.h + 2 * m, 2)}mm"><title>${esc(title)}</title><clipPath id="${id}"><rect width="${n(c.w, 2)}" height="${n(c.h, 2)}"/></clipPath><rect width="${n(c.w, 2)}" height="${n(c.h, 2)}" fill="#f7f7f4" stroke="#14181f" stroke-width="1.5"/><g clip-path="url(#${id})">${opsSvg(c, f)}</g></svg>`;
}
/** Desenli kapağın dış yüzü */
export function faceSvg(p: Part, title: string): string {
  const m = 20, [w, h] = p.size, id = `d${Math.round(w)}${Math.round(h)}`, o = (p.face ?? []).map((q) => (q.kind === 'line' ? `<line x1="${n(q.a[0], 2)}" y1="${n(h - q.a[1], 2)}" x2="${n(q.b[0], 2)}" y2="${n(h - q.b[1], 2)}" stroke="${DEPTH_COLORS.shallow}" stroke-width="${q.tool}" stroke-linecap="round"/>` : (q.arch ? `<path d="M${pocketPath(q, 0, 2).map(([x, y]) => `${n(x, 2)} ${n(h - y, 2)}`).join('L')}Z" fill="${DEPTH_COLORS.shallow}"/>` : `<rect x="${n(q.at[0], 2)}" y="${n(h - q.at[1] - q.size[1], 2)}" width="${n(q.size[0], 2)}" height="${n(q.size[1], 2)}" rx="${q.r}" fill="${DEPTH_COLORS.shallow}"/>`))).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-m} ${-m} ${n(w + 2 * m, 2)} ${n(h + 2 * m, 2)}" width="${n(w + 2 * m, 2)}mm" height="${n(h + 2 * m, 2)}mm"><title>${esc(title)}</title><clipPath id="${id}"><rect width="${n(w, 2)}" height="${n(h, 2)}"/></clipPath><rect width="${n(w, 2)}" height="${n(h, 2)}" fill="#f7f7f4" stroke="#14181f" stroke-width="1.5"/><g clip-path="url(#${id})">${o}</g></svg>`;
}
export function sheetSvg(r: Production, s: StockPlan, i: number, size = ''): string {
  const { w, h } = s.result.sizes[i]!, o: string[] = s.result.left[i]!.map((q) => `<g><rect x="${n(q.x, 1)}" y="${n(h - q.y - q.h, 1)}" width="${n(q.w, 1)}" height="${n(q.h, 1)}" fill="none" stroke="#5a6270" stroke-width="3" stroke-dasharray="22 16"/><text x="${n(q.x + q.w / 2, 1)}" y="${n(h - q.y - q.h / 2 + 20, 1)}" font-size="${n(Math.min(64, q.w / 9, q.h / 3), 1)}" text-anchor="middle" font-family="sans-serif" fill="#5a6270">${esc(cev('artan {w} × {h}', { w: Math.floor(q.w), h: Math.floor(q.h) }))}</text></g>`);
  s.result.sheets[i]!.forEach((p, k) => {
    const c = shapeOf(r, p.id).cut, id = `y${s.key}${i}_${k}`, f = (q: Vec2): Vec2 => { const [x, y] = toSheet(p, q); return [x, h - y]; }, y = h - p.y - p.h, fs = Math.min(42, p.w / 4, p.h / 1.6), label = r.pieces.get(p.id)!.label;
    o.push(`<g><title>${esc(`${label} ${r.pieces.get(p.id)!.part.name} ${n(c.w, 1)}×${n(c.h, 1)}`)}</title><clipPath id="${id}"><rect x="${n(p.x, 2)}" y="${n(y, 2)}" width="${n(p.w, 2)}" height="${n(p.h, 2)}"/></clipPath><rect x="${n(p.x, 2)}" y="${n(y, 2)}" width="${n(p.w, 2)}" height="${n(p.h, 2)}" fill="#fff" stroke="#14181f" stroke-width="3"/><g clip-path="url(#${id})">${opsSvg(c, f)}</g><text x="${n(p.x + p.w / 2, 2)}" y="${n(y + p.h / 2 + fs * 0.35, 2)}" font-size="${n(fs, 1)}" text-anchor="middle" font-family="sans-serif" font-weight="600" fill="#14181f" stroke="#fff" stroke-width="${n(fs / 5, 1)}" paint-order="stroke">${esc(label)}</text></g>`);
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -6 ${w + 12} ${h + 12}"${size}><rect width="${w}" height="${h}" fill="#e4e2da" stroke="#14181f" stroke-width="4"/>${o.join('')}</svg>`;
}
