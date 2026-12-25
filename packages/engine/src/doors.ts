import { cev, sayi } from '@acik-dolap/dil';
import { HANDLE, HINGE } from './hardware.ts';
import type { DoorModel, FaceOp, LineOp, Notice, Op, Part, PocketOp, Vec2 } from './types.ts';

/**
 * KAPAK MODELLERİ. Ölçülerin kaynağı docs/kapak-arastirmasi.md.
 * Camlı kapak da düz kapak gibi yalnız iç yüzden işlenir. Desenli kapakta menteşe tası, delikler ve dış kesim yine iç yüzden, asıl levhada açılır;
 * desen kapak çevrildikten sonra ayrı bir programla işlenir. Bütün desenler eldeki Ø10 ve Ø4 parmak frezeyle açılır.
 * Menteşe tası ve çekmece önünün vidası 18 mm kapakta dışta 5 mm bırakır: desen ya bunların üstüne hiç gelmez ya da kapak yeterince kalındır.
 */
export const DOOR_NAMES: Record<DoorModel, string> = { flat: cev('Düz'), line: cev('Çizgili'), shaker: cev('Çerçeveli'), slim: cev('İnce çerçeveli'), step: cev('Kademeli'), arch: cev('Kemerli'), lambri: cev('Lambri'), narrow: cev('Dar lambri'), flute: cev('Çıtalı'), cottage: cev('Çerçeveli lambri'), glass: cev('Camlı'), grid: cev('Kayıtlı cam') };
/** Seçim ekranındaki kümeler */
export const DOOR_GROUPS: readonly { name: string; models: readonly DoorModel[] }[] = [{ name: cev('Sade'), models: ['flat', 'line'] }, { name: cev('Çerçeveli'), models: ['shaker', 'slim', 'step', 'arch'] }, { name: cev('Oluklu'), models: ['lambri', 'narrow', 'flute', 'cottage'] }, { name: cev('Camlı'), models: ['glass', 'grid'] }];
/**
 * frame: çerçevenin genişliği, camlı kapakla aynı. 70 mm'de çekmece önünün vidaları çerçevenin altında kalır.
 * pocket: göbeğin derinliği; line: Ø4 oluğun derinliği; slat ve narrow: en dar lambri; mid: bundan uzun kapağa orta kayıt girer
 */
export const PATTERN = { frame: 70, inner: 48, pocket: 6, line: 2.5, slat: 70, narrow: 45, mid: 1500, base: 720 } as const;
/** wide: 18 mm kapakta tasın dışında kalan çerçeve; thin: tasın üstünden geçebilen kalın kapakta */
export const SLIM = { wide: 45, thin: 20, depth: 3 } as const;
/** Göbeğin kenarındaki ilk basamak */
export const STEP = { w: 12, depth: 3 } as const;
/** Çerçeve içinde lambri: göbek 4 mm, oluğun dibi dış yüzden 6 mm */
export const COTTAGE = { pocket: 4, line: 6, board: 60 } as const;
/** Kemerin yüksekliği: göbek genişliğine oranı ve en çoğu */
export const ARCH = { k: 0.18, max: 60 } as const;
/** Ø10 oluk, 64/3 mm aralık: 128 mm delikli kulbun iki ayağı da çıtanın ortasına oturur. side: 18 mm kapakta tasın dışında kalan düz pay */
export const FLUTE = { tool: 10, pitch: 64 / 3, depth: 3, side: 45, full: 8 } as const;
/** lap: camın pencereyi her yandan aştığı pay; rabbet: yuvanın derinliği; seat: yuva çizgisinin pencere kenarından uzaklığı; bar: kaydın genişliği */
export const GLASS = { frame: 70, rabbet: 5, lap: 7.5, seat: 4.5, t: 4, min: 240, bar: 24, cell: 90 } as const;
/** Kör deliğin ucuyla desenin dibi arasında kalması gereken malzeme */
export const SKIN = 4.5;
/** Dış yüzü işlenen, bu yüzden boyanması gereken modeller */
export const isPattern = (m: DoorModel | undefined) => !!m && m !== 'flat' && !isGlass(m);
export const isGlass = (m: DoorModel | undefined) => m === 'glass' || m === 'grid';
/** Göbeği çerçevenin içinde kalan modeller */
export const isFramed = (m: DoorModel | undefined) => m === 'shaker' || m === 'slim' || m === 'step' || m === 'arch' || m === 'cottage';
/** Desenin en derin yeri */
export const faceDepth = (m: DoorModel | undefined) => (m === 'slim' ? SLIM.depth : m === 'flute' ? FLUTE.depth : m === 'cottage' ? COTTAGE.line : isFramed(m) ? PATTERN.pocket : isPattern(m) ? PATTERN.line : 0);
/** Bu derinlikteki desen menteşe tasının üstünden geçebilir mi */
const overCup = (depth: number, tFront: number) => tFront - HINGE.cupDepth - depth >= SKIN - 1e-6;
export const slimFrame = (tFront: number) => (overCup(SLIM.depth, tFront) ? SLIM.thin : SLIM.wide);

