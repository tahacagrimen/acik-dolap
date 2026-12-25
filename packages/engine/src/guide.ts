import { cev, kucult } from '@acik-dolap/dil';
import { bodyOf, isLift } from './cabinet.ts';
import { aabb, axis, mul } from './mat.ts';
import { PASS } from './pass.ts';
import type { Cabinet, Instance, Mat, Vec3 } from './types.ts';

/** Kurulumun sırası ve metni. Kâğıttaki kılavuz da ekrandaki 3D anlatım da buradan beslenir. */
export type StepKind = 'yan' | 'arka' | 'panel' | 'kapat' | 'vida' | 'gorunen' | 'duvar' | 'ayak' | 'cekmece' | 'raf' | 'kapak';
export interface GuideStep {
  kind: StepKind; /** Gövde, Çekmece kutusu, Yerine yerleştirme */ section: string; title: string; text: string;
  /** yatik: sol yan yerde, iç yüzü yukarıda. dik: dolap kullanılacağı gibi durur */
  pose: 'yatik' | 'dik'; /** kurulan çekmece kutusu */ sub?: string;
  /** önceden yerinde olan ve bu adımda gelen parçalar */
  have: string[]; add: string[];
  /** gelen parçanın yola çıktığı yer, dolap ekseninde */
  from: Record<string, Vec3>;
  /** bu adımda sıkılan ve daha önce sıkılmış vidalar */
  screws: string[]; tight: string[];
  /** arkasını göstermek için saydam çizilenler */
  ghost: string[];
}
/** Yan yatmış montaj: sol yan yerde, iç yüzü yukarıda */
const LAY: Mat = [0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0];
/** Çekmece kutusunu gövdeyle aynı montaj duruşuna getirir: sol yanın kendi yerelinden dolap eksenine */
function undoDrawer(m: Mat): Mat {
  // m: kutu yerelinden dünyaya, yan_L = F ∘ frame(ex→y, ey→z, ez→x)
  const local: Mat = [0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0], inv = (a: Mat): Mat => { const r = [a[0], a[4], a[8], a[1], a[5], a[9], a[2], a[6], a[10]], t = [a[3], a[7], a[11]]; return [0, 1, 2].flatMap((i) => [r[i * 3]!, r[i * 3 + 1]!, r[i * 3 + 2]!, -(r[i * 3]! * t[0]! + r[i * 3 + 1]! * t[1]! + r[i * 3 + 2]! * t[2]!)]) as Mat; };
  return mul(local, inv(m));
}
/** Dolap ekseninden montaj duruşuna: gövde ya da çekmece kutusu sol yanının üstüne yatar */
export const layPose = (c: Cabinet, sub?: string): Mat => (sub ? mul(LAY, undoDrawer(c.instances.find((i) => i.id === `${sub}_yan_L`)!.m)) : LAY);
/** Ayakların dolap eksenindeki kutuları */
export function legBoxes(c: Cabinet): { min: Vec3; max: Vec3 }[] {
  const { left, W, D } = bodyOf(c.spec, c.mat); if (c.spec.mount === 'wall' || c.spec.space) return [];
  return (W > 800 ? [60, W / 2, W - 60] : [60, W - 60]).flatMap((x) => [70, D - 70].map((y) => ({ min: [left + x - 20, y - 20, -c.mat.leg] as Vec3, max: [left + x + 20, y + 20, 9] as Vec3 })));
}
/** Aynı kurulan çekmece kutularını bir araya getirir */
export function drawerGroups(c: Cabinet): { id: string; names: string[] }[] {
  const o = new Map<string, { id: string; names: string[] }>();
  for (const s of c.subs) { const k = c.instances.filter((i) => i.sub === s.id && i.group === 'drawer').map((i) => i.part).sort().join(), e = o.get(k); if (e) e.names.push(s.name); else o.set(k, { id: s.id, names: [s.name] }); }
  return [...o.values()];
}
const codes = (c: Cabinet, v: Instance[]) => [...new Set(v.map((i) => c.parts.find((p) => p.key === i.part)!.code))].join(', ');
const away = (v: Vec3, k: number): Vec3 => [v[0] * k, v[1] * k, v[2] * k];

