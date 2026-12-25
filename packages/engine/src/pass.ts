import { cev } from '@acik-dolap/dil';
import { JOINT } from './joint.ts';
import type { BackWindow, CabinetSpec, Pass, PassKind } from './types.ts';

/**
 * TESİSAT GEÇİŞLERİ. Su, gider, priz ve gazın geldiği yerde arkalık CNC'de açılır.
 * size: açıklığın alışılmış ölçüsü; need: merkezin çevresinde boş kalması gereken yarı ölçü; out: vana, dirsek ya da fişin duvardan çıkabileceği yer
 */
export const PASS: Record<PassKind, { name: string; size: [number, number]; need: number; out: number }> = {
  water: { name: cev('Su'), size: [250, 120], need: 40, out: 110 }, drain: { name: cev('Gider'), size: [130, 130], need: 40, out: 120 },
  power: { name: cev('Priz'), size: [110, 110], need: 45, out: 70 }, gas: { name: cev('Gaz'), size: [130, 130], need: 40, out: 110 },
};
/** Açıklığın arkalık kenarından en az uzaklığı: vida kanalları bu şerittedir */
export const PASS_EDGE = 60;
interface Zone { z0: number; z1: number }
/** Yakın açıklıklar tek pencerede birleşir: aralarında kırılacak ince şerit kalmaz */
const JOIN = 45;
/**
 * Arkalıkta açılacak pencereler, arkalığın yerelinde. dx: arkalığın sol kenarının dolabın solundan uzaklığı.
 * Kenara ya da sabit rafa denk gelen tesisata yer açılamaz; lost bunları bildirir.
 */
export function backWindows(s: Pick<CabinetSpec, 'pass' | 'backCutout' | 'H'>, U: number, dx: number, zones: Zone[]): { list: BackWindow[]; lost: Pass[] } {
  const list: BackWindow[] = s.backCutout ? [{ ...s.backCutout, kinds: [] }] : [], lost: Pass[] = [], E = PASS_EDGE;
  for (const p of s.pass ?? []) {
    const x = p.x - dx, n = PASS[p.kind].need, q = zones.find((k) => p.z - n >= k.z0 && p.z + n <= k.z1), inWin = list.find((k) => k.x <= x - n && k.x + k.w >= x + n && k.z <= p.z - n && k.z + k.h >= p.z + n);
    if (inWin) { if (!inWin.kinds.includes(p.kind)) inWin.kinds.push(p.kind); continue; }
    const x0 = Math.max(E, x - p.w / 2), x1 = Math.min(U - E, x + p.w / 2), lo = Math.max(E, (q?.z0 ?? 0) + 5), hi = Math.min(s.H - E, (q?.z1 ?? 0) - 5), z0 = Math.max(lo, p.z - p.h / 2), z1 = Math.min(hi, p.z + p.h / 2);
    if (!q || x0 > x - n + 0.01 || x1 < x + n - 0.01 || z0 > p.z - n + 5.01 || z1 < p.z + n - 5.01) { lost.push(p); continue; }
    let w: BackWindow = { x: x0, z: z0, w: x1 - x0, h: z1 - z0, kinds: [p.kind] };
    // aynı gözdeki yakın pencereler birleşir; birleşince büyüyen pencere başka birine yaklaşabilir
    for (let i = 0; i < list.length; i++) {
      const k = list[i]!, same = zones.some((v) => k.z >= v.z0 && k.z + k.h <= v.z1 && w.z >= v.z0 && w.z + w.h <= v.z1); if (!same || k.x > w.x + w.w + JOIN || w.x > k.x + k.w + JOIN || k.z > w.z + w.h + JOIN || w.z > k.z + k.h + JOIN) continue;
      const a = Math.min(k.x, w.x), b = Math.min(k.z, w.z); w = { x: a, z: b, w: Math.max(k.x + k.w, w.x + w.w) - a, h: Math.max(k.z + k.h, w.z + w.h) - b, kinds: [...new Set([...k.kinds, ...w.kinds])] }; list.splice(i, 1); i = -1;
    }
    list.push(w);
  }
  const r = (v: number) => Math.round(v * 10) / 10; return { list: list.map((w) => ({ ...w, x: r(w.x), z: r(w.z), w: r(w.w), h: r(w.h) })), lost };
}
/** Tesisatın arkalıktan dolabın içine girdiği derinlik: çekmece ve raf bu kadar kısalır */
export const passReach = (s: Pick<CabinetSpec, 'setback'>, t: number, kinds: PassKind[]) => Math.max(0, ...kinds.map((k) => PASS[k].out - JOINT.lip - t - (s.setback ?? 0)));