const line = (name: string, tool: number, a: Vec2, b: Vec2, depth: number): LineOp => ({ kind: 'line', name, tool, a, b, depth, through: false });
const ring = (name: string, tool: number, x0: number, y0: number, x1: number, y1: number, depth: number) => [line(name, tool, [x0, y0], [x1, y0], depth), line(name, tool, [x1, y0], [x1, y1], depth), line(name, tool, [x1, y1], [x0, y1], depth), line(name, tool, [x0, y1], [x0, y0], depth)];

/** Cebin çevresi, her yandan `q` kadar içeride; saat yönünün tersine, sol alttan başlar. Kemer ince kirişlerle döner. */
export function pocketPath(o: Pick<PocketOp, 'at' | 'size' | 'arch'>, q = 0, chord = 6): Vec2[] {
  const x0 = o.at[0] + q, y0 = o.at[1] + q, x1 = o.at[0] + o.size[0] - q, y1 = o.at[1] + o.size[1] - q, s = o.arch; if (!s) return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const { c, R } = archOf(o), r = R - q, a = Math.asin(Math.min(1, (x1 - c[0]) / r)), n = Math.max(2, Math.ceil((2 * a * r) / chord));
  return [[x0, y0], [x1, y0], ...Array.from({ length: n + 1 }, (_, i): Vec2 => { const f = a - (2 * a * i) / n; return [c[0] + r * Math.sin(f), c[1] + r * Math.cos(f)]; })];
}
/** Kemerin merkezi ve yarıçapı */
export function archOf(o: Pick<PocketOp, 'at' | 'size' | 'arch'>): { c: Vec2; R: number } { const s = o.arch ?? 0, w = o.size[0], R = (w * w) / 4 / (2 * s) + s / 2; return { c: [o.at[0] + w / 2, o.at[1] + o.size[1] - R], R }; }

/**
 * Cam penceresi ve arkadaki yuvası. Yuva Ø10 frezeyle düz çizgilerdir; köşesi yuvarlak kalır.
 * Cam her yandan 2 mm boşlukla oturur: kare köşesi yuvanın r5 köşesine değmez (en az 1,46 mm gerekir).
 * grid: pencereyi kayıtlar böler. Kayıtların arkası da yuva derinliğinde alçalır, cam tek parça kalır.
 */