/** Gövdenin ya da bir çekmece kutusunun beş adımı */
export function bodySteps(c: Cabinet, sub?: string, section = cev('Gövde')): GuideStep[] {
  const pre = sub ? `${sub}_` : '', inst = c.instances.filter((i) => i.sub === sub && (i.group === 'carcass' || i.group === 'drawer')), size = (i: Instance) => c.parts.find((p) => p.key === i.part)!.size, G = layPose(c, sub);
  const L = inst.find((i) => i.id === `${pre}yan_L`)!, R = inst.find((i) => i.id === `${pre}yan_R`)!, back = inst.find((i) => i.id === `${pre}arka`)!, hs = inst.filter((i) => i !== L && i !== R && i !== back), all = [back, ...hs], tall = sub ? size(L)[1] : c.spec.H;
  const mine = c.screws.filter((s) => s.sub === sub), of = (hosts: Instance[], s: 'L' | 'R') => mine.filter((q) => q.side === `${pre}yan_${s}` && hosts.some((h) => h.id === q.host)).map((q) => q.id), ids = (v: Instance[]) => v.map((i) => i.id);
  // bakana yakın yatay paneller arkadakileri örter
  const near = ids(hs.filter((i) => aabb(mul(G, i.m), size(i)).min[0] > -tall * 0.5)), up = axis(L.m, 2), wide = Math.max(...inst.map((i) => aabb(mul(G, i.m), size(i)).max[2])), drop = (v: Instance[], k: number) => Object.fromEntries(v.map((i) => [i.id, away(up, k)])), rail = hs.some((h) => h.id === 'kusak_on');
  const step = (kind: StepKind, title: string, text: string, x: Partial<GuideStep>): GuideStep => ({ kind, section, title, text, pose: 'yatik', ...(sub ? { sub } : {}), have: [], add: [], from: {}, screws: [], tight: [], ghost: [], ...x });
  return [
    step('yan', cev('Yan paneli yere koy'), cev('Parça {c}. Yuvalı yüz yukarı baksın. Yuvanın kısa kaldığı kenar öndür, sana doğru dursun.', { c: codes(c, [L]) }), { add: [L.id], from: drop([L], Math.min(220, wide * 0.4)) }),
    step('arka', sub ? cev('Çekmece tabanını dik') : cev('Arkalığı dik'), cev('Parça {c} yuvaya girsin, kanalları içeri baksın. Alttaki {n} kanala vida yatır ve sık.', { c: codes(c, [back]), n: of([back], 'L').length }), { have: [L.id], add: [back.id], from: drop([back], wide * 0.6), screws: of([back], 'L') }),
    step('panel', rail ? cev('Alt paneli ve ön kuşağı dik') : hs.length > 2 ? cev('Diğer panelleri dik') : sub ? cev('Ön ve arka parçayı dik') : cev('Alt ve üst paneli dik'), cev('Parça {c}. Kanallar içeride, çentikli kenar önde olsun.{a} Alttaki {n} vidayı sık.', { c: codes(c, hs), a: rail ? cev(' Dar kuşak üst öne gelir.') : '', n: of(hs, 'L').length }), { have: ids([L, back]), add: ids(hs), from: drop(hs, wide * 0.6), screws: of(hs, 'L'), tight: of([back], 'L') }),
    step('kapat', cev('İkinci yanı üstten kapat'), cev('Parça {c}. Yuvalı yüz aşağı baksın. Bütün panellerin yuvaya girdiğinden emin ol.', { c: codes(c, [R]) }), { have: ids([L, ...all]), add: [R.id], from: drop([R], Math.min(220, wide * 0.35)), tight: of(all, 'L'), ghost: near }),
    step('vida', cev('Kalan vidaları sık'), cev('Ön açıklıktan uzan. Üstte {n} vida kaldı. Hepsinde vida olduğunu say: toplam {n2}.', { n: of(all, 'R').length, n2: mine.length }), { have: ids([L, ...all, R]), screws: of(all, 'R'), tight: of(all, 'L'), ghost: [...near, R.id] }),
  ];
}
/** Gövde bittikten sonrası: ayak, görünen panel, ray, raf, kapak */
export function finishSteps(c: Cabinet, section = cev('Yerine yerleştirme')): GuideStep[] {
  const { W, D } = bodyOf(c.spec, c.mat), wall = c.spec.mount === 'wall', of = (g: Instance['group']) => c.instances.filter((i) => i.group === g), ids = (v: Instance[]) => v.map((i) => i.id), role = (i: Instance) => c.parts.find((p) => p.key === i.part)!.role, all = (v: Instance[], d: Vec3) => Object.fromEntries(v.map((i) => [i.id, d]));
  const body = of('carcass'), shelf = of('shelf'), front = of('front'), draw = of('drawer'), cover = of('cover'), have = ids(body), tight = c.screws.filter((s) => !s.sub).map((s) => s.id), o: GuideStep[] = [];
  const step = (kind: StepKind, title: string, text: string, add: Instance[] = [], from: Record<string, Vec3> = {}) => { o.push({ kind, section, title, text, pose: 'dik', have: [...have], add: ids(add), from: Object.fromEntries(add.flatMap((i) => (from[i.id] ? [[i.id, from[i.id]!]] : []))), screws: [], tight: [...tight], ghost: kind === 'kapak' ? [] : [...have, ...ids(add)].filter((i) => i === 'yan_R' || i === 'gorunen_R') }); have.push(...ids(add)); };
  const kinds = [...new Set(c.windows.flatMap((w) => w.kinds))].map((k) => kucult(PASS[k].name)), pass = kinds.length ? cev(' Yerine itmeden önce {a} çıkışının arkalıktaki açıklığa denk geldiğini ölç.', { a: kinds.join(', ') }) : '';
  const top = c.spec.zones.length - 1, lift = isLift(c.spec, { zone: c.spec.zones[top]!, i: top }) ? `kapak_${top}_0` : '';
  const covers = () => { if (cover.length) step('gorunen', cover.length > 1 ? cev('Görünen panelleri tak') : cev('Görünen paneli tak'), cev('Parça {c}. Paneli dolabın dışına daya, gövdedeki deliklerden geçen vidaları içeriden sık. Dışarıdan vida görünmez.{a}', { c: codes(c, cover), a: wall ? '' : cev(' Panel yere 3 mm kala biter.') }), cover, { gorunen_L: [-W * 0.35, 0, 0], gorunen_R: [W * 0.35, 0, 0], gorunen_arka: [0, D * 0.5, 0] }); };
  if (wall) { covers(); step('duvar', cev('İki kişiyle duvara as'), cev('Arkalıktaki dört deliği {a} işaretle. Önce elektrik ve su hattını kontrol et. {a2} uygun dübel ve geniş pullu Ø6 vida kullan.{pass}', { a: c.spec.setback ? cev('kolona') : cev('duvara'), a2: c.spec.setback ? cev('Beton için') : cev('Duvara'), pass })); }
  else { step('ayak', cev('Ayakları tak, ayağa kaldır'), cev('{a} ayağı alt panele vidala; vida 15 mm’yi geçmesin. Ayakları çevirerek dolabı teraziye al.{a2}{a3}{pass}', { a: W > 800 ? cev('Altı') : cev('Dört'), a2: c.spec.mount === 'tall' ? (c.spec.setback ? cev(' Dolabı üst panelden iki emniyet kayışıyla duvara mutlaka bağla, yoksa devrilebilir.') : cev(' Dolabı arkalıktaki iki delikten duvara mutlaka sabitle, yoksa devrilebilir.')) : '', a3: c.spec.setback ? cev(' Arkasından kolon ya da boru geçer: gövdenin arkası duvardan {setback} mm önde kalır, önünü yandaki dolapla hizala.', { setback: Math.round(c.spec.setback) }) : '', pass })); covers(); }
  if (draw.length) { step('cekmece', cev('Rayları ve çekmeceleri tak'), cev('{a} ve kutuyu sür. 16 mm’den uzun vida kullanma, dış yüzü patlatır.', { a: c.mat.fit.slideHoles.length ? cev('Rayın dış parçasını yan paneldeki deliklere, iç parçasını kutuya vidala') : cev('Rayın yerini kendi rayına göre işaretle, sonra dış parçayı yan panele, iç parçayı kutuya vidala') }), draw, all(draw, [0, -D * 0.95, 0])); tight.push(...c.screws.filter((s) => s.sub).map((s) => s.id)); o.at(-1)!.tight = [...tight]; }
  if (shelf.length) step('raf', cev('Rafları yerleştir'), cev('Parça {c}. Her rafa dört pim tak, bantlı kenar öne gelsin.', { c: codes(c, shelf) }), shelf, all(shelf, [0, -D * 0.95, 0]));
  if (front.length) step('kapak', draw.length && !front.some((i) => role(i) === 'door') ? cev('Çekmece önlerini tak') : cev('Kapakları tak'), cev('Parça {c}. {a}{a2}{a3}{a4}{a5}Aralar 3 mm olacak şekilde ayarla.', { c: codes(c, front), a: c.panes.length ? cev('Önce camı kapağın arkasındaki yuvaya şeffaf silikonla yapıştır, bir gün yatık beklet. ') : '', a2: draw.length ? cev('Çekmece önünü kutunun içinden vidala. ') : '', a3: front.some((i) => i.id.startsWith('cihaz_')) ? cev('Cihaz kapaklarını buzdolabının kendi montaj şemasına göre bağla. ') : '', a4: `${front.some((i) => i.id.startsWith('kapak_') && i.id !== lift) ? cev('Menteşeleri yuvalarına oturt, tabanlarını yan paneldeki deliklere vidala. ') : ''}${lift ? cev('Kalkar kapağın menteşe tabanlarını üst paneldeki deliklere vidala. Kapağı bir kişi tutarken amortisörleri kendi şablonuyla iki yana tak. ') : ''}`, a5: front.some((i) => role(i) === 'fixed-front') ? cev('Açılmayan paneli köşebentle içeriden gövdeye bağla. ') : '' }), front, all(front, [0, -D * 0.45, 0]));
  return o;
}
/** Bir dolabın baştan sona bütün adımları */
export function guideSteps(c: Cabinet): GuideStep[] {
  if (c.spec.space || !c.instances.some((i) => i.group === 'carcass')) return [];
  const boxes = drawerGroups(c);
  return [...bodySteps(c), ...boxes.flatMap((g) => bodySteps(c, g.id, boxes.length > 1 ? cev('Çekmece kutusu: {a}', { a: g.names.join(', ') }) : cev('Çekmece kutusu, {n} adet', { n: g.names.length }))), ...finishSteps(c)];
}
/** Vidanın ekseni, uçtan başa: vida bu yönün tersine sıkılır */
export const screwAxis = (m: Mat): Vec3 => axis(m, 2);
