import type { HoleOp, LineOp, Mat, Op } from './types.ts';

/**
 * DÜZ KANAL birleşimi. Yan panelin iç yüzünde 3 mm derin yuva, dışında 9 mm dudak vardır; panel yuvaya girer, dudağa oturur.
 * Vida, panelin iç yüzündeki iki kademeli düz kanala yatar ve yan paneldeki dik pilot deliğe girer.
 * Bütün işlemler tek yüzden, 3 eksende, düz çizgidir. Değerler research/duz-kanal içindeki modelle doğrulandı;
 * değiştirirsen oradaki denetimleri de yeniden çalıştır.
 */
export const JOINT = {
  lip: 9, groove: 3, clearance: 0.3,
  /** Yuvanın ön kenardan başladığı yer: alt tip ve üst tip bilerek farklı, panel ters takılamaz */
  stop: { bottom: 10, top: 22 }, notchExtra: 8, notchW: 3.1,
  tool: 10, headFrom: 16, headTo: 51, headDepth: 8.2,
  bodyTool: 4, bodyDepth: 11,
  pilotD: 3, pilotDepth: 11,
  screw: { d: 4, L: 30, head: 8 },
  /** Bu birleşimin geometri denetiminden geçtiği kalınlık aralığı */
  tMin: 17, tMax: 18.6,
} as const;

const J = JOINT, r = J.tool / 2;
export const derived = (t: number) => {
  const xc = t - J.groove, wh = J.headDepth - J.screw.head / 2, w0 = J.bodyDepth - J.screw.d / 2 - 0.2, ab = J.headFrom + 2.9;
  return { /** panelin alnının dayandığı düzlem, dış yüzden */ xc, wh, w0, ab, theta: Math.atan((w0 - wh) / ab), /** pilotun, panelin dudağa oturan yüzünden uzaklığı */ pilot: t - w0 - 0.8, grooveW: t + J.clearance };
};

export interface Level {
  /** Panelin dudağa oturan (dış) yüzünün yan panel yerelindeki yeri */
  y: number;
  /** bottom: dudak altta, kanallar yukarı bakar. top: aynalanmış hali */
  type: 'bottom' | 'top';
  /** Vidaların önden uzaklığı */
  rows: number[];
}
const line = (name: string, tool: number, ax: number, ay: number, bx: number, by: number, depth: number, through = false): LineOp => ({ kind: 'line', name, tool, a: [ax, ay], b: [bx, by], depth, through });
export const hole = (name: string, x: number, y: number, d: number, depth: number, through = false): HoleOp => ({ kind: 'hole', name, at: [x, y], d, depth, through });

