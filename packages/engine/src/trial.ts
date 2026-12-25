import { cev } from '@acik-dolap/dil';
import { Builder, carcass } from './carcass.ts';
import { numbered } from './cabinet.ts';
import { JOINT } from './joint.ts';
import type { Cabinet, CabinetSpec, Material } from './types.ts';

/** Bütün levhayı kesmeden önce denenecek küçük köşe: gerçek birleşimin aynısı, bir yan, bir alt, bir arka parça */
export const TRIAL: CabinetSpec = { type: 'base1', mount: 'base', W: 220, D: 200, H: 260, top: 'full', zones: [{ kind: 'open', h: 'auto' }] };
export function buildTrial(mat: Material): Cabinet {
  const b = new Builder(), { W, D, H } = TRIAL; carcass(b, { W, D, H, t: mat.t, rearPitch: 160, horizontals: [{ id: 'alt', name: cev('Deneme alt parçası'), z: JOINT.lip, face: 'up' }], names: { side: cev('Deneme yan parçası'), back: cev('Deneme arka parçası') } });
  const instances = b.instances.filter((i) => i.id !== 'yan_R'), used = new Map<string, number>(); for (const i of instances) used.set(i.part, (used.get(i.part) ?? 0) + 1);
  const parts = numbered(b.list().filter((p) => used.has(p.key)).map((p) => ({ ...p, qty: used.get(p.key)! }))), screws = b.screws.filter((s) => s.side === 'yan_L');
  return { spec: TRIAL, mat, parts, instances, screws, ghosts: [], hardware: [{ key: 'vida', name: cev('Sunta vidası 4×30, havşa baş (birleşim)'), qty: screws.length, unit: 'adet' }], notices: [], subs: [], panes: [], windows: [] };
}
