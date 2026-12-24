import { aabb, apply, bodyOf, bodySteps, guideSteps, layPose, legBoxes, mul, pocketPath, type Cabinet, type GuideStep, type Instance, type Mat, type Part, type Vec2, type Vec3 } from '@acik-dolap/engine';
import { num } from './text.ts';

/** Vektörel izometrik çizim. Paneller eksene paralel kutu olduğundan çizim sırası kesin bulunur, gizli çizgi hesabı gerekmez. */
export interface Shape2 { d: string; fill?: string; stroke?: string; w?: number; opacity?: number }
export interface Drawing { shapes: Shape2[]; labels: { at: Vec2; text: string }[]; box: [number, number, number, number] }
export interface IsoBox { min: Vec3; max: Vec3; tone?: 'normal' | 'new' | 'front' | 'metal'; ghost?: boolean; label?: string; marks?: { pts: Vec3[]; fill: string; stroke?: string }[] }
const V = (() => { const v = [0.72, -0.95, 0.68], l = Math.hypot(...v); return v.map((c) => c / l) as Vec3; })(), RL = Math.hypot(V[0], V[1]);
const R: Vec3 = [-V[1] / RL, V[0] / RL, 0], U: Vec3 = [V[1] * R[2] - V[2] * R[1], V[2] * R[0] - V[0] * R[2], V[0] * R[1] - V[1] * R[0]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const project = (p: Vec3): Vec2 => [dot(p, R), -dot(p, U)];
const TONES = { normal: ['#f4f3ee', '#dddbd2', '#c6c4ba'], new: ['#c9d5ff', '#a9baf7', '#8ea3ea'], front: ['#e9e4d6', '#d8d1be', '#c5bda8'], metal: ['#9aa0a6', '#868c93', '#71777e'] } as const;

export function iso(boxes: IsoBox[]): Drawing {
  const n = boxes.length, e = 4, after: number[][] = boxes.map(() => []), deg = new Array<number>(n).fill(0), far = (a: IsoBox, b: IsoBox) => a.max[0] <= b.min[0] + e || a.min[1] >= b.max[1] - e || a.max[2] <= b.min[2] + e;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const a = far(boxes[i]!, boxes[j]!), b = far(boxes[j]!, boxes[i]!); if (a && !b) { after[i]!.push(j); deg[j]!++; } else if (b && !a) { after[j]!.push(i); deg[i]!++; } }
  const depth = boxes.map((b) => dot([0, 1, 2].map((k) => (b.min[k]! + b.max[k]!) / 2) as Vec3, V)), left = new Set(boxes.keys()), order: number[] = [];
  while (left.size) { const c = [...left], z = c.filter((i) => deg[i] === 0), i = (z.length ? z : c).sort((a, b) => depth[a]! - depth[b]!)[0]!; left.delete(i); order.push(i); for (const j of after[i]!) deg[j]!--; }
  const o: Drawing = { shapes: [], labels: [], box: [Infinity, Infinity, -Infinity, -Infinity] };
  const path = (pts: Vec3[]) => 'M' + pts.map((p) => { const q = project(p); o.box = [Math.min(o.box[0], q[0]), Math.min(o.box[1], q[1]), Math.max(o.box[2], q[0]), Math.max(o.box[3], q[1])]; return `${num(q[0], 1)} ${num(q[1], 1)}`; }).join('L') + 'Z';
  for (const i of order) {
    const b = boxes[i]!, [x0, y0, z0] = b.min, [x1, y1, z1] = b.max, t = TONES[b.tone ?? 'normal'];
    const faces: [Vec3[], string][] = [[[[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], t[0]], [[[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], t[1]], [[[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], t[2]]];
    for (const [p, fill] of faces) o.shapes.push({ d: path(p), stroke: '#2a2f37', w: b.ghost ? 1.6 : 2.4, ...(b.ghost ? { fill, opacity: 0.22 } : { fill }) });
    for (const m of b.marks ?? []) o.shapes.push({ d: path(m.pts), fill: m.fill, ...(m.stroke ? { stroke: m.stroke, w: 2 } : {}) });
    if (b.label) o.labels.push({ at: project([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]), text: b.label });
  }
  return o;
}
/** İşlenen yüz bakana dönükse üstündeki kanal ve delikleri de çizer */
export function partBox(p: Part, m: Mat, x: Partial<IsoBox> = {}): IsoBox {
  const nrm: Vec3 = [m[2], m[6], m[10]], marks: NonNullable<IsoBox['marks']> = [], [w, h, t] = p.size, clip = (v: number, a: number) => Math.max(0, Math.min(a, v));
  if (dot(nrm, V) > 0.05) for (const o of p.ops) {
    const r = o.kind === 'line' ? o.tool / 2 : o.kind === 'hole' ? o.d / 2 : 0, q = o.kind === 'line' ? [Math.min(o.a[0], o.b[0]) - r, Math.min(o.a[1], o.b[1]) - r, Math.max(o.a[0], o.b[0]) + r, Math.max(o.a[1], o.b[1]) + r] : o.kind === 'hole' ? [o.at[0] - r, o.at[1] - r, o.at[0] + r, o.at[1] + r] : [o.at[0], o.at[1], o.at[0] + o.size[0], o.at[1] + o.size[1]];
    const [x0, y0, x1, y1] = [clip(q[0]!, w), clip(q[1]!, h), clip(q[2]!, w), clip(q[3]!, h)]; if (x1 - x0 < 0.5 || y1 - y0 < 0.5) continue;
    marks.push({ pts: ([[x0, y0, t], [x1, y0, t], [x1, y1, t], [x0, y1, t]] as Vec3[]).map((v) => apply(m, v)), fill: o.kind === 'cutout' ? '#ffffff' : o.kind === 'line' && o.depth <= 4 ? '#b3b0a4' : '#5b6068', ...(o.kind === 'cutout' ? { stroke: '#2a2f37' } : {}) });
  }
  // kapağa dışarıdan bakılırken cam ve desen
  if (dot(nrm, V) < -0.05) {
    const face = (x0: number, y0: number, x1: number, y1: number, fill: string, stroke = '#2a2f37') => marks.push({ pts: ([[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]] as Vec3[]).map((v) => apply(m, v)), fill, stroke });
    for (const o of p.ops) if (o.kind === 'cutout' && p.role === 'door') face(o.at[0], o.at[1], o.at[0] + o.size[0], o.at[1] + o.size[1], '#d3e6f2');
    for (const o of p.face ?? []) { if (o.kind === 'pocket') marks.push({ pts: pocketPath(o, 0, 20).map(([x, y]) => apply(m, [w - x, y, 0])), fill: o.depth > 3 ? '#d3cbb6' : '#e0dac8', stroke: '#2a2f37' }); else { const r = o.tool / 2, a = [clip(w - Math.max(o.a[0], o.b[0]) - r, w), clip(Math.min(o.a[1], o.b[1]) - r, h), clip(w - Math.min(o.a[0], o.b[0]) + r, w), clip(Math.max(o.a[1], o.b[1]) + r, h)] as const; face(...a, '#a89f86', '#a89f86'); } }
  }
  return { ...aabb(m, p.size), marks, ...x };
}
const ORANGE = '#e8590c';
const shift = (b: IsoBox, d: Vec3): IsoBox => ({ ...b, min: b.min.map((v, i) => v + d[i]!) as Vec3, max: b.max.map((v, i) => v + d[i]!) as Vec3, marks: (b.marks ?? []).map((m) => ({ ...m, pts: m.pts.map((p) => p.map((v, i) => v + d[i]!) as Vec3) })) });

export interface Step { section: string; title: string; text: string; drawing: Drawing }
/** Bir adımın çizimi. Sıra ve metin motordan gelir (engine/guide.ts); ekrandaki 3D anlatım da aynı adımları kullanır. */
function draw(c: Cabinet, s: GuideStep): Drawing {
  const parts = new Map(c.parts.map((p) => [p.key, p])), inst = new Map(c.instances.map((i) => [i.id, i])), code = (i: Instance) => parts.get(i.part)!.code, of = (v: string[]) => v.map((id) => inst.get(id)!);
  if (s.pose === 'yatik') {
    const G = layPose(c, s.sub), pre = s.sub ? `${s.sub}_` : '', side = s.kind === 'vida' ? 'R' : 'L', screwed = s.kind === 'vida' || s.kind === 'arka' || s.kind === 'panel', now = new Set(s.screws);
    const box = (i: Instance, x: Partial<IsoBox> = {}, tighten = false) => {
      const b = partBox(parts.get(i.part)!, mul(G, i.m), { label: code(i), ...x });
      if (tighten) for (const q of c.screws.filter((q) => now.has(q.id) && q.host === i.id && q.side === `${pre}yan_${side}`)) { const m = mul(G, q.m), a = apply(m, [0, 0, 0]), h = apply(m, [0, 0, 30]), hw = 5, off: Vec3 = i.id === `${pre}arka` || i.id === 'kusak_on' ? [hw, 0, 0] : [0, hw, 0]; b.marks!.push({ pts: [[a[0] - off[0], a[1] - off[1], a[2]], [a[0] + off[0], a[1] + off[1], a[2]], [h[0] + off[0], h[1] + off[1], h[2] + (h[2] - a[2]) * 0.6], [h[0] - off[0], h[1] - off[1], h[2] + (h[2] - a[2]) * 0.6]] as Vec3[], fill: ORANGE }); }
      return b;
    };
    const ghost = (i: Instance) => (s.kind === 'panel' ? nearIds.has(i.id) : s.ghost.includes(i.id)), nearIds = new Set(s.kind === 'panel' ? bodySteps(c, s.sub)[3]!.ghost : []);
    const old = of(s.have).map((i) => (s.kind === 'vida' ? (i.id === `${pre}yan_L` ? box(i) : i.id === `${pre}yan_R` ? box(i, { ghost: true }) : box(i, { tone: 'normal', ghost: ghost(i) }, true)) : box(i, ghost(i) ? { ghost: true } : {}))), add = of(s.add).map((i) => { const b = box(i, { tone: 'new', ...(s.kind === 'panel' ? { ghost: ghost(i) } : {}) }, screwed); return s.kind === 'kapat' ? shift(b, [0, 0, Math.hypot(...s.from[i.id]!)]) : b; });
    return iso([...old, ...add]);
  }
  const H = c.spec.H, D = bodyOf(c.spec, c.mat).D, legs = legBoxes(c).map((b): IsoBox => ({ ...b, tone: 'metal' })), pb = (i: Instance, x: Partial<IsoBox> = {}, d: Vec3 = [0, 0, 0]) => shift(partBox(parts.get(i.part)!, i.m, { ...(i.group === 'front' || i.group === 'cover' ? { tone: 'front' as const } : {}), ...x }), d);
  // yeni takılan çekmece ve raf dolabın içinde açık çizilir; önceki adımların çekmece ve rafları çizimi kalabalıklaştırmasın
  const old = of(s.have).filter((i) => i.group === 'carcass' || i.group === 'cover').map((i) => pb(i, s.ghost.includes(i.id) ? { ghost: true } : {})), add = of(s.add);
  if (s.kind === 'duvar') return iso([{ min: [-150, c.spec.D, -150], max: [c.spec.W + 150, c.spec.D + 40, H + 150] }, ...old]);
  if (s.kind === 'cekmece') return iso([...legs, ...old, ...add.map((i) => pb(i, { tone: 'new' }, [0, -D * 0.55, 0]))]);
  return iso([...legs, ...old, ...add.map((i) => pb(i, { tone: 'new', label: code(i) }, s.kind === 'raf' ? [0, 0, 0] : s.from[i.id]))]);
}
export const guideDrawings = (c: Cabinet): Step[] => guideSteps(c).map((s) => ({ section: s.section, title: s.title, text: s.text, drawing: draw(c, s) }));
export function exploded(c: Cabinet): Drawing {
  const parts = new Map(c.parts.map((p) => [p.key, p])), { W, D, H } = c.spec, m = 0.42;
  return iso(c.instances.filter((i) => i.group !== 'drawer').map((i) => {
    const b = partBox(parts.get(i.part)!, i.m, { label: parts.get(i.part)!.code, ...(i.group === 'front' || i.group === 'cover' ? { tone: 'front' as const } : {}) }), mid = b.min.map((v, k) => (v + b.max[k]!) / 2) as Vec3;
    const d: Vec3 = i.id === 'yan_L' ? [-W * m, 0, 0] : i.id === 'yan_R' ? [W * m, 0, 0] : i.id === 'gorunen_L' ? [-W * m * 1.9, 0, 0] : i.id === 'gorunen_R' ? [W * m * 1.9, 0, 0] : i.id === 'arka' ? [0, D * m, 0] : i.id === 'gorunen_arka' ? [0, D * m * 1.9, 0] : i.id === 'kusak_on' ? [0, -D * 0.22, H * 0.12] : i.group === 'front' ? [0, -D * 0.75, 0] : [0, 0, (mid[2] - H / 2) * m]; return shift(b, d);
  }));
}
export const drawingSvg = (d: Drawing, pad = 20, fs = 34) => { const [x0, y0, x1, y1] = d.box; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${num(x0 - pad, 1)} ${num(y0 - pad, 1)} ${num(x1 - x0 + 2 * pad, 1)} ${num(y1 - y0 + 2 * pad, 1)}">${d.shapes.map((s) => `<path d="${s.d}" fill="${s.fill ?? 'none'}"${s.stroke ? ` stroke="${s.stroke}" stroke-width="${s.w}" stroke-linejoin="round"` : ''}${s.opacity ? ` fill-opacity="${s.opacity}"` : ''}/>`).join('')}${d.labels.map((l) => `<g><circle cx="${num(l.at[0], 1)}" cy="${num(l.at[1], 1)}" r="${fs * 0.75}" fill="#14181f"/><text x="${num(l.at[0], 1)}" y="${num(l.at[1] + fs * 0.35, 1)}" font-size="${fs}" font-family="sans-serif" font-weight="700" fill="#fff" text-anchor="middle">${l.text}</text></g>`).join('')}</svg>`; };
