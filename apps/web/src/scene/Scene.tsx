import { cev } from '@acik-dolap/dil';
import { CameraControls, Line } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { at, bounds, line, wallLength, type Vec3, type Wall } from '@acik-dolap/planner';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { NeutralToneMapping, Raycaster, Vector2, Vector3, type Camera } from 'three';
import { adds, justDragged, onObject, press as hold, settled, tap as touch } from '../drag.ts';
import { measures } from '../measure.ts';
import { picked, useShown, useStore } from '../store.ts';
import { follow, insets, view } from '../view.ts';
import { Acts, Kitchen, homeView, originOf, toRoom, toWorld, type Act, type Origin } from './Model.tsx';
import { useWalk, walked } from './walk.ts';

const noRay = () => null;
/** Sahnedeki nesnelere basma, tıklama ve üstüne gelme */
const act: Act = (key, o) => ({
  onPointerDown: (e: { stopPropagation: () => void; nativeEvent: PointerEvent; point: Vector3 }) => { if (e.nativeEvent.button !== 0) return; e.stopPropagation(); hold(e.nativeEvent, { key, hit: toRoom(o, e.point) }); },
  onClick: (e: { stopPropagation: () => void; delta: number; nativeEvent: MouseEvent }) => { e.stopPropagation(); if (e.delta < 6) touch(e.nativeEvent, key); },
  onDoubleClick: (e: { stopPropagation: () => void }) => { e.stopPropagation(); useStore.getState().set({ panel: true }); },
  onPointerOver: (e: { stopPropagation: () => void }) => { e.stopPropagation(); document.body.style.cursor = 'grab'; }, onPointerOut: () => { document.body.style.cursor = ''; },
});
/** Plana geçip dönünce kamera kaldığı yerde olsun */
let kept: { id: string; from: Vec3; to: Vec3 } | undefined;
/** Kameranın baktığı yer. Panellerin örttüğü alan düşülür, oda boş alanın ortasında kalır. */
function Rig({ origin, id, onReady }: { origin: Origin; id: string; onReady: () => void }) {
  const drawn = useRef(false);
  const ctl = useRef<ComponentRef<typeof CameraControls>>(null), { camera, gl, size, scene, invalidate } = useThree(), room = () => useStore.getState().project.room, drawer = useStore((s) => s.drawer), panel = useStore((s) => s.panel && !!s.sel);
  const home = (smooth: boolean) => {
    const c = ctl.current; if (!c) return; const m = insets(), W = size.width - m.l - m.r, H = size.height - m.t - m.b, { eye, aim } = homeView(useStore.getState().project, origin, W / Math.max(1, H), H / size.height, W < 500 ? 1.1 : 1.02);
    void c.setLookAt(eye.x, eye.y, eye.z, aim.x, aim.y, aim.z, smooth);
  };
  const look = (w: Wall) => { const c = ctl.current, r = room(); if (!c || w >= r.pts.length) return; const L = wallLength(r, w), m = insets(), W = size.width - m.l - m.r, H = size.height - m.t - m.b, v = Math.tan((38 * Math.PI) / 360) * (H / size.height), d = Math.max((L / 2000 + 0.25) / (v * (W / H)), (r.h / 2000 + 0.15) / v) + 0.35, t = toWorld(origin, [...at(r, w, L / 2, 300), r.h * 0.47]), l = line(r, w); void c.setLookAt(t.x + l.n[0] * d, t.y + 0.25, t.z - l.n[1] * d, t.x, t.y, t.z, true); };
  useLayoutEffect(() => {
    const ray = new Raycaster(), el = gl.domElement, now = { flat: false, el, lock: (on: boolean) => { if (ctl.current) ctl.current.enabled = !on; }, fit: () => home(true), look, zoom: (f: number) => void ctl.current?.dolly(ctl.current.distance * (1 - 1 / f), true), reach: () => 60,
      project: (v: Vec3): [number, number] | undefined => { const q = toWorld(origin, v).project(camera); return q.z < 1 ? [((q.x + 1) / 2) * size.width, ((1 - q.y) / 2) * size.height] : undefined; },
      ray: (cx: number, cy: number) => { const b = el.getBoundingClientRect(); if (cx < b.left || cx > b.right || cy < b.top || cy > b.bottom) return undefined; ray.setFromCamera(new Vector2(((cx - b.left) / b.width) * 2 - 1, 1 - ((cy - b.top) / b.height) * 2), camera as Camera); const d = ray.ray.direction; return { O: toRoom(origin, ray.ray.origin), V: [d.x, -d.z, d.y] as Vec3 }; } };
    view.now = now; view.photo = () => { gl.render(scene, camera); return new Promise((done) => gl.domElement.toBlob(done, 'image/png')); }; follow(); return () => { if (view.now === now) view.now = undefined; view.photo = undefined; };
  });
  useLayoutEffect(() => {
    const k = kept, back = () => { if (k?.id !== id) return home(false); const a = toWorld(origin, k.from), b = toWorld(origin, k.to); void ctl.current?.setLookAt(a.x, a.y, a.z, b.x, b.y, b.z, false); }; back(); const t = setTimeout(back, 40);
    return () => { clearTimeout(t); const c = ctl.current; if (c) kept = { id, from: toRoom(origin, c.getPosition(new Vector3())), to: toRoom(origin, c.getTarget(new Vector3())) }; };
  }, [id, origin]);
  // açık paneller kadar kaydırılmış bakış. Tıklama bitmeden kaymaz: kayarsa bırakılan fare boşluğa düşer ve seçim kalkar.
  const shift = useRef<{ x: number; y: number; w: number; h: number }>(undefined); useEffect(() => {
    let t: ReturnType<typeof setTimeout>, raf = 0; const put = (x: number, y: number) => { shift.current = { x, y, w: size.width, h: size.height }; (camera as { setViewOffset?: (...a: number[]) => void }).setViewOffset?.(size.width, size.height, x, y, size.width, size.height); invalidate(); };
    const go = () => { const s = shift.current, still = s?.w === size.width && s.h === size.height; if (still && !settled()) { t = setTimeout(go, 50); return; } const m = insets(), x = (m.r - m.l) / 2, y = (m.b - m.t) / 2; if (!still) return put(x, y); const from = performance.now(), run = () => { const k = Math.min(1, (performance.now() - from) / 180), e = 1 - (1 - k) ** 3; put(s.x + (x - s.x) * e, s.y + (y - s.y) * e); if (k < 1) raf = requestAnimationFrame(run); }; run(); };
    t = setTimeout(go, 30); return () => { clearTimeout(t); cancelAnimationFrame(raf); };
  }, [size, camera, drawer, panel]);
  useWalk((x, y, z) => { const c = ctl.current; if (!c || useStore.getState().live) return; const r = room(), b = bounds(r), q = walked(c.getPosition(new Vector3(), true), c.getTarget(new Vector3(), true), x, y, z, { min: toWorld(origin, [b.x0, b.y1, 0]), max: toWorld(origin, [b.x1, b.y0, r.h]), out: 6, near: 0.7 }); void c.setLookAt(q.eye.x, q.eye.y, q.eye.z, q.aim.x, q.aim.y, q.aim.z, true); }, 1.9);
  useFrame(() => { follow(); if (!drawn.current) { drawn.current = true; requestAnimationFrame(onReady); } });
  return <CameraControls ref={ctl} makeDefault smoothTime={0.22} draggingSmoothTime={0.06} minDistance={0.7} maxDistance={22} maxPolarAngle={Math.PI / 2 - 0.02} dollyToCursor />;
}
function Content({ onReady }: { onReady: () => void }) {
  const { id, project, sel, also, live, open, uppers, evening } = useStore(), p = useShown(), origin = useMemo(() => originOf(project), [id]), marks = measures(p, sel, 'uc', !!live, also);
  return (
    <Acts value={act}><Rig origin={origin} id={id} onReady={onReady} />
      <Kitchen check p={p} origin={origin} sel={sel} group={picked({ sel, also })} glow={also.length > 0} open={open} uppers={uppers} evening={evening} background={evening ? '#20252e' : '#e6e8ec'}>
        {marks.map((m) => m.a && m.b && <Line key={m.k} points={[m.a, m.b]} color="#1f3fd8" lineWidth={1.6} raycast={noRay} depthTest={false} transparent />)}
      </Kitchen></Acts>
  );
}
export function Scene({ shown }: { shown: boolean }) {
  const set = useStore((s) => s.set), from = useRef<[number, number]>([0, 0]), [ready, setReady] = useState(false);
  return <div className="tuval" style={shown ? {} : { visibility: 'hidden' }}><Canvas shadows="percentage" frameloop={shown ? 'demand' : 'never'} dpr={[1, 2]} camera={{ fov: 38, near: 0.05, far: 80, position: [0, 3, 6] }} gl={{ toneMapping: NeutralToneMapping, toneMappingExposure: 1 }} aria-label={cev('Mutfağın 3 boyutlu görünümü')} onPointerDownCapture={(e) => { from.current = [e.clientX, e.clientY]; }} onPointerMissed={(e) => { if (Math.hypot(e.clientX - from.current[0], e.clientY - from.current[1]) < 5 && !justDragged() && !onObject() && !adds(e)) set({ sel: undefined }); }}>{shown && <Content onReady={() => setReady(true)} />}</Canvas>{!ready && <p className="bekle orta2">{cev('3D sahne hazırlanıyor…')}</p>}</div>;
}
