import type { ZoneBox } from './cabinet.ts';
import { conflicts } from './conflicts.ts';
import { JOINT } from './joint.ts';
import type { CabinetSpec, Material, Notice, Part } from './types.ts';

/** Ölçü sınırları. Geometri denetimi bu aralıkta koşar (packages/geometry/test). */
export const LIMITS = {
  base: { W: [300, 1200], D: [320, 620], H: [500, 900] }, wall: { W: [300, 900], D: [300, 400], H: [360, 1000] }, tall: { W: [400, 900], D: [320, 620], H: [1400, 2400] },
} as const;
/** Basit mesnetli rafın 50 kg/m² yükte, sünme payı ×1,6 ile orta sehimi (mm). E = 2500 N/mm² varsayım. */
export const shelfSag = (span: number, t: number, kgm2 = 50) => (1.6 * 5 * ((kgm2 * 9.81) / 1e6) * span ** 4) / (384 * 2500 * (t ** 3 / 12));

export function check(s: CabinetSpec, m: Material, zones: ZoneBox[], parts: Part[]): Notice[] {
  const o: Notice[] = [], add = (level: Notice['level'], code: string, text: string) => o.push({ level, code, text }), l = LIMITS[s.mount];
  for (const [k, ad] of [['W', 'Genişlik'], ['D', 'Derinlik'], ['H', 'Yükseklik']] as const) if (s[k] < l[k][0] || s[k] > l[k][1]) add('error', `size-${k}`, `${ad} ${l[k][0]}–${l[k][1]} mm arasında olmalı.`);
  if (m.t < JOINT.tMin || m.t > JOINT.tMax) add('error', 'thickness', `Birleşim ${JOINT.tMin}–${JOINT.tMax} mm levha için doğrulandı.`);
  for (const q of zones) {
    const h = q.z1 - q.z0;
    if (h < 40) add('error', 'zone', 'Bölmeler dolaba sığmıyor. Yüksekliği artır ya da bir bölmeyi küçült.');
    else if (h < 80 && zones.length > 1 && q.zone.divider !== false && zones[q.i - 1]?.zone.divider !== false) add('error', 'zone-min', 'Bölme en az 80 mm yüksek olmalı; daha alçağında tornavida vidalara ulaşmıyor.');
    if (q.zone.kind === 'drawers' && s.W < 350) add('error', 'drawer-w', 'Çekmeceli dolap en az 350 mm geniş olmalı; daha darında çekmece kutusunun içine tornavida sığmıyor.');
    if (q.zone.kind === 'drawers' && (q.f1 - q.f0) / Math.max(1, q.zone.drawers ?? 3) < 165) add('error', 'drawer', 'Çekmece başına en az 165 mm yükseklik gerekir. Çekmece sayısını azalt.');
    if (q.zone.kind === 'oven' && (h < 590 || h > 605)) add('warn', 'oven', 'Ankastre fırın boşluğu genelde 595–600 mm’dir. Cihazın montaj ölçüsünü kontrol et.');
    if (q.zone.kind === 'oven' && s.W !== 600) add('warn', 'oven-w', 'Standart ankastre fırın 600 mm genişlikte dolap ister.');
    if ((q.zone.kind === 'door' || q.zone.kind === 'open') && (q.zone.shelves ?? 0) > 0 && h / (q.zone.shelves! + 1) < 100) add('error', 'shelf-pitch', 'Raflar arasında en az 100 mm kalmalı. Raf sayısını azalt.');
    if (q.zone.kind === 'fridge') add('warn', 'fridge', 'Cihaz kapağının bölünme yeri ve havalandırma buzdolabına göre değişir. Kesmeden önce cihazın montaj şemasıyla karşılaştır.');
    if ((q.zone.kind === 'door' || q.zone.kind === 'open') && (q.zone.shelves ?? 0) > 0) { const span = s.W - 2 * m.t, d = shelfSag(span, m.t); if (d > span / 250) add('warn', 'sag', `Raflar dolu yükte yaklaşık ${d.toFixed(1).replace('.', ',')} mm sarkabilir. Rafı kaldır ya da dolabı daralt.`); }
  }
  if (s.blind && s.W - s.blind.w < 300) add('error', 'blind', 'Kör köşede kapak için en az 300 mm açıklık kalmalı.');
  if (s.blind && s.zones.some((z) => (z.doors ?? 1) === 1 && (z.hinge ?? 'left') === s.blind!.side)) add('error', 'blind-hinge', 'Kör köşede menteşe kör tarafın karşısında olmalı.');
  const clash = conflicts({ parts });
  if (clash.length) add('error', 'ops', `Delikler çakışıyor (${clash[0]}${clash.length > 1 ? ` ve ${clash.length - 1} yer daha` : ''}). Bölme yüksekliğini ya da raf sayısını biraz değiştir.`);
  if (s.mount === 'wall') add('warn', 'hang', 'Asılı yük testi yapılmadı. Hesaba göre ilk hedef yük 60 kg.');
  if (s.mount === 'tall') add('warn', 'tall', 'Boy dolabı duvara sabitlenmeli. Bu boyda yük hesabı yapılmadı.');
  if (s.mount === 'base' && s.W > 900) add('warn', 'wide', '900 mm’den geniş gövdenin yük hesabı yapılmadı.');
  return o;
}
