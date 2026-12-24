import { GLASS, JOINT, apply, type Cabinet, type Mat, type Vec3 } from '@acik-dolap/engine';
import type { Kernel } from '@acik-dolap/geometry';
import { finish } from '@acik-dolap/planner';
import { useThree } from '@react-three/fiber';
import { useEffect, useMemo, useState } from 'react';
import { BufferAttribute, BufferGeometry, CanvasTexture, Color, EdgesGeometry, Matrix4, type PerspectiveCamera, type Vector3 } from 'three';
import wasm from 'manifold-3d/manifold.wasm?url';

const toGeo = (d: { positions: Float32Array; normals: Float32Array }) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(d.positions, 3)); g.setAttribute('normal', new BufferAttribute(d.normals, 3)); return g; };
export const mat4 = (m: Mat, d: Vec3 = [0, 0, 0], out = new Matrix4()) => out.set(m[0], m[1], m[2], m[3] + d[0], m[4], m[5], m[6], m[7] + d[1], m[8], m[9], m[10], m[11] + d[2], 0, 0, 0, 1);
/** Gösterilen dolap ve renkleri */
export interface Shown { cabinet: Cabinet; label: string; carcass: string; front: string }
export interface PartGeo { screw: BufferGeometry; parts: Map<string, { g: BufferGeometry; l: BufferGeometry; front: boolean; code: string; size: Vec3 }>; /** kapak camları, kapağın yerelinde */ panes: { door: string; at: Vec3; size: Vec3 }[] }
/** Parçaların kesilecek gerçek geometrisi: kanallar, yuvalar, delikler ve vida */
export function useParts(c: Cabinet): PartGeo | 'hata' | undefined {
  const [k, setK] = useState<Kernel | 'hata'>(); useEffect(() => { import('@acik-dolap/geometry').then((g) => g.loadKernel(wasm)).then(setK, () => setK('hata')); }, []);
  const geo = useMemo(() => { if (!k || k === 'hata') return undefined; const s = k.screw(), screw = toGeo(k.mesh(s)); s.delete(); return { screw, panes: c.panes.map((q) => ({ door: q.door, at: [q.at[0] + q.size[0] / 2, q.at[1] + q.size[1] / 2, c.mat.tFront - GLASS.rabbet + GLASS.t / 2] as Vec3, size: [q.size[0], q.size[1], GLASS.t] as Vec3 })), parts: new Map(c.parts.map((p) => { const q = k.part(p), g = toGeo(k.mesh(q)); q.delete(); return [p.key, { g, l: new EdgesGeometry(g, 25) as BufferGeometry, front: p.stock === 'front', code: p.code, size: p.size }]; })) }; }, [k, c]);
  useEffect(() => () => { if (geo) { geo.screw.dispose(); for (const p of geo.parts.values()) { p.g.dispose(); p.l.dispose(); } } }, [geo]);
  return k === 'hata' ? k : geo;
}
export const NEW = '#6f8cf0', HIT = '#1f3fd8', ORANGE = '#e8590c';
export const colorOf = (s: Shown, front: boolean, mix?: string, k = 0.5) => { const a = new Color(finish(front ? s.front : s.carcass).color); return mix ? a.lerp(new Color(mix), k) : a; };
let round: CanvasTexture | undefined;
/** Vidalar gerçek ölçüsünde çok küçük kalır: yerlerini uzaktan da görünen turuncu noktalar gösterir */
export function Dots({ at, size = 9 }: { at: Vec3[]; size?: number }) {
  const g = useMemo(() => { const b = new BufferGeometry(); b.setAttribute('position', new BufferAttribute(new Float32Array(at.flat()), 3)); return b; }, [at]); useEffect(() => () => g.dispose(), [g]);
  round ??= (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!; x.arc(32, 32, 26, 0, 7); x.fillStyle = ORANGE; x.fill(); x.lineWidth = 8; x.strokeStyle = '#fff'; x.stroke(); return new CanvasTexture(c); })();
  return <points geometry={g} renderOrder={5} raycast={() => null}><pointsMaterial map={round} size={size * Math.min(2, devicePixelRatio)} sizeAttenuation={false} transparent depthTest={false} toneMapped={false} /></points>;
}
/** Verilen yarıçaptaki küreyi dar telefon ekranında da bütünüyle kadraja alır; ölçüler metre */
export function useFit(radius: number, y: number) {
  const { controls, camera, size: { width, height }, invalidate } = useThree();
  useEffect(() => { const o = controls as { target: Vector3; update: () => void } | null; if (!o) return; const cam = camera as PerspectiveCamera, a = (cam.fov * Math.PI) / 360, h = Math.atan(Math.tan(a) * (width / height)); o.target.set(0, y, 0); cam.position.set(0.6, 0.55, 1).normalize().multiplyScalar(radius / Math.sin(Math.min(a, h))).add(o.target); o.update(); invalidate(); }, [controls, camera, width, height, radius, y, invalidate]);
}
/** Kapağın camı; kapakla birlikte hareket eder */
export const Pane = ({ geo, id }: { geo: PartGeo; id: string }) => <>{geo.panes.filter((q) => q.door === id).map((q, k) => <mesh key={k} position={q.at} renderOrder={3}><boxGeometry args={q.size} /><meshStandardMaterial color="#a9cfe4" roughness={0.05} transparent opacity={0.35} depthWrite={false} /></mesh>)}</>;
export const headOf = (m: Mat): Vec3 => apply(m, [0, 0, JOINT.screw.L]);
export const Lights = () => <><hemisphereLight args={['#ffffff', '#b9b2a5', 1.7]} /><directionalLight position={[3, 5, 6]} intensity={2} /><directionalLight position={[-4, 2, -2]} intensity={0.5} /></>;
