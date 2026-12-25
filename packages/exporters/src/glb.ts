import { cev } from '@acik-dolap/dil';
import { GLASS, mul, type Mat } from '@acik-dolap/engine';
import type { Kernel, MeshData } from '@acik-dolap/geometry';
import { finish, itemFrame, lights, wallFrame, type Production } from '@acik-dolap/planner';

const srgb = (h: string) => [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
/** glTF: metre, Y yukarı. Kanallar ve delikler dahil gerçek geometri. */
export function glb(r: Production, k: Kernel): Uint8Array {
  const { style, room } = r.project, chunks: Uint8Array[] = [], views: object[] = [], acc: object[] = [], meshes: object[] = [], nodes: object[] = []; let off = 0;
  const mats: [string, number, number][] = [[finish(style.carcass).color, 0.6, 0], ['#8b8f94', 0.35, 1], ['#cfe3ec', 0.08, 0]], fronts = new Map<string, number>(), front = (id: string) => { let m = fronts.get(id); if (m === undefined) { m = mats.push([finish(id).color, 0.5, 0]) - 1; fronts.set(id, m); } return m; };
  const push = (a: Float32Array, min?: number[], max?: number[]) => { const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); views.push({ buffer: 0, byteOffset: off, byteLength: b.length, target: 34962 }); acc.push({ bufferView: views.length - 1, componentType: 5126, count: a.length / 3, type: 'VEC3', ...(min ? { min, max } : {}) }); chunks.push(b); off += b.length; return acc.length - 1; };
  const mesh = (m: MeshData, material: number) => { const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]; m.positions.forEach((v, i) => { min[i % 3] = Math.min(min[i % 3]!, v); max[i % 3] = Math.max(max[i % 3]!, v); }); meshes.push({ primitives: [{ attributes: { POSITION: push(m.positions, min, max), NORMAL: push(m.normals) }, material }] }); return meshes.length - 1; };
  const S: Mat = [0.001, 0, 0, 0, 0, 0, 0.001, 0, 0, -0.001, 0, 0], cols = (m: Mat) => [m[0], m[4], m[8], 0, m[1], m[5], m[9], 0, m[2], m[6], m[10], 0, m[3], m[7], m[11], 1];
  const screw = k.screw(), sm = mesh(k.mesh(screw), 1), byShape = new Map<string, number>(); screw.delete();
  for (const c of r.cabinets) {
    const F = mul(S, itemFrame(room, c.item)), kids: number[] = [], parts = new Map(c.cabinet.parts.map((p) => [p.key, p]));
    for (const i of c.cabinet.instances) { const p = parts.get(i.part)!, mat = p.stock === 'front' ? front(c.front) : 0, sig = JSON.stringify([p.size, p.ops, p.face, mat]); let m = byShape.get(sig); if (m === undefined) { const s = k.part(p); m = mesh(k.mesh(s), mat); s.delete(); byShape.set(sig, m); } nodes.push({ name: `${c.label}-${p.code} ${i.name}`, mesh: m, matrix: cols(i.m) }); kids.push(nodes.length - 1); }
    for (const q of c.cabinet.panes) { const i = c.cabinet.instances.find((v) => v.id === q.door)!, s = k.box([q.at[0], q.at[1], style.tFront - GLASS.rabbet], [q.size[0], q.size[1], GLASS.t]), m = mesh(k.mesh(s), 2); s.delete(); nodes.push({ name: `${c.label} ${cev('cam')}`, mesh: m, matrix: cols(i.m) }); kids.push(nodes.length - 1); }
    for (const s of c.cabinet.screws) { nodes.push({ name: `${c.label} ${s.id}`, mesh: sm, matrix: cols(s.m) }); kids.push(nodes.length - 1); }
    nodes.push({ name: c.label, matrix: cols(F), children: kids });
  }
  // LED çıtaları: delikli yüzü duvara bakar, üst kenarı dolabın altına değer. Bütün düğümler gibi bir üst düğüme bağlanır.
  const pieces = new Map([...r.pieces.values()].map((q) => [q.part.key, q.label])), t = style.tFront;
  for (const l of lights(r.project)) { const id = pieces.get(l.part.key); if (!id) continue; const [L, h] = l.part.size, s = k.part({ ...l.part, size: [L, h, t] }), m = mesh(k.mesh(s), front(l.front)); s.delete(); nodes.push({ name: `${id} ${cev('LED çıtası')}`, mesh: m, matrix: cols([-1, 0, 0, L, 0, 0, 1, 0, 0, 1, 0, -h]) }); nodes.push({ name: id, matrix: cols(mul(S, wallFrame(room, l.wall, l.x0, l.y, l.z))), children: [nodes.length - 1] }); }
  const roots = nodes.flatMap((n, i) => ('children' in n ? [i] : []));
  const json = { asset: { version: '2.0', generator: 'acik-dolap' }, scene: 0, scenes: [{ name: r.project.name, nodes: roots }], nodes, meshes, accessors: acc, bufferViews: views, buffers: [{ byteLength: off }], materials: mats.map(([c, roughnessFactor, metallicFactor], i) => ({ pbrMetallicRoughness: { baseColorFactor: [...srgb(c), i === 2 ? 0.35 : 1], roughnessFactor, metallicFactor }, ...(i === 2 ? { alphaMode: 'BLEND', doubleSided: true } : {}) })) };
  const j = new TextEncoder().encode(JSON.stringify(json)), jl = Math.ceil(j.length / 4) * 4, total = 12 + 8 + jl + 8 + off, out = new Uint8Array(total), v = new DataView(out.buffer);
  v.setUint32(0, 0x46546c67, true); v.setUint32(4, 2, true); v.setUint32(8, total, true); v.setUint32(12, jl, true); v.setUint32(16, 0x4e4f534a, true); out.fill(0x20, 20, 20 + jl); out.set(j, 20); v.setUint32(20 + jl, off, true); v.setUint32(24 + jl, 0x004e4942, true); let o = 28 + jl; for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}
