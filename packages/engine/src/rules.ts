import { drawerLayout, hingeEnd, openTop, type ZoneBox } from './cabinet.ts';
import { conflicts } from './conflicts.ts';
import { FRONT_RAIL, JOINT } from './joint.ts';
import type { CabinetSpec, Material, Notice, Part, Space } from './types.ts';

type Range = readonly [number, number];
export interface Limits { W: Range; D: Range; H: Range }
/** Ölçü sınırları. Geometri denetimi bu aralıkta koşar (packages/geometry/test). */
export const LIMITS = {
  base: { W: [300, 1200], D: [320, 620], H: [500, 900] }, wall: { W: [300, 900], D: [300, 400], H: [360, 1000] }, tall: { W: [400, 900], D: [320, 620], H: [1400, 2400] },
} as const;
const SPACES: Record<Exclude<Space, 'filler'>, Limits> = {
  dishwasher: { W: [440, 620], D: [500, 620], H: [690, 900] }, washer: { W: [450, 720], D: [400, 700], H: [690, 900] }, range: { W: [500, 1000], D: [500, 700], H: [690, 900] },
  fridge: { W: [500, 1000], D: [500, 800], H: [1400, 2200] }, hood: { W: [400, 1200], D: [250, 600], H: [60, 1200] },
};
export function limitsOf(s: Pick<CabinetSpec, 'mount' | 'space'>): Limits {
  if (!s.space) return LIMITS[s.mount];
  return s.space === 'filler' ? { ...LIMITS[s.mount], W: [30, 250] } : SPACES[s.space];
}
/** Kolonun önünde kısalan gövdenin en az derinliği. Aynı birleşim bu sığlıkta da geometri denetiminden geçer. */
export const SHALLOW = { base: 260, tall: 260, wall: 200 } as const;
/** Basit mesnetli rafın 50 kg/m² yükte, sünme payı ×1,6 ile orta sehimi (mm). E = 2500 N/mm² varsayım. */
export const shelfSag = (span: number, t: number, kgm2 = 50) => (1.6 * 5 * ((kgm2 * 9.81) / 1e6) * span ** 4) / (384 * 2500 * (t ** 3 / 12));

/** Görünen panelin vidası gövdenin içinden girer; daha ince levhada ucu dışarı çıkar */
export const COVER_MIN = 15.5;

