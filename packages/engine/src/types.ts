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
/** Kapağın dış yüzünde sığ cep (çerçeveli kapak). Köşeleri takımın yarıçapında kalır. arch: üst kenarı bu kadar yükselen yay; ölçü yayın tepesine kadardır */
export interface PocketOp { kind: 'pocket'; name: string; at: Vec2; size: Vec2; depth: number; r: number; arch?: number }
/** Kapak deseni. Kapak çevrilip dış yüzü yukarı gelince ayrı bir programla işlenir: x dış yüze bakanın solundan, derinlik dış yüzden. */
export type FaceOp = LineOp | PocketOp;

export type Stock = 'carcass' | 'front';
export type Role = 'side' | 'horizontal' | 'back' | 'shelf' | 'door' | 'drawer-front' | 'fixed-front' | 'plinth' | 'drawer-side' | 'drawer-end' | 'drawer-bottom' | 'cover' | 'filler' | 'light';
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
  /** Dış yüzdeki desen; yalnız boyanacak kapaklarda */
  face?: FaceOp[];
}
/** cover: açıkta kalan yanı ya da arkayı kapatan, kapak renginde panel */
export type Group = 'carcass' | 'shelf' | 'front' | 'drawer' | 'plinth' | 'cover';
export interface Instance { id: string; part: string; name: string; group: Group; m: Mat; /** Bağlı olduğu alt montaj (çekmece kutusu) */ sub?: string }
export interface ScrewInstance { id: string; m: Mat; host: string; side: string; sub?: string }
/** Dolabın içinde yer kaplayan ama bizim üretmediğimiz cihaz */
export interface Ghost { id: string; kind: 'oven' | 'fridge' | 'dishwasher' | 'washer' | 'range' | 'hood'; at: Vec3; size: Vec3 }

export interface HardwareItem { key: string; name: string; qty: number; unit: 'adet' | 'çift' | 'takım' | 'm'; note?: string }
export interface Notice { level: 'error' | 'warn' | 'info'; code: string; text: string }

export type ZoneKind = 'door' | 'drawers' | 'open' | 'oven' | 'fridge' | 'blank';
export interface Zone {
  kind: ZoneKind;
  /** İç yükseklik; 'auto' kalan yüksekliği alır (dolap başına tam bir tane) */
  h: number | 'auto';
  doors?: 1 | 2;
  /** top: kapak yukarı kalkar. Yalnız üst ve boy dolabının en üst bölmesinde, tek kapakta */
  hinge?: 'left' | 'right' | 'top';
  shelves?: number;
  drawers?: number;
  /** 'topSmall': en üstteki çekmece alçak, alttakiler yüksek */
  split?: 'equal' | 'topSmall';
  /** false: bu bölmenin üstüne sabit raf konmaz */
  divider?: boolean;
}
export type ModuleType =
  | 'base1' | 'base2' | 'drawer' | 'combo' | 'sink' | 'oven' | 'corner'
  | 'wall' | 'wallShort' | 'wallLift' | 'wallOpen' | 'wallCorner'
  | 'fridge' | 'pantry' | 'tallOven'
  | 'dishwasher' | 'washer' | 'range' | 'fridgeFree' | 'hood' | 'filler';
