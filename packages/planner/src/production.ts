import { bandLength, buildTrial, canon, cutPart, type Cabinet, type CutPart, type HardwareItem, type Part } from '@acik-dolap/engine';
import { DEFAULT_SHEET, nest, type NestItem, type NestResult, type SheetSize } from '@acik-dolap/nesting';
import { cabinetOf, labels, material, plinthRuns, problems, worktops, type Problem, type Top } from './place.ts';
import { finish } from './palette.ts';
import type { Item, Project } from './room.ts';

export interface Piece { /** etikette ve montaj kılavuzunda yazan numara: D3-2 */ id: string; label: string; cabinet: string; part: Part; shape: string }
/** Birebir aynı kesilen parçalar tek şekildir */
export interface Shape { code: string; part: Part; cut: CutPart; pieces: Piece[]; stock: string }
export interface StockPlan { key: string; name: string; t: number; color: string; result: NestResult; sheet: SheetSize }
export interface CabinetPlan { item: Item; label: string; cabinet: Cabinet }
export interface Production { project: Project; cabinets: CabinetPlan[]; shapes: Shape[]; pieces: Map<string, Piece>; stocks: StockPlan[]; hardware: HardwareItem[]; bands: { name: string; t: number; m: number }[]; worktop: Top[]; /** yalnız seçilen dolaplar üretiliyor */ partial: boolean; problems: Problem[] }

