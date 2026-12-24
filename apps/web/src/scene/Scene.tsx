import { Line, OrbitControls, OrthographicCamera, PerspectiveCamera } from '@react-three/drei';
import { Canvas, useThree, useFrame } from '@react-three/fiber';
import { Fragment, useEffect, useMemo, useRef, type ComponentRef, type ReactNode } from 'react';
import { PLINTH_BACK, cabinetOf, finish, itemFrame, itemProblems, labels, plinthRuns, snap, wallBox, wallLength, worktops, type Box, type Item, type Project, type Room, type Wall } from '@acik-dolap/planner';
import { DoubleSide, Matrix4, Vector3, type BufferGeometry, type ColorRepresentation } from 'three';
import { useStore } from '../store.ts';
import { Boxes, cabinetGeo, woodTexture } from './geometry.ts';
import { pick, pickFloor, view } from './pick.ts';

const noRay = () => null;
function Mat({ id, ghost }: { id: string; ghost?: boolean }) { const f = finish(id); return <meshStandardMaterial key={`${id}${!!ghost}`} color={f.color} map={f.wood ? woodTexture() : null} roughness={0.62} {...(ghost ? { transparent: true, opacity: 0.16, depthWrite: false } : {})} />; }
function Lines({ g, c, o = 1 }: { g: BufferGeometry; c: ColorRepresentation; o?: number }) { return <lineSegments geometry={g} raycast={noRay}><lineBasicMaterial color={c} transparent opacity={o} /></lineSegments>; }

