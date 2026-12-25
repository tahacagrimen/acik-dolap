import { cev } from '@acik-dolap/dil';
import type { CabinetSpec, ModuleType, Mount } from './types.ts';
/** Paletteki bölüm. device: gövdesi olmayan yerler */
export type ModuleGroup = Mount | 'device';
export interface ModuleDef { type: ModuleType; name: string; hint: string; mount: Mount; group: ModuleGroup; widths: number[]; create: (W?: number) => CabinetSpec }
type Rest = Omit<CabinetSpec, 'type' | 'mount' | 'W'>;
const def = (type: ModuleType, name: string, hint: string, mount: Mount, W0: number, widths: number[], f: (W: number) => Rest, group: ModuleGroup = mount): ModuleDef => ({ type, name, hint, mount, group, widths, create: (W = W0) => ({ type, mount, W, ...f(W) }) });
const base = (x: Partial<Rest> & Pick<Rest, 'zones'>): Rest => ({ D: 560, H: 720, top: 'full', ...x }), wall = (x: Partial<Rest> & Pick<Rest, 'zones'>): Rest => ({ D: 320, H: 720, top: 'full', ...x }), tall = (x: Partial<Rest> & Pick<Rest, 'zones'>): Rest => ({ D: 560, H: 2100, top: 'full', ...x });
const EMPTY: Rest['zones'] = [{ kind: 'open', h: 'auto', shelves: 0 }], doors = (W: number): 1 | 2 => (W >= 600 ? 2 : 1);

