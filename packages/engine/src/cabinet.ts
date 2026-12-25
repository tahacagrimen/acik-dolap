import { cev, kucult, ondalik, sayi } from '@acik-dolap/dil';
import { Builder, carcass, panelDepth, panelWidth, type CarcassInput, type Horizontal } from './carcass.ts';
import { nearestSpot } from './conflicts.ts';
import { DOOR_NAMES, GLASS, PATTERN, deviceNote, drawerFix, faceDepth, faceOps, glassOps, handleEdge, isFramed, isGlass, isPattern, slatOf } from './doors.ts';
import { PASS, backWindows, passReach } from './pass.ts';
import { CUP_SCREWS, DEFAULT_FITTINGS, FRONT, HANDLE, HANDLE_NAMES, HINGE, LEG, SHELF_PIN, hingeCount, hingeHeights, slideFor } from './hardware.ts';
import { FRONT_RAIL, JOINT, derived, hole } from './joint.ts';
import { LIGHT, lightSpots } from './light.ts';
import { frame, move, mul } from './mat.ts';
import { check } from './rules.ts';
import { buildSpace } from './space.ts';
import type { Cabinet, CabinetSpec, Ghost, HardwareItem, HoleOp, Material, Notice, Op, Part, Vec2, Zone } from './types.ts';

export const DEFAULT_MATERIAL: Material = { t: 18, tFront: 18, bandCarcass: 0.8, bandFront: 1, handle: 'bar', leg: LEG, fit: DEFAULT_FITTINGS };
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
/** Üstü açık gövde: evye gözü ya da ocak gövdesi buradan iner */
export const openTop = (s: CabinetSpec) => s.top === 'rails' || !!s.hob;
/** Görünen paneller ve arkadaki kolon payı düşülmüş gövde ölçüsü */
export function bodyOf(s: CabinetSpec, m: Pick<Material, 'tFront'>) {
  const c = s.covers ?? {}, left = c.left ? m.tFront : 0, right = c.right ? m.tFront : 0, back = c.back ? m.tFront : 0;
  return { left, right, back, W: s.W - left - right, D: s.D - back - (s.setback ?? 0) };
}
export interface DrawerBox { /** ön panelin aralığı */ f0: number; f1: number; /** kutunun altı ve yüksekliği */ z0: number; h: number }
/** Çekmece önleri ve kutu yükseklikleri. Kutular olabildiğince aynı ölçüdedir; yalnız üstteki farklı olabilir. */
export function drawerLayout(q: ZoneBox, H: number, open: boolean): DrawerBox[] {
  const n = Math.max(1, q.zone.drawers ?? 3), F = q.f1 - q.f0, small = q.zone.split === 'topSmall' && n > 1, last = q.f1 >= H - 0.01;
  const top = small ? Math.max(176, (F / n) * 0.65) : F / n, rest = small ? (F - top) / (n - 1) : F / n, roof = open && last ? H - FRONT_RAIL.h - 6 : Infinity;
  const rows = Array.from({ length: n }, (_, k) => { const f0 = q.f0 + k * rest, f1 = k === n - 1 ? q.f1 : f0 + rest, lo = Math.max(f0 + 25, q.z0 + 12), hi = Math.min(f1 - 25, q.z1 - 12, roof); return { f0, f1, z0: lo, h: Math.floor(Math.min(250, hi - lo) / 10) * 10 }; });
  const own = n > 1 && (small || (open && last)), low = Math.min(...rows.slice(0, own ? -1 : undefined).map((r) => r.h));
  return rows.map((r, k) => ({ ...r, h: own && k === n - 1 ? r.h : low }));
}

