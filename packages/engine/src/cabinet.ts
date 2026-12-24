import { Builder, carcass, panelDepth, panelWidth, type CarcassInput, type Horizontal } from './carcass.ts';
import { FRONT, HANDLE, HANDLE_NAMES, HINGE, SHELF_PIN, SLIDE, hingeCount, hingeHeights, slideFor } from './hardware.ts';
import { JOINT, derived, hole } from './joint.ts';
import { frame } from './mat.ts';
import { check } from './rules.ts';
import type { Cabinet, CabinetSpec, Ghost, HardwareItem, Material, Op, Zone } from './types.ts';

export const DEFAULT_MATERIAL: Material = { t: 18, tFront: 18, bandCarcass: 0.8, bandFront: 1, handle: 'bar' };
export interface ZoneBox { zone: Zone; i: number; /** iç boşluk */ z0: number; z1: number; /** ön yüzün kapladığı aralık */ f0: number; f1: number }

/** Bölmelerin yerini hesaplar: sabit raflar bölmelerin arasına girer. */
export function layoutZones(s: CabinetSpec, t: number): ZoneBox[] {
  const b = JOINT.lip + t, gap = (i: number) => (i < s.zones.length - 1 && s.zones[i]!.divider !== false ? t : 0), inner = s.H - 2 * b - s.zones.reduce((a, _, i) => a + gap(i), 0), fixed = s.zones.reduce((a, z) => a + (z.h === 'auto' ? 0 : z.h), 0), autos = s.zones.filter((z) => z.h === 'auto').length;
  let z0 = b; const n = s.zones.length;
  return s.zones.map((zone, i) => {
    const h = zone.h === 'auto' ? (inner - fixed) / autos : zone.h, z1 = z0 + h, q: ZoneBox = { zone, i, z0, z1, f0: i === 0 ? 0 : z0 - gap(i - 1) / 2, f1: i === n - 1 ? s.H : z1 + gap(i) / 2 };
    z0 = z1 + gap(i); return q;
  });
}
export const RAIL = 120;