export function glassOps(w: number, h: number, grid = false): { ops: Op[]; at: Vec2; size: Vec2 } | undefined {
  if (Math.min(w, h) < GLASS.min) return undefined;
  const F = GLASS.frame, s = GLASS.seat, r1 = (v: number) => Math.round(v * 10) / 10, [nx, ny] = grid ? gridOf(w, h) : [1, 1], B = GLASS.bar, cw = (w - 2 * F - (nx - 1) * B) / nx, ch = (h - 2 * F - (ny - 1) * B) / ny, across = [5 - B / 2, 0, B / 2 - 5], ops: Op[] = ring('Cam yuvası', 10, F - s, F - s, w - F + s, h - F + s, GLASS.rabbet);
  for (let i = 1; i < nx; i++) for (const k of across) { const x = F + i * (cw + B) - B / 2 + k; ops.push(line('Cam yuvası', 10, [x, F - s], [x, h - F + s], GLASS.rabbet)); }
  for (let j = 1; j < ny; j++) for (const k of across) { const y = F + j * (ch + B) - B / 2 + k; ops.push(line('Cam yuvası', 10, [F - s, y], [w - F + s, y], GLASS.rabbet)); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) ops.push({ kind: 'cutout', name: 'Cam penceresi', at: [F + i * (cw + B), F + j * (ch + B)], size: [cw, ch], r: 5 });
  return { ops, at: [F - GLASS.lap, F - GLASS.lap], size: [r1(w - 2 * F + 2 * GLASS.lap), r1(h - 2 * F + 2 * GLASS.lap)] };
}
/** Kayıtlı camda göz sayısı: gözler dik dikdörtgen kalır, 90 mm'den dar göz açılmaz */
export function gridOf(w: number, h: number): [number, number] {
  const iw = w - 2 * GLASS.frame, ih = h - 2 * GLASS.frame, B = GLASS.bar, nx = Math.max(1, Math.min(3, Math.floor((iw + B) / (Math.max(GLASS.cell, iw > 460 ? 130 : 0) + B)), iw > 460 ? 3 : 2)), cw = (iw - (nx - 1) * B) / nx;
  return [nx, Math.max(1, Math.min(Math.floor((ih + B) / (GLASS.cell + B)), Math.max(ih >= 2 * GLASS.cell + B ? 2 : 1, Math.round((ih + B) / (cw * 1.35 + B)))))];
}
const odd = (v: number) => Math.max(1, 2 * Math.round((v - 1) / 2) + 1);
/** Lambri çıtasının genişliği. Dar lambride çıta sayısı tektir: çekmecenin düğme kulbu oluğa denk gelmez. */
export function slatOf(w: number, m: DoorModel | undefined = 'lambri') { if (m !== 'narrow') return w / Math.max(1, Math.floor(w / PATTERN.slat)); const n = Math.max(1, Math.floor(w / PATTERN.narrow)); return w / (n % 2 ? n : n - 1); }
/** Çıtalı kapakta olukların merkezleri: ortada çıta kalır, artan pay iki yana eşit bölünür */
export function fluteAt(w: number, tFront: number): number[] {
  const { pitch, tool, side, full, depth } = FLUTE, m = Math.floor((w / 2 - (overCup(depth, tFront) ? full : side) - tool / 2) / pitch + 0.5);
  return Array.from({ length: 2 * Math.max(0, m) }, (_, i) => w / 2 + (i - m + 0.5) * pitch);
}
/** Kapaktaki kulbun kenardan uzaklığı: çerçevenin, düz payın ya da bir çıtanın ortası. Vida başı 18 mm yan panele değmez. */
export function handleEdge(m: DoorModel | undefined, w: number, tFront = 18): number {
  if (m === 'lambri' || m === 'narrow') return Math.min(HANDLE.edge + 10, slatOf(w, m) / 2);
  if (m === 'slim') return slimFrame(tFront) === SLIM.wide ? 30 : HANDLE.edge;
  if (m === 'flute') { const f = fluteAt(w, tFront); if (!f.length) return HANDLE.edge; if (!overCup(FLUTE.depth, tFront)) return Math.max(26, (f[0]! - FLUTE.tool / 2) / 2); const c = f.map((x) => x + FLUTE.pitch / 2); return c.reduce((a, b) => (Math.abs(b - HANDLE.edge) < Math.abs(a - HANDLE.edge) ? b : a)); }
  return isFramed(m) || m === 'line' || isGlass(m) ? PATTERN.frame / 2 : HANDLE.edge;
}

/**
 * Çekmece önünün vidası öne normalde 13 mm girer. Üstüne desen gelecekse iki yol var:
 * stile: derin göbekli çerçevede vidalar kutunun yanına yaklaşır, çerçevenin altında kalır.
 * sığ desende vida başı kutuya daha az gömülür, ucu öne daha az girer. entry: vidanın öne girdiği boy.
 */
