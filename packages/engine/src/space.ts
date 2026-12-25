import { cev } from '@acik-dolap/dil';
import { Builder } from './carcass.ts';
import { deviceNote, faceOps, isFramed, isPattern, PATTERN, SLIM, slimFrame } from './doors.ts';
import { FRONT, HANDLE, HANDLE_NAMES } from './hardware.ts';
import { handleOps, numbered } from './cabinet.ts';
import { frame } from './mat.ts';
import { checkSpace } from './rules.ts';
import type { Cabinet, CabinetSpec, Ghost, HardwareItem, Material } from './types.ts';

/** Gövdesi olmayan yerler: cihaz boşluğu yer tutar, bulaşık makinesi paneli ve dolgu parçası üretilir. */
export function buildSpace(spec: CabinetSpec, mat: Material): Cabinet {
  const { W, D, H, space } = spec, { tFront, leg } = mat, b = new Builder(), g = FRONT.gap / 2, ghosts: Ghost[] = [], hardware: HardwareItem[] = [], on = !(spec.paint || isPattern(spec.door)), size: [number, number, number] = [W - 2 * g, H - 2 * g, tFront];
  const front = (id: string, name: string, role: 'door' | 'filler', ops: Parameters<Builder['add']>[0]['ops'] = []) => b.add({ name, role, size, ops, band: { x0: on, x1: on, y0: on, y1: on }, stock: 'front', face: role === 'door' ? faceOps(spec.door, size, {}, ops ?? []) : [] }, id, frame([-1, 0, 0], [0, 0, 1], [0, 1, 0], [W - g, -FRONT.bumper - tFront, g]), 'front');
  const ghost = (kind: Ghost['kind'], y0: number, z0: number, z1: number, inset = 2) => ghosts.push({ id: kind, kind, at: [inset, y0, z0], size: [W - 2 * inset, D - 10 - y0, z1 - z0] });
  if (space === 'filler') {
    front('dolgu', cev('Dolgu parçası'), 'filler');
    hardware.push({ key: 'kosebent', name: cev('Köşebent 30×30'), qty: Math.max(3, Math.ceil(H / 350)), unit: 'adet', note: cev('Dolgu parçasını yanındaki dolaba bağlar; dolabı yerine itmeden tak') });
  }
  if (space === 'dishwasher') {
    ghost('dishwasher', spec.panel ? 0 : -FRONT.bumper - tFront, -leg + 5, H - 4);
    if (spec.panel) { front('makine_kapagi', cev('Makine kapağı'), 'door', handleOps(mat, (W - 2 * g) / 2, H - 2 * g - (spec.door === 'slim' && slimFrame(tFront) === SLIM.wide ? 30 : (isFramed(spec.door) && spec.door !== 'slim') || spec.door === 'line' ? PATTERN.frame / 2 : HANDLE.end), 'x')); if (mat.handle !== 'push') hardware.push({ key: 'kulp', name: HANDLE_NAMES[mat.handle], qty: 1, unit: 'adet' }); }
  }
  // cihazın yüksekliği ayağa değil yere göre: 850 mm çamaşır makinesi, tezgâhla aynı hizada solo ocak
  if (space === 'washer') ghost('washer', -FRONT.bumper - tFront, -leg, Math.min(H - 4, 850 - leg));
  if (space === 'range') ghost('range', -FRONT.bumper - tFront, -leg, H + 38);
  if (space === 'fridge') ghost('fridge', 0, 0, H, 5);
  if (space === 'hood') { ghost('hood', 0, 0, Math.min(60, H)); if (H > 120) ghosts.push({ id: 'hood_baca', kind: 'hood', at: [W / 2 - 130, D - 10 - 260, 60], size: [260, 260, H - 60] }); }
  return { spec, mat, parts: numbered(b.list()), instances: b.instances, screws: [], ghosts, hardware, notices: [...checkSpace(spec, mat), ...(spec.panel ? deviceNote(spec.door, tFront) : [])], subs: [], panes: [], windows: [] };
}