export const MODULES: ModuleDef[] = [
  def('base1', cev('Tek kapaklı alt dolap'), cev('Bir raf, bir kapak'), 'base', 450, [300, 400, 450, 500, 600], () => base({ zones: [{ kind: 'door', h: 'auto', doors: 1, hinge: 'left', shelves: 1 }] })),
  def('base2', cev('Çift kapaklı alt dolap'), cev('Bir raf, iki kapak'), 'base', 800, [600, 700, 800, 900], () => base({ zones: [{ kind: 'door', h: 'auto', doors: 2, shelves: 1 }] })),
  def('drawer', cev('Çekmeceli alt dolap'), cev('Üç çekmece'), 'base', 600, [400, 450, 500, 600, 800, 900], () => base({ zones: [{ kind: 'drawers', h: 'auto', drawers: 3 }] })),
  def('combo', cev('Çekmece ve kapak'), cev('Üstte çekmece, altta raf'), 'base', 500, [400, 450, 500, 600, 800], (W) => base({ zones: [{ kind: 'door', h: 'auto', doors: doors(W), hinge: 'left', shelves: 1 }, { kind: 'drawers', h: 140, drawers: 1 }] })),
  def('sink', cev('Evye dolabı'), cev('Üstü açık, arkada tesisat penceresi'), 'base', 800, [600, 800, 900], (W) => base({ top: 'rails', zones: [{ kind: 'door', h: 'auto', doors: 2, shelves: 0 }], backCutout: { x: 120, z: 120, w: W - 30 - 240, h: 380 } })),
  def('oven', cev('Ankastre fırın dolabı'), cev('Fırın alt panele oturur, üstünde ocak'), 'base', 600, [600], () => base({ hob: true, zones: [{ kind: 'oven', h: 595, divider: false }, { kind: 'blank', h: 'auto' }], backCutout: { x: 100, z: 200, w: 370, h: 380 } })),
  def('corner', cev('Kör köşe dolabı'), cev('Komşu dolabın arkasına uzanır'), 'base', 1000, [1000, 1100, 1200], (W) => base({ zones: [{ kind: 'door', h: 'auto', doors: 1, hinge: 'right', shelves: 0 }], blind: { side: 'left', w: Math.min(600, W - 300) } })),
  def('wall', cev('Üst dolap'), cev('Duvara asılır, iki raf'), 'wall', 600, [300, 400, 450, 500, 600, 800, 900], (W) => wall({ zones: [{ kind: 'door', h: 'auto', doors: doors(W), hinge: 'left', shelves: 2 }] })),
  def('wallShort', cev('Kısa üst dolap'), cev('Davlumbaz ya da buzdolabı üstüne'), 'wall', 600, [450, 500, 600, 700, 800, 900], (W) => wall({ H: 360, zones: [{ kind: 'door', h: 'auto', doors: doors(W), hinge: 'left', shelves: 0 }] })),
  def('wallLift', cev('Kalkar kapaklı üst dolap'), cev('Kısa dolap, kapağı yukarı açılır'), 'wall', 600, [450, 500, 600, 700, 800, 900], () => wall({ H: 360, zones: [{ kind: 'door', h: 'auto', doors: 1, hinge: 'top', shelves: 0 }] })),
  def('wallOpen', cev('Açık üst raf'), cev('Kapaksız, iki raf'), 'wall', 400, [300, 400, 500, 600, 800], () => wall({ zones: [{ kind: 'open', h: 'auto', shelves: 2 }] })),
  def('wallCorner', cev('Kör köşe üst dolap'), cev('Komşu üst dolabın arkasına uzanır'), 'wall', 700, [700, 800, 900], (W) => wall({ zones: [{ kind: 'door', h: 'auto', doors: 1, hinge: 'right', shelves: 2 }], blind: { side: 'left', w: Math.min(370, W - 300) } })),
  def('fridge', cev('Buzdolabı boy dolabı'), cev('1780 mm ankastre buzdolabı'), 'tall', 600, [600], () => tall({ zones: [{ kind: 'fridge', h: 1780 }, { kind: 'door', h: 'auto', doors: 1, hinge: 'left', shelves: 0 }], backCutout: { x: 120, z: 200, w: 330, h: 1400 } })),
  def('tallOven', cev('Boy fırın dolabı'), cev('Göz hizasında fırın, altta çekmece'), 'tall', 600, [600], () => tall({ zones: [{ kind: 'drawers', h: 400, drawers: 2 }, { kind: 'oven', h: 595 }, { kind: 'door', h: 'auto', doors: 1, hinge: 'left', shelves: 2 }], backCutout: { x: 120, z: 560, w: 330, h: 380 } })),
  def('pantry', cev('Kiler dolabı'), cev('Beş raf, iki kapak'), 'tall', 600, [400, 450, 500, 600], () => tall({ zones: [{ kind: 'door', h: 1250, doors: 1, hinge: 'left', shelves: 3 }, { kind: 'door', h: 'auto', doors: 1, hinge: 'left', shelves: 2 }] })),
  def('dishwasher', cev('Bulaşık makinesi yeri'), cev('Ankastre, kapak panelli'), 'base', 600, [450, 600], () => base({ zones: EMPTY, space: 'dishwasher', panel: true }), 'device'),
  def('washer', cev('Çamaşır makinesi yeri'), cev('Tezgâh altı'), 'base', 620, [620, 650], () => base({ zones: EMPTY, space: 'washer' }), 'device'),
  def('range', cev('Solo fırınlı ocak yeri'), cev('Tezgâh burada kesilir'), 'base', 600, [500, 600, 900], () => base({ D: 600, zones: EMPTY, space: 'range' }), 'device'),
  def('fridgeFree', cev('Solo buzdolabı yeri'), cev('Kendi ölçünü gir'), 'tall', 700, [600, 700, 800, 900], () => tall({ D: 700, H: 1850, zones: EMPTY, space: 'fridge' }), 'device'),
  def('hood', cev('Davlumbaz'), cev('Ocağın üstüne'), 'wall', 600, [600, 900], () => wall({ D: 480, H: 500, zones: EMPTY, space: 'hood' }), 'device'),
  def('filler', cev('Dolgu parçası'), cev('Dolap ile duvar arasını kapatır'), 'base', 50, [30, 50, 80, 100, 150], () => base({ zones: EMPTY, space: 'filler' }), 'device'),
];
export const moduleDef = (t: ModuleType) => MODULES.find((m) => m.type === t)!;