function Cabinet({ item, project, bad, selected, ghost, onDown }: { item: Item; project: Project; bad: boolean; selected: boolean; ghost?: boolean; onDown?: (e: PointerEvent, i: Item) => void }) {
  const open = useStore((s) => s.open), c = cabinetOf(project, item.spec), g = cabinetGeo(c), m = useMemo(() => { const f = itemFrame(project.room, item); return new Matrix4().set(...f, 0, 0, 0, 1); }, [project.room, item]);
  const line = bad ? '#c4281c' : selected ? '#1f3fd8' : '#2a2f37', o = selected || bad ? 1 : 0.28;
  return (
    <group matrixAutoUpdate={false} matrix={m} onPointerDown={(e) => { if (e.nativeEvent.button !== 0 || !onDown) return; e.stopPropagation(); onDown(e.nativeEvent, item); }} onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = 'grab'; }} onPointerOut={() => { document.body.style.cursor = ''; }}>
      <mesh geometry={g.body} castShadow receiveShadow><Mat id={project.style.carcass} {...(ghost ? { ghost } : {})} /></mesh><Lines g={g.bodyLines} c={line} o={o} />
      <mesh geometry={g.front} castShadow={!open} receiveShadow><Mat id={project.style.front} ghost={open || !!ghost} /></mesh><Lines g={g.frontLines} c={line} o={open ? 0.35 : o} />
      <mesh geometry={g.cover} castShadow receiveShadow><Mat id={project.style.front} {...(ghost ? { ghost } : {})} /></mesh><Lines g={g.coverLines} c={line} o={o} />
      <mesh geometry={g.light} castShadow receiveShadow><meshStandardMaterial key={String(!!ghost)} color="#dfe2e5" roughness={0.4} metalness={0.1} {...(ghost ? { transparent: true, opacity: 0.3, depthWrite: false } : {})} /></mesh><Lines g={g.lightLines} c={line} o={o} />
      {!open && <mesh geometry={g.metal} castShadow><meshStandardMaterial color="#b4bac0" roughness={0.35} metalness={0.15} /></mesh>}
      <mesh geometry={g.dark} castShadow><meshStandardMaterial color="#1c1f24" roughness={0.35} /></mesh>
    </group>
  );
}
function BoxMesh({ boxes, children, lines }: { boxes: Box[]; children: ReactNode; lines?: boolean }) {
  const k = JSON.stringify(boxes), g = useMemo(() => { const b = new Boxes(); for (const q of boxes) b.box(q.min, q.max); return { m: b.build(), l: b.lines() }; }, [k]);
  return <><mesh geometry={g.m} castShadow receiveShadow raycast={noRay}>{children}</mesh>{lines && <Lines g={g.l} c="#2a2f37" o={0.3} />}</>;
}
/** Duvarlar yalnız oda içinden görünür; kameraya yakın olanlar kendiliğinden kaybolur */
function Walls({ r }: { r: Room }) {
  const g = useMemo(() => ([0, 1, 2, 3] as Wall[]).map((w) => {
    const L = wallLength(r, w), holes = r.openings.filter((o) => o.wall === w), xs = [...new Set([0, L, ...holes.flatMap((o) => [o.x, o.x + o.w])])].filter((v) => v >= 0 && v <= L).sort((a, b) => a - b), b = new Boxes();
    const pt = (x: number, z: number): [number, number, number] => { const q = wallBox(r, w, x, x, 0, 0, z, z); return q.min; }, inn = ([[0, -1, 0], [-1, 0, 0], [0, 1, 0], [1, 0, 0]] as const)[w];
    const quad = (x0: number, x1: number, z0: number, z1: number) => { if (x1 - x0 < 1 || z1 - z0 < 1) return; for (const v of [pt(x0, z0), pt(x1, z0), pt(x1, z1), pt(x0, z0), pt(x1, z1), pt(x0, z1)]) { b.pos.push(...v); b.nrm.push(...inn); b.uv.push(0, 0); } };
    for (let i = 0; i < xs.length - 1; i++) { const a = xs[i]!, c = xs[i + 1]!, h = holes.filter((o) => o.x < c - 0.5 && o.x + o.w > a + 0.5).sort((p, q) => p.sill - q.sill); let z = 0; for (const o of h) { quad(a, c, z, o.sill); z = Math.max(z, o.sill + o.h); } quad(a, c, z, r.h); }
    return b.build();
  }), [r]);
  return <>{g.map((q, i) => <mesh key={i} geometry={q} receiveShadow raycast={noRay}><meshStandardMaterial color="#f5f4f0" roughness={0.95} /></mesh>)}</>;
}
const U_COLOR = { water: '#2b7de0', drain: '#5d6470', power: '#c98a00', gas: '#c4281c' } as const;
function RoomShell({ r }: { r: Room }) {
  const frames = r.openings.flatMap((o) => { const f = 45, d = 30, b = (x0: number, x1: number, z0: number, z1: number) => wallBox(r, o.wall, x0, x1, -d, d, z0, z1); return [b(o.x, o.x + f, o.sill, o.sill + o.h), b(o.x + o.w - f, o.x + o.w, o.sill, o.sill + o.h), b(o.x, o.x + o.w, o.sill + o.h - f, o.sill + o.h), ...(o.kind === 'window' ? [b(o.x, o.x + o.w, o.sill, o.sill + f), b(o.x + o.w / 2 - 20, o.x + o.w / 2 + 20, o.sill, o.sill + o.h)] : [])]; });
  const pane = (kind: 'door' | 'window') => r.openings.filter((o) => o.kind === kind).map((o) => wallBox(r, o.wall, o.x + 45, o.x + o.w - 45, -20, -6, o.sill, o.sill + o.h - 45)), glass = pane('window'), leaf = pane('door'), knobs = r.openings.filter((o) => o.kind === 'door').map((o) => wallBox(r, o.wall, o.x + 95, o.x + 215, -6, 40, 1010, 1032)), grid = useMemo(() => { const b = new Boxes(); for (let x = 600; x < r.w; x += 600) b.edge.push(x, 0, 1, x, r.d, 1); for (let y = 600; y < r.d; y += 600) b.edge.push(0, y, 1, r.w, y, 1); return b.lines(); }, [r.w, r.d]);
  return (
    <>
      <mesh position={[r.w / 2, r.d / 2, 0]} receiveShadow raycast={noRay}><planeGeometry args={[r.w, r.d]} /><meshStandardMaterial color="#d8d3c8" roughness={0.9} /></mesh>
      <Lines g={grid} c="#8d8778" o={0.28} /><Walls r={r} />
      {frames.length > 0 && <BoxMesh boxes={frames} lines><meshStandardMaterial color="#ffffff" roughness={0.6} /></BoxMesh>}
      {glass.length > 0 && <BoxMesh boxes={glass}><meshStandardMaterial color="#c5dcec" roughness={0.1} transparent opacity={0.45} side={DoubleSide} /></BoxMesh>}
      {leaf.length > 0 && <><BoxMesh boxes={leaf}><meshStandardMaterial color="#efece3" roughness={0.7} /></BoxMesh><BoxMesh boxes={knobs}><meshStandardMaterial color="#b4bac0" metalness={0.15} roughness={0.35} /></BoxMesh></>}
      {r.columns.map((c) => <BoxMesh key={c.id} lines boxes={[{ min: [c.x, c.y, 0], max: [c.x + c.w, c.y + c.d, r.h] }]}><meshStandardMaterial color="#e2dfd8" roughness={0.95} /></BoxMesh>)}
      {r.utilities.map((u) => <BoxMesh key={u.id} boxes={[wallBox(r, u.wall, u.x - 35, u.x + 35, 0, 16, u.z - 35, u.z + 35)]}><meshStandardMaterial color={U_COLOR[u.kind]} roughness={0.5} /></BoxMesh>)}
    </>
  );
}
function Extras({ p }: { p: Project }) {
  const r = p.room, { leg, t } = p.style, box = (w: Wall, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => wallBox(r, w, x0, x1, y0, y1, z0, z1), tops = worktops(p);
  const slabs = tops.map((q) => box(q.wall, q.x0, q.x1, q.y0, q.y1, q.z, q.z + q.t)), base = plinthRuns(p).map((q) => box(q.wall, q.x0, q.x1, q.off + q.D - PLINTH_BACK - t, q.off + q.D - PLINTH_BACK, 0, leg - 3));
  const cuts = tops.flatMap((q) => q.cuts.map((c) => ({ ...c, wall: q.wall, cx: q.x0 + c.x, y: q.y1 - 600, z: q.z + q.t }))), sinks = cuts.filter((c) => c.kind === 'sink'), hobs = cuts.filter((c) => c.kind === 'hob');
  const bowls = sinks.map((c) => { const w = Math.min(520, c.W - 100) / 2; return box(c.wall, c.cx - w, c.cx + w, c.y + 130, c.y + 530, c.z, c.z + 3); }), taps = sinks.flatMap((c) => [box(c.wall, c.cx - 14, c.cx + 14, c.y + 70, c.y + 98, c.z, c.z + 260), box(c.wall, c.cx - 11, c.cx + 11, c.y + 80, c.y + 260, c.z + 238, c.z + 260), box(c.wall, c.cx - 11, c.cx + 11, c.y + 238, c.y + 260, c.z + 200, c.z + 240)]);
  const glass = hobs.map((c) => box(c.wall, c.cx - Math.min(290, c.W / 2 - 20), c.cx + Math.min(290, c.W / 2 - 20), c.y + 60, c.y + 550, c.z, c.z + 6)), zones = hobs.flatMap((c) => [[-140, 170, 95], [140, 170, 75], [-140, 420, 75], [140, 420, 95]].map(([x, y, q]) => box(c.wall, c.cx + x! - q!, c.cx + x! + q!, c.y + y! - q!, c.y + y! + q!, c.z + 6, c.z + 7)));
  return <>{slabs.length > 0 && <BoxMesh boxes={slabs} lines><Mat id={p.style.worktop} /></BoxMesh>}{base.length > 0 && <BoxMesh boxes={base}><Mat id={p.style.front} /></BoxMesh>}{bowls.length > 0 && <BoxMesh boxes={bowls} lines><meshStandardMaterial color="#8b9198" metalness={0.15} roughness={0.35} /></BoxMesh>}{taps.length > 0 && <BoxMesh boxes={taps}><meshStandardMaterial color="#c3c8cd" metalness={0.15} roughness={0.3} /></BoxMesh>}{glass.length > 0 && <><BoxMesh boxes={glass}><meshStandardMaterial color="#1c1f24" roughness={0.25} /></BoxMesh><BoxMesh boxes={zones}><meshStandardMaterial color="#3a3f47" roughness={0.4} /></BoxMesh></>}</>;
}
/** Seçili dolabın duvarındaki ölçü zinciri: dolap genişlikleri ve kalan boşluklar */
function chain(p: Project, item: Item) {
  const row = p.items.filter((i) => i.wall === item.wall && (i.off ?? -1) === (item.off ?? -1) && (i.spec.mount === 'wall') === (item.spec.mount === 'wall')).sort((a, b) => a.x - b.x), L = wallLength(p.room, item.wall), cuts = [...new Set([0, ...row.flatMap((i) => [i.x, i.x + i.spec.W]), L].map((v) => Math.round(v)))].sort((a, b) => a - b), up = item.spec.mount === 'wall', z = up ? item.z + item.spec.H + 130 : 6, y = up ? 20 : (item.off ?? 0) + item.spec.D + 260;
  const at = (x: number, dy = 0) => wallBox(p.room, item.wall, x, x, y + dy, y + dy, z, z).min;
  return { row, L, cuts, up, z, at };
}
function Dimensions({ p, item }: { p: Project; item: Item }) {
  const { L, cuts, up, z, at } = chain(p, item);
  return (
    <>
      <Line points={[at(0), at(L)]} color="#1f3fd8" lineWidth={1.5} raycast={noRay} />
      {cuts.map((x) => <Line key={x} points={up ? [[...at(x).slice(0, 2), z - 35] as [number, number, number], [...at(x).slice(0, 2), z + 35] as [number, number, number]] : [at(x, -45), at(x, 45)]} color="#1f3fd8" lineWidth={1.5} raycast={noRay} />)}
    </>
  );
}
function Rig({ r, plan }: { r: Room; plan: boolean }) {
  const { camera, gl, size, scene } = useThree(); view.camera = camera; view.canvas = gl.domElement;
  view.photo = () => { gl.render(scene, camera); return new Promise((done) => gl.domElement.toBlob(done, 'image/png')); };
  const a = size.width / size.height, W = r.w / 1000, D = r.d / 1000, dist = Math.max((W * 0.62) / Math.min(1.25, a), 2.1) + D * 0.9;
  return plan ? <OrthographicCamera key={`plan${r.w}${r.d}`} makeDefault position={[0, 20, 0]} zoom={Math.min(size.width / (W + 0.9), size.height / (D + 0.9))} near={0.1} far={60} /> : <PerspectiveCamera key={`uc${r.w}${r.d}${a < 0.9}`} makeDefault fov={42} near={0.05} far={80} position={[-W * 0.32, 2.35, dist]} />;
}
function useShown() {
  const { project: p, selected, preview, plan, set } = useStore(), items = preview ? [...p.items.filter((i) => i.id !== preview.id), preview] : p.items, shown: Project = preview ? { ...p, items } : p;
  return { p, preview, plan, set, items, shown, sel: items.find((i) => i.id === (preview?.id ?? selected)) };
}
/** Etiketler sahnenin üstünde düz HTML olarak durur; Follow her karede yerlerini günceller. */
function Tags() {
  const { p, plan, items, shown, sel } = useShown(), names = labels(shown), out: { k: string; at: readonly number[]; c: string; t: string | number }[] = [];
  if (sel) { const { row, cuts, at } = chain(shown, sel); cuts.slice(1).forEach((x, i) => { const a = cuts[i]!; if (x - a >= 15) out.push({ k: `${a}-${x}`, at: at((a + x) / 2), t: x - a, c: `olcu ${Math.abs(sel.x - a) < 1 ? 'secili' : row.some((q) => Math.abs(q.x - a) < 1) ? '' : 'bosluk'}` }); }); }
  // üstten bakışta duvarın dışında, yerdeki dolapların genişlikleri
  if (plan && !sel) for (const w of [0, 1, 2, 3] as Wall[]) { const low = items.filter((i) => i.wall === w && i.off === undefined && i.spec.mount !== 'wall'), L = wallLength(p.room, w), cuts = low.length ? [...new Set([0, L, ...low.flatMap((i) => [i.x, i.x + i.spec.W])].map(Math.round))].sort((a, b) => a - b) : []; cuts.slice(1).forEach((x, k) => { const a = cuts[k]!; if (x - a >= 150) out.push({ k: `d${w}${a}`, at: wallBox(p.room, w, (a + x) / 2, (a + x) / 2, -170, -170, 0, 0).min, t: x - a, c: 'olcu sade' }); }); }
  for (const i of plan ? items.filter((k) => k.spec.W >= 120 || k.id === sel?.id) : sel ? [sel] : []) { const c = i.x + i.spec.W / 2, y = i.spec.mount === 'wall' ? 130 : (i.off ?? 0) + i.spec.D * (i.spec.mount === 'tall' ? 0.5 : 0.8), q = wallBox(p.room, i.wall, c, c, y, y, 0, 0).min; out.push({ k: i.id, at: [q[0], q[1], i.z + i.spec.H + (i.spec.mount === 'base' ? 60 : 20)], t: names.get(i.id) ?? '', c: `etiket ${i.id === sel?.id ? 'secili' : i.spec.mount === 'wall' ? 'asili' : ''}` }); }
  return <div className="etiketler" ref={(e) => { view.tags = e ?? undefined; }}>{out.map((q) => <span key={q.k} className={q.c} data-at={q.at.join(' ')}>{q.t}</span>)}</div>;
}
const point = new Vector3();
function Follow({ r }: { r: Room }) {
  useFrame(({ camera, size }) => {
    for (const e of view.tags?.children ?? []) {
      const [x = 0, y = 0, z = 0] = (e as HTMLElement).dataset.at!.split(' ').map(Number), v = point.set((x - r.w / 2) / 1000, z / 1000, (r.d / 2 - y) / 1000).project(camera), st = (e as HTMLElement).style;
      st.visibility = v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 ? 'visible' : 'hidden'; st.transform = `translate(${((v.x + 1) / 2) * size.width}px, ${((1 - v.y) / 2) * size.height}px) translate(-50%, -50%)`;
    }
  });
  return null;
}
function Content() {
  const { p, preview, plan, set, items, shown, sel } = useShown(), orbit = useRef<ComponentRef<typeof OrbitControls>>(null), drag = useRef<{ id: string; off: number; /** adada tutulan yerin dolabın arkasına uzaklığı */ dy: number; x: number; y: number; on: boolean } | undefined>(undefined);
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = drag.current; if (!d) return; if (!d.on && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return; d.on = true; document.body.style.cursor = 'grabbing';
      const s = useStore.getState(), i = s.project.items.find((k) => k.id === d.id);
      if (i?.off !== undefined) { const f = pickFloor(e.clientX, e.clientY, s.project.room, i.wall); if (f) s.set({ preview: snap(s.project, i, f.x - d.off, 60, f.y - d.dy) }); return; }
      const h = i && pick(e.clientX, e.clientY, s.project.room, (s.preview ?? i).wall); if (!i || !h) return;
      const off = h.wall === i.wall ? d.off : i.spec.W / 2; s.set({ preview: snap(s.project, { ...i, wall: h.wall }, h.x - off) });
    };
    const up = () => { const d = drag.current; if (!d) return; drag.current = undefined; document.body.style.cursor = ''; if (orbit.current) orbit.current.enabled = true; if (d.on) useStore.getState().drop(); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up); return () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
  }, []);
  const down = (e: PointerEvent, i: Item) => { const h = pick(e.clientX, e.clientY, p.room, i.wall), f = i.off === undefined ? undefined : pickFloor(e.clientX, e.clientY, p.room, i.wall); drag.current = { id: i.id, off: f ? f.x - i.x : h && h.wall === i.wall ? Math.max(0, Math.min(i.spec.W, h.x - i.x)) : i.spec.W / 2, dy: f ? f.y - i.off! : 0, x: e.clientX, y: e.clientY, on: false }; if (orbit.current) orbit.current.enabled = false; set({ selected: i.id }); };
  return (
    <>
      <Rig r={p.room} plan={plan} /><Follow r={p.room} />
      <OrbitControls ref={orbit} key={plan ? 'p' : 'u'} makeDefault enableRotate={!plan} target={plan ? [0, 0, 0] : [0, 0.95, -p.room.d / 5000]} maxPolarAngle={Math.PI / 2 - 0.03} minDistance={0.8} maxDistance={16} />
      <hemisphereLight args={['#ffffff', '#d8d2c6', 1.9]} /><directionalLight position={[-1.6, 5.6, 4.6]} intensity={1.75} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.02} shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={6} shadow-camera-bottom={-6} /><directionalLight position={[4, 3, 3]} intensity={0.45} />
      <group position={[-p.room.w / 2000, 0, p.room.d / 2000]} rotation={[-Math.PI / 2, 0, 0]} scale={0.001}>
        <RoomShell r={p.room} /><Extras p={shown} />
        {items.map((i) => <Fragment key={i.id}><Cabinet item={i} project={p} bad={itemProblems(shown, i).length > 0} selected={i.id === sel?.id} ghost={i.id === preview?.id && !p.items.some((k) => k.id === i.id)} onDown={down} /></Fragment>)}
        {sel && <Dimensions p={shown} item={sel} />}
      </group>
    </>
  );
}
export function Scene() {
  const set = useStore((s) => s.set), down = useRef<[number, number]>([0, 0]);
  return <><Canvas flat shadows="percentage" dpr={[1, 2]} aria-label="Mutfağın 3 boyutlu görünümü" onPointerDownCapture={(e) => { down.current = [e.clientX, e.clientY]; }} onPointerMissed={(e) => { if (Math.hypot(e.clientX - down.current[0], e.clientY - down.current[1]) < 5) set({ selected: undefined }); }}><color attach="background" args={['#e7eaee']} /><Content /></Canvas><Tags /></>;
}
