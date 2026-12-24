/** Ölçü birimi her yerde mm. Parça yerelinde z = t işlenen yüzdür ve HER parçada dolabın iç yüzüne bakar. */
export type Vec2 = [number, number];
export type Vec3 = [number, number, number];
/** Satır öncelikli 3x4 dönüşüm: [r00,r01,r02,tx, r10,r11,r12,ty, r20,r21,r22,tz] */
export type Mat = [number, number, number, number, number, number, number, number, number, number, number, number];

/** Freze merkezinin izlediği tek düz çizgi. */
export interface LineOp { kind: 'line'; name: string; tool: number; a: Vec2; b: Vec2; depth: number; through: boolean }
/** Matkap ya da dalma freze. */
export interface HoleOp { kind: 'hole'; name: string; at: Vec2; d: number; depth: number; through: boolean }
/** Boydan boya açılan dikdörtgen pencere (tesisat, havalandırma). `at` sol alt köşe. */
export interface CutoutOp { kind: 'cutout'; name: string; at: Vec2; size: Vec2; r: number }
export type Op = LineOp | HoleOp | CutoutOp;

export type Stock = 'carcass' | 'front';
export type Role = 'side' | 'horizontal' | 'back' | 'shelf' | 'door' | 'drawer-front' | 'fixed-front' | 'plinth' | 'drawer-side' | 'drawer-end' | 'drawer-bottom';
/** Bant çekilen kenarlar: x0 = x=0 kenarı, y1 = y=Y kenarı ... */
export interface Banding { x0: boolean; x1: boolean; y0: boolean; y1: boolean }

export interface Part {
  /** Aynı geometriye sahip parçaların ortak anahtarı */
  key: string;
  /** Üzerine yazılacak kısa numara (ör. "A2"). */
  code: string;
  name: string;
  role: Role;
  /** Bant dahil bitmiş ölçü: [x, y, kalınlık] */
  size: Vec3;
  ops: Op[];
  banding: Banding;
  /** Damarın aktığı yerel eksen */
  grain: 'x' | 'y';
  stock: Stock;
  qty: number;
}
export type Group = 'carcass' | 'shelf' | 'front' | 'drawer' | 'plinth';
export interface Instance { id: string; part: string; name: string; group: Group; m: Mat; /** Bağlı olduğu alt montaj (çekmece kutusu) */ sub?: string }
export interface ScrewInstance { id: string; m: Mat; host: string; side: string; sub?: string }
/** Dolabın içinde yer kaplayan ama bizim üretmediğimiz cihaz */
export interface Ghost { id: string; kind: 'oven' | 'fridge'; at: Vec3; size: Vec3 }

export interface HardwareItem { key: string; name: string; qty: number; unit: 'adet' | 'çift' | 'takım' | 'm'; note?: string }
export interface Notice { level: 'error' | 'warn' | 'info'; code: string; text: string }

export type ZoneKind = 'door' | 'drawers' | 'open' | 'oven' | 'fridge' | 'blank';
export interface Zone {
  kind: ZoneKind;
  /** İç yükseklik; 'auto' kalan yüksekliği alır (dolap başına tam bir tane) */
  h: number | 'auto';
  doors?: 1 | 2;
  hinge?: 'left' | 'right';
  shelves?: number;
  drawers?: number;
  /** false: bu bölmenin üstüne sabit raf konmaz */
  divider?: boolean;
}
export type ModuleType = 'base1' | 'base2' | 'drawer' | 'sink' | 'oven' | 'corner' | 'wall' | 'fridge' | 'pantry';
export type Mount = 'base' | 'wall' | 'tall';
export interface CabinetSpec {
  type: ModuleType;
  mount: Mount;
  W: number; D: number; H: number;
  /** Alttan üste iç bölmeler; aralarına sabit raf girer */
  zones: Zone[];
  top: 'full' | 'rails';
  /** Arkalıkta tesisat penceresi: arkalık sol altından */
  backCutout?: { x: number; z: number; w: number; h: number };
  /** Kör köşe: komşu dolabın önünü kapattığı sabit bölüm */
  blind?: { side: 'left' | 'right'; w: number };
}
export interface Material {
  /** Ölçülen levha kalınlığı */
  t: number;
  /** Kapak ve çekmece önü kalınlığı */
  tFront: number;
  /** Gövde ön kenar bandı ve kapak bandı kalınlığı */
  bandCarcass: number; bandFront: number;
  handle: Handle;
}
/** bar: 128 mm delik aralıklı çubuk kulp, knob: düğme, push: kulpsuz bas-aç */
export type Handle = 'bar' | 'knob' | 'push';
export interface Cabinet {
  spec: CabinetSpec; mat: Material;
  parts: Part[]; instances: Instance[]; screws: ScrewInstance[]; ghosts: Ghost[];
  hardware: HardwareItem[]; notices: Notice[];
  /** Çekmece kutuları: gövdeyle aynı birleşim, yatırılmış küçük dolap */
  subs: { id: string; name: string }[];
}
