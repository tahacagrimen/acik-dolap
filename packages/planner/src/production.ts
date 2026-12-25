import { cev } from '@acik-dolap/dil';
import { LIGHT, bandLength, buildTrial, canon, lightPart, lightSpots, cutPart, reliefArea, type Cabinet, type CutPart, type HardwareItem, type Part } from '@acik-dolap/engine';
import { DEFAULT_SHEET, nest, type NestItem, type NestResult, type SheetSize } from '@acik-dolap/nesting';
import { paintedColors, specOf } from './fit.ts';
import { cabinetOf, labels, lightRuns, material, plinthRuns, problems, worktops, type Problem, type Top } from './place.ts';
import { RAW, finish } from './palette.ts';
import { splashes, type Splash } from './splash.ts';
import { frontOf, type Item, type Project } from './room.ts';

export interface Piece { /** etikette ve montaj kılavuzunda yazan numara: D3-2 */ id: string; label: string; cabinet: string; part: Part; shape: string }
/** Birebir aynı kesilen parçalar tek şekildir */
export interface Shape { code: string; part: Part; cut: CutPart; pieces: Piece[]; stock: string; /** renginin kimliği */ finish: string }
export interface StockPlan { key: string; name: string; /** etikette yazan kısa ad */ short: string; /** dosya adlarının başı */ file: string; t: number; color: string; /** kapak ya da gövde renginin kimliği */ finish: string; result: NestResult; sheet: SheetSize }
export interface CabinetPlan { item: Item; label: string; cabinet: Cabinet; /** kapak rengi */ front: string }
export interface Production { project: Project; cabinets: CabinetPlan[]; shapes: Shape[]; pieces: Map<string, Piece>; stocks: StockPlan[]; hardware: HardwareItem[]; bands: { key: string; name: string; t: number; m: number }[]; worktop: Top[]; splash: Splash[]; /** ham MDF'den kesilip boyanacak kapak renkleri ve toplam yüzeyi, m² */ paint: { finish: string; area: number }[]; /** yalnız seçilen dolaplar üretiliyor */ partial: boolean; /** dik olmayan köşede buluşan baza ya da çıta var */ angled: boolean; problems: Problem[] }