export function drawerFix(m: DoorModel | undefined, tFront: number): { stile: boolean; entry: number } {
  if (!isPattern(m) || m === 'line' || m === 'lambri' || m === 'narrow') return { stile: false, entry: 13 };
  const room = Math.floor(tFront - SKIN - faceDepth(m) + 1e-6);
  return room >= 13 ? { stile: false, entry: 13 } : m === 'slim' || m === 'flute' ? { stile: false, entry: Math.max(9, room) } : { stile: true, entry: 13 };
}

const mm = (v: number) => sayi(v);
/** Cihazın kendi vidalarıyla bağlanan desenli kapakta ince kalan yer */
export function deviceNote(m: DoorModel | undefined, tFront: number): Notice[] { if (!isPattern(m)) return []; const left = tFront - faceDepth(m); return [{ level: 'warn', code: 'device-door', text: cev('Desenli cihaz kapağının en ince yeri {left} mm’dir. Cihazın bağlantı vidası kapağa {a} mm’den fazla girmemeli.', { left: mm(left), a: Math.floor(left - 2) }) }]; }
/** Dış yüzdeki işlemin altında, iç yüzden açılan kör deliğe az malzeme kalan yerler. Vida ucu pilotu 2 mm geçer. */
export function thinSpots(p: Pick<Part, 'size' | 'ops' | 'face'>, min = SKIN): string[] {
  const bad: string[] = [], [w, , t] = p.size;
  for (const f of p.face ?? []) for (const o of p.ops) {
    if (o.kind !== 'hole' || o.through) continue; const x = w - o.at[0], y = o.at[1], tip = o.name === 'Ön panel pilotu' ? 2 : 0;
    const [x0, y0, x1, y1] = f.kind === 'pocket' ? [f.at[0], f.at[1], f.at[0] + f.size[0], f.at[1] + f.size[1]] : [Math.min(f.a[0], f.b[0]) - f.tool / 2, Math.min(f.a[1], f.b[1]) - f.tool / 2, Math.max(f.a[0], f.b[0]) + f.tool / 2, Math.max(f.a[1], f.b[1]) + f.tool / 2];
    if (Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1)) < o.d / 2 + 2 - 1e-6 && t - o.depth - tip - f.depth < min - 1e-6) bad.push(cev('{a} ile {b}', { a: cev(f.name), b: cev(o.name) }));
  }
  return [...new Set(bad)];
}

