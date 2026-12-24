/** Plaka yerleşimi. Levha damarı X (uzun kenar) boyunca akar. */
export interface SheetSize { w: number; h: number; /** kenardan pay */ trim: number; /** parçalar arası */ gap: number }
export interface NestItem { id: string; w: number; h: number; /** 'free': iki yönde konabilir; true/false: 90° dönük konmak zorunda / dönmeden konmalı */ rotate: 'free' | boolean }
export interface Placement { id: string; x: number; y: number; w: number; h: number; rot: boolean }
export interface NestResult { sheets: Placement[][]; unplaced: string[]; /** parça alanı / kullanılan levha alanı */ yield: number }
export const DEFAULT_SHEET: SheetSize = { w: 2800, h: 2100, trim: 12, gap: 15 };

interface Rect { x: number; y: number; w: number; h: number }
const E = 1e-6;
type Score = (f: Rect, w: number, h: number) => [number, number];
const SCORES: Score[] = [
  (f, w, h) => [Math.min(f.w - w, f.h - h), Math.max(f.w - w, f.h - h)],
  (f, _w, h) => [f.y + h, f.x],
  (f, w, h) => [f.w * f.h - w * h, Math.min(f.w - w, f.h - h)],
  (f, w) => [f.x + w, f.y],
];
/** MaxRects: boş dikdörtgen listesini tutan tek levha */
class Bin {
  free: Rect[]; placed: Placement[] = [];
  constructor(readonly W: number, readonly H: number) { this.free = [{ x: 0, y: 0, w: W, h: H }]; }
  best(it: Sized, s: Score) {
    let b: { r: Rect; rot: boolean; k: [number, number] } | undefined;
    for (const rot of it.rotate === 'free' ? [false, true] : [it.rotate]) { const w = rot ? it.h : it.w, h = rot ? it.w : it.h; for (const f of this.free) if (w <= f.w + E && h <= f.h + E) { const k = s(f, w, h); if (!b || k[0] < b.k[0] - E || (Math.abs(k[0] - b.k[0]) <= E && k[1] < b.k[1])) b = { r: { x: f.x, y: f.y, w, h }, rot, k }; } }
    return b;
  }
  put(id: string, u: Rect, rot: boolean) {
    const out: Rect[] = [];
    for (const f of this.free) {
      if (u.x >= f.x + f.w - E || u.x + u.w <= f.x + E || u.y >= f.y + f.h - E || u.y + u.h <= f.y + E) { out.push(f); continue; }
      if (u.x > f.x + E) out.push({ ...f, w: u.x - f.x });
      if (u.x + u.w < f.x + f.w - E) out.push({ ...f, x: u.x + u.w, w: f.x + f.w - u.x - u.w });
      if (u.y > f.y + E) out.push({ ...f, h: u.y - f.y });
      if (u.y + u.h < f.y + f.h - E) out.push({ ...f, y: u.y + u.h, h: f.y + f.h - u.y - u.h });
    }
    const inside = (a: Rect, b: Rect) => a.x >= b.x - E && a.y >= b.y - E && a.x + a.w <= b.x + b.w + E && a.y + a.h <= b.y + b.h + E;
    this.free = out.filter((a, i) => !out.some((b, j) => i !== j && inside(a, b) && (!inside(b, a) || j < i)));
    this.placed.push({ id, ...u, rot });
  }
}
type Sized = NestItem;
const ORDERS: ((a: Sized, b: Sized) => number)[] = [(a, b) => b.w * b.h - a.w * a.h, (a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h), (a, b) => Math.min(b.w, b.h) - Math.min(a.w, a.h), (a, b) => b.h - a.h, (a, b) => b.w - a.w];

/** Aynı girdi her zaman aynı yerleşimi verir (sabit tohum). `tries`: karıştırılmış sıralarla ek deneme sayısı. */
export function nest(items: NestItem[], s: SheetSize = DEFAULT_SHEET, tries = 60): NestResult {
  // boşluk her parçaya sağdan ve üstten eklenir, levha da bir boşluk kadar büyütülür
  const W = s.w - 2 * s.trim + s.gap, H = s.h - 2 * s.trim + s.gap, grown = items.map((i) => ({ ...i, w: i.w + s.gap, h: i.h + s.gap }));
  const fits = (i: Sized) => (i.rotate !== true && i.w <= W + E && i.h <= H + E) || (i.rotate !== false && i.h <= W + E && i.w <= H + E);
  const ok = grown.filter(fits), unplaced = grown.filter((i) => !fits(i)).map((i) => i.id);
  let best: { bins: Bin[]; cost: number } | undefined, seed = 7;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const run = (order: Sized[], sc: Score) => {
    const bins: Bin[] = [];
    for (const it of order) {
      let t: { b: Bin; r: Rect; rot: boolean } | undefined;
      for (const b of bins) { const q = b.best(it, sc); if (q) { t = { b, r: q.r, rot: q.rot }; break; } }
      if (!t) { const b = new Bin(W, H), q = b.best(it, sc)!; bins.push(b); t = { b, r: q.r, rot: q.rot }; }
      t.b.put(it.id, t.r, t.rot);
    }
    // önce levha sayısı, sonra son levhada en az yer: artan parça tek ve büyük kalsın
    const last = bins.at(-1), ext = last ? Math.min(Math.max(...last.placed.map((p) => p.x + p.w)) / W, Math.max(...last.placed.map((p) => p.y + p.h)) / H) : 0, cost = bins.length + ext * 0.99;
    if (!best || cost < best.cost - 1e-9) best = { bins, cost };
  };
  for (const o of ORDERS) for (const sc of SCORES) run([...ok].sort(o), sc);
  for (let i = 0; i < tries && ok.length > 2; i++) { const base = [...ok].sort(ORDERS[i % 3]!), key = new Map(base.map((x, j) => [x, j + (rnd() - 0.5) * base.length * 0.35])); run(base.sort((a, b) => key.get(a)! - key.get(b)!), SCORES[i % SCORES.length]!); }
  const sheets = (best?.bins ?? []).map((b) => b.placed.map((p) => ({ id: p.id, x: p.x + s.trim, y: p.y + s.trim, w: p.w - s.gap, h: p.h - s.gap, rot: p.rot }))), area = ok.reduce((a, i) => a + (i.w - s.gap) * (i.h - s.gap), 0);
  return { sheets, unplaced, yield: sheets.length ? area / (sheets.length * s.w * s.h) : 0 };
}
/** Parça yerelindeki noktayı levhaya taşır. rot: saat yönünün tersine 90° */
export const toSheet = (p: Placement, [x, y]: readonly [number, number]): [number, number] => (p.rot ? [p.x + p.w - y, p.y + x] : [p.x + x, p.y + y]);
