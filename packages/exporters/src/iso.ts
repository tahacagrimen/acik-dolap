import { aabb, apply, bodyOf, mul, type Cabinet, type Instance, type Mat, type Part, type Vec2, type Vec3 } from '@acik-dolap/engine';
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
  return { ...aabb(m, p.size), marks, ...x };
}
const ORANGE = '#e8590c';
/** Yan yatmış montaj: sol yan yerde, iç yüzü yukarıda */
const LAY: Mat = [0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0];
const shift = (b: IsoBox, d: Vec3): IsoBox => ({ ...b, min: b.min.map((v, i) => v + d[i]!) as Vec3, max: b.max.map((v, i) => v + d[i]!) as Vec3, marks: (b.marks ?? []).map((m) => ({ ...m, pts: m.pts.map((p) => p.map((v, i) => v + d[i]!) as Vec3) })) });

export interface Step { title: string; text: string; drawing: Drawing }
export interface GuideOptions { label: string }
export function assembly(c: Cabinet, sub?: string): Step[] {
  const parts = new Map(c.parts.map((p) => [p.key, p])), code = (i: Instance) => parts.get(i.part)!.code, inst = c.instances.filter((i) => i.sub === sub && (i.group === 'carcass' || i.group === 'drawer')), pre = sub ? `${sub}_` : '';
  const F: Mat = sub ? undoDrawer(inst.find((i) => i.id === `${pre}yan_L`)!.m) : ([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0] as Mat), G = mul(LAY, F), H = sub ? inst.find((i) => i.id === `${pre}yan_L`)! : undefined, tall = H ? parts.get(H.part)!.size[1] : c.spec.H, wide = Math.max(...inst.map((i) => aabb(G, [0, 0, 0]) && aabb(mul(G, i.m), parts.get(i.part)!.size).max[2]));
  const screws = c.screws.filter((s) => s.sub === sub), box = (i: Instance, x: Partial<IsoBox> = {}, screwed?: 'L' | 'R') => {
    const b = partBox(parts.get(i.part)!, mul(G, i.m), { label: code(i), ...x });
    if (screwed) for (const s of screws.filter((q) => q.host === i.id && q.side === `${pre}yan_${screwed}`)) { const m = mul(G, s.m), a = apply(m, [0, 0, 0]), h = apply(m, [0, 0, 30]), hw = 5; const ax = i.id === `${pre}arka` || i.id === 'kusak_on' ? 0 : 1, off: Vec3 = ax ? [0, hw, 0] : [hw, 0, 0]; b.marks!.push({ pts: [[a[0] - off[0], a[1] - off[1], a[2]], [a[0] + off[0], a[1] + off[1], a[2]], [h[0] + off[0], h[1] + off[1], h[2] + (h[2] - a[2]) * 0.6], [h[0] - off[0], h[1] - off[1], h[2] + (h[2] - a[2]) * 0.6]] as Vec3[], fill: ORANGE }); }
    return b;
  };
  const L = inst.find((i) => i.id === `${pre}yan_L`)!, Rr = inst.find((i) => i.id === `${pre}yan_R`)!, back = inst.find((i) => i.id === `${pre}arka`)!, hs = inst.filter((i) => i !== L && i !== Rr && i !== back), count = (hosts: Instance[], s: 'L' | 'R') => screws.filter((q) => q.side === `${pre}yan_${s}` && hosts.some((h) => h.id === q.host)).length;
  const nearer = (i: Instance) => aabb(mul(G, i.m), parts.get(i.part)!.size).min[0] > -tall * 0.5, names = hs.map((h) => `${code(h)}`).filter((v, i, a) => a.indexOf(v) === i).join(', '), all = [back, ...hs];
  return [
    { title: 'Yan paneli yere koy', text: `Parça ${code(L)}. Yuvalı yüz yukarı baksın. Yuvanın kısa kaldığı kenar öndür, sana doğru dursun.`, drawing: iso([box(L, { tone: 'new' })]) },
    { title: sub ? 'Çekmece tabanını dik' : 'Arkalığı dik', text: `Parça ${code(back)} yuvaya girsin, kanalları içeri baksın. Alttaki ${count([back], 'L')} kanala vida yatır ve sık.`, drawing: iso([box(L), box(back, { tone: 'new' }, 'L')]) },
    { title: hs.some((h) => h.id === 'kusak_on') ? 'Alt paneli ve ön kuşağı dik' : hs.length > 2 ? 'Diğer panelleri dik' : sub ? 'Ön ve arka parçayı dik' : 'Alt ve üst paneli dik', text: `Parça ${names}. Kanallar içeride, çentikli kenar önde olsun.${hs.some((h) => h.id === 'kusak_on') ? ' Dar kuşak üst öne gelir.' : ''} Alttaki ${count(hs, 'L')} vidayı sık.`, drawing: iso([box(L), box(back), ...hs.map((h) => box(h, { tone: 'new', ghost: nearer(h) }, 'L'))]) },
    { title: 'İkinci yanı üstten kapat', text: `Parça ${code(Rr)}. Yuvalı yüz aşağı baksın. Bütün panellerin yuvaya girdiğinden emin ol.`, drawing: iso([box(L), ...all.map((h) => box(h, nearer(h) ? { ghost: true } : {})), shift(box(Rr, { tone: 'new' }), [0, 0, Math.min(220, wide * 0.35)])]) },
    { title: 'Kalan vidaları sık', text: `Ön açıklıktan uzan. Üstte ${count(all, 'R')} vida kaldı. Hepsinde vida olduğunu say: toplam ${screws.length}.`, drawing: iso([box(L), ...all.map((h) => box(h, { tone: 'normal', ghost: nearer(h) }, 'R')), box(Rr, { ghost: true })]) },
  ];
}
/** Çekmece kutusunu gövdeyle aynı montaj duruşuna getirir: sol yanın kendi yerelinden dolap eksenine */
function undoDrawer(m: Mat): Mat {
  // m: kutu yerelinden dünyaya, yan_L = F ∘ frame(ex→y, ey→z, ez→x)
  const local: Mat = [0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0], inv = (a: Mat): Mat => { const r = [a[0], a[4], a[8], a[1], a[5], a[9], a[2], a[6], a[10]], t = [a[3], a[7], a[11]]; return [0, 1, 2].flatMap((i) => [r[i * 3]!, r[i * 3 + 1]!, r[i * 3 + 2]!, -(r[i * 3]! * t[0]! + r[i * 3 + 1]! * t[1]! + r[i * 3 + 2]! * t[2]!)]) as Mat; };
  return mul(local, inv(m));
}
export function finishSteps(c: Cabinet): Step[] {
  const parts = new Map(c.parts.map((p) => [p.key, p])), { left, W, D } = bodyOf(c.spec, c.mat), H = c.spec.H, leg = c.mat.leg, wall = c.spec.mount === 'wall', o: Step[] = [];
  const pb = (i: Instance, x: Partial<IsoBox> = {}, d: Vec3 = [0, 0, 0]) => shift(partBox(parts.get(i.part)!, i.m, { ...(i.group === 'front' || i.group === 'cover' ? { tone: 'front' as const } : {}), ...x }), d), of = (g: Instance['group']) => c.instances.filter((i) => i.group === g), code = (i: Instance) => parts.get(i.part)!.code, codes = (v: Instance[]) => [...new Set(v.map(code))].join(', ');
  const body = of('carcass'), shelf = of('shelf'), front = of('front'), draw = of('drawer'), cover = of('cover'), open = body.map((i) => pb(i, i.id === 'yan_R' ? { ghost: true } : {}));
  const legs = wall ? [] : (W > 800 ? [60, W / 2, W - 60] : [60, W - 60]).flatMap((x) => [70, D - 70].map((y): IsoBox => ({ min: [left + x - 20, y - 20, -leg], max: [left + x + 20, y + 20, 9], tone: 'metal' })));
  const done = cover.map((i) => pb(i, i.id === 'gorunen_R' ? { ghost: true } : {})), out: Record<string, Vec3> = { gorunen_L: [-W * 0.35, 0, 0], gorunen_R: [W * 0.35, 0, 0], gorunen_arka: [0, D * 0.5, 0] };
  const covers = (): Step => ({ title: cover.length > 1 ? 'Görünen panelleri tak' : 'Görünen paneli tak', text: `Parça ${codes(cover)}. Paneli dolabın dışına daya, gövdedeki deliklerden geçen vidaları içeriden sık. Dışarıdan vida görünmez.${wall ? '' : ' Panel yere 3 mm kala biter.'}`, drawing: iso([...legs, ...open, ...cover.map((i) => pb(i, { tone: 'new', label: code(i) }, out[i.id]))]) });
  if (wall) { if (cover.length) o.push(covers()); o.push({ title: 'İki kişiyle duvara as', text: 'Arkalıktaki dört deliği duvara işaretle. Önce elektrik ve su hattını kontrol et. Duvara uygun dübel ve geniş pullu Ø6 vida kullan.', drawing: iso([{ min: [-150, c.spec.D, -150], max: [c.spec.W + 150, c.spec.D + 40, H + 150] }, ...open, ...done]) }); }
  else { o.push({ title: 'Ayakları tak, ayağa kaldır', text: `${W > 800 ? 'Altı' : 'Dört'} ayağı alt panele vidala; vida 15 mm’yi geçmesin. Ayakları çevirerek dolabı teraziye al.${c.spec.mount === 'tall' ? ' Dolabı arkalıktaki iki delikten duvara mutlaka sabitle, yoksa devrilebilir.' : ''}`, drawing: iso([...legs, ...open]) }); if (cover.length) o.push(covers()); }
  if (draw.length) o.push({ title: 'Rayları ve çekmeceleri tak', text: `${c.mat.fit.slideHoles.length ? 'Rayın dış parçasını yan paneldeki deliklere, iç parçasını kutuya vidala' : 'Rayın yerini kendi rayına göre işaretle, sonra dış parçayı yan panele, iç parçayı kutuya vidala'} ve kutuyu sür. 16 mm’den uzun vida kullanma, dış yüzü patlatır.`, drawing: iso([...legs, ...open, ...done, ...draw.map((i) => pb(i, { tone: 'new' }, [0, -D * 0.55, 0]))]) });
  if (shelf.length) o.push({ title: 'Rafları yerleştir', text: `Parça ${codes(shelf)}. Her rafa dört pim tak, bantlı kenar öne gelsin.`, drawing: iso([...legs, ...open, ...done, ...shelf.map((i) => pb(i, { tone: 'new', label: code(i) }))]) });
  if (front.length) o.push({ title: draw.length && !front.some((i) => parts.get(i.part)!.role === 'door') ? 'Çekmece önlerini tak' : 'Kapakları tak', text: `Parça ${codes(front)}. ${draw.length ? 'Çekmece önünü kutunun içinden vidala. ' : ''}${front.some((i) => i.name.startsWith('Cihaz')) ? 'Cihaz kapaklarını buzdolabının kendi montaj şemasına göre bağla. ' : ''}${front.some((i) => i.name === 'Kapak') ? 'Menteşeleri yuvalarına oturt, tabanlarını yan paneldeki deliklere vidala. ' : ''}${front.some((i) => parts.get(i.part)!.role === 'fixed-front') ? 'Açılmayan paneli köşebentle içeriden gövdeye bağla. ' : ''}Aralar 3 mm olacak şekilde ayarla.`, drawing: iso([...legs, ...body.map((i) => pb(i)), ...cover.map((i) => pb(i)), ...front.map((i) => pb(i, { tone: 'new', label: code(i) }, [0, -D * 0.45, 0]))]) });
  return o;
}
export function exploded(c: Cabinet): Drawing {
  const parts = new Map(c.parts.map((p) => [p.key, p])), { W, D, H } = c.spec, m = 0.42;
  return iso(c.instances.filter((i) => i.group !== 'drawer').map((i) => {
    const b = partBox(parts.get(i.part)!, i.m, { label: parts.get(i.part)!.code, ...(i.group === 'front' || i.group === 'cover' ? { tone: 'front' as const } : {}) }), mid = b.min.map((v, k) => (v + b.max[k]!) / 2) as Vec3;
    const d: Vec3 = i.id === 'yan_L' ? [-W * m, 0, 0] : i.id === 'yan_R' ? [W * m, 0, 0] : i.id === 'gorunen_L' ? [-W * m * 1.9, 0, 0] : i.id === 'gorunen_R' ? [W * m * 1.9, 0, 0] : i.id === 'arka' ? [0, D * m, 0] : i.id === 'gorunen_arka' ? [0, D * m * 1.9, 0] : i.id === 'kusak_on' ? [0, -D * 0.22, H * 0.12] : i.group === 'front' ? [0, -D * 0.75, 0] : [0, 0, (mid[2] - H / 2) * m]; return shift(b, d);
  }));
}
export const drawingSvg = (d: Drawing, pad = 20, fs = 34) => { const [x0, y0, x1, y1] = d.box; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${num(x0 - pad, 1)} ${num(y0 - pad, 1)} ${num(x1 - x0 + 2 * pad, 1)} ${num(y1 - y0 + 2 * pad, 1)}">${d.shapes.map((s) => `<path d="${s.d}" fill="${s.fill ?? 'none'}"${s.stroke ? ` stroke="${s.stroke}" stroke-width="${s.w}" stroke-linejoin="round"` : ''}${s.opacity ? ` fill-opacity="${s.opacity}"` : ''}/>`).join('')}${d.labels.map((l) => `<g><circle cx="${num(l.at[0], 1)}" cy="${num(l.at[1], 1)}" r="${fs * 0.75}" fill="#14181f"/><text x="${num(l.at[0], 1)}" y="${num(l.at[1] + fs * 0.35, 1)}" font-size="${fs}" font-family="sans-serif" font-weight="700" fill="#fff" text-anchor="middle">${l.text}</text></g>`).join('')}</svg>`; };

/** Aynı kurulan çekmece kutularını bir araya getirir */
export function drawerGroups(c: Cabinet): { id: string; names: string[] }[] {
  const o = new Map<string, { id: string; names: string[] }>();
  for (const s of c.subs) { const k = c.instances.filter((i) => i.sub === s.id && i.group === 'drawer').map((i) => i.part).sort().join(), e = o.get(k); if (e) e.names.push(s.name); else o.set(k, { id: s.id, names: [s.name] }); }
  return [...o.values()];
}
