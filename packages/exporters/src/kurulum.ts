import { cev } from '@acik-dolap/dil';
import { CUP_SCREWS, moduleDef, type Cabinet, type CabinetSpec } from '@acik-dolap/engine';
import { DEFAULT_STYLE, cabinetOf, emptyProject, parseProject, type Item, type Style } from '@acik-dolap/planner';
import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate';

/**
 * Etiketteki QR: telefonla okutunca o dolabın 3D kurulumunu açan bağlantı.
 * Dolabın bütün ölçüleri bağlantının # bölümündedir; tarayıcı bu bölümü sunucuya göndermez ve hiçbir yerde proje saklanmaz.
 * Etiket yıllarca mobilyanın üstünde kalır: 1 numaralı biçim ve SOZLUK bir daha değişmemeli. Yeni biçime 2 de.
 */
export const PUBLIC_SITE = 'https://tahacagrimen.github.io/acik-dolap/';
const SOZLUK = strToU8('"back":true,"left":true,"right":true},"panel":true,"hob":true,"light":true,"blind":{"side":"left","w":"backCutout":{"x":"space":"filler""space":"dishwasher""space":"fridge""type":"corner""type":"tall""type":"sink""type":"wall2""type":"wall1""type":"drawers3""type":"base2""type":"base1","mount":"tall","mount":"wall","mount":"base","W":600,"D":580,"D":320,"H":2070,"H":720,"top":"rails","top":"panel","zones":[{"kind":"oven","h":595},{"kind":"fridge","h":"drawers":3,"h":[{"kind":"drawer","h":180,"shelves":0},{"kind":"open","h":"auto","shelves":1,"doors":2,"hinge":"right","hinge":"left"}],"covers":{"left":true}},"adacayi","beyaz","antrasit","mese","ceviz","knob","push","bar",18,18,100,{"hingeCup":"45x9.5","slideSide":12.7,"slideHoles":[37,165,261,357]}]');
/** Dolap yoksa (baza, LED çıtası) yalnız etiket taşınır */
export interface GuideCard { label: string; /** okutulan parçanın dolap içindeki numarası */ code: string; item?: Item; style: Style }
type Packed = [label: string, code: string, ...([] | [spec: CabinetSpec, front: string, carcass: string, handle: Style['handle'], t: number, tFront: number, leg: number, fit: Style['fit']])];

export function guideLink(site: string, label: string, code: string, c?: { cabinet: Pick<Cabinet, 'spec'>; front: string }, s?: Style): string {
  const q: Packed = c && s ? [label, code, c.cabinet.spec, c.front, s.carcass, s.handle, s.t, s.tFront, s.leg, s.fit] : [label, code];
  let b = ''; for (const v of deflateSync(strToU8(JSON.stringify(q)), { level: 9, dictionary: SOZLUK })) b += String.fromCharCode(v);
  return `${site}#k=1${btoa(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
}
/** Bağlantıdan gelen veri güvenilmezdir: proje dosyasıyla aynı denetimden geçer. Okunamazsa undefined */
export function readGuide(hash: string): GuideCard | undefined {
  const m = /^#k=1([\w-]{1,4000})$/.exec(hash); if (!m) return undefined;
  try {
    const raw = Uint8Array.from(atob(m[1]!.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)), q = JSON.parse(strFromU8(inflateSync(raw, { dictionary: SOZLUK, out: new Uint8Array(40_000) }))) as Packed;
    if (!Array.isArray(q) || typeof q[0] !== 'string' || typeof q[1] !== 'string') return undefined; const label = q[0].slice(0, 12), code = q[1].slice(0, 8); if (q.length < 3) return { label, code, style: structuredClone(DEFAULT_STYLE) };
    const [, , spec, front, carcass, handle, t, tFront, leg, fit] = q as Required<Packed>; if (!moduleDef(spec!.type) || !(fit!.hingeCup in CUP_SCREWS)) return undefined; const e = emptyProject(), p = parseProject({ ...e, items: [{ id: 'k', wall: 0, x: 0, z: 0, spec }], style: { ...e.style, front, carcass, handle, t, tFront, leg, fit } });
    cabinetOf(p, p.items[0]!.spec); return { label, code, item: p.items[0]!, style: p.style };
  } catch { return undefined; }
}
/** Gövdesi olmayan parçaların kısa anlatımı: etiketin baş harfine göre */
export const PIECE_NOTES: Record<'LED' | 'BZ' | 'K' | 'C', [title: string, text: string]> = {
  LED: [cev('LED çıtası'), cev('Köşebentleri çıtanın (LED) arkasındaki deliklere vidala. Çıtayı dolabın altına, gövdenin ön hizasına tut. Köşebentlerin öteki kolunu alttan, alt paneldeki küçük deliklere vidala; vida 15 mm’yi geçmesin. LED profilini çıtanın hemen arkasına yapıştır. Trafoyu ve şebeke bağlantısını elektrikçiye yaptır.')],
  BZ: [cev('Baza'), cev('Bazaları (BZ) en son, ayaklara klipsle; zemine 3 mm boşluk kalır.')],
  K: [cev('Dolgu parçası'), cev('K harfli parçalar duvarla dolap arasını kapatır. Duvar eğriyse boşluğu üstten ve alttan ölç, parçayı duvara bakan kenarından ona göre kes. Köşebentle içeriden yanındaki dolaba bağla.')],
  C: [cev('Cihaz kapağı'), cev('Bu parçanın gövdesi yoktur. Kapağı makinenin kendi montaj şablonuyla bağla.')],
};
export const pieceNote = (label: string) => PIECE_NOTES[label.startsWith('LED') ? 'LED' : label.startsWith('BZ') ? 'BZ' : label.startsWith('K') ? 'K' : 'C'];
