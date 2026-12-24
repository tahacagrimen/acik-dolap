import type { Ray, Vec3, Wall } from '@acik-dolap/planner';
/** O an açık olan görünüm (plan ya da 3D). Sürükleme, ölçü kutuları ve araç çubuğu yalnız bunu bilir. */
export interface View {
  flat: boolean;
  el: HTMLElement | SVGElement;
  ray: (cx: number, cy: number) => Ray | undefined;
  /** odadaki noktanın görünümün sol üst köşesine göre piksel yeri; arkada kalırsa undefined */
  project: (v: Vec3) => [number, number] | undefined;
  /** yapışma uzaklığı, mm */
  reach: () => number;
  /** sürükleme sırasında görünümün kendi hareketini durdurur */
  lock: (on: boolean) => void;
  zoom: (k: number) => void;
  fit: () => void;
  look?: (w: Wall) => void;
}
export const view: { now?: View | undefined; layer?: HTMLElement | undefined; photo?: (() => Promise<Blob | null>) | undefined } = {};
/** Panellerin örtmediği alan: çizim bu alanın ortasına yerleşir */
export function insets(): { l: number; r: number; t: number; b: number } {
  const o = { l: 0, r: 0, t: 0, b: 0 }, W = innerWidth, H = innerHeight;
  for (const e of document.querySelectorAll<HTMLElement>('[data-kenar]')) { const q = e.getBoundingClientRect(); if (!q.width || !q.height) continue; const k = q.width > W * 0.7 && e.dataset.kenar !== 't' ? 'b' : e.dataset.kenar; // telefonda yan paneller alttan açılır
    if (k === 'l') o.l = Math.max(o.l, q.right); else if (k === 'r') o.r = Math.max(o.r, W - q.left); else if (k === 't') o.t = Math.max(o.t, q.bottom); else o.b = Math.max(o.b, H - q.top); }
  return o;
}
/** Sahnenin üstündeki HTML parçalarını odadaki yerlerine taşır. data-at: x y z, data-kay: piksel kaydırma, data-tut: ekranda kalsın */
export function follow() {
  const v = view.now, l = view.layer; if (!v || !l) return; const W = l.clientWidth, H = l.clientHeight, keep = insets();
  for (const e of l.children as Iterable<HTMLElement>) {
    if (!e.dataset?.at) continue; const [x = 0, y = 0, z = 0] = e.dataset.at.split(' ').map(Number), q = v.project([x, y, z]), s = e.style; if (!q) { s.visibility = 'hidden'; continue; }
    let [X, Y] = q; const [dx = 0, dy = 0] = (e.dataset.kay ?? '').split(' ').map(Number); X += dx; Y += dy;
    if (e.dataset.tut !== undefined) { const w = e.offsetWidth / 2 + 10, h = e.offsetHeight / 2 + 10; X = Math.max(keep.l + w, Math.min(W - keep.r - w, X)); Y = Math.max(keep.t + h, Math.min(H - keep.b - h, Y)); }
    s.visibility = X > -40 && Y > -40 && X < W + 40 && Y < H + 40 ? 'visible' : 'hidden'; s.transform = `translate(${X.toFixed(1)}px, ${Y.toFixed(1)}px) translate(-50%, -50%)`;
  }
}