/** drawer: çekmece önü; lift: kalkar kapak, menteşe tasları üst kaydın arkasında; stile: çekmece önünde en dar yan çerçeve; top: üst ya da boy dolabının en üstteki kapağı, kemer yalnız burada; mid: orta kaydın yüksekliği */
export interface FaceInput { drawer?: boolean; stile?: number; lift?: boolean; top?: boolean; mid?: number }
/** Çerçevenin içindeki göbekler: çekmecede alçak öne yarım kayıt, uzun kapağa orta kayıt */
export function panelsOf(m: DoorModel, w: number, h: number, tFront: number, q: FaceInput = {}): { at: Vec2; size: Vec2 }[] {
  const F = m === 'slim' ? slimFrame(tFront) : PATTERN.frame, S = q.drawer ? Math.max(F, q.stile ?? 0) : F, iw = w - 2 * S; if (iw < 50) return [];
  if (q.drawer) { const R = h - 2 * F >= 90 ? F : F / 2, ih = h - 2 * R; return ih < 60 ? [] : [{ at: [S, R], size: [iw, ih] }]; }
  if (h - 2 * F < 60) return [];
  const T = q.lift && F === SLIM.wide ? 52 : F; if (h <= PATTERN.mid) return [{ at: [F, F], size: [iw, h - F - T] }];
  const c = q.mid !== undefined && q.mid > h * 0.25 && q.mid < h * 0.75 ? q.mid : h / 2;
  return [{ at: [F, F], size: [iw, c - 1.5 * F] }, { at: [F, c + F / 2], size: [iw, h - c - 1.5 * F] }];
}
/** Kapağın dış yüzündeki desen. Yer yoksa ya da bir deliğin üstünde kapak ince kalıyorsa kapak düz kalır. */
export function faceOps(m: DoorModel | undefined, size: Part['size'], q: FaceInput, ops: Op[]): FaceOp[] {
  const [w, h, t] = size, ok = (face: FaceOp[]) => !thinSpots({ size, ops, face }).length, keep = (face: FaceOp[]) => (ok(face) ? face : []);
  if (m === 'line') {
    const at = (v: number) => ring('Çizgi', 4, v, v, w - v, h - v, PATTERN.line);
    for (const v of q.drawer ? [40, 32, 48, 26, 54] : [PATTERN.frame, PATTERN.inner]) if (Math.min(w, h) - 2 * v >= (q.drawer ? 40 : 60) && ok(at(v))) return at(v);
    return [];
  }
  if (m === 'lambri' || m === 'narrow') { const s = slatOf(w, m), n = Math.round(w / s); return keep(Array.from({ length: n - 1 }, (_, k) => line('Lambri oluğu', 4, [s * (k + 1), -4], [s * (k + 1), h + 4], PATTERN.line))); }
  if (m === 'flute') return keep(fluteAt(w, t).map((x) => line('Çıta arası', FLUTE.tool, [x, -FLUTE.tool / 2 - 1], [x, h + FLUTE.tool / 2 + 1], FLUTE.depth)));
  if (!m || !isFramed(m)) return [];
  const P = panelsOf(m, w, h, t, q), pocket = (name: string, at: Vec2, s: Vec2, depth: number, arch?: number): PocketOp => ({ kind: 'pocket', name, at, size: s, depth, r: 5, ...(arch ? { arch } : {}) });
  return keep(P.flatMap(({ at: [x, y], size: [a, b] }, k): FaceOp[] => {
    if (m === 'slim') return [pocket('Çerçeve içi', [x, y], [a, b], SLIM.depth)];
    if (m === 'step') { const s = STEP.w; return [pocket('Basamak', [x, y], [a, b], STEP.depth), ...(Math.min(a, b) - 2 * s >= 30 ? [pocket('Çerçeve içi', [x + s, y + s], [a - 2 * s, b - 2 * s], PATTERN.pocket)] : [])]; }
    if (m === 'cottage') { const n = odd(a / COTTAGE.board), s = a / n; return [pocket('Çerçeve içi', [x, y], [a, b], COTTAGE.pocket), ...Array.from({ length: n - 1 }, (_, i) => line('Lambri oluğu', 4, [x + s * (i + 1), y + 2], [x + s * (i + 1), y + b - 2], COTTAGE.line))]; }
    // kemer yalnız dik göbekte ve en üstteki gözde
    const rise = Math.round(Math.min(ARCH.max, a * ARCH.k)), arch = m === 'arch' && !q.drawer && !!q.top && k === P.length - 1 && b >= a && b - rise >= a * 0.8;
    return [pocket(arch ? 'Kemerli göbek' : 'Çerçeve içi', [x, y], [a, b], PATTERN.pocket, arch ? rise : undefined)];
  }));
}
/** Desenin düz yüze eklediği boyanacak alan, mm²: olukların iki yanı ve ceplerin çevresi. Taban, kaldırılan yüz kadardır. */
export const reliefArea = (face: readonly FaceOp[] = [], w = Infinity, h = Infinity) => face.reduce((a, o) => { const lim = (v: number, m: number) => Math.max(0, Math.min(m, v)); return a + o.depth * (o.kind === 'line' ? 2 * (Math.abs(lim(o.b[0], w) - lim(o.a[0], w)) + Math.abs(lim(o.b[1], h) - lim(o.a[1], h))) : pocketPath(o).reduce((s, p, i, all) => { const q = all[(i + 1) % all.length]!; return s + Math.hypot(q[0] - p[0], q[1] - p[1]); }, 0)); }, 0);
