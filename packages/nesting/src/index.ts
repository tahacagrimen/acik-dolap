/** Plaka yerleşimi. Levha damarı X (uzun kenar) boyunca akar. */
export interface SheetSize { w: number; h: number; /** kenardan pay */ trim: number; /** parçalar arası */ gap: number }
export interface NestItem { id: string; w: number; h: number; /** 'free': iki yönde konabilir; true/false: 90° dönük konmak zorunda / dönmeden konmalı */ rotate: 'free' | boolean }
export interface Placement { id: string; x: number; y: number; w: number; h: number; rot: boolean }
/** Levhanın ölçüsü. own: elde kalan parça listesindeki sırası; yoksa yeni levha */
export interface UsedSheet { w: number; h: number; own?: number }
export interface NestResult { sheets: Placement[][]; /** her levhanın ölçüsü, sheets ile aynı sırada */ sizes: UsedSheet[]; /** her levhadan artan, yeniden kullanılabilecek dikdörtgenler */ left: Rect[][]; unplaced: string[]; /** parça alanı / kullanılan levha alanı */ yield: number }
export const DEFAULT_SHEET: SheetSize = { w: 2800, h: 2100, trim: 12, gap: 15 };

export interface Rect { x: number; y: number; w: number; h: number }
const E = 1e-6;
type Score = (f: Rect, w: number, h: number) => [number, number];
const SCORES: Score[] = [
  (f, w, h) => [Math.min(f.w - w, f.h - h), Math.max(f.w - w, f.h - h)],
  (f, _w, h) => [f.y + h, f.x],
  (f, w, h) => [f.w * f.h - w * h, Math.min(f.w - w, f.h - h)],
  (f, w) => [f.x + w, f.y],
];
type Fill = (f: Rect, w: number, h: number) => number;
/** Levha doldururken sıradaki parçayı seçme ölçütleri: büyük olan ve boşluğa sıkı oturan öne geçer */
const FILLS: Fill[] = [(f, w, h) => Math.min(f.w - w, f.h - h) * 300 - w * h, (f, w, h) => Math.min(f.w - w, f.h - h) - Math.sqrt(w * h) * 0.5, (f, w, h) => Math.min(f.w - w, f.h - h) * 0.6 - Math.max(w, h), (f, w, h) => -((w * h) / (f.w * f.h)) * 1000 - Math.sqrt(w * h) * 0.6];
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
/** Kesimden sonra işe yarayacak en küçük artan parça */
const KEEP = { side: 150, area: 100_000 };
function leftovers(b: Bin, s: SheetSize): Rect[] {
  const o: Rect[] = [], area = (r: Rect) => Math.max(0, r.w - s.gap) * Math.max(0, r.h - s.gap);
  for (let k = 0; k < 6; k++) { const r = [...b.free].sort((p, q) => area(q) - area(p)).find((q) => Math.min(q.w, q.h) - s.gap >= KEEP.side && area(q) >= KEEP.area); if (!r) break; o.push({ x: r.x + s.trim, y: r.y + s.trim, w: r.w - s.gap, h: r.h - s.gap }); b.put('', r, false); }
  return o;
}
type Sized = NestItem;
const ORDERS: ((a: Sized, b: Sized) => number)[] = [(a, b) => b.w * b.h - a.w * a.h, (a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h), (a, b) => Math.min(b.w, b.h) - Math.min(a.w, a.h), (a, b) => b.h - a.h, (a, b) => b.w - a.w];