type Add = (level: Notice['level'], code: string, text: string) => void;
const collect = (): [Notice[], Add] => { const o: Notice[] = []; return [o, (level, code, text) => o.push({ level, code, text })]; };
function sizes(s: CabinetSpec, add: Add) {
  const o = limitsOf(s), l = s.setback && !s.space ? { ...o, D: [SHALLOW[s.mount], o.D[1]] as const } : o;
  for (const [k, ad] of [['W', 'Genişlik'], ['D', 'Derinlik'], ['H', 'Yükseklik']] as const) if (s[k] < l[k][0] || s[k] > l[k][1]) add('error', `size-${k}`, `${ad} ${l[k][0]}–${l[k][1]} mm arasında olmalı.`);
}
/** s: görünen paneller düşülmüş gövde */
export function check(s: CabinetSpec, m: Material, zones: ZoneBox[], parts: Part[]): Notice[] {
  const [o, add] = collect(), open = openTop(s);
  sizes(s, add);
  if (m.t < JOINT.tMin || m.t > JOINT.tMax) add('error', 'thickness', `Birleşim ${JOINT.tMin}–${JOINT.tMax} mm levha için doğrulandı.`);
  if (open && s.mount !== 'base') add('error', 'open-top', 'Ocak ve evye yalnız alt dolaba konur.');
  for (const q of zones) {
    const h = q.z1 - q.z0, shelves = q.zone.kind === 'door' || q.zone.kind === 'open' ? q.zone.shelves ?? 0 : 0;
    if (h < 40) add('error', 'zone', 'Bölmeler dolaba sığmıyor. Yüksekliği artır ya da bir bölmeyi küçült.');
    else if (h < 80 && zones.length > 1 && q.zone.divider !== false && zones[q.i - 1]?.zone.divider !== false) add('error', 'zone-min', 'Bölme en az 80 mm yüksek olmalı; daha alçağında tornavida vidalara ulaşmıyor.');
    if (q.zone.kind === 'drawers') {
      const rows = drawerLayout(q, s.H, open), top = open && q.i === zones.length - 1;
      if (s.W < 350) add('error', 'drawer-w', 'Çekmeceli dolap en az 350 mm geniş olmalı; daha darında çekmece kutusunun içine tornavida sığmıyor.');
      if (rows.some((r) => r.f1 - r.f0 < 164.99 || r.h < 110)) add('error', 'drawer', top ? 'Üst çekmece ön kuşağın altına sığmıyor. Çekmece sayısını azalt.' : 'Çekmece başına en az 165 mm yükseklik gerekir. Çekmece sayısını azalt.');
    }
    if (q.zone.kind === 'door' && open && q.i === zones.length - 1 && (q.f1 - q.f0) * 0.27 < hingeEnd(s, q)) add('error', 'rail-hinge', 'Ocak ya da evye altında üstteki kapak en az 505 mm yüksek olmalı; daha kısasında menteşe ön kuşağa çarpıyor.');
    if (q.zone.kind === 'oven' && open && q.z1 - 2 > s.H - FRONT_RAIL.h) add('error', 'oven-rail', `Ocak için öne konan kuşak fırına çarpıyor. Dolabı en az ${Math.ceil(q.z1 - 2 + FRONT_RAIL.h)} mm yüksek yap ya da ocağı kaldır.`);
    if (q.zone.kind === 'oven' && (h < 590 || h > 605)) add('warn', 'oven', 'Ankastre fırın boşluğu genelde 595–600 mm’dir. Cihazın montaj ölçüsünü kontrol et.');
    if (q.zone.kind === 'oven' && s.W !== 600) add('warn', 'oven-w', 'Standart ankastre fırın 600 mm genişlikte dolap ister.');
    if (shelves > 0 && h / (shelves + 1) < 100) add('error', 'shelf-pitch', 'Raflar arasında en az 100 mm kalmalı. Raf sayısını azalt.');
    if (q.zone.kind === 'fridge') add('warn', 'fridge', 'Cihaz kapağının bölünme yeri ve havalandırma buzdolabına göre değişir. Kesmeden önce cihazın montaj şemasıyla karşılaştır.');
    if (shelves > 0) { const span = s.W - 2 * m.t, d = shelfSag(span, m.t); if (d > span / 250) add('warn', 'sag', `Raflar dolu yükte yaklaşık ${d.toFixed(1).replace('.', ',')} mm sarkabilir. Rafı kaldır ya da dolabı daralt.`); }
  }
  if (s.blind && s.W - s.blind.w < 300) add('error', 'blind', 'Kör köşede kapak için en az 300 mm açıklık kalmalı.');
  if (s.blind && s.zones.some((z) => (z.doors ?? 1) === 1 && (z.hinge ?? 'left') === s.blind!.side)) add('error', 'blind-hinge', 'Kör köşede menteşe kör tarafın karşısında olmalı.');
  if (s.covers?.left || s.covers?.right || s.covers?.back) {
    if (m.tFront < COVER_MIN) add('error', 'cover-t', 'Görünen panel için kapak levhası en az 15,5 mm olmalı; daha incesinde vida dışarı çıkar.');
    const holes = parts.filter((p) => p.role === 'cover').some((p) => p.ops.length < 4);
    if (holes) add('error', 'cover-holes', 'Görünen panelin vidalarına yer kalmadı. Raf ya da çekmece sayısını azalt.');
  }
  const clash = conflicts({ parts });
  if (clash.length) add('error', 'ops', `Delikler çakışıyor (${clash[0]}${clash.length > 1 ? ` ve ${clash.length - 1} yer daha` : ''}). Bölme yüksekliğini ya da raf sayısını biraz değiştir.`);
  if (s.mount === 'wall') add('warn', 'hang', 'Asılı yük testi yapılmadı. Hesaba göre ilk hedef yük 60 kg.');
  if (s.mount === 'tall') add('warn', 'tall', 'Boy dolabı duvara sabitlenmeli. Bu boyda yük hesabı yapılmadı.');
  if (s.mount === 'base' && s.W > 900) add('warn', 'wide', '900 mm’den geniş gövdenin yük hesabı yapılmadı.');
  return o;
}
/** Cihaz boşlukları ve dolgu parçası */
export function checkSpace(s: CabinetSpec, m: Material): Notice[] {
  const [o, add] = collect(), under = s.H + m.leg;
  sizes(s, add);
  if (s.space === 'washer' && under < 855) add('warn', 'washer-h', `Çamaşır makinesi genelde 850 mm yüksektir, tezgâh altı ise ${under} mm. Ayak yüksekliğini artır ya da makineyi ölç.`);
  if (s.space === 'dishwasher') {
    if (under < 815) add('warn', 'dishwasher-h', `Bulaşık makinesi genelde en az 815 mm yükseklik ister, burada ${under} mm var.`);
    if (s.panel) add('warn', 'dishwasher-panel', 'Makine kapağının ölçüsü ve bağlantısı markaya göre değişir. Kesmeden önce makinenin montaj şemasıyla karşılaştır.');
  }
  return o;
}
