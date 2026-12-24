import type { CabinetSpec, ModuleType, Mount } from './types.ts';
export interface ModuleDef { type: ModuleType; name: string; hint: string; mount: Mount; widths: number[]; create: (W?: number) => CabinetSpec }
const def = (type: ModuleType, name: string, hint: string, mount: Mount, W0: number, widths: number[], f: (W: number) => Omit<CabinetSpec, 'type' | 'mount' | 'W'>): ModuleDef => ({ type, name, hint, mount, widths, create: (W = W0) => ({ type, mount, W, ...f(W) }) });

export const MODULES: ModuleDef[] = [
  def('base1', 'Tek kapaklı alt dolap', 'Bir raf, bir kapak', 'base', 450, [300, 400, 450, 500, 600], () => ({ D: 560, H: 720, top: 'full', zones: [{ kind: 'door', h: 'auto', doors: 1, hinge: 'left', shelves: 1 }] })),
  def('base2', 'Çift kapaklı alt dolap', 'Bir raf, iki kapak', 'base', 800, [600, 700, 800, 900], () => ({ D: 560, H: 720, top: 'full', zones: [{ kind: 'door', h: 'auto', doors: 2, shelves: 1 }] })),
  def('drawer', 'Çekmeceli alt dolap', 'Üç eşit çekmece', 'base', 600, [400, 450, 500, 600, 800, 900], () => ({ D: 560, H: 720, top: 'full', zones: [{ kind: 'drawers', h: 'auto', drawers: 3 }] })),
  def('sink', 'Evye dolabı', 'Üstü açık, arkada tesisat penceresi', 'base', 800, [600, 800, 900], (W) => ({ D: 560, H: 720, top: 'rails', zones: [{ kind: 'door', h: 'auto', doors: 2, shelves: 0 }], backCutout: { x: 120, z: 120, w: W - 30 - 240, h: 380 } })),
  def('oven', 'Ankastre fırın dolabı', 'Fırın alt panele oturur, üstte dar ön', 'base', 600, [600], () => ({ D: 560, H: 720, top: 'full', zones: [{ kind: 'oven', h: 595, divider: false }, { kind: 'blank', h: 'auto' }], backCutout: { x: 100, z: 200, w: 370, h: 380 } })),
  def('corner', 'Kör köşe dolabı', 'Komşu dolabın arkasına uzanır', 'base', 1000, [1000, 1100, 1200], (W) => ({ D: 560, H: 720, top: 'full', zones: [{ kind: 'door', h: 'auto', doors: 1, hinge: 'right', shelves: 0 }], blind: { side: 'left', w: Math.min(600, W - 300) } })),
  def('wall', 'Üst dolap', 'Duvara asılır, iki raf', 'wall', 600, [300, 400, 450, 500, 600, 800, 900], (W) => ({ D: 320, H: 720, top: 'full', zones: [{ kind: 'door', h: 'auto', doors: W >= 600 ? 2 : 1, hinge: 'left', shelves: 2 }] })),
  def('fridge', 'Buzdolabı boy dolabı', '1780 mm ankastre buzdolabı', 'tall', 600, [600], () => ({ D: 560, H: 2100, top: 'full', zones: [{ kind: 'fridge', h: 1780 }, { kind: 'door', h: 'auto', doors: 1, hinge: 'left', shelves: 0 }], backCutout: { x: 120, z: 200, w: 330, h: 1400 } })),
  def('pantry', 'Kiler dolabı', 'Beş raf, iki kapak', 'tall', 600, [400, 450, 500, 600], () => ({ D: 560, H: 2100, top: 'full', zones: [{ kind: 'door', h: 1250, doors: 1, hinge: 'left', shelves: 3 }, { kind: 'door', h: 'auto', doors: 1, hinge: 'left', shelves: 2 }] })),
];
export const moduleDef = (t: ModuleType) => MODULES.find((m) => m.type === t)!;