/** Gövdesi olmayan yerler: cihaz boşluğu ya da dolgu parçası */
export type Space = 'dishwasher' | 'washer' | 'range' | 'fridge' | 'hood' | 'filler';
export type Mount = 'base' | 'wall' | 'tall';
/** Kayıtlı projelerde ve basılmış etiketlerde bu adlar durur: yenisi eklenir, eskisi değişmez. Anlamları doors.ts içinde. */
export type DoorModel = 'flat' | 'shaker' | 'line' | 'lambri' | 'glass' | 'slim' | 'step' | 'arch' | 'narrow' | 'flute' | 'cottage' | 'grid';
export type PassKind = 'water' | 'drain' | 'power' | 'gas';
/** Dolabın arkasındaki tesisat noktası: x dolabın solundan, z altından ölçülen merkez; w ve h açıklığın ölçüsü */
export interface Pass { kind: PassKind; x: number; z: number; w: number; h: number }
export interface CabinetSpec {
  type: ModuleType;
  mount: Mount;
  /** Dıştan dışa ölçü. Görünen yan ve arka paneller bu ölçünün içindedir; gövde o kadar küçülür. */
  W: number; D: number; H: number;
  /** Alttan üste iç bölmeler; aralarına sabit raf girer */
  zones: Zone[];
  /** rails: üst panel yok, önde dik kuşak var; evye gözü ve ocak gövdesi için yer açılır */
  top: 'full' | 'rails';
  /** Arkalıkta tesisat penceresi: arkalık sol altından */
  backCutout?: { x: number; z: number; w: number; h: number };
  /** Kör köşe: komşu dolabın önünü kapattığı sabit bölüm */
  blind?: { side: 'left' | 'right'; w: number };
  /** Açıkta kalan yüzleri kapatan, kapak renginde paneller */
  covers?: { left?: boolean; right?: boolean; back?: boolean };
  /** Tezgâhta bu dolabın üstünde ankastre ocak var */
  hob?: boolean;
  /** Üst dolabın altında, LED'i gizleyen çıta var */
  light?: boolean;
  /** Verilirse gövde üretilmez */
  space?: Space;
  /** Bulaşık makinesinin önüne kapak renginde panel */
  panel?: boolean;
  /** Kapak modeli; yoksa düz */
  door?: DoorModel;
  /** Kapak rengindeki parçalar ham MDF'den kesilip boyanır: bant çekilmez */
  paint?: boolean;
  /** Arkalıkta yeri açılacak tesisat. Planlayıcı odadan hesaplar. */
  pass?: Pass[];
  /** Arkada kolon ya da boru var: gövdenin arkası duvardan bu kadar önde durur, ön yüz yerinde kalır */
  setback?: number;
  /** Kolonun önüne asılan üst dolapta kolonun dolaba göre aralığı: duvar vidaları buraya gelir */
  hang?: [number, number];
}
/** Menteşe tasının vida düzeni: iki vida arası × tas merkezinden uzaklık. none: vida deliği açılmaz */
export type HingeCup = '45x9.5' | '48x6' | '52x5.5' | 'none';
export interface Fittings {
  hingeCup: HingeCup;
  /** Çekmece rayının yan boşluğu, tek taraf */
  slideSide: number;
  /** Ray deliklerinin gövde önünden uzaklığı; boşsa ray delikleri açılmaz */
  slideHoles: number[];
}
export interface Material {
  /** Ölçülen levha kalınlığı */
  t: number;
  /** Kapak ve çekmece önü kalınlığı */
  tFront: number;
  /** Gövde ön kenar bandı ve kapak bandı kalınlığı */
  bandCarcass: number; bandFront: number;
  handle: Handle;
  /** Ayak yüksekliği: alt ve boy dolaplarının yerden uzaklığı */
  leg: number;
  fit: Fittings;
}
/** Camlı kapağın camı: kapağın yerelinde sol alt köşesi ve ölçüsü */
export interface Pane { id: string; door: string; at: Vec2; size: Vec2 }
/** bar: 128 mm delik aralıklı çubuk kulp, knob: düğme, push: kulpsuz bas-aç */
export type Handle = 'bar' | 'knob' | 'push';
export interface Cabinet {
  spec: CabinetSpec; mat: Material;
  parts: Part[]; instances: Instance[]; screws: ScrewInstance[]; ghosts: Ghost[];
  hardware: HardwareItem[]; notices: Notice[];
  /** Çekmece kutuları: gövdeyle aynı birleşim, yatırılmış küçük dolap */
  subs: { id: string; name: string }[];
  panes: Pane[];
  /** Arkalıkta açılan yerler, arkalığın yerelinde */
  windows: BackWindow[];
}
/** kinds: içinden geçen tesisat; boşsa modülün kendi penceresi */
export interface BackWindow { x: number; z: number; w: number; h: number; kinds: PassKind[] }