export function buildCabinet(spec: CabinetSpec, mat: Material = DEFAULT_MATERIAL): Cabinet {
  if (spec.space) return buildSpace(spec, mat);
  const { H } = spec, { t, tFront, fit } = mat, cov = bodyOf(spec, mat), { W, D } = cov, body: CabinetSpec = { ...spec, W, D };
  const b = new Builder(), U = panelWidth(W, t), L = panelDepth(D, t), lip = JOINT.lip, Uin = W - 2 * t, open = openTop(spec);
  const zones = layoutZones(spec, t), hw = new Map<string, HardwareItem>(), ghosts: Ghost[] = [], subs: Cabinet['subs'] = [];
  const need = (key: string, name: string, qty: number, unit: HardwareItem['unit'] = 'adet', note?: string) => { const e = hw.get(key); if (e) e.qty += qty; else hw.set(key, { key, name, qty, unit, ...(note ? { note } : {}) }); };
  const topOps: Op[] = [], extra: NonNullable<CarcassInput['sideExtra']> = [], wall = spec.mount === 'wall', notices: Notice[] = [], panes: Cabinet['panes'] = [];
  const model = spec.door, paint = !!spec.paint || isPattern(model), all = { x0: !paint, x1: !paint, y0: !paint, y1: !paint }, back = spec.setback ?? 0;

  // --- gövde
  const hs: Horizontal[] = [{ id: 'alt', name: cev('Alt panel'), z: lip, face: 'up' }];
  zones.slice(0, -1).forEach((q, i) => {
    if (q.zone.divider === false) return;
    const above = zones[i + 1]!, face = above.z1 - above.z0 >= q.z1 - q.z0 || q.z1 - q.z0 < 120 ? 'up' : 'down';
    hs.push({ id: `sabit${i + 1}`, name: cev('Sabit raf'), z: q.z1, face });
  });
  if (open) need('kosebent-tezgah', cev('Köşebent 30×30 (tezgâh)'), 4, 'adet', cev('Tezgâhı yan panellere içeriden bağlar'));
  else {
    const holes = spec.mount === 'base' ? [45, U - 45].flatMap((x) => [110, L - 110].flatMap((y) => [hole('Tezgâh vidası yuvası', x, y, 10, 12), hole('Tezgâh deliği', x, y, 4.5, t, true)])) : [];
    topOps.push(...holes); hs.push({ id: 'ust', name: cev('Üst panel'), z: H - lip - t, face: 'down', ops: topOps });
    if (spec.mount === 'base') need('vida-tezgah', cev('Tezgâh vidası 4×30, havşa baş'), 4, 'adet', cev('Birleşim vidasıyla aynı'));
  }
  if (wall && spec.light) {
    // köşebentler alttan bu deliklere vidalanır: delik içeriden açılır, altta köşebendin arkasında kalır
    const at = lightSpots(spec, mat); hs[0]!.ops = at.map((x) => hole('Çıta köşebendi deliği', x - cov.left - derived(t).xc, tFront + LIGHT.leg - 0.1, 3, t, true));
    need('kosebent-cita', cev('Köşebent 30×30'), at.length, 'adet', cev('LED çıtasını dolabın altına bağlar'));
  }
  // --- arkalık: tesisat pencereleri ve duvar delikleri
  const xb = cov.left + derived(t).xc, win = backWindows(spec, U, xb, zones), windows = win.list, backOps: Op[] = [], cuts = windows.map((w): Op => ({ kind: 'cutout', name: 'Tesisat penceresi', at: [w.x, w.z], size: [w.w, w.h], r: 5 }));
  for (const q of win.lost) notices.push({ level: 'warn', code: 'pass', text: cev('{name} dolabın yan paneline ya da rafına denk geliyor, yeri açılamadı. Dolabı biraz kaydır ya da bölmesini değiştir.', { name: PASS[q.kind].name }) });
  // kolonun önüne asılan dolapta vidalar kolona denk gelir; pencereye denk gelen delik yana kayar
  const hang = spec.hang && ([Math.max(100, spec.hang[0] - xb + 50), Math.min(U - 100, spec.hang[1] - xb - 50)] as const), wx = hang ?? [100, U - 100], wz = wall ? [75, H - 75] : spec.mount === 'tall' && !back ? [H - 75] : [];
  for (const x of wx) for (const z of wz) { const q = nearestSpot({ size: [U, H, t], ops: cuts }, [x, z], 10, ([a]) => a >= 75 && a <= U - 75 && (!hang || (a >= hang[0] - 10 && a <= hang[1] + 10))); if (q) backOps.push(hole('Duvar deliği', q[0], q[1], 10, t, true)); else notices.push({ level: 'error', code: 'wall-hole', text: cev('Duvar vidasına yer kalmadı: tesisat açıklığı vida yerlerini kaplıyor. Dolabı kaydır ya da tesisat ölçüsünü küçült.') }); }
  backOps.push(...cuts);
  if (wall) need('duvar', cev('Duvar vidası Ø6, geniş pul ve dübel'), 4, 'takım', cev('Duvarın cinsine göre seç. Boy dolabında devrilmeye karşı zorunlu'));
  if (spec.mount === 'tall') { if (back) need('kayis', cev('Devrilme emniyet kayışı, duvar bağlantılı'), 2, 'adet', cev('Üst paneli arkadaki duvara bağlar. Zorunlu')); else need('duvar', cev('Duvar vidası Ø6, geniş pul ve dübel'), 2, 'takım', cev('Duvarın cinsine göre seç. Boy dolabında devrilmeye karşı zorunlu')); }
  /** Bölmenin arkasından geçen tesisatın içeri girdiği pay; z0–z1 verilirse yalnız o yükseklikte */
  for (const q of zones) if (q.zone.kind === 'oven' || q.zone.kind === 'fridge') for (const w of windows) if (w.z >= q.z0 && w.z + w.h <= q.z1) for (const k of w.kinds) if (passReach(spec, t, [k]) > (q.zone.kind === 'oven' ? L - Math.min(550, L - 5) : 20)) notices.push({ level: 'warn', code: 'pass-device', text: cev(k === 'power' ? '{name} {cihaz} arkasında kalıyor, takılan fiş cihaza çarpar. Yandaki dolabın arkasına al.' : '{name} {cihaz} arkasında kalıyor, vana cihaza çarpar. Yandaki dolabın arkasına al.', { name: PASS[k].name, cihaz: q.zone.kind === 'oven' ? cev('fırının') : cev('buzdolabının') }) });
  const reach = (q: ZoneBox, z0 = q.z0, z1 = q.z1) => passReach(spec, t, windows.filter((w) => w.z >= q.z0 && w.z + w.h <= q.z1 && w.z < z1 && w.z + w.h > z0).flatMap((w) => w.kinds));

  // --- bölmeler
  const fronts: (() => void)[] = [], g = FRONT.gap / 2, boxes: (() => void)[] = [], slides: number[] = [];
  const blind = spec.blind, fx0 = blind?.side === 'left' ? blind.w : 0, fx1 = W - (blind?.side === 'right' ? blind.w : 0);
  const front = (id: string, name: string, role: 'door' | 'drawer-front' | 'fixed-front', x0: number, x1: number, z0: number, z1: number, ops: Op[], stile = 0) => {
    const w = x1 - x0, h = z1 - z0, glass = isGlass(model) && name === cev('Kapak') ? glassOps(w, h, model === 'grid') : undefined;
    if (glass) { ops.push(...glass.ops); panes.push({ id: `cam_${id}`, door: id, at: glass.at, size: glass.size }); const [a, c] = glass.size.map((v) => Math.round(v)); need(`cam-${a}x${c}`, cev('Temperli cam {t} mm, {a} × {c} mm', { t: GLASS.t, a, c }), 1, 'adet', cev('Kenarı rodajlı. Kapağın arkasındaki yuvaya şeffaf silikonla yapışır{a}', { a: model === 'grid' ? cev('; kayıtların arkasından tek parça geçer') : '' })); }
    else if (isGlass(model) && name === cev('Kapak') && !notices.some((n) => n.code === 'glass')) notices.push({ level: 'error', code: 'glass', text: cev('Camlı kapak en az {min} mm geniş ve yüksek olmalı. Tek kapak kullan ya da dolabı genişlet.', { min: GLASS.min }) });
    const drawer = role === 'drawer-front', face = role === 'fixed-front' ? [] : faceOps(model, [w, h, tFront], { drawer, stile, lift: isLift(spec, zones.at(-1)!) && z1 > H - 5, top: spec.mount !== 'base' && z1 > H - 5, mid: PATTERN.base - z0 }, ops);
    if (isPattern(model) && role !== 'fixed-front' && !face.length && !notices.some((n) => n.code === 'door-plain')) notices.push({ level: 'info', code: 'door-plain', text: isLift(spec, zones.at(-1)!) && z1 > H - 5 ? cev('{a} deseni kalkar kapağın menteşe yerlerine denk geliyor, bu parça düz kesilir.', { a: DOOR_NAMES[model!] }) : cev('{a} deseni {a2} ölçüsüne sığmadı, bu parça düz kesilir.', { a: DOOR_NAMES[model!], a2: kucult(name) }) });
    if (drawer && isFramed(model) && face.length && mat.handle !== 'push') { const grip = tFront - (model === 'cottage' ? 4 : faceDepth(model)) - 4, L = [16, 18, 20, 22, 25].find((v) => v >= grip + 7) ?? 25; need(`kulp-vidasi-${L}`, cev('Kulp vidası M4×{L}', { L }), mat.handle === 'bar' ? 2 : 1, 'adet', cev('Çerçeveli çekmecede kulp ince göbeğe oturur, kendi vidası uzun gelir')); }
    // yerel x sağdan sola: işlenen yüz dolaba (+Y) bakar
    fronts.push(() => b.add({ name, role, size: [w, h, tFront], ops, band: all, stock: 'front', face }, id, frame([-1, 0, 0], [0, 0, 1], [0, 1, 0], [x1, -FRONT.bumper - tFront, z0]), 'front'));
    if (role !== 'fixed-front') need('kulp', HANDLE_NAMES[mat.handle], 1);
  };
  /** Kapaktaki kulbun yeri: altta üste, üstte alta, boy dolabında yerden 105 cm'ye en yakın yere */
  const doorHandle = (w: number, h: number, f0: number, hingeLeft: boolean) => {
    const s = mat.handle === 'bar' ? HANDLE.spacing : 0, lo = Math.min(h / 2, HANDLE.end + s / 2), hi = h - lo;
    const e = handleEdge(model, w, tFront); return handleOps(mat, hingeLeft ? e : w - e, wall ? lo : spec.mount === 'base' ? hi : Math.max(lo, Math.min(hi, 1050 - mat.leg - f0)), 'y');
  };
  /** Pim sıraları bölmenin ortasına göre simetriktir; böylece sol ve sağ yan panel çoğu dolapta aynı parça olur */
  const shelfPart = (q: ZoneBox, n: number) => {
    const hz = q.z1 - q.z0;
    for (let k = 1; k <= n; k++) {
      // arkasında vana ya da fiş olan raf kısa kesilir
      const z = q.z0 + (hz * k) / (n + 1), steps = hz / (n + 1) >= 150 ? [-32, 0, 32] : [0], d = L - 15 - reach(q, z - 45, z + 65);
      if (d < 150 && !notices.some((v) => v.code === 'pass-shelf')) notices.push({ level: 'error', code: 'pass-shelf', text: cev('Tesisatın önünde rafa yer kalmıyor. Bu bölmedeki rafı kaldır.') });
      for (const y of d < 230 ? [60, d - 30] : [80, d - 45]) for (const s of steps) extra.push({ side: 'both', y, z: z + s, d: SHELF_PIN.d, depth: SHELF_PIN.depth, name: 'Raf pimi' });
      boxes.push(() => b.add({ name: cev('Raf'), role: 'shelf', size: [Uin - 2, d, t], band: { y0: true }, grain: 'x' }, `raf_${q.i}_${k}`, [1, 0, 0, t + 1, 0, 1, 0, 12, 0, 0, 1, z + SHELF_PIN.d / 2], 'shelf'));
      need('raf-pimi', cev('Raf pimi Ø5'), 4);
    }
  };
  if (blind) { front('kor', cev('Kör panel'), 'fixed-front', blind.side === 'left' ? g : W - blind.w + g, blind.side === 'left' ? blind.w - g : W - g, g, H - g, []); need('kosebent', cev('Köşebent 30×30'), 4, 'adet', cev('Sabit ön paneli içeriden tutar')); }

  for (const q of zones) {
    const { zone } = q, f0 = q.f0 + g, f1 = q.f1 - g;
    if (zone.kind === 'door') {
      const n = zone.doors ?? 1, w = (fx1 - fx0) / n, h = f1 - f0, ys = hingeHeights(h, hingeEnd(spec, q)), cup = CUP_SCREWS[fit.hingeCup], cupNote = cup ? cev('Tas vida düzeni {a} mm', { a: fit.hingeCup.replace('x', ' / ').replace('.', ondalik) }) : cev('Tas vidalarını kendi menteşene göre işaretle');
      if (isLift(spec, q)) {
        // kalkar kapak: menteşeler kapağın üst kenarında, tabanları üst panelin içe bakan yüzünde. Üst panel gövdenin tepesinden dudak kadar aşağıdadır, tas da o kadar iner
        const cy = h - HINGE.cup - lip, dw = w - 2 * g, xs = liftSpots(model, dw), kg = Math.round(dw * h * tFront * 730e-8) / 10, low = model === 'lambri' || model === 'narrow' || model === 'flute' ? HANDLE.edge : handleEdge(model, dw, tFront);
        const ops: Op[] = xs.flatMap((x) => [hole('Menteşe tası', x, cy, 35, HINGE.cupDepth), ...(cup ? [-1, 1].map((s) => hole('Menteşe vidası', x + s * cup.dy, cy - cup.dx, 3, 10)) : [])]);
        ops.push(...handleOps(mat, dw / 2, low, 'x')); front(`kapak_${q.i}_0`, cev('Kapak'), 'door', fx0 + g, fx1 - g, f0, f1, ops);
        for (const x of xs) for (const s of [-16, 16]) topOps.push(hole('Menteşe tabanı', W - derived(t).xc - (fx1 - g - x) - s, HINGE.plate - 0.1, 5, 11));
        need('mentese', cev('Menteşe, tam bindirme, Ø35 tas, tabanıyla'), xs.length, 'adet', cupNote);
        need(`amortisor-${Math.round(kg * 10)}-${Math.round(h)}`, cev('Gazlı amortisör, {kg} kg kapak için', { kg: sayi(kg) }), 2, 'adet', cev('Kapak {h} mm yüksek. Gücünü üreticinin tablosundan ağırlık ve yüksekliğe göre seç, yerini kendi şablonuyla işaretle', { h: Math.round(h) }));
        continue;
      }
      for (let k = 0; k < n; k++) {
        const left = n === 2 ? k === 0 : (zone.hinge ?? 'left') === 'left', x0 = fx0 + k * w + g, x1 = fx0 + (k + 1) * w - g, dw = x1 - x0, side = left ? 1 : -1, X = left ? dw : 0;
        const ops: Op[] = ys.flatMap((y) => { const cx = X - side * HINGE.cup; return [hole('Menteşe tası', cx, y, 35, HINGE.cupDepth), ...(cup ? [-1, 1].map((s) => hole('Menteşe vidası', cx - side * cup.dx, y + s * cup.dy, 3, 10)) : [])]; });
        ops.push(...doorHandle(dw, h, f0, left));
        front(`kapak_${q.i}_${k}`, cev('Kapak'), 'door', x0, x1, f0, f1, ops);
        // kör köşede menteşe kör tarafa gelirse kapak gövdeye değil sabit panele bağlanır; bu durumu rules.ts bildirir
        for (const y of ys) for (const s of [-16, 16]) extra.push({ side: left ? 'L' : 'R', y: HINGE.plate, z: f0 + y + s, d: 5, depth: 11, name: 'Menteşe tabanı' });
        need('mentese', cev('Menteşe, tam bindirme, Ø35 tas, tabanıyla'), ys.length, 'adet', cupNote);
      }
      shelfPart(q, zone.shelves ?? 0);
    } else if (zone.kind === 'open') shelfPart(q, zone.shelves ?? 0);
    else if (zone.kind === 'blank') { front(`sabit_on_${q.i}`, cev('Sabit ön'), 'fixed-front', g, W - g, f0, f1, []); need('kosebent', cev('Köşebent 30×30'), 4, 'adet', cev('Sabit ön paneli içeriden tutar')); }
    else if (zone.kind === 'oven') ghosts.push({ id: `firin_${q.i}`, kind: 'oven', at: [t + 2, -20, q.z0], size: [Uin - 4, Math.min(550, L - 5) + 20, q.z1 - q.z0 - 2] });
    else if (zone.kind === 'fridge') {
      ghosts.push({ id: `buzdolabi_${q.i}`, kind: 'fridge', at: [t + 2, 20, q.z0], size: [Uin - 4, L - 40, q.z1 - q.z0 - 10] });
      const cut = f0 + (f1 - f0) * 0.38, w = W - 2 * g;
      front(`cihaz_${q.i}_0`, cev('Cihaz kapağı alt'), 'door', g, W - g, f0, cut - g, doorHandle(w, cut - g - f0, f0, false)); front(`cihaz_${q.i}_1`, cev('Cihaz kapağı üst'), 'door', g, W - g, cut + g, f1, doorHandle(w, f1 - cut - g, cut + g, false));
    } else {
      const rows = drawerLayout(q, H, open), deep = reach(q), slide = slideFor(D - lip - t - deep), bw = Math.floor(Uin - 2 * fit.slideSide), drill = fit.slideHoles.length > 0;
      if (slide > D - lip - t - deep - 10) notices.push({ level: 'error', code: 'slide', text: cev('Çekmece rayına yer kalmıyor: {a}. Bu bölmeyi kapaklı yap.', { a: deep ? cev('arkasından tesisat geçiyor') : cev('gövde çok sığ') }) });
      const groove = model === 'lambri' || model === 'narrow' ? slatOf(W - 2 * g, model) : 0, fix = drawerFix(model, tFront), sink = 10 - (13 - fix.entry);
      rows.forEach(({ f0: a0, f1: a1, z0, h: bh }, k) => {
        const sub = `cekmece_${q.i}_${k + 1}`, name = cev('Çekmece {a}', { a: k + 1 }), zs = z0 + bh / 2, uBox = panelWidth(bw, t), Lb = panelDepth(bh, t);
        slides.push(zs);
        for (const y of fit.slideHoles.filter((v) => v < slide - 25)) extra.push({ side: 'both', y, z: zs, d: 3, depth: 12, name: 'Ray pilotu' });
        // çerçevenin altında kalacak vida, kutunun yanına tornavida sapının yarıçapı kadar yaklaşır; birleşimin kanallarından yukarıda ve aşağıda kalır
        const lead = (W - bw) / 2 + derived(t).xc - g, ys = fix.stile ? [26, Math.round(Lb - 18)] : Lb > 130 ? [40, Math.round(Lb - 30)] : [Math.round(Lb / 2 + 12)], xe = fix.stile ? JOINT.groove + 18 : pilotX(uBox, groove, lead), xs = [xe, uBox - xe], fy0 = a0 + g;
        const ends: Op[] = xs.flatMap((x) => ys.flatMap((y) => [hole('Ön panel vidası yuvası', x, y, 10, sink), hole('Ön panel deliği', x, y, 4.5, t, true)]));
        boxes.push(() => carcass(b, { W: bw, D: bh, H: slide, t, rearPitch: 360, sub, prefix: `${sub}_`, group: 'drawer', roles: { side: 'drawer-side', back: 'drawer-bottom' }, names: { side: cev('Çekmece yanı'), back: cev('Çekmece tabanı') }, bandSideFront: true,
          horizontals: [{ id: 'on', name: cev('Çekmece içi ön'), role: 'drawer-end', z: lip, face: 'up', ops: ends }, { id: 'ard', name: cev('Çekmece içi arka'), role: 'drawer-end', z: slide - lip - t, face: 'down' }],
          sideExtra: drill ? [45, slide / 2, slide - 45].map((z) => ({ side: 'both' as const, y: bh / 2, z, d: 3, depth: t, through: true, name: 'Ray deliği' })) : [],
          frame: frame([1, 0, 0], [0, 0, -1], [0, 1, 0], [(W - bw) / 2, -FRONT.bumper, z0 + bh]) }));
        subs.push({ id: sub, name });
        const x0 = g, dw = W - 2 * g, bx = (W - bw) / 2 + derived(t).xc, z1 = a1 - g;
        front(`on_${sub}`, cev('Çekmece önü'), 'drawer-front', x0, x0 + dw, fy0, z1, [...xs.flatMap((x) => ys.map((y) => hole('Ön panel pilotu', x0 + dw - (bx + x), z0 + bh - 0.1 - y - fy0, 3, fix.entry - 2))), ...drawerHandle(mat, dw / 2, (z1 - fy0) / 2)], fix.stile ? Math.ceil(lead + xe + 4) : 0);
        need('ray', cev('Teleskopik ray 45 mm, {slide} mm, tam açılır', { slide }), 1, 'çift', drill ? cev('Delik düzeni üreticiye göre değişir: üretmeden önce kendi rayınla karşılaştır') : cev('Ray delikleri açılmadı: rayı yerinde işaretleyip tak'));
        need('vida-on', cev('Çekmece önü vidası 4×30, havşa baş'), xs.length * ys.length, 'adet', cev('Birleşim vidasıyla aynı'));
      });
    }
  }

  // --- görünen paneller: delikler gövdenin içinden açılır, vida dışarıdan görünmez
  const input: CarcassInput = { W, D, H, t, horizontals: hs, rearPitch: wall ? 360 : 620, frontRail: open, backOps, sideExtra: extra }, covers: (() => void)[] = [];
  if (cov.left || cov.right || cov.back) {
    const probe = new Builder(); carcass(probe, input);
    const panel = (id: string) => probe.list().find((p) => p.key === probe.instances.find((i) => i.id === id)!.part)!;
    const y0 = zones.some((q) => q.zone.kind !== 'open') ? -FRONT.bumper - tFront : 0, zb = wall ? 0 : -(mat.leg - 3), band = all;
    const cover = (id: string, name: string, size: Part['size'], at: Vec2[], m: Parameters<Builder['add']>[2]) => { covers.push(() => b.add({ name, role: 'cover', size, ops: at.map(([x, y]) => hole('Görünen panel pilotu', x, y, 3, 11)), band, stock: 'front' }, id, m, 'cover')); need('vida-kapama', cev('Görünen panel vidası 4×30, havşa baş'), at.length, 'adet', cev('Birleşim vidasıyla aynı, gövdenin içinden takılır')); };
    for (const S of ['L', 'R'] as const) {
      if (!(S === 'L' ? cov.left : cov.right)) continue;
      const p = panel(`yan_${S}`), up = (v: number) => (S === 'L' ? v : H - v);
      const at = [70, D - 100].flatMap((y) => [90, H - 130].map((z) => nearestSpot(p, [y, up(z)], 4.5, ([, v]) => slides.every((s) => Math.abs(up(v) - s) > 30)))).filter((q): q is Vec2 => !!q);
      for (const [y, v] of at) extra.push({ side: S, y, z: up(v), d: 4.5, depth: t, through: true, name: 'Görünen panel deliği' });
      const size: Part['size'] = [spec.D - y0, H - zb, tFront];
      cover(`gorunen_${S}`, cev('Görünen yan'), size, at.map(([y, v]) => [y - y0, S === 'L' ? v - zb : v]), S === 'L' ? frame([0, 1, 0], [0, 0, 1], [1, 0, 0], [0, y0, zb]) : frame([0, 1, 0], [0, 0, -1], [-1, 0, 0], [spec.W, y0, H]));
    }
    if (cov.back) {
      // arkalık ile panel arasında dudak kadar boşluk var: vida başı arkalığın içine gömülür ki ucu panele yetişsin
      const p = panel('arka'), at = [70, U - 70].flatMap((x) => [90, H - 90].map((z) => nearestSpot(p, [x, z], 10))).filter((q): q is Vec2 => !!q), xc = derived(t).xc;
      for (const [x, z] of at) backOps.push(hole('Görünen panel vidası yuvası', x, z, 10, 10), hole('Görünen panel deliği', x, z, 4.5, t, true));
      cover('gorunen_arka', cev('Görünen arka'), [W, H - zb, tFront], at.map(([x, z]) => [xc + x, z - zb]), frame([1, 0, 0], [0, 0, 1], [0, -1, 0], [cov.left, spec.D, zb]));
    }
  }
  carcass(b, input);
  boxes.forEach((f) => f()); fronts.forEach((f) => f());
  if (cov.left) {
    const S = move(cov.left, 0, 0);
    for (const i of [...b.instances, ...b.screws]) i.m = mul(S, i.m);
    for (const q of ghosts) q.at = [q.at[0] + cov.left, q.at[1], q.at[2]];
  }
  covers.forEach((f) => f());
  if (spec.mount !== 'wall') need('ayak', cev('Ayarlı ayak {leg} mm', { leg: mat.leg }), W > 800 ? 6 : 4, 'adet', cev('Ayak vidası 15 mm’yi geçmesin'));
  need('vida', cev('Sunta vidası 4×30, havşa baş (birleşim)'), b.screws.length, 'adet', cev('30 mm’den uzun kullanma: dış yüzü patlatır'));

  const parts = numbered(b.list());
  return { spec, mat, parts, instances: b.instances, screws: b.screws, ghosts, hardware: [...hw.values()], notices: [...check(body, mat, zones, parts), ...notices, ...(zones.some((q) => q.zone.kind === 'fridge') ? deviceNote(model, tFront) : [])], subs, panes, windows };
}
const ORDER: Part['role'][] = ['side', 'horizontal', 'back', 'shelf', 'door', 'fixed-front', 'drawer-front', 'drawer-side', 'drawer-end', 'drawer-bottom', 'cover', 'filler', 'plinth', 'light'];
/** Parçaları montaj sırasına dizer ve numaralar */
export function numbered(parts: Part[]): Part[] {
  parts.sort((p, q) => ORDER.indexOf(p.role) - ORDER.indexOf(q.role)); parts.forEach((p, i) => (p.code = String(i + 1)));
  return parts;
}
/** İlk menteşenin kapak ucundan uzaklığı: üstte dik kuşak varsa kol kuşağın altında kalır */
export const hingeEnd = (s: CabinetSpec, q: ZoneBox) => (openTop(s) && q.f1 >= s.H - 0.01 ? FRONT_RAIL.h + 45 : 100);
/** Kapağı yukarı kalkan bölme: tek kapaklı, üst panele kadar uzanan en üst bölme */
export const isLift = (s: CabinetSpec, q: Pick<ZoneBox, 'zone' | 'i'>) => q.zone.kind === 'door' && q.zone.hinge === 'top' && (q.zone.doors ?? 1) === 1 && q.i === s.zones.length - 1 && !openTop(s) && !s.blind && s.mount !== 'base';
/** Menteşesi öteki yana alınabilen tek kapak */
export const turnable = (z: Zone) => z.kind === 'door' && (z.doors ?? 1) === 1 && z.hinge !== 'top';
/** Kalkar kapağın menteşe yerleri; lambride tas iki oluğun arasına gelir */
export function liftSpots(m: CabinetSpec['door'], w: number): number[] {
  const xs = hingeHeights(w); if (m !== 'lambri' && m !== 'narrow') return xs; const s = slatOf(w, m);
  return xs.map((x) => (x > w / 2 + 1 ? w - (Math.round((w - x) / s - 0.5) + 0.5) * s : (Math.round(x / s - 0.5) + 0.5) * s));
}
/** Kulp delikleri iç yüzden boydan boya. axis: çubuk kulbun uzandığı yön */
export function handleOps(mat: Material, x: number, y: number, axis: 'x' | 'y'): HoleOp[] {
  if (mat.handle === 'push') return [];
  return (mat.handle === 'bar' ? [-HANDLE.spacing / 2, HANDLE.spacing / 2] : [0]).map((o) => hole('Kulp deliği', axis === 'x' ? x + o : x, axis === 'y' ? y + o : y, HANDLE.d, mat.tFront, true));
}
/** Çekmecede vida başı, kutuya değmesin diye ön panelin içine gömülür */
const drawerHandle = (mat: Material, x: number, y: number): Op[] => handleOps(mat, x, y, 'x').flatMap((o) => [hole('Kulp başı yuvası', o.at[0], o.at[1], 10, 4), o]);
export { hingeCount };
/** Çekmece önü vidasının kutunun ucundan uzaklığı: dar çekmecede kulp deliğinden, lambride oluktan kaçar. lead: kutunun ucu ile önün kenarı arası */
function pilotX(u: number, groove: number, lead: number): number {
  const ok = (x: number) => { const k = groove ? (lead + x) / groove : 0.5; return Math.abs(u / 2 - x - HANDLE.spacing / 2) >= 16 && Math.abs(k - Math.round(k)) * (groove || 100) > 7; };
  return [90, 110, 100, 80, 120, 70, 130].find(ok) ?? 90;
}
