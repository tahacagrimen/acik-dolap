import { cev } from '@acik-dolap/dil';
import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { aabb, axis, guideSteps, layPose, legBoxes, screwAxis, type GuideStep, type Vec3 } from '@acik-dolap/engine';
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Box3, Matrix4, NeutralToneMapping, Quaternion, Vector3, type Group } from 'three';
import { Icon } from '../ui/icons.tsx';
import { Walk } from './walk.ts';
import { Dots, HIT, Lights, NEW, ORANGE, Pane, colorOf, headOf, mat4, useFit, type PartGeo, type Shown } from './parts.tsx';

const clamp = (v: number) => Math.max(0, Math.min(1, v)), ease = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t); }, STAND = new Quaternion();
/** Adımın saniyeleri: önce ayak, sonra ayağa kalkış, parçalar, vidalar */
function timing(s: GuideStep, prev: GuideStep | undefined) {
  const stand = s.pose === 'dik' && prev?.pose === 'yatik', legs = s.kind === 'ayak' ? 0.9 : 0, up = legs + (stand ? 1 : 0), go = up + 0.25, gap = s.kind === 'panel' ? 0.45 : 0, moved = s.add.length || s.kind === 'duvar' ? go + 1.1 + gap * Math.max(0, s.add.length - 1) : go, each = Math.min(0.16, 1.6 / Math.max(1, s.screws.length));
  return { stand, legs, up, go, gap, moved, each, end: s.screws.length ? moved + each * s.screws.length + 1.2 : moved + 0.1 };
}
/** Ekranda numarası yazan parçalar: bu adımda gelenler ve etiketinden okutulan. Aynı numara bir kez yazılır. */
function tagged(s: GuideStep, codeOf: Map<string, string>, hit: string) { const o = new Map<string, string>(); for (const id of s.add) { const c = codeOf.get(id)!; if (!o.has(c)) o.set(c, id); } const mine = hit && !o.has(hit) && s.have.find((id) => codeOf.get(id) === hit); if (mine) o.set(hit, mine); return [...o].map(([code, id]) => ({ code, id })); }
type Tags = ReturnType<typeof tagged>;
const UP = new Matrix4().makeRotationX(-Math.PI / 2).scale(new Vector3(0.001, 0.001, 0.001));
function Stage({ d, steps, n, run, geo, hit, tags, layer }: { d: Shown; steps: GuideStep[]; n: number; run: number; geo: PartGeo; hit: string; tags: Tags; layer: RefObject<HTMLDivElement | null> }) {
  const c = d.cabinet, s = steps[n]!, T = useMemo(() => timing(s, steps[n - 1]), [s, steps, n]), t = useRef(0), root = useRef<Group>(null), dots = useRef<Group>(null), nodes = useRef(new Map<string, Group>()), { invalidate, camera, size } = useThree();
  const inst = useMemo(() => new Map(c.instances.map((i) => [i.id, i])), [c]), screws = useMemo(() => new Map(c.screws.map((q) => [q.id, q])), [c]), legs = useMemo(() => legBoxes(c), [c]), heads = useMemo(() => s.screws.map((id) => headOf(screws.get(id)!.m)), [s, screws]);
  // aynı duruştaki bütün adımlar aynı kutuya oturur: adım değişince dolap yerinden oynamaz
  const box = useMemo(() => { const b = new Box3(), add = (v: { min: Vec3; max: Vec3 }) => { b.expandByPoint(new Vector3(...v.min)); b.expandByPoint(new Vector3(...v.max)); }; for (const i of c.instances) if (s.pose === 'dik' || (s.sub ? i.sub === s.sub && i.group === 'drawer' : i.group === 'carcass')) add(aabb(i.m, geo.parts.get(i.part)!.size)); if (s.pose === 'dik') legs.forEach(add); return b; }, [c, s.pose, s.sub, geo, legs]);
  const lay = useMemo(() => new Quaternion().setFromRotationMatrix(mat4(layPose(c, s.sub))), [c, s.sub]);
  const pose = useMemo(() => { const q = new Quaternion(), v = new Vector3(), b = new Box3(), m = new Matrix4(); return (k: number) => { q.slerpQuaternions(lay, STAND, k); b.makeEmpty(); for (let i = 0; i < 8; i++) b.expandByPoint(v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyQuaternion(q)); return { m: m.makeRotationFromQuaternion(q).setPosition(-(b.min.x + b.max.x) / 2, -(b.min.y + b.max.y) / 2, -b.min.z), b }; }; }, [box, lay]);
  useEffect(() => { t.current = run === 0 && matchMedia('(prefers-reduced-motion: reduce)').matches ? T.end : 0; invalidate(); }, [n, run, T, invalidate]);
  const { width, height } = size, dik = s.pose === 'dik', see = useMemo(() => pose(dik ? 1 : 0).b.getSize(new Vector3()).multiplyScalar(0.001), [pose, dik]); useFit((see.length() / 2) * (dik ? 1.05 : 1.12), see.z * (dik ? 0.5 : 0.62));
  const M = useMemo(() => ({ a: new Matrix4(), r: new Matrix4(), v: new Vector3() }), []);
  useFrame((_, dt) => {
    const now = (t.current = Math.min(T.end, t.current + Math.min(dt, 0.05))), k = s.pose === 'yatik' ? 0 : T.stand ? ease((now - T.legs) / 1) : 1, set = (id: string, m: Matrix4) => { const g = nodes.current.get(id); if (g) { g.matrix.copy(m); g.matrixWorldNeedsUpdate = true; } };
    const wall = s.kind === 'duvar' ? -350 * (1 - ease((now - T.go) / 1.1)) : 0, off = (v: Vec3 | undefined, w: number): Vec3 => (v ? [v[0] * w, v[1] * w + wall, v[2] * w] : [0, wall, 0]);
    if (root.current) { root.current.matrix.copy(pose(k).m); root.current.matrixWorldNeedsUpdate = true; }
    for (const id of s.have) set(id, mat4(inst.get(id)!.m, [0, wall, 0], M.a));
    s.add.forEach((id, i) => set(id, mat4(inst.get(id)!.m, off(s.from[id], 1 - ease((now - T.go - i * T.gap) / 1.1)), M.a)));
    for (const id of s.tight) set(id, mat4(screws.get(id)!.m, [0, wall, 0], M.a));
    // vida önce kanala yatar, sonra dönerek kanalın ekseninde ilerler
    s.screws.forEach((id, i) => { const q = screws.get(id)!, u = now - T.moved - i * T.each, a = 1 - ease(u / 0.45), b = 1 - ease((u - 0.45) / 0.7), ax = screwAxis(q.m), up = axis(inst.get(q.host)!.m, 2), g = nodes.current.get(id); if (g) g.visible = u > 0; set(id, mat4(q.m, [0, 1, 2].map((j) => ax[j]! * 13 * b + up[j]! * 80 * a) as Vec3, M.a).multiply(M.r.makeRotationZ(b * 30))); });
    legs.forEach((_, i) => set(`ayak${i}`, M.a.makeTranslation(0, wall, s.kind === 'ayak' ? -160 * (1 - ease(now / 0.8)) : 0))); if (dots.current) dots.current.visible = now >= T.moved;
    camera.updateMatrixWorld(); tags.forEach(({ id }, i) => { const e = layer.current?.children[i] as HTMLElement | undefined, g = nodes.current.get(id), [x, y, z] = geo.parts.get(inst.get(id)!.part)!.size; if (!e || !g || !root.current) return; M.v.set(x / 2, y / 2, z).applyMatrix4(g.matrix).applyMatrix4(root.current.matrix).applyMatrix4(UP).project(camera); e.style.transform = `translate(${((M.v.x + 1) * width) / 2}px, ${((1 - M.v.y) * height) / 2}px) translate(-50%, -50%)`; });
    if (now < T.end) invalidate();
  });
  const hold = (id: string) => (g: Group | null) => { if (g) nodes.current.set(id, g); else nodes.current.delete(id); }, seen = [...s.have.map((id) => [id, false] as const), ...s.add.map((id) => [id, true] as const)], { min, max } = box;
  return (
    <group rotation={[-Math.PI / 2, 0, 0]} scale={0.001}>
      {!(dik && c.spec.mount === 'wall') && <mesh position={[0, 0, -3]}><circleGeometry args={[Math.max(700, max.distanceTo(min) * 0.8), 64]} /><meshBasicMaterial color="#dde2e8" toneMapped={false} /></mesh>}
      <group ref={root} matrixAutoUpdate={false}>
        {seen.map(([id, fresh]) => {
          const i = inst.get(id)!, p = geo.parts.get(i.part)!, mine = p.code === hit, ghost = s.ghost.includes(id) && !fresh;
          return <group key={id} ref={hold(id)} matrixAutoUpdate={false}><mesh geometry={p.g} renderOrder={ghost ? 2 : 0}><meshStandardMaterial key={String(ghost)} color={colorOf(d, p.front, mine ? HIT : fresh ? NEW : undefined, mine ? 0.6 : 0.5)} roughness={0.7} polygonOffset polygonOffsetFactor={1} polygonOffsetUnits={1} {...(ghost ? { transparent: true, opacity: 0.16, depthWrite: false } : {})} /></mesh><lineSegments geometry={p.l}><lineBasicMaterial key={String(ghost)} color={mine || fresh ? '#1a2f9c' : '#2a2f37'} transparent opacity={ghost ? 0.4 : 0.9} /></lineSegments>{!ghost && <Pane geo={geo} id={id} />}</group>;
        })}
        {[...s.tight, ...s.screws].map((id) => <group key={id} ref={hold(id)} matrixAutoUpdate={false}><mesh geometry={geo.screw}><meshStandardMaterial color={ORANGE} roughness={0.4} /></mesh></group>)}
        {s.pose === 'dik' && legs.map((l, i) => <group key={i} ref={hold(`ayak${i}`)} matrixAutoUpdate={false}><mesh position={[0, 1, 2].map((j) => (l.min[j]! + l.max[j]!) / 2) as Vec3} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[20, 24, l.max[2] - l.min[2], 20]} /><meshStandardMaterial color="#3a3f47" roughness={0.5} /></mesh></group>)}
        {s.kind === 'duvar' && <mesh position={[(min.x + max.x) / 2, max.y + 10, (min.z + max.z) / 2]}><boxGeometry args={[max.x - min.x + 700, 20, max.z - min.z + 600]} /><meshStandardMaterial color="#e6e1d6" roughness={0.95} /></mesh>}
        {heads.length > 0 && <group ref={dots}><Dots at={heads} /></group>}
      </group>
    </group>
  );
}
/** Adım adım, hareketli kurulum. code: etiketinden okutulan parça; anlatım onun takıldığı adımdan başlar. */
export function Guide({ d, geo, code = '' }: { d: Shown; geo: PartGeo; code?: string }) {
  const c = d.cabinet, steps = useMemo(() => guideSteps(c), [c]), codeOf = useMemo(() => new Map(c.instances.map((i) => [i.id, geo.parts.get(i.part)!.code])), [c, geo]), at = code ? steps.findIndex((s) => s.add.some((id) => codeOf.get(id) === code)) : -1;
  const [n, setN] = useState(Math.max(0, at)), [run, setRun] = useState(0), go = (k: number) => { setN(Math.max(0, Math.min(steps.length - 1, k))); setRun(0); }, list = useRef<HTMLOListElement>(null), layer = useRef<HTMLDivElement>(null), tags = useMemo(() => tagged(steps[n]!, codeOf, code), [steps, n, codeOf, code]);
  useEffect(() => { const f = (e: KeyboardEvent) => { if ((e.target as HTMLElement).closest('input,select')) return; if (e.key === 'ArrowRight') go(n + 1); else if (e.key === 'ArrowLeft') go(n - 1); }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); });
  useEffect(() => { list.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' }); }, [n]);
  return (
    <div className="kurulum">
      <div className="sahne"><Canvas dpr={[1, 2]} frameloop="demand" gl={{ toneMapping: NeutralToneMapping }} camera={{ fov: 32, near: 0.02, far: 60 }}><color attach="background" args={['#e7eaee']} /><Lights /><OrbitControls makeDefault enableDamping={false} minDistance={0.15} maxDistance={14} /><Walk r={Math.hypot(d.cabinet.spec.W, d.cabinet.spec.D, d.cabinet.spec.H) / 1700} /><Stage d={d} steps={steps} n={n} run={run} geo={geo} hit={code} tags={tags} layer={layer} /></Canvas><div className="numaralar" ref={layer} aria-hidden="true">{tags.map((t) => <b key={t.id} className={t.code === code ? 'bu' : ''}>{d.label}-{t.code}</b>)}</div></div>
      <div className="anlatim">
        {at >= 0 && <button className={`bu-parca ${n === at ? 'burada' : ''}`} onClick={() => go(at)}><b>{d.label}-{code}</b> {n === at ? cev('bu adımda takılıyor') : cev('{a}. adımda takılıyor', { a: at + 1 })}</button>}
        <ol ref={list}>{steps.map((s, i) => (
          <li key={i} {...(i === n ? { 'aria-current': 'step' as const } : {})}>{s.section !== steps[i - 1]?.section && <h3>{s.section}</h3>}
            <button onClick={() => (i === n ? setRun(run + 1) : go(i))}><i>{i + 1}</i>{s.title}</button>{i === n && <div className="adim" aria-live="polite"><small>{s.section}</small><p>{s.text}</p>
              {i === 0 && <details><summary>{cev('Gerekenler')}</summary><ul><li>{cev('Yıldız tornavida, ucu en az 90 mm')}</li>{c.hardware.map((h) => <li key={h.key + h.name}>{h.qty} {h.unit === 'adet' ? '' : `${cev(h.unit, { n: h.qty })} `}{h.name}</li>)}</ul></details>}</div>}</li>))}</ol>
        <progress value={n + 1} max={steps.length} aria-label={cev('{n} adımdan {a}. adım', { n: steps.length, a: n + 1 })} />
        <nav><button disabled={!n} onClick={() => go(n - 1)}>{cev('Geri')}</button><button className="yalin kare" aria-label={cev('Adımı yeniden oynat')} title={cev('Adımı yeniden oynat')} onClick={() => setRun(run + 1)}><Icon n="dondur" /></button><button className="birincil" disabled={n === steps.length - 1} onClick={() => go(n + 1)}>{n === steps.length - 1 ? cev('Kurulum bitti') : cev('İleri')}</button></nav>
      </div>
    </div>
  );
}