export function plinths(p: Project): Part[] {
  const h = p.style.leg - 3, max = 2700;
  return plinthRuns(p).flatMap((r, i) => { const L = r.x1 - r.x0, n = Math.ceil(L / max); return Array.from({ length: n }, (_, k): Part => ({ key: `baza${i}_${k}`, code: `${i + 1}${n > 1 ? String.fromCharCode(97 + k) : ''}`, name: 'Baza', role: 'plinth', size: [L / n, h, p.style.t], ops: [], banding: { x0: false, x1: false, y0: false, y1: true }, grain: 'x', stock: 'front', qty: 1 })); });
}
/** only: yalnız bu dolaplar üretilir (deneme kesimi, sonradan eklenen dolap). Numaralar bütün mutfaktaki gibi kalır. */
export function produce(p: Project, sheet: SheetSize = DEFAULT_SHEET, only?: string[]): Production {
  const lab = labels(p), order = new Map([...lab.keys()].map((id, i) => [id, i])), pick = only && new Set(only), partial = !!pick && p.items.some((i) => !pick.has(i.id));
  const items = p.items.filter((i) => !partial || pick!.has(i.id)).sort((a, b) => 'DCK'.indexOf(lab.get(a.id)![0]!) - 'DCK'.indexOf(lab.get(b.id)![0]!) || order.get(a.id)! - order.get(b.id)!);
  return assemble(p, sheet, items.map((item) => ({ item, label: lab.get(item.id)!, cabinet: cabinetOf(p, item.spec) })), partial, problems(p).filter((q) => !partial || (q.item !== undefined && pick!.has(q.item))));
}
/** Asıl kesimden önce aynı levhadan kesilecek küçük deneme köşesi */
export function produceTrial(p: Project, sheet: Pick<SheetSize, 'trim' | 'gap'> = DEFAULT_SHEET): Production {
  const cabinet = buildTrial(material(p)); return assemble(p, { ...sheet, w: 600, h: 600 }, [{ item: { id: 'deneme', wall: 0, x: 0, z: 0, spec: cabinet.spec }, label: 'DENEME', cabinet }], true, []);
}
function assemble(p: Project, sheet: SheetSize, cabinets: CabinetPlan[], partial: boolean, issues: Problem[]): Production {
  const mat = material(p), items = cabinets.map((c) => c.item), shapes = new Map<string, Shape>(), pieces = new Map<string, Piece>(), hw = new Map<string, HardwareItem>();
  const stockOf = (q: Part) => (q.stock === 'front' ? `on-${mat.tFront}` : `govde-${mat.t}`);
  const add = (cab: string, part: Part, qty: number) => {
    const sig = JSON.stringify([part.size, part.ops.map(canon).sort(), part.banding, part.grain, part.stock]); let s = shapes.get(sig);
    if (!s) shapes.set(sig, (s = { code: '', part, cut: cutPart(part, mat), pieces: [], stock: stockOf(part) }));
    for (let k = 0; k < qty; k++) { const label = `${cab}-${part.code}`, q: Piece = { id: `${label}/${s.pieces.length + 1}`, label, cabinet: cab, part, shape: sig }; s.pieces.push(q); pieces.set(q.id, q); }
  };
  for (const c of cabinets) { for (const q of c.cabinet.parts) add(c.label, q, q.qty); for (const h of c.cabinet.hardware) { const k = h.key + h.name, e = hw.get(k); if (e) e.qty += h.qty; else hw.set(k, { ...h }); } }
  const pl = partial ? [] : plinths(p); for (const q of pl) add('BZ', q, 1);
  if (pl.length) hw.set('klips', { key: 'klips', name: 'Baza klipsi (ayağa takılan)', qty: Math.max(2, Math.ceil(pl.reduce((a, q) => a + q.size[0], 0) / 600)), unit: 'adet' });
  if (!partial) {
    const bodies = items.filter((i) => !i.spec.space), pairs = bodies.filter((a) => bodies.some((b) => b.wall === a.wall && (b.off ?? 0) === (a.off ?? 0) && Math.abs(b.x - a.x - a.spec.W) < 1 && (b.spec.mount === 'wall') === (a.spec.mount === 'wall'))).length, isles = items.filter((i) => i.off !== undefined && !i.spec.space).length;
    if (pairs) hw.set('vida-komsu', { key: 'vida-komsu', name: 'Dolapları birbirine bağlama vidası 4×30, havşa baş', qty: pairs * 4, unit: 'adet', note: 'Birleşim vidasıyla aynı' });
    if (isles) hw.set('kosebent-zemin', { key: 'kosebent-zemin', name: 'Zemin köşebendi, dübel ve vidasıyla', qty: isles * 2, unit: 'adet', note: 'Adayı zemine sabitler' });
  }
  const list = [...shapes.values()].sort((a, b) => a.stock.localeCompare(b.stock) || b.cut.w * b.cut.h - a.cut.w * a.cut.h); list.forEach((s, i) => { s.code = `P${i + 1}`; for (const q of s.pieces) q.shape = s.code; });
  const stocks = [...new Set(list.map((s) => s.stock))].map((key): StockPlan => {
    const front = key.startsWith('on'), f = finish(front ? p.style.front : p.style.carcass), locked = !!f.wood || p.style.grain;
    const its: NestItem[] = list.filter((s) => s.stock === key).flatMap((s) => s.pieces.map((q) => ({ id: q.id, w: s.cut.w, h: s.cut.h, rotate: locked ? s.part.grain === 'y' : ('free' as const) })));
    return { key, name: `${front ? 'Kapak levhası' : 'Gövde levhası'}, ${f.name}`, t: front ? mat.tFront : mat.t, color: f.color, sheet, result: nest(its, sheet, its.length > 120 ? 20 : 60) };
  });
  const bm = (st: Part['stock']) => (list.filter((s) => s.part.stock === st).reduce((a, s) => a + bandLength(s.part) * s.pieces.length, 0) / 1000) * 1.1;
  return {
    project: p, cabinets, shapes: list, pieces, stocks, hardware: [...hw.values()], partial, problems: issues,
    bands: [{ name: `Gövde ön kenar bandı, ${finish(p.style.carcass).name}`, t: mat.bandCarcass, m: Math.ceil(bm('carcass')) }, { name: `Kapak bandı, ${finish(p.style.front).name}`, t: mat.bandFront, m: Math.ceil(bm('front')) }].filter((b) => b.m > 0),
    worktop: partial ? [] : worktops(p),
  };
}
/** Şekil koduna göre parçaya ulaşma kolaylığı */
export const shapeOf = (r: Production, pieceId: string) => r.shapes.find((s) => s.code === r.pieces.get(pieceId)!.shape)!;