/** Aynı girdi her zaman aynı yerleşimi verir (sabit tohum). `tries`: karıştırılmış sıralarla ek deneme sayısı. `own`: yeni levhadan önce doldurulacak, elde kalan parçalar. */
export function nest(items: NestItem[], s: SheetSize = DEFAULT_SHEET, tries = 60, own: { w: number; h: number }[] = []): NestResult {
  // boşluk her parçaya sağdan ve üstten eklenir, levha da bir boşluk kadar büyütülür
  const inner = (q: { w: number; h: number }) => ({ W: q.w - 2 * s.trim + s.gap, H: q.h - 2 * s.trim + s.gap }), { W, H } = inner(s), grown = items.map((i) => ({ ...i, w: i.w + s.gap, h: i.h + s.gap }));
  const into = (i: Sized, q: { W: number; H: number }) => (i.rotate !== true && i.w <= q.W + E && i.h <= q.H + E) || (i.rotate !== false && i.h <= q.W + E && i.w <= q.H + E);
  // küçük parçadan başla: büyükler sonraki işlere kalsın
  const mine = own.map((q, k) => ({ ...inner(q), k })).filter((q) => q.W > s.gap && q.H > s.gap).sort((a, b) => a.W * a.H - b.W * b.H);
  const ok = grown.filter((i) => into(i, { W, H }) || mine.some((q) => into(i, q))), never = grown.filter((i) => !ok.includes(i)).map((i) => i.id);
  type Open = { b: Bin; own?: number };
  let best: { bins: Open[]; lost: string[]; cost: number } | undefined, seed = 7;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const run = (order: Sized[], sc: Score) => {
    const bins: Open[] = mine.map((q) => ({ b: new Bin(q.W, q.H), own: q.k })), lost: string[] = [];
    for (const it of order) {
      let t: { b: Bin; r: Rect; rot: boolean } | undefined;
      for (const { b } of bins) { const q = b.best(it, sc); if (q) { t = { b, r: q.r, rot: q.rot }; break; } }
      if (!t) { const b = new Bin(W, H), q = b.best(it, sc); if (!q) { lost.push(it.id); continue; } bins.push({ b }); t = { b, r: q.r, rot: q.rot }; }
      t.b.put(it.id, t.r, t.rot);
    }
    keep(bins, lost);
  };
  // önce yeni levha sayısı, sonra son levhada en az yer: artan parça tek ve büyük kalsın
  const keep = (bins: Open[], lost: string[]) => {
    const used = bins.filter((q) => q.b.placed.length), fresh = used.filter((q) => q.own === undefined), last = fresh.at(-1)?.b, ext = last ? Math.min(Math.max(...last.placed.map((p) => p.x + p.w)) / W, Math.max(...last.placed.map((p) => p.y + p.h)) / H) : 0, cost = lost.length * 1000 + fresh.length + ext * 0.99;
    if (!best || cost < best.cost - 1e-9) best = { bins: used, lost, cost };
  };
  for (const o of ORDERS) for (const sc of SCORES) run([...ok].sort(o), sc);
  for (let i = 0; i < tries && ok.length > 2; i++) { const base = [...ok].sort(ORDERS[i % 3]!), key = new Map(base.map((x, j) => [x, j + (rnd() - 0.5) * base.length * 0.35])); run(base.sort((a, b) => key.get(a)! - key.get(b)!), SCORES[i % SCORES.length]!); }
  // Levhaları sırayla doldurur: her adımda kalan ölçülerin içinden levhaya en iyi oturanı seçer. Parçayı sırayla koymaktan yavaştır; bu yüzden çok tur yalnız levha azalabilecekse atılır.
  const kinds = [...ok.reduce((m, i) => { const k = `${i.w}/${i.h}/${i.rotate}`, q = m.get(k); if (q) q.ids.push(i.id); else m.set(k, { it: i, ids: [i.id] }); return m; }, new Map<string, { it: Sized; ids: string[] }>()).values()].sort((a, b) => b.it.w * b.it.h - a.it.w * a.it.h);
  const pack = (W1: number, H1: number, used: readonly number[], rule: Fill, bias: readonly number[]) => {
    const b = new Bin(W1, H1), n = [...used]; let area = 0;
    for (;;) {
      let t: { i: number; r: Rect; rot: boolean; k: number } | undefined;
      kinds.forEach(({ it, ids }, i) => { if (n[i]! >= ids.length) return; for (const rot of it.rotate === 'free' ? [false, true] : [it.rotate]) { const w = rot ? it.h : it.w, h = rot ? it.w : it.h; for (const f of b.free) { if (w > f.w + E || h > f.h + E) continue; const k = rule(f, w, h) * bias[i]! + (f.w - w + f.h - h) * 1e-4 + f.x * 1e-5; if (!t || k < t.k) t = { i, r: { x: f.x, y: f.y, w, h }, rot, k }; } } });
      if (!t) return { b, n, area }; b.put(kinds[t.i]!.ids[n[t.i]!++]!, t.r, t.rot); area += t.r.w * t.r.h;
    }
  };
  const total = ok.reduce((a, i) => a + i.w * i.h, 0), least = Math.ceil((total - mine.reduce((a, q) => a + q.W * q.H, 0)) / (W * H) - E), fresh = () => (best ? best.lost.length * 1000 + best.bins.filter((q) => q.own === undefined).length : 0);
  for (let round = 0; round < (fresh() > least ? 12 : 1) && ok.length > 2 && !best?.lost.length; round++) {
    let n = kinds.map(() => 0); const bins: Open[] = [], open = () => n.some((v, i) => v < kinds[i]!.ids.length), next = (W1: number, H1: number) => { const all = FILLS.map((f) => pack(W1, H1, n, f, kinds.map(() => (round ? 1 + (rnd() - 0.5) * 0.3 : 1)))); return all.reduce((a, q) => (q.area > a.area + E ? q : a)); };
    for (const q of mine) if (open()) { const t = next(q.W, q.H); if (t.area) { bins.push({ b: t.b, own: q.k }); n = t.n; } }
    for (let left = fresh(); open() && left > 0; left--) { const t = next(W, H); if (!t.area) break; bins.push({ b: t.b }); n = t.n; } if (!open()) keep(bins, []);
  }
  const bins = best?.bins ?? [], lost = best?.lost ?? [], sheets = bins.map(({ b }) => b.placed.map((p) => ({ id: p.id, x: p.x + s.trim, y: p.y + s.trim, w: p.w - s.gap, h: p.h - s.gap, rot: p.rot }))), sizes = bins.map((q): UsedSheet => (q.own === undefined ? { w: s.w, h: s.h } : { w: own[q.own]!.w, h: own[q.own]!.h, own: q.own }));
  const area = ok.reduce((a, i) => a + (lost.includes(i.id) ? 0 : (i.w - s.gap) * (i.h - s.gap)), 0), left = bins.map(({ b }) => leftovers(b, s));
  return { sheets, sizes, left, unplaced: [...never, ...lost], yield: sheets.length ? area / sizes.reduce((a, q) => a + q.w * q.h, 0) : 0 };
}
/** Parça yerelindeki noktayı levhaya taşır. rot: saat yönünün tersine 90° */
export const toSheet = (p: Placement, [x, y]: readonly [number, number]): [number, number] => (p.rot ? [p.x + p.w - y, p.y + x] : [p.x + x, p.y + y]);
