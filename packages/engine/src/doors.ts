import { HANDLE } from './hardware.ts';
import type { DoorModel, FaceOp, LineOp, Notice, Op, Part, Vec2 } from './types.ts';

/**
 * KAPAK MODELLERİ. Camlı kapak da düz kapak gibi yalnız iç yüzden işlenir.
 * Desenli kapakta menteşe tası, delikler ve dış kesim yine iç yüzden, asıl levhada açılır; desen kapak çevrildikten sonra ayrı bir programla işlenir.
 * Menteşe tası 18 mm kapakta dışta 5 mm bırakır: desen tasın kapladığı ilk 40 mm'ye hiç girmez.
 */
export const DOOR_NAMES: Record<DoorModel, string> = { flat: 'Düz', shaker: 'Çerçeveli', line: 'Çizgili', lambri: 'Lambri', glass: 'Camlı' };
/** frame: çerçevenin genişliği, camlı kapakla aynı; pocket: orta alanın derinliği; line: Ø4 oluğun derinliği; slat: en dar lambri */
export const PATTERN = { frame: 70, narrow: 48, pocket: 6, line: 2.5, slat: 70 } as const;
/** lap: camın pencereyi her yandan aştığı pay; rabbet: yuvanın derinliği; seat: yuva çizgisinin pencere kenarından uzaklığı */
export const GLASS = { frame: 70, rabbet: 5, lap: 7.5, seat: 4.5, t: 4, min: 240 } as const;
/** Dış yüzü işlenen, bu yüzden boyanması gereken modeller */
export const isPattern = (m: DoorModel | undefined): m is 'shaker' | 'line' | 'lambri' => m === 'shaker' || m === 'line' || m === 'lambri';

const line = (name: string, tool: number, a: Vec2, b: Vec2, depth: number): LineOp => ({ kind: 'line', name, tool, a, b, depth, through: false });
const ring = (name: string, tool: number, x0: number, y0: number, x1: number, y1: number, depth: number) => [line(name, tool, [x0, y0], [x1, y0], depth), line(name, tool, [x1, y0], [x1, y1], depth), line(name, tool, [x1, y1], [x0, y1], depth), line(name, tool, [x0, y1], [x0, y0], depth)];

/**
 * Cam penceresi ve arkadaki yuvası. Yuva Ø10 frezeyle dört düz çizgidir; köşesi yuvarlak kalır.
 * Cam her yandan 2 mm boşlukla oturur: kare köşesi yuvanın r5 köşesine değmez (en az 1,46 mm gerekir).
 */
export function glassOps(w: number, h: number): { ops: Op[]; at: Vec2; size: Vec2 } | undefined {
  if (Math.min(w, h) < GLASS.min) return undefined;
  const F = GLASS.frame, s = GLASS.seat, r1 = (v: number) => Math.round(v * 10) / 10;
  return { ops: [...ring('Cam yuvası', 10, F - s, F - s, w - F + s, h - F + s, GLASS.rabbet), { kind: 'cutout', name: 'Cam penceresi', at: [F, F], size: [w - 2 * F, h - 2 * F], r: 5 }], at: [F - GLASS.lap, F - GLASS.lap], size: [r1(w - 2 * F + 2 * GLASS.lap), r1(h - 2 * F + 2 * GLASS.lap)] };
}
/** Lambri çıtasının genişliği */
export const slatOf = (w: number) => w / Math.max(1, Math.floor(w / PATTERN.slat));
/** Kapaktaki kulbun kenardan uzaklığı: çerçevenin ya da ilk çıtanın ortası */
export const handleEdge = (m: DoorModel | undefined, w: number) => (m === 'lambri' ? Math.min(HANDLE.edge + 10, slatOf(w) / 2) : m === 'shaker' || m === 'line' || m === 'glass' ? PATTERN.frame / 2 : HANDLE.edge);

/** Cihazın kendi vidalarıyla bağlanan desenli kapakta ince kalan yer */
export function deviceNote(m: DoorModel | undefined, tFront: number): Notice[] { if (!isPattern(m)) return []; const left = tFront - (m === 'shaker' ? PATTERN.pocket : PATTERN.line); return [{ level: 'warn', code: 'device-door', text: `Desenli cihaz kapağının en ince yeri ${String(left).replace('.', ',')} mm’dir. Cihazın bağlantı vidası kapağa ${Math.floor(left - 2)} mm’den fazla girmemeli.` }]; }
/** Dış yüzdeki işlemin altında, iç yüzden açılan kör deliğe az malzeme kalan yerler. Vida ucu pilotu 2 mm geçer. */
export function thinSpots(p: Pick<Part, 'size' | 'ops' | 'face'>, min = 4.5): string[] {
  const bad: string[] = [], [w, , t] = p.size;
  for (const f of p.face ?? []) for (const o of p.ops) {
    if (o.kind !== 'hole' || o.through) continue; const x = w - o.at[0], y = o.at[1], tip = o.name === 'Ön panel pilotu' ? 2 : 0;
    const [x0, y0, x1, y1] = f.kind === 'pocket' ? [f.at[0], f.at[1], f.at[0] + f.size[0], f.at[1] + f.size[1]] : [Math.min(f.a[0], f.b[0]) - f.tool / 2, Math.min(f.a[1], f.b[1]) - f.tool / 2, Math.max(f.a[0], f.b[0]) + f.tool / 2, Math.max(f.a[1], f.b[1]) + f.tool / 2];
    if (Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1)) < o.d / 2 + 2 && t - o.depth - tip - f.depth < min) bad.push(`${f.name} ile ${o.name}`);
  }
  return [...new Set(bad)];
}
/** Kapağın dış yüzündeki desen. Yer yoksa ya da çekmece vidasına yaklaşıyorsa kapak düz kalır. */
export function faceOps(m: DoorModel | undefined, size: Part['size'], drawer: boolean, ops: Op[]): FaceOp[] {
  const [w, h] = size, ok = (face: FaceOp[]) => !thinSpots({ size, ops, face }).length;
  if (m === 'shaker') { const F = PATTERN.frame; return drawer || Math.min(w, h) - 2 * F < 60 ? [] : [{ kind: 'pocket', name: 'Çerçeve içi', at: [F, F], size: [w - 2 * F, h - 2 * F], depth: PATTERN.pocket, r: 5 }]; }
  if (m === 'line') {
    const at = (q: number) => ring('Çizgi', 4, q, q, w - q, h - q, PATTERN.line);
    for (const q of drawer ? [40, 32, 48, 26, 54] : [PATTERN.frame, PATTERN.narrow]) if (Math.min(w, h) - 2 * q >= (drawer ? 40 : 60) && ok(at(q))) return at(q);
    return [];
  }
  if (m === 'lambri') { const s = slatOf(w), n = Math.round(w / s), o = Array.from({ length: n - 1 }, (_, k) => line('Lambri oluğu', 4, [s * (k + 1), -4], [s * (k + 1), h + 4], PATTERN.line)); return ok(o) ? o : []; }
  return [];
}