export function plinths(p: Project): Part[] {
  const h = p.style.leg - 3, max = 2700;
  return plinthRuns(p).flatMap((r, i) => { const L = r.f1 - r.f0, n = Math.ceil(L / max); return Array.from({ length: n }, (_, k): Part => ({ key: `baza${i}_${k}`, code: `${i + 1}${n > 1 ? String.fromCharCode(97 + k) : ''}`, name: cev('Baza'), role: 'plinth', size: [L / n, h, p.style.t], ops: [], banding: { x0: false, x1: false, y0: false, y1: true }, grain: 'x', stock: 'front', qty: 1 })); });
}
/** Kesilecek LED çıtaları ve odadaki yerleri. Uzun sıra dolap sınırından bölünür, böylece her parçanın kendi köşebentleri olur. */
export interface LightRail { /** kapak rengi */ front: string; part: Part; wall: number; x0: number; x1: number; /** ön yüzünün duvardan uzaklığı */ y: number; /** üst kenarı */ z: number }
export function lights(p: Project): LightRail[] {
  const h = p.style.light;
  return lightRuns(p).flatMap((r, i) => {
    const cut: [number, number][] = []; let a = r.f0, b = r.f0; for (const k of r.items) { const e = k === r.items.at(-1) ? r.f1 : Math.min(r.f1, k.x + k.spec.W); if (e - a > LIGHT.maxLength && b > a) { cut.push([a, b]); a = b; } b = e; } cut.push([a, b]);
    // çıta tek parça ve tek renktir: altında en uzun durduğu rengi alır
    const main = (s: number, e: number) => { const m = new Map<string, number>(); for (const q of r.items) { const f = frontOf(p.style, q), w = Math.min(e, q.x + q.spec.W) - Math.max(s, q.x); if (w > 0) m.set(f, (m.get(f) ?? 0) + w); } return [...m].sort((a, b) => b[1] - a[1])[0]?.[0] ?? p.style.front; };
    return cut.filter(([s, e]) => e - s > 60).map(([s, e], k): LightRail => { const at = r.items.filter((q) => q.spec.light).flatMap((q) => lightSpots(q.spec, p.style).map((x) => q.x + x - s)).filter((x) => x > 25 && x < e - s - 25); return { front: main(s, e), wall: r.wall, x0: s, x1: e, y: r.D, z: r.items[0]!.z, part: { ...lightPart(Math.round((e - s) * 10) / 10, h, at, p.style), key: `cita${i}_${k}`, code: `${i + 1}${cut.length > 1 ? String.fromCharCode(97 + k) : ''}`, qty: 1 } }; });
  });
}
/** Önceki işten elde kalan levha parçası. w: levhanın boyu (ahşap desende damar yönü) */
export interface Offcut { finish: string; t: number; w: number; h: number; qty: number }
/** only: yalnız bu dolaplar üretilir (deneme kesimi, sonradan eklenen dolap). Numaralar bütün mutfaktaki gibi kalır. */
export function produce(p: Project, sheet: SheetSize = DEFAULT_SHEET, only?: string[], own: Offcut[] = []): Production {
  const lab = labels(p), order = new Map([...lab.keys()].map((id, i) => [id, i])), pick = only && new Set(only), partial = !!pick && p.items.some((i) => !pick.has(i.id));
  const paint = paintedColors(p), items = p.items.filter((i) => !partial || pick!.has(i.id)).sort((a, b) => 'DCK'.indexOf(lab.get(a.id)![0]!) - 'DCK'.indexOf(lab.get(b.id)![0]!) || order.get(a.id)! - order.get(b.id)!);
  return assemble(p, sheet, items.map((item) => ({ item, label: lab.get(item.id)!, cabinet: cabinetOf(p, specOf(p, item, paint)), front: frontOf(p.style, item) })), partial, problems(p).filter((q) => !partial || (q.item !== undefined && pick!.has(q.item))), own, paint);
}
/** Asıl kesimden önce aynı levhadan kesilecek küçük deneme köşesi */
export function produceTrial(p: Project, sheet: Pick<SheetSize, 'trim' | 'gap'> = DEFAULT_SHEET): Production {
  const cabinet = buildTrial(material(p)); return assemble(p, { ...sheet, w: 600, h: 600 }, [{ item: { id: 'deneme', wall: 0, x: 0, z: 0, spec: cabinet.spec }, label: cev('DENEME'), cabinet, front: p.style.front }], true, []);
}
function assemble(p: Project, sheet: SheetSize, cabinets: CabinetPlan[], partial: boolean, issues: Problem[], own: Offcut[] = [], paint = new Set<string>()): Production {
  const mat = material(p), items = cabinets.map((c) => c.item), shapes = new Map<string, Shape>(), pieces = new Map<string, Piece>(), hw = new Map<string, HardwareItem>();
  // genel renk kısa anahtarla durur: önceden yazılmış fiyatlar geçerli kalsın
  const main = p.style.front, tail = (front: string) => (front === main ? '' : `-${front}`), colors = new Set<string>();
  // rengi ve kalınlığı gövdeyle aynı olan kapak aynı levhadan kesilir; bandı farklı olduğu için şekli yine ayrıdır
  const stockOf = (q: Part, front: string) => (q.stock === 'front' && paint.has(front) ? `ham-${mat.tFront}` : q.stock !== 'front' || (front === p.style.carcass && Math.abs(mat.t - mat.tFront) < 0.05) ? `govde-${mat.t}` : `on-${mat.tFront}${tail(front)}`);
  const area = new Map<string, number>(), bare = { x0: false, x1: false, y0: false, y1: false };
  const add = (cab: string, part: Part, qty: number, front: string) => {
    // boyanacak parçaya bant çekilmez
    const wet = part.stock === 'front' && paint.has(front); if (wet) { const [x, y, z] = part.size, hole = part.ops.reduce((a, o) => a + (o.kind === 'cutout' ? o.size[0] * o.size[1] : 0), 0); part = { ...part, banding: bare }; area.set(front, (area.get(front) ?? 0) + (qty * (2 * (x * y - hole + (x + y) * z) + reliefArea(part.face, x, y))) / 1e6); } else if (part.stock === 'front') colors.add(front);
    const sig = JSON.stringify([part.size, part.ops.map(canon).sort(), part.banding, part.grain, part.stock, stockOf(part, front), (part.face ?? []).map(canon).sort(), wet && front]); let s = shapes.get(sig);
    if (!s) shapes.set(sig, (s = { code: '', part, cut: cutPart(part, mat), pieces: [], stock: stockOf(part, front), finish: part.stock === 'front' ? front : p.style.carcass }));
    for (let k = 0; k < qty; k++) { const label = `${cab}-${part.code}`, q: Piece = { id: `${label}/${s.pieces.length + 1}`, label, cabinet: cab, part, shape: sig }; s.pieces.push(q); pieces.set(q.id, q); }
  };
  for (const c of cabinets) { for (const q of c.cabinet.parts) add(c.label, q, q.qty, c.front); for (const h of c.cabinet.hardware) { const k = h.key + h.name, e = hw.get(k); if (e) e.qty += h.qty; else hw.set(k, { ...h }); } }
  const led = partial ? [] : lights(p), meter = led.reduce((a, q) => a + q.x1 - q.x0, 0) / 1000; for (const q of led) add('LED', q.part, 1, q.front);
  if (led.length) { hw.set('led-serit', { key: 'led-serit', name: cev('LED şerit ve alüminyum profili'), qty: Math.ceil(meter * 10) / 10, unit: 'm', note: cev('Çıtanın arkasına, dolabın altına yapıştırılır') }); hw.set('led-trafo', { key: 'led-trafo', name: cev('LED trafosu'), qty: 1, unit: 'adet', note: cev('Şeridin metre başına gücünü toplam boyla çarp, en az %20 pay bırak') }); }
  const pl = partial ? [] : plinths(p); for (const q of pl) add('BZ', q, 1, main);
  if (pl.length) hw.set('klips', { key: 'klips', name: cev('Baza klipsi (ayağa takılan)'), qty: Math.max(2, Math.ceil(pl.reduce((a, q) => a + q.size[0], 0) / 600)), unit: 'adet' });
  if (!partial) {
    const bodies = items.filter((i) => !i.spec.space), pairs = bodies.filter((a) => bodies.some((b) => b.wall === a.wall && Math.abs((b.off ?? 0) - (a.off ?? 0)) < 1 && Math.abs(b.x - a.x - a.spec.W) < 1 && (b.spec.mount === 'wall') === (a.spec.mount === 'wall'))).length, isles = items.filter((i) => i.off !== undefined && !i.spec.space).length;
    if (pairs) hw.set('vida-komsu', { key: 'vida-komsu', name: cev('Dolapları birbirine bağlama vidası 4×30, havşa baş'), qty: pairs * 4, unit: 'adet', note: cev('Birleşim vidasıyla aynı') });
    if (isles) hw.set('kosebent-zemin', { key: 'kosebent-zemin', name: cev('Zemin köşebendi, dübel ve vidasıyla'), qty: isles * 2, unit: 'adet', note: cev('Adayı zemine sabitler') });
  }
  const list = [...shapes.values()].sort((a, b) => a.stock.localeCompare(b.stock) || b.cut.w * b.cut.h - a.cut.w * a.cut.h); list.forEach((s, i) => { s.code = `P${i + 1}`; for (const q of s.pieces) q.shape = s.code; });
  let pool = own.flatMap((q) => Array.from({ length: q.qty }, () => q));
  const keys = [...new Set(list.map((s) => s.stock))], fronts = keys.filter((k) => k.startsWith('on-') || k.startsWith('ham-')).length;
  const stocks = keys.map((key): StockPlan => {
    const here = list.filter((s) => s.stock === key), front = here.some((s) => s.part.stock === 'front'), both = front && here.some((s) => s.part.stock !== 'front'), raw = key.startsWith('ham-'), f = raw ? RAW : finish(here[0]!.finish), locked = !raw && (!!f.wood || p.style.grain);
    const its: NestItem[] = here.flatMap((s) => s.pieces.map((q) => ({ id: q.id, w: s.cut.w, h: s.cut.h, rotate: locked ? s.part.grain === 'y' : ('free' as const) })));
    // elde kalan bir parça iki levha türünde sayılmaz
    const t = key.startsWith('govde-') ? mat.t : mat.tFront, mine = pool.filter((q) => q.finish === f.id && Math.abs(q.t - t) < 0.05), result = nest(its, sheet, its.length > 120 ? 20 : 60, mine), gone = new Set(result.sizes.flatMap((q) => (q.own === undefined ? [] : [q.own]))); pool = [...pool.filter((q) => !mine.includes(q)), ...mine.filter((_, i) => !gone.has(i))];
    return { key, name: raw ? cev('Ham MDF levha, boyanacak kapaklar') : `${both ? cev('Gövde ve kapak levhası') : front ? cev('Kapak levhası') : cev('Gövde levhası')}, ${f.name}`, short: cev('{a} levha', { a: both ? f.name : front ? `${cev('Kapak')}${fronts > 1 ? ` ${f.name}` : ''}` : cev('Gövde') }), file: both ? `${f.id}-${t}` : key, finish: f.id, t, color: f.color, sheet, result };
  });
  const bm = (on: (s: Shape) => boolean) => (list.filter(on).reduce((a, s) => a + bandLength(s.part) * s.pieces.length, 0) / 1000) * 1.1;
  return {
    project: p, cabinets, shapes: list, pieces, stocks, hardware: [...hw.values()], partial, problems: issues, angled: !partial && plinthRuns(p).some((r) => (r.meets.left && r.f0 !== r.x0) || (r.meets.right && r.f1 !== r.x1)),
    bands: [{ key: 'bant-govde', name: cev('Gövde ön kenar bandı, {name}', { name: finish(p.style.carcass).name }), t: mat.bandCarcass, m: Math.ceil(bm((s) => s.part.stock === 'carcass')) }, ...[...colors].map((front) => ({ key: `bant-kapak${tail(front)}`, name: cev('Kapak bandı, {name}', { name: finish(front).name }), t: mat.bandFront, m: Math.ceil(bm((s) => s.part.stock === 'front' && s.finish === front)) }))].filter((b) => b.m > 0),
    paint: [...area].map(([k, a]) => ({ finish: k, area: a })), worktop: partial ? [] : worktops(p), splash: partial ? [] : splashes(p),
  };
}
/** Şekil koduna göre parçaya ulaşma kolaylığı */
export const shapeOf = (r: Production, pieceId: string) => r.shapes.find((s) => s.code === r.pieces.get(pieceId)!.shape)!;
