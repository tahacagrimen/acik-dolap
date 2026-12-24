import { OrbitControls } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { apply, type Cabinet, type Mat as M, type Vec3 } from '@acik-dolap/engine';
import type { Kernel } from '@acik-dolap/geometry';
import { finish, type Style } from '@acik-dolap/planner';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BufferAttribute, BufferGeometry, EdgesGeometry, Matrix4 } from 'three';
import wasm from 'manifold-3d/manifold.wasm?url';

const toGeo = (d: { positions: Float32Array; normals: Float32Array }) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(d.positions, 3)); g.setAttribute('normal', new BufferAttribute(d.normals, 3)); return g; };
const mat4 = (m: M, d: Vec3) => new Matrix4().set(m[0], m[1], m[2], m[3] + d[0], m[4], m[5], m[6], m[7] + d[1], m[8], m[9], m[10], m[11] + d[2], 0, 0, 0, 1);

/** Dolabı kesilecek gerçek geometrisiyle gösterir: kanallar, yuvalar, delikler ve vidalar */
export function Inspect({ cabinet: c, style, title, onClose }: { cabinet: Cabinet; style: Style; title: string; onClose: () => void }) {
  const [k, setK] = useState<Kernel>(), [fail, setFail] = useState(false), [e, setE] = useState(0.45), [fronts, setFronts] = useState(!c.instances.some((i) => i.group === 'carcass')), box = useRef<HTMLDialogElement>(null);
  useEffect(() => { box.current?.showModal(); import('@acik-dolap/geometry').then((g) => g.loadKernel(wasm)).then(setK, () => setFail(true)); }, []);
  const geo = useMemo(() => { if (!k) return undefined; const s = k.screw(), screw = toGeo(k.mesh(s)); s.delete(); return { screw, parts: new Map(c.parts.map((p) => { const q = k.part(p), g = toGeo(k.mesh(q)); q.delete(); return [p.key, { g, l: new EdgesGeometry(g, 25), front: p.stock === 'front' }]; })) }; }, [k, c]);
  const { W, D, H } = c.spec, move = useMemo(() => { const o = new Map<string, Vec3>(), stock = new Map(c.parts.map((p) => [p.key, p])); for (const i of c.instances) { const mid = apply(i.m, stock.get(i.part)!.size.map((v) => v / 2) as Vec3); o.set(i.id, i.id === 'yan_L' ? [-W * 0.55, 0, 0] : i.id === 'yan_R' ? [W * 0.55, 0, 0] : i.id === 'arka' ? [0, D * 0.55, 0] : i.id === 'gorunen_L' ? [-W * 0.85, 0, 0] : i.id === 'gorunen_R' ? [W * 0.85, 0, 0] : i.id === 'gorunen_arka' ? [0, D * 0.95, 0] : i.id === 'kusak_on' ? [0, -D * 0.4, H * 0.12] : i.group === 'front' ? [0, -D * 0.95, 0] : i.group === 'drawer' ? [0, -D * 0.55, 0] : [0, 0, (mid[2] - H / 2) * 0.55]); } return o; }, [c, W, D, H]);
  const size = Math.max(W, D, H) / 1000, sh = (v: Vec3, q: number): Vec3 => [v[0] * q, v[1] * q, v[2] * q];
  return (
    <dialog ref={box} className="incele" onClose={onClose} aria-label={`${title}: birleşim`}>
      <header><h2>{title}: kesilecek parçalar</h2><button className="yalin" onClick={() => box.current?.close()}>Kapat</button></header>
      <div className="sahne">
        {geo ? <Canvas dpr={[1, 2]} camera={{ fov: 36, near: 0.02, far: 40, position: [size * 1.9, size * 1.25, size * 2.7] }}><color attach="background" args={['#e7eaee']} /><hemisphereLight args={['#ffffff', '#b9b2a5', 1.7]} /><directionalLight position={[3, 5, 6]} intensity={2} /><directionalLight position={[-4, 2, -2]} intensity={0.5} /><OrbitControls makeDefault minDistance={0.2} maxDistance={12} />
          <group rotation={[-Math.PI / 2, 0, 0]} scale={0.001}><group position={[-W / 2, -D / 2, -H / 2]}>
            {c.instances.filter((i) => fronts || (i.group !== 'front' && i.group !== 'cover')).map((i) => { const p = geo.parts.get(i.part)!; return <group key={i.id} matrixAutoUpdate={false} matrix={mat4(i.m, sh(move.get(i.id)!, e))}><mesh geometry={p.g}><meshStandardMaterial color={finish(p.front ? style.front : style.carcass).color} roughness={0.7} /></mesh><lineSegments geometry={p.l}><lineBasicMaterial color="#2a2f37" /></lineSegments></group>; })}
            {c.screws.map((s) => { const v = sh(move.get(s.host)!, e), ax: Vec3 = [s.m[2], s.m[6], s.m[10]], q = Math.min(1, e * 3) * 38; return <mesh key={s.id} geometry={geo.screw} matrixAutoUpdate={false} matrix={mat4(s.m, [v[0] + ax[0] * q, v[1] + ax[1] * q, v[2] + ax[2] * q])}><meshStandardMaterial color="#e8590c" roughness={0.4} /></mesh>; })}
          </group></group></Canvas> : <p className="bekle">{fail ? 'Geometri çekirdeği yüklenemedi. Sayfayı yenileyip yeniden dene.' : 'Parçalar kesiliyor…'}</p>}
      </div>
      <footer><label className="kaydir">Ayır<input type="range" min={0} max={1} step={0.01} value={e} onChange={(v) => setE(Number(v.target.value))} /></label><label className="onay"><input type="checkbox" checked={fronts} onChange={(v) => setFronts(v.target.checked)} />Kapakları ve görünen panelleri göster</label><p>{c.instances.length} parça, {c.screws.length} vida. Turuncu parçalar 4×30 vida.</p></footer>
    </dialog>
  );
}
