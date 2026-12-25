import { cev } from '@acik-dolap/dil';
import { FRONT_RAIL, JOINT, channelOps, depthRows, derived, frontRailOps, hole, notchOps, rearRows, screwMat, sideOps, type Level } from './joint.ts';
import { apply, frame, mul } from './mat.ts';
import type { Banding, Cabinet, FaceOp, Group, Instance, Mat, Op, Part, Role, ScrewInstance, Stock } from './types.ts';

/** Parça toplar; aynı geometriyi tek parça sayar. */
export class Builder {
  parts = new Map<string, Part>(); instances: Instance[] = []; screws: ScrewInstance[] = [];
  add(p: { name: string; role: Role; size: [number, number, number]; ops?: Op[]; band?: Partial<Banding>; grain?: 'x' | 'y'; stock?: Stock; face?: FaceOp[] }, id: string, m: Mat, group: Group, sub?: string): Instance {
    const n = (v: number) => Math.round(v * 1e4) / 1e4, size = p.size.map(n) as Part['size'], ops = p.ops ?? [];
    const banding: Banding = { x0: false, x1: false, y0: false, y1: false, ...p.band }, grain = p.grain ?? 'y', stock = p.stock ?? 'carcass';
    const sig = JSON.stringify([p.role === 'horizontal' ? p.name === cev('Ön kuşak') : p.role, size, ops.map(canon).sort(), banding, grain, stock, (p.face ?? []).map(canon).sort()]);
    let q = this.parts.get(sig);
    if (!q) this.parts.set(sig, (q = { key: `p${this.parts.size + 1}`, code: '', name: p.name, role: p.role, size, ops, banding, grain, stock, qty: 0, ...(p.face?.length ? { face: p.face } : {}) }));
    else if (!q.name.split(' / ').includes(p.name)) q.name += ` / ${p.name}`;
    q.qty++;
    const inst: Instance = { id, part: q.key, name: p.name, group, m, ...(sub ? { sub } : {}) };
    this.instances.push(inst); return inst;
  }
  list(): Part[] { return [...this.parts.values()]; }
}
/** İşlem sırasından ve çizgi yönünden bağımsız imza */
export function canon(o: Op | FaceOp): string {
  const n = (v: number) => (Math.round(v * 1e3) / 1e3 + 0).toFixed(3);
  if (o.kind === 'line') { const e = [o.a.map(n).join(), o.b.map(n).join()].sort(); return `L${n(o.tool)}|${e.join('|')}|${n(o.depth)}|${o.through}`; }
  if (o.kind === 'hole') return `H${n(o.d)}|${o.at.map(n).join()}|${n(o.depth)}|${o.through}`;
  return `${o.kind === 'pocket' ? `P${n(o.depth)}|` : 'C'}${o.at.map(n).join()}|${o.size.map(n).join()}|${n(o.r)}${o.kind === 'pocket' && o.arch ? `|${n(o.arch)}` : ''}`;
}

export interface Horizontal {
  id: string; name: string;
  /** Dinlenme konumunda alt yüzün yüksekliği */
  z: number;
  /** Vida kanallarının baktığı yön */
  face: 'up' | 'down';
  /** Önden arkaya kapladığı aralık; verilmezse tam derinlik */
  from?: number; depth?: number; rows?: number[]; notch?: boolean; ops?: Op[]; role?: Role; name2?: string;
}
export interface CarcassInput {
  W: number; D: number; H: number; t: number;
  horizontals: Horizontal[];
  rearPitch: number;
  /** Üst panel yerine önde dik kuşak */
  frontRail?: boolean;
  backOps?: Op[];
  /** Yan panel iç yüzüne ek işlemler: dolap koordinatında y (önden) ve z */
  sideExtra?: { side: 'L' | 'R' | 'both'; y: number; z: number; d: number; depth: number; through?: boolean; name: string }[];
  roles?: { side: Role; back: Role }; names?: { side: string; back: string };
  group?: Group; sub?: string; frame?: Mat; bandSideFront?: boolean; prefix?: string;
}
/** Yatay panel derinliği */
export const panelDepth = (D: number, t: number) => D - JOINT.lip - t - 0.3;
export const panelWidth = (W: number, t: number) => W - 2 * derived(t).xc;

