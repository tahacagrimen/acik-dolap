import { bandLength, canon, cutPart, type Cabinet, type CutPart, type HardwareItem, type Part } from '@acik-dolap/engine';
import { DEFAULT_SHEET, nest, type NestItem, type NestResult, type SheetSize } from '@acik-dolap/nesting';
import { OVERHANG, cabinetOf, labels, material, plinthRuns, problems, worktops, type Problem } from './place.ts';
import { finish } from './palette.ts';
import { LEG, type Item, type Project } from './room.ts';

export interface Piece { /** etikette ve montaj kılavuzunda yazan numara: D3-2 */ id: string; label: string; cabinet: string; part: Part; shape: string }
/** Birebir aynı kesilen parçalar tek şekildir */
export interface Shape { code: string; part: Part; cut: CutPart; pieces: Piece[]; stock: string }
export interface StockPlan { key: string; name: string; t: number; color: string; result: NestResult; sheet: SheetSize }
export interface CabinetPlan { item: Item; label: string; cabinet: Cabinet }
export interface Production { project: Project; cabinets: CabinetPlan[]; shapes: Shape[]; pieces: Map<string, Piece>; stocks: StockPlan[]; hardware: HardwareItem[]; bands: { name: string; t: number; m: number }[]; worktop: { m: number; D: number }[]; problems: Problem[] }

export function plinths(p: Project): Part[] {
  const h = LEG - 3, max = 2700;
  return plinthRuns(p).flatMap((r, i) => { const L = r.x1 - r.x0, n = Math.ceil(L / max); return Array.from({ length: n }, (_, k): Part => ({ key: `baza${i}_${k}`, code: `${i + 1}${n > 1 ? String.fromCharCode(97 + k) : ''}`, name: 'Baza', role: 'plinth', size: [L / n, h, p.style.t], ops: [], banding: { x0: false, x1: false, y0: false, y1: true }, grain: 'x', stock: 'front', qty: 1 })); });
}
export function produce(p: Project, sheet: SheetSize = DEFAULT_SHEET): Production {
  const mat = material(p), lab = labels(p), items = [...p.items].sort((a, b) => Number(lab.get(a.id)!.slice(1)) - Number(lab.get(b.id)!.slice(1)));
  const cabinets = items.map((item) => ({ item, label: lab.get(item.id)!, cabinet: cabinetOf(p, item.spec) })), shapes = new Map<string, Shape>(), pieces = new Map<string, Piece>(), hw = new Map<string, HardwareItem>();
  const stockOf = (q: Part) => (q.stock === 'front' ? `on-${mat.tFront}` : `govde-${mat.t}`);
  const add = (cab: string, part: Part, qty: number) => {
    const sig = JSON.stringify([part.size, part.ops.map(canon).sort(), part.banding, part.grain, part.stock]); let s = shapes.get(sig);
    if (!s) shapes.set(sig, (s = { code: '', part, cut: cutPart(part, mat), pieces: [], stock: stockOf(part) }));
    for (let k = 0; k < qty; k++) { const label = `${cab}-${part.code}`, q: Piece = { id: `${label}/${s.pieces.length + 1}`, label, cabinet: cab, part, shape: sig }; s.pieces.push(q); pieces.set(q.id, q); }
  };
  for (const c of cabinets) { for (const q of c.cabinet.parts) add(c.label, q, q.qty); for (const h of c.cabinet.hardware) { const k = h.key + h.name, e = hw.get(k); if (e) e.qty += h.qty; else hw.set(k, { ...h }); } }
  const pl = plinths(p); for (const q of pl) add('BZ', q, 1);
  if (pl.length) hw.set('klips', { key: 'klips', name: 'Baza klipsi (ayağa takılan)', qty: Math.max(2, Math.ceil(pl.reduce((a, q) => a + q.size[0], 0) / 600)), unit: 'adet' });
  const list = [...shapes.values()].sort((a, b) => a.stock.localeCompare(b.stock) || b.cut.w * b.cut.h - a.cut.w * a.cut.h); list.forEach((s, i) => { s.code = `P${i + 1}`; for (const q of s.pieces) q.shape = s.code; });
  const stocks = [...new Set(list.map((s) => s.stock))].map((key): StockPlan => {
    const front = key.startsWith('on'), f = finish(front ? p.style.front : p.style.carcass), locked = !!f.wood || p.style.grain;
    const its: NestItem[] = list.filter((s) => s.stock === key).flatMap((s) => s.pieces.map((q) => ({ id: q.id, w: s.cut.w, h: s.cut.h, rotate: locked ? s.part.grain === 'y' : ('free' as const) })));
    return { key, name: `${front ? 'Kapak levhası' : 'Gövde levhası'}, ${f.name}`, t: front ? mat.tFront : mat.t, color: f.color, sheet, result: nest(its, sheet, its.length > 120 ? 20 : 60) };
  });
  const bm = (st: Part['stock']) => (list.filter((s) => s.part.stock === st).reduce((a, s) => a + bandLength(s.part) * s.pieces.length, 0) / 1000) * 1.1;
  return {
    project: p, cabinets, shapes: list, pieces, stocks, hardware: [...hw.values()], problems: problems(p),
    bands: [{ name: `Gövde ön kenar bandı, ${finish(p.style.carcass).name}`, t: mat.bandCarcass, m: Math.ceil(bm('carcass')) }, { name: `Kapak bandı, ${finish(p.style.front).name}`, t: mat.bandFront, m: Math.ceil(bm('front')) }].filter((b) => b.m > 0),
    worktop: worktops(p).map((r) => ({ m: Math.ceil((r.x1 - r.x0) / 10) / 100, D: r.D + OVERHANG })),
  };
}
/** Şekil koduna göre parçaya ulaşma kolaylığı */
export const shapeOf = (r: Production, pieceId: string) => r.shapes.find((s) => s.code === r.pieces.get(pieceId)!.shape)!;