/** Yan panel (x = önden arkaya, y = yükseklik) için yuvalar ve pilotlar */
export function sideOps(D: number, H: number, t: number, levels: Level[], rear: number[]): Op[] {
  const { grooveW: w, pilot } = derived(t), b = J.lip, o: Op[] = [], xr = D - b - r;
  for (const l of levels) {
    const s = l.type === 'bottom' ? 1 : -1, x0 = J.stop[l.type] + r, c0 = l.y + s * r, c1 = l.y + s * (w - r);
    for (const c of [c0, c1]) o.push(line('Yuva', J.tool, x0, c, xr, c, J.groove));
    o.push(line('Yuva ucu', J.tool, x0, c0, x0, c1, J.groove));
    for (const v of l.rows) o.push(hole('Pilot', v, l.y + s * pilot, J.pilotD, J.groove + J.pilotDepth));
  }
  for (const c of [xr, D - b - w + r]) o.push(line('Arka yuva', J.tool, c, -r - 1, c, H + r + 1, J.groove));
  for (const z of rear) o.push(hole('Pilot', D - b - pilot, z, J.pilotD, J.groove + J.pilotDepth));
  return o;
}
/** Öndeki dik kuşak: arkalık yuvasının öne aynalanmış, yalnız üstte açılan kısa hali. y0: kuşağın alt kenarı (yan panel yerelinde), up: açık uç yukarıda */
export const FRONT_RAIL = { h: 90, rows: [28, 62], run: 8 } as const;
export function frontRailOps(H: number, t: number, right: boolean): Op[] {
  const { grooveW: w, pilot } = derived(t), b = J.lip, end = FRONT_RAIL.h + FRONT_RAIL.run - r, a = right ? -r - 1 : H + r + 1, c = right ? end : H - end, z0 = H - FRONT_RAIL.h, o: Op[] = [];
  for (const x of [b + r, b + w - r]) o.push(line('Kuşak yuvası', J.tool, x, a, x, c, J.groove));
  o.push(line('Kuşak yuvası ucu', J.tool, b + r, c, b + w - r, c, J.groove));
  for (const v of FRONT_RAIL.rows) o.push(hole('Pilot', b + pilot, right ? H - z0 - v : z0 + v, J.pilotD, J.groove + J.pilotDepth));
  return o;
}
/** Panelin iki ucundaki vida kanalları (x = yan panelden yan panele) */
export function channelOps(U: number, rows: number[]): Op[] {
  const o: Op[] = [];
  for (const v of rows) for (const f of [(a: number) => a, (a: number) => U - a]) {
    o.push(line('Baş kanalı', J.tool, f(J.headFrom + r), v, f(J.headTo - r), v, J.headDepth));
    o.push(line('Gövde kanalı', J.bodyTool, f(-J.bodyTool), v, f(J.headFrom + 3), v, J.bodyDepth));
  }
  return o;
}
/** Yatay panelin ön köşelerindeki, yuvanın durduğu yeri boşaltan çentikler */
export function notchOps(U: number, t: number): Op[] {
  const n = (x: number, stop: number) => line('Ön köşe çentiği', J.tool, x, -r - 1, x, stop + J.notchExtra - r, t, true);
  return [n(J.notchW - r, J.stop.bottom), n(U - J.notchW + r, J.stop.top)];
}
/** Vidanın yeri. host: panelin montaj dönüşümü; vida yereli: z=0 uç, +z baş */
export function screwMat(host: Mat, U: number, v: number, t: number, right: boolean): Mat {
  const { theta, ab, wh } = derived(t), c = Math.cos(theta), s = Math.sin(theta), sx = right ? -1 : 1;
  const ax = [sx * c, 0, s], xv = [s, 0, -sx * c], tip = [(right ? U - ab : ab) - ax[0]! * J.screw.L, v, t - wh - s * J.screw.L];
  const R = [xv, [0, 1, 0], ax], h = (i: number, p: number[]) => host[i * 4]! * p[0]! + host[i * 4 + 1]! * p[1]! + host[i * 4 + 2]! * p[2]!;
  return [0, 1, 2].flatMap((i) => [h(i, R[0]!), h(i, R[1]!), h(i, R[2]!), h(i, tip) + host[i * 4 + 3]!]) as Mat;
}

/** Derinliğe göre vida sıraları: önden 45 mm, arkadan sap payı kadar içeride */
export function depthRows(D: number, t: number): number[] {
  const L = D - J.lip - t;
  if (L < 110) return [46];
  const end = L >= 165 ? Math.round(L - 53) : Math.round(L - 35);
  return L > 650 ? [45, Math.round(L / 2), end] : [45, end];
}
/** Arkalık vidaları: eşit aralık, sabit raflardan uzak */
export function rearRows(H: number, pitch: number, avoid: number[] = []): number[] {
  const n = Math.max(2, Math.ceil((H - 180) / pitch - 1e-9) + 1), min = 62;
  const rows = Array.from({ length: n }, (_, i) => 90 + ((H - 180) * i) / (n - 1));
  return rows.map((z) => { const k = avoid.find((a) => Math.abs(a - z) < min); return k === undefined ? z : k + (z >= k ? min : -min); });
}