/** İki yan + yatay paneller + arkalık. Çekmece kutusu da bunun yatırılmış halidir. */
export function carcass(b: Builder, c: CarcassInput) {
  const { W, D, H, t } = c, d = derived(t), U = panelWidth(W, t), L = panelDepth(D, t), lip = JOINT.lip, F: Mat = c.frame ?? [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
  const id = (s: string) => (c.prefix ?? '') + s, g = c.group ?? 'carcass';
  const rear = rearRows(H, c.rearPitch, c.horizontals.filter((h) => h.z > 60 && h.z < H - 80).map((h) => h.z + t / 2));
  const levels = (right: boolean): Level[] => {
    const m = new Map<string, Level>();
    for (const h of c.horizontals) {
      const up = h.face === 'up', zl = up ? h.z : h.z + t, type = up !== right ? 'bottom' : 'top', y = right ? H - zl : zl, k = `${type}${y.toFixed(3)}`;
      const rows = (h.rows ?? depthRows(D, t)).map((v) => v + (h.from ?? 0)), e = m.get(k);
      if (e) e.rows.push(...rows); else m.set(k, { type, y, rows });
    }
    return [...m.values()].sort((p, q) => p.y - q.y);
  };
  for (const right of [false, true]) {
    const z = (v: number) => (right ? H - v : v), S = right ? 'R' : 'L';
    const extra = (c.sideExtra ?? []).filter((e) => e.side === 'both' || e.side === S).map((e) => hole(e.name, e.y, z(e.z), e.d, e.through ? t : e.depth, e.through));
    const m: Mat = right ? frame([0, 1, 0], [0, 0, -1], [-1, 0, 0], [W, 0, H]) : frame([0, 1, 0], [0, 0, 1], [1, 0, 0], [0, 0, 0]);
    b.add({ name: c.names?.side ?? cev('Yan panel'), role: c.roles?.side ?? 'side', size: [D, H, t], ops: [...sideOps(D, H, t, levels(right), rear.map(z)), ...(c.frontRail ? frontRailOps(H, t, right) : []), ...extra], band: { x0: c.bandSideFront ?? true }, grain: c.sub ? 'x' : 'y' }, id(`yan_${S}`), mul(F, m), g, c.sub);
  }
  const hosts: { id: string; m: Mat; rows: number[] }[] = [];
  for (const h of c.horizontals) {
    const rows = h.rows ?? depthRows(D, t), y0 = 0.1 + (h.from ?? 0), depth = h.depth ?? L, ops = [...(h.notch === false ? [] : notchOps(U, t)), ...channelOps(U, rows), ...(h.ops ?? [])];
    const m = h.face === 'up' ? frame([1, 0, 0], [0, 1, 0], [0, 0, 1], [d.xc, y0, h.z]) : frame([-1, 0, 0], [0, 1, 0], [0, 0, -1], [W - d.xc, y0, h.z + t]);
    b.add({ name: h.name, role: h.role ?? 'horizontal', size: [U, depth, t], ops, band: { y0: true }, grain: 'x' }, id(h.id), mul(F, m), g, c.sub); hosts.push({ id: h.id, m, rows });
  }
  if (c.frontRail) {
    const m = frame([-1, 0, 0], [0, 0, 1], [0, 1, 0], [W - d.xc, lip, H - FRONT_RAIL.h]), rows = [...FRONT_RAIL.rows];
    b.add({ name: cev('Ön kuşak'), role: 'horizontal', size: [U, FRONT_RAIL.h, t], ops: channelOps(U, rows), band: { y0: true }, grain: 'x' }, id('kusak_on'), mul(F, m), g, c.sub); hosts.push({ id: 'kusak_on', m, rows });
  }
  const mb = frame([1, 0, 0], [0, 0, 1], [0, -1, 0], [d.xc, D - lip, 0]);
  b.add({ name: c.names?.back ?? cev('Arkalık'), role: c.roles?.back ?? 'back', size: [U, H, t], ops: [...channelOps(U, rear), ...(c.backOps ?? [])], grain: c.sub ? 'x' : 'y' }, id('arka'), mul(F, mb), g, c.sub);
  hosts.push({ id: 'arka', m: mb, rows: rear });
  for (const h of hosts) h.rows.forEach((v, i) => {
    for (const right of [false, true]) {
      const m = screwMat(h.m, U, v, t, right), S = apply(m, [0, 0, 0])[0] < W / 2 ? 'L' : 'R';
      b.screws.push({ id: id(`vida_${h.id}_${i}${S}`), m: mul(F, m), host: id(h.id), side: id(`yan_${S}`), ...(c.sub ? { sub: c.sub } : {}) });
    }
  });
  return { U, L, rear };
}
export type CarcassResult = ReturnType<typeof carcass>;
export type { Cabinet };