export function buildCabinet(spec: CabinetSpec, mat: Material = DEFAULT_MATERIAL): Cabinet {
  const { W, D, H } = spec, { t, tFront } = mat, b = new Builder(), U = panelWidth(W, t), L = panelDepth(D, t), lip = JOINT.lip, Uin = W - 2 * t;
  const zones = layoutZones(spec, t), hw = new Map<string, HardwareItem>(), ghosts: Ghost[] = [], subs: Cabinet['subs'] = [];
  const need = (key: string, name: string, qty: number, unit: HardwareItem['unit'] = 'adet', note?: string) => { const e = hw.get(key); if (e) e.qty += qty; else hw.set(key, { key, name, qty, unit, ...(note ? { note } : {}) }); };
  const extra: NonNullable<CarcassInput['sideExtra']> = [], wall = spec.mount === 'wall';

  // --- gövde
  const hs: Horizontal[] = [{ id: 'alt', name: 'Alt panel', z: lip, face: 'up' }];
  zones.slice(0, -1).forEach((q, i) => {
    if (q.zone.divider === false) return;
    const above = zones[i + 1]!, face = above.z1 - above.z0 >= q.z1 - q.z0 || q.z1 - q.z0 < 120 ? 'up' : 'down';
    hs.push({ id: `sabit${i + 1}`, name: 'Sabit raf', z: q.z1, face });
  });
  const worktop = (xs: number[], ys: number[]): Op[] => xs.flatMap((x) => ys.flatMap((y) => [hole('Tezgâh vidası yuvası', x, y, 10, 12), hole('Tezgâh deliği', x, y, 4.5, t, true)]));
  const zTop = H - lip - t;
  if (spec.top === 'rails') {
    const ops = worktop([150, U - 150], [RAIL / 2]);
    hs.push({ id: 'kusak1', name: 'Kuşak ön', z: zTop, face: 'down', depth: RAIL, rows: [50, 90], ops }, { id: 'kusak2', name: 'Kuşak arka', z: zTop, face: 'down', from: L - RAIL, depth: RAIL, rows: [30, 67], notch: false, ops });
  } else hs.push({ id: 'ust', name: 'Üst panel', z: zTop, face: 'down', ops: spec.mount === 'base' ? worktop([45, U - 45], [110, L - 110]) : [] });
  if (spec.mount === 'base') need('vida-tezgah', 'Tezgâh vidası 4×30, havşa baş', 4, 'adet', 'Birleşim vidasıyla aynı');

  const backOps: Op[] = [];
  if (wall) for (const x of [100, U - 100]) for (const z of [75, H - 75]) backOps.push(hole('Duvar deliği', x, z, 10, t, true));
  if (spec.mount === 'tall') for (const x of [100, U - 100]) backOps.push(hole('Duvar deliği', x, H - 75, 10, t, true));
  if (spec.backCutout) backOps.push({ kind: 'cutout', name: 'Tesisat penceresi', at: [spec.backCutout.x, spec.backCutout.z], size: [spec.backCutout.w, spec.backCutout.h], r: 5 });
  if (wall) need('duvar', 'Duvar vidası Ø6, geniş pul ve dübel', 4, 'takım', 'Duvarın cinsine göre seç');
  if (spec.mount === 'tall') need('duvar', 'Duvar vidası Ø6, geniş pul ve dübel', 2, 'takım', 'Devrilmeye karşı zorunlu');

  // --- bölmeler
  const fronts: (() => void)[] = [], g = FRONT.gap / 2, boxes: (() => void)[] = [];
  const blind = spec.blind, fx0 = blind?.side === 'left' ? blind.w : 0, fx1 = W - (blind?.side === 'right' ? blind.w : 0);
  const front = (id: string, name: string, role: 'door' | 'drawer-front' | 'fixed-front', x0: number, x1: number, z0: number, z1: number, ops: Op[]) => {
    const w = x1 - x0, h = z1 - z0;
    // yerel x sağdan sola: işlenen yüz dolaba (+Y) bakar
    fronts.push(() => b.add({ name, role, size: [w, h, tFront], ops, band: { x0: true, x1: true, y0: true, y1: true }, stock: 'front' }, id, frame([-1, 0, 0], [0, 0, 1], [0, 1, 0], [x1, -FRONT.bumper - tFront, z0]), 'front'));
    if (role !== 'fixed-front') need('kulp', HANDLE_NAMES[mat.handle], 1);
  };
  /** Kulp delikleri: iç yüzden boydan boya. Çekmecede vida başı ön panelin içine gömülür. */
  const handle = (w: number, h: number, at: 'side' | 'center', edgeX = 0, high = true): Op[] => {
    if (mat.handle === 'push') return [];
    const s = mat.handle === 'bar' ? HANDLE.spacing : 0, off = s ? [-s / 2, s / 2] : [0];
    if (at === 'center') return off.flatMap((o) => [hole('Kulp başı yuvası', w / 2 + o, h / 2, 10, 4), hole('Kulp deliği', w / 2 + o, h / 2, HANDLE.d, tFront, true)]);
    const x = edgeX ? w - HANDLE.edge : HANDLE.edge, c = Math.max(h / 2, h - HANDLE.end - s / 2), y = high ? c : h - c;
    return off.map((o) => hole('Kulp deliği', x, y + o, HANDLE.d, tFront, true));
  };
  /** Pim sıraları bölmenin ortasına göre simetriktir; böylece sol ve sağ yan panel çoğu dolapta aynı parça olur */
  const shelfPart = (q: ZoneBox, n: number) => {
    const hz = q.z1 - q.z0, d = L - 15;
    for (let k = 1; k <= n; k++) {
      const z = q.z0 + (hz * k) / (n + 1), steps = hz / (n + 1) >= 150 ? [-32, 0, 32] : [0];
      for (const y of [80, L - 60]) for (const s of steps) extra.push({ side: 'both', y, z: z + s, d: SHELF_PIN.d, depth: SHELF_PIN.depth, name: 'Raf pimi' });
      boxes.push(() => b.add({ name: 'Raf', role: 'shelf', size: [Uin - 2, d, t], band: { y0: true }, grain: 'x' }, `raf_${q.i}_${k}`, [1, 0, 0, t + 1, 0, 1, 0, 12, 0, 0, 1, z + SHELF_PIN.d / 2], 'shelf'));
      need('raf-pimi', 'Raf pimi Ø5', 4);
    }
  };
  if (blind) { front('kor', 'Kör panel', 'fixed-front', blind.side === 'left' ? g : W - blind.w + g, blind.side === 'left' ? blind.w - g : W - g, g, H - g, []); need('kosebent', 'Köşebent 30×30', 4, 'adet', 'Sabit ön paneli içeriden tutar'); }

  for (const q of zones) {
    const { zone } = q, f0 = q.f0 + g, f1 = q.f1 - g;
    if (zone.kind === 'door') {
      const n = zone.doors ?? 1, w = (fx1 - fx0) / n, h = f1 - f0, ys = hingeHeights(h);
      for (let k = 0; k < n; k++) {
        const left = n === 2 ? k === 0 : (zone.hinge ?? 'left') === 'left', x0 = fx0 + k * w + g, x1 = fx0 + (k + 1) * w - g, dw = x1 - x0, side = left ? 1 : -1, X = left ? dw : 0;
        const ops: Op[] = ys.flatMap((y) => { const cx = X - side * HINGE.cup; return [hole('Menteşe tası', cx, y, 35, HINGE.cupDepth), ...[-1, 1].map((s) => hole('Menteşe vidası', cx - side * 9.5, y + s * 22.5, 3, 10))]; });
        ops.push(...handle(dw, h, 'side', left ? 0 : 1, !(wall || q.z0 > 1200)));
        front(`kapak_${q.i}_${k}`, 'Kapak', 'door', x0, x1, f0, f1, ops);
        // kör köşede menteşe kör tarafa gelirse kapak gövdeye değil sabit panele bağlanır; bu durumu rules.ts bildirir
        for (const y of ys) for (const s of [-16, 16]) extra.push({ side: left ? 'L' : 'R', y: HINGE.plate, z: f0 + y + s, d: 5, depth: 11, name: 'Menteşe tabanı' });
        need('mentese', 'Menteşe, tam bindirme, Ø35 tas, tabanıyla', ys.length);
      }
      shelfPart(q, zone.shelves ?? 0);
    } else if (zone.kind === 'open') shelfPart(q, zone.shelves ?? 0);
    else if (zone.kind === 'blank') { front(`sabit_on_${q.i}`, 'Sabit ön', 'fixed-front', g, W - g, f0, f1, []); need('kosebent', 'Köşebent 30×30', 4, 'adet', 'Sabit ön paneli içeriden tutar'); }
    else if (zone.kind === 'oven') ghosts.push({ id: `firin_${q.i}`, kind: 'oven', at: [t + 2, -20, q.z0], size: [Uin - 4, Math.min(550, L - 5) + 20, q.z1 - q.z0 - 2] });
    else if (zone.kind === 'fridge') {
      ghosts.push({ id: `buzdolabi_${q.i}`, kind: 'fridge', at: [t + 2, 20, q.z0], size: [Uin - 4, L - 40, q.z1 - q.z0 - 10] });
      const cut = f0 + (f1 - f0) * 0.38;
      front(`cihaz_${q.i}_0`, 'Cihaz kapağı alt', 'door', g, W - g, f0, cut - g, handle(W - 2 * g, cut - g - f0, 'side', 1)); front(`cihaz_${q.i}_1`, 'Cihaz kapağı üst', 'door', g, W - g, cut + g, f1, handle(W - 2 * g, f1 - cut - g, 'side', 1, false));
    } else {
      const n = Math.max(1, zone.drawers ?? 3), slide = slideFor(D - lip - t), pitch = (q.f1 - q.f0) / n, bw = Math.floor(Uin - 2 * SLIDE.side);
      const span = (k: number) => [Math.max(q.f0 + k * pitch + 25, q.z0 + 12), Math.min(q.f0 + (k + 1) * pitch - 25, q.z1 - 12)] as const;
      const bh = Math.floor(Math.min(250, ...Array.from({ length: n }, (_, k) => span(k)[1] - span(k)[0])) / 10) * 10;
      for (let k = 0; k < n; k++) {
        const z0 = span(k)[0], sub = `cekmece_${q.i}_${k + 1}`, name = `Çekmece ${k + 1}`, zs = z0 + bh / 2, uBox = panelWidth(bw, t), Lb = panelDepth(bh, t);
        for (const y of SLIDE.cabinet.filter((v) => v < slide - 25)) extra.push({ side: 'both', y, z: zs, d: 3, depth: 12, name: 'Ray pilotu' });
        const ys = Lb > 130 ? [40, Math.round(Lb - 30)] : [Math.round(Lb / 2 + 12)], xs = [90, uBox - 90], fy0 = q.f0 + k * pitch + g;
        const ends: Op[] = xs.flatMap((x) => ys.flatMap((y) => [hole('Ön panel vidası yuvası', x, y, 10, 10), hole('Ön panel deliği', x, y, 4.5, t, true)]));
        boxes.push(() => carcass(b, { W: bw, D: bh, H: slide, t, rearPitch: 360, sub, prefix: `${sub}_`, group: 'drawer', roles: { side: 'drawer-side', back: 'drawer-bottom' }, names: { side: 'Çekmece yanı', back: 'Çekmece tabanı' }, bandSideFront: true,
          horizontals: [{ id: 'on', name: 'Çekmece içi ön', role: 'drawer-end', z: lip, face: 'up', ops: ends }, { id: 'ard', name: 'Çekmece içi arka', role: 'drawer-end', z: slide - lip - t, face: 'down' }],
          sideExtra: [45, slide / 2, slide - 45].map((z) => ({ side: 'both' as const, y: bh / 2, z, d: 3, depth: t, through: true, name: 'Ray deliği' })),
          frame: frame([1, 0, 0], [0, 0, -1], [0, 1, 0], [(W - bw) / 2, -FRONT.bumper, z0 + bh]) }));
        subs.push({ id: sub, name });
        const x0 = g, dw = W - 2 * g, bx = (W - bw) / 2 + derived(t).xc, z1 = fy0 + pitch - 2 * g;
        front(`on_${sub}`, 'Çekmece önü', 'drawer-front', x0, x0 + dw, fy0, z1, [...xs.flatMap((x) => ys.map((y) => hole('Ön panel pilotu', x0 + dw - (bx + x), z0 + bh - 0.1 - y - fy0, 3, 11))), ...handle(dw, z1 - fy0, 'center')]);
        need('ray', `Teleskopik ray 45 mm, ${slide} mm, tam açılır`, 1, 'çift', 'Delik düzeni üreticiye göre değişir: üretmeden önce kendi rayınla karşılaştır'); need('vida-on', 'Çekmece önü vidası 4×30, havşa baş', xs.length * ys.length, 'adet', 'Birleşim vidasıyla aynı');
      }
    }
  }
  carcass(b, { W, D, H, t, horizontals: hs, rearPitch: wall ? 360 : 620, backOps, sideExtra: extra });
  boxes.forEach((f) => f()); fronts.forEach((f) => f());
  if (spec.mount !== 'wall') { need('ayak', 'Ayarlı ayak 100 mm', W > 800 ? 6 : 4, 'adet', 'Ayak vidası 15 mm’yi geçmesin'); }
  need('vida', 'Sunta vidası 4×30, havşa baş (birleşim)', b.screws.length, 'adet', '30 mm’den uzun kullanma: dış yüzü patlatır');

  const parts = b.list(), order = ['side', 'horizontal', 'back', 'shelf', 'door', 'fixed-front', 'drawer-front', 'drawer-side', 'drawer-end', 'drawer-bottom', 'plinth'];
  parts.sort((p, q) => order.indexOf(p.role) - order.indexOf(q.role)); parts.forEach((p, i) => (p.code = String(i + 1)));
  return { spec, mat, parts, instances: b.instances, screws: b.screws, ghosts, hardware: [...hw.values()], notices: check(spec, mat, zones, parts), subs };
}
export { hingeCount };
