import { CameraControls, Environment, Lightformer, Line } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PLINTH_BACK, at, block, bounds, cabinetIn, columnShape, finish, floorOf, frontOf, itemFrame, itemProblems, lights, line, outline, next, paintOf, paintedColors, plinthRuns, splashOf, splashes, wallLength, walls, worktops, type Block, type Item, type Opening, type Project, type Room, type Splash, type Vec2, type Vec3, type Wall } from '@acik-dolap/planner';
import type { Cabinet as Built } from '@acik-dolap/engine';
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { DoubleSide, Matrix4, Mesh, NeutralToneMapping, Raycaster, Shape, Vector2, Vector3, type BufferGeometry, type Camera, type ColorRepresentation, type Group, type Intersection, type Object3D } from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { adds, justDragged, onObject, press as hold, settled, tap as touch } from '../drag.ts';
import { measures } from '../measure.ts';
import { picked, useShown, useStore } from '../store.ts';
import { follow, insets, view } from '../view.ts';
import { Boxes, cabinetGeo, floorTexture, woodTexture } from './geometry.ts';
import { useWalk, walked } from './walk.ts';

RectAreaLightUniformsLib.init();
/** Kamera arkasında kaldığı için gizlenen duvardaki kapı, arkasındaki dolabın tıklamasını kapmasın */
function seenRay(this: Mesh, ray: Raycaster, out: Intersection[]) { for (let o: Object3D | null = this; o; o = o.parent) if (!o.visible) return; Mesh.prototype.raycast.call(this, ray, out); }
const noRay = () => null, UTIL = { water: '#2b7de0', drain: '#5d6470', power: '#c98a00', gas: '#c4281c' } as const, THICK = 100;
/** Odadaki nokta (mm) ile sahnedeki nokta (m) arasında geçiş. Başlangıç, proje açılınca belirlenir; duvar çekilirken sahne kaymaz. */
interface Origin { x: number; y: number }
const toWorld = (o: Origin, [x, y, z]: Vec3, v = new Vector3()) => v.set((x - o.x) / 1000, z / 1000, (o.y - y) / 1000), toRoom = (o: Origin, v: Vector3): Vec3 => [v.x * 1000 + o.x, o.y - v.z * 1000, v.y * 1000];

/** Yüzler derinlikte bir adım geride çizilir: aynı düzlemdeki kenar çizgisi kopuk görünmez */
function Mat({ id, ghost, glow, toned }: { id: string; ghost?: boolean; glow?: boolean; /** köşe renginde desenin gölgesi var */ toned?: boolean }) { const f = finish(id); return <meshStandardMaterial key={`${id}${!!ghost}${!!toned}`} vertexColors={!!toned} polygonOffset polygonOffsetFactor={1} polygonOffsetUnits={1} color={f.color} emissive="#1f3fd8" emissiveIntensity={glow ? 0.22 : 0} map={f.wood ? woodTexture() : null} roughness={0.55} {...(ghost ? { transparent: true, opacity: 0.14, depthWrite: false } : {})} />; }
function Lines({ g, c, o = 1 }: { g: BufferGeometry; c: ColorRepresentation; o?: number }) { return <lineSegments geometry={g} raycast={noRay}><lineBasicMaterial color={c} transparent opacity={o} /></lineSegments>; }
const press = (key: string, o: Origin) => (e: { stopPropagation: () => void; nativeEvent: PointerEvent; point: Vector3 }) => { if (e.nativeEvent.button !== 0) return; e.stopPropagation(); hold(e.nativeEvent, { key, hit: toRoom(o, e.point) }); };
const tap = (key: string) => (e: { stopPropagation: () => void; delta: number; nativeEvent: MouseEvent }) => { e.stopPropagation(); if (e.delta < 6) touch(e.nativeEvent, key); };
const over = { onPointerOver: (e: { stopPropagation: () => void }) => { e.stopPropagation(); document.body.style.cursor = 'grab'; }, onPointerOut: () => { document.body.style.cursor = ''; } };

const Cabinet = memo(function Cabinet({ item, c, style, pts, bad, selected, glow, open, origin }: { item: Item; c: Built; style: Project['style']; pts: Vec2[]; bad: boolean; selected: boolean; glow: boolean; open: boolean; origin: Origin }) {
  const front = frontOf(style, item), g = cabinetGeo(c), m = useMemo(() => new Matrix4().set(...itemFrame({ pts }, item), 0, 0, 0, 1), [pts, item]), line = bad ? '#c4281c' : selected ? '#1f3fd8' : '#20252d', o = selected || bad ? 1 : 0.22;
  return (
    <group matrixAutoUpdate={false} matrix={m} onPointerDown={press(item.id, origin)} onClick={tap(item.id)} onDoubleClick={(e) => { e.stopPropagation(); useStore.getState().set({ panel: true }); }} {...over}>
      <mesh geometry={g.body} castShadow receiveShadow><Mat id={style.carcass} glow={glow} /></mesh><Lines g={g.bodyLines} c={line} o={o} />
      <mesh geometry={g.front} castShadow={!open} receiveShadow><Mat id={front} ghost={open} glow={glow} toned={!!g.front.getAttribute('color')} /></mesh><Lines g={g.frontLines} c={line} o={open ? 0.35 : o} />
      <mesh geometry={g.cover} castShadow receiveShadow><Mat id={front} glow={glow} /></mesh><Lines g={g.coverLines} c={line} o={o} />
      <mesh geometry={g.light} castShadow receiveShadow><meshStandardMaterial color="#dfe2e5" roughness={0.35} metalness={0.25} /></mesh><Lines g={g.lightLines} c={line} o={o} />
      {g.pane && !open && <mesh geometry={g.pane} raycast={noRay}><meshStandardMaterial color="#bcd6e4" roughness={0.04} metalness={0.1} transparent opacity={0.28} depthWrite={false} /></mesh>}
      {!open && <mesh geometry={g.metal} castShadow><meshStandardMaterial color="#b4bac0" roughness={0.28} metalness={0.7} /></mesh>}
      <mesh geometry={g.dark} castShadow><meshStandardMaterial color="#1c1f24" roughness={0.3} /></mesh>
    </group>
  );
});
/** Tabanı çokgen olan cisimler tek çizimde */
function Solids({ list, u, children, lines, shadow = true }: { list: Block[]; u?: Vec2[]; children: ReactNode; lines?: boolean; shadow?: boolean }) {
  const key = JSON.stringify([list.map((b) => [b.p, b.z0, b.z1]), u]), g = useMemo(() => { const b = new Boxes(); list.forEach((q, i) => b.prism(q.p, q.z0, q.z1, u?.[i])); return { m: b.build(), l: b.lines() }; }, [key]); if (!list.length) return null;
  return <><mesh geometry={g.m} castShadow={shadow} receiveShadow raycast={noRay}>{children}</mesh>{lines && <Lines g={g.l} c="#20252d" o={0.25} />}</>;
}
/** Kapı ya da pencere: kasa, cam ya da kanat, kulp. Kasa duvar kalınlığı boyunca sürer. */
function Hole({ r, o, origin, on }: { r: Room; o: Opening; origin: Origin; on: boolean }) {
  const f = o.kind === 'window' ? 50 : 60, b = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => block(r, o.wall, o.x + x0, o.x + x1, y0, y1, o.sill + z0, o.sill + z1), T = THICK, w = o.w, h = o.h, frame = [b(0, f, -T, 14, 0, h), b(w - f, w, -T, 14, 0, h), b(f, w - f, -T, 14, h - f, h), ...(o.kind === 'window' ? [b(f, w - f, -T, 14, 0, f), ...(w > 700 ? [b(w / 2 - 25, w / 2 + 25, -70, -20, f, h - f)] : [])] : [])];
  const pane = b(f, w - f, -52, -46, o.kind === 'window' ? f : 0, h - f), half = w / 2, leaf = o.kind === 'window' || o.leaf === 'none' ? [] : o.leaf === 'slide' ? [b(f, half + 30, -44, -8, 4, h - f), b(half - 30, w - f, -88, -52, 4, h - f)] : o.leaf === 'double' ? [b(f, half - 2, -44, -4, 4, h - f), b(half + 2, w - f, -44, -4, 4, h - f)] : [b(f, w - f, -44, -4, 4, h - f)];
  const right = o.hinge === 'right', knob = !leaf.length || o.leaf === 'slide' ? [] : o.leaf === 'double' ? [b(half - 160, half - 40, -4, 44, 1010, 1030), b(half + 40, half + 160, -4, 44, 1010, 1030)] : [right ? b(f + 40, f + 170, -4, 44, 1010, 1030) : b(w - f - 170, w - f - 40, -4, 44, 1010, 1030)], area = useMemo(() => new Boxes().prism(block(r, o.wall, o.x, o.x + w, -T, 20, 0, 1).p, o.sill, o.sill + h), [r.pts, o]), hit = useMemo(() => ({ m: area.build(), l: area.lines() }), [area]);
  return (
    <group onPointerDown={press(o.id, origin)} onClick={tap(o.id)} {...over}><mesh geometry={hit.m} raycast={seenRay}><meshBasicMaterial transparent opacity={on ? 0.1 : 0} color="#1f3fd8" depthWrite={false} /></mesh>{on && <Lines g={hit.l} c="#1f3fd8" />}
      <Solids list={frame} lines><meshStandardMaterial color="#fbfaf7" roughness={0.55} /></Solids>{o.kind === 'window' && <Solids list={[pane]} shadow={false}><meshStandardMaterial color="#bfdcf0" roughness={0.05} transparent opacity={0.35} side={DoubleSide} /></Solids>}
      <Solids list={leaf} lines><meshStandardMaterial color="#f0ece2" roughness={0.6} /></Solids><Solids list={knob}><meshStandardMaterial color="#9ea5ac" metalness={0.7} roughness={0.3} /></Solids></group>
  );
}
/** Tezgâh arası: duvarın önünde 8 mm kalınlık, fayansta 200 × 100 mm şaşırtmalı derz */
function Tiles({ r, list, id }: { r: Room; list: Splash[]; id: string }) {
  const f = splashOf(id), key = JSON.stringify(list), joints = useMemo(() => {
    const b = new Boxes(), put = (w: Wall, x: number, z: number) => { const q = at(r, w, x, 8.8); b.edge.push(q[0], q[1], z); };
    if (f.joint) for (const s of list) for (let z = s.z0, k = 0; z < s.z1; z += 100, k++) { if (k) { put(s.wall, s.x0, z); put(s.wall, s.x1, z); } for (let x = Math.ceil((s.x0 - (k % 2) * 100) / 200) * 200 + (k % 2) * 100; x < s.x1; x += 200) if (x > s.x0) { put(s.wall, x, z); put(s.wall, x, Math.min(s.z1, z + 100)); } }
    return b.lines();
  }, [r.pts, key, f]);
  return <><Solids list={list.map((q) => block(r, q.wall, q.x0, q.x1, 0, 8, q.z0, q.z1))} shadow={false}><meshStandardMaterial color={f.color} roughness={f.joint ? 0.3 : 0.5} /></Solids>{f.joint && <Lines g={joints} c={f.joint} o={0.9} />}</>;
}
/** Duvarlar yalnız oda içinden görünür: kamera arkasına geçince gizlenir, yerde ince bir iz kalır */
function Walls({ r, paint, origin, sel, tiles, splash }: { r: Room; paint: string; origin: Origin; sel: string | undefined; tiles: Splash[]; splash: string | undefined }) {
  const groups = useRef<(Group | null)[]>([]), v = useMemo(() => new Vector3(), []);
  const geo = useMemo(() => {
    const out = outline(r, THICK); return walls(r).map((w) => {
      const l = line(r, w), L = l.L, n = next(r, w), holes = r.openings.filter((o) => o.wall === w), xs = [...new Set([0, L, ...holes.flatMap((o) => [o.x, o.x + o.w])])].filter((q) => q >= 0 && q <= L).sort((a, b) => a - b), face = new Boxes(), cap = new Boxes(), pt = (x: number, y: number, z: number): Vec3 => { const q = at(r, w, x, y); return [q[0], q[1], z]; }, inn: Vec3 = [l.n[0], l.n[1], 0], u: Vec3 = [l.u[0], l.u[1], 0], neg = (q: Vec3): Vec3 => [-q[0], -q[1], -q[2]];
      const quad = (x0: number, x1: number, z0: number, z1: number) => { if (x1 - x0 > 0.5 && z1 - z0 > 0.5) { face.face(pt(x0, 0, z0), pt(x1, 0, z0), pt(x1, 0, z1), pt(x0, 0, z1), inn); } };
      for (let i = 0; i < xs.length - 1; i++) { const a = xs[i]!, c = xs[i + 1]!, h = holes.filter((o) => o.x < c - 0.5 && o.x + o.w > a + 0.5).sort((p, q) => p.sill - q.sill); let z = 0; for (const o of h) { quad(a, c, z, o.sill); z = Math.max(z, o.sill + o.h); } quad(a, c, z, r.h); }
      for (const o of holes) { const x0 = o.x, x1 = o.x + o.w, z0 = o.sill, z1 = o.sill + o.h, T = -THICK; face.face(pt(x0, T, z0), pt(x0, 0, z0), pt(x0, 0, z1), pt(x0, T, z1), u).face(pt(x1, 0, z0), pt(x1, T, z0), pt(x1, T, z1), pt(x1, 0, z1), neg(u)).face(pt(x0, T, z1), pt(x0, 0, z1), pt(x1, 0, z1), pt(x1, T, z1), [0, 0, -1]); if (z0 > 1) face.face(pt(x0, 0, z0), pt(x0, T, z0), pt(x1, T, z0), pt(x1, 0, z0), [0, 0, 1]); }
      const P = [r.pts[w]!, r.pts[n]!, out[n]!, out[w]!], q = (k: number, z: number): Vec3 => [P[k]![0], P[k]![1], z]; cap.face(q(0, r.h), q(1, r.h), q(2, r.h), q(3, r.h), [0, 0, 1]).face(q(0, 0), q(3, 0), q(3, r.h), q(0, r.h), neg(u)).face(q(1, 0), q(2, 0), q(2, r.h), q(1, r.h), u); const curb = new Boxes().prism(P, -2, 24); return { face: face.build(), cap: cap.build(), curb: curb.build() };
    });
  }, [r]);
  useFrame(({ camera }) => { const [X, Y] = toRoom(origin, v.copy(camera.position)); for (const w of walls(r)) { const g = groups.current[w]; if (!g) continue; const l = line(r, w); g.visible = (X - l.o[0]) * l.n[0] + (Y - l.o[1]) * l.n[1] > -THICK; } });
  return <>{geo.map((g, w) => <group key={w}>{/* iz, duvar yüzüyle aynı düzlemde: titreşmesin diye bir adım geride çizilir */}<mesh geometry={g.curb} raycast={noRay}><meshStandardMaterial color="#454c57" roughness={1} side={DoubleSide} polygonOffset polygonOffsetFactor={2} polygonOffsetUnits={4} /></mesh><group ref={(e) => { groups.current[w] = e; }}><mesh geometry={g.face} receiveShadow raycast={noRay}><meshStandardMaterial color={paint} roughness={0.95} side={DoubleSide} /></mesh><mesh geometry={g.cap} raycast={noRay}><meshStandardMaterial color="#454c57" roughness={1} side={DoubleSide} /></mesh>
    {splash && tiles.some((q) => q.wall === w) && <Tiles r={r} list={tiles.filter((q) => q.wall === w)} id={splash} />}{r.openings.filter((o) => o.wall === w).map((o) => <Hole key={o.id} r={r} o={o} origin={origin} on={sel === o.id} />)}{r.utilities.filter((q) => q.wall === w).map((q) => <group key={q.id} onPointerDown={press(q.id, origin)} onClick={tap(q.id)} {...over}><Knob r={r} w={w} x={q.x} z={q.z} c={UTIL[q.kind]} on={sel === q.id} /></group>)}</group></group>)}</>;
}
function Knob({ r, w, x, z, c, on }: { r: Room; w: Wall; x: number; z: number; c: string; on: boolean }) { const [X, Y] = at(r, w, x, 0), l = line(r, w), a = Math.atan2(l.n[1], l.n[0]) - Math.PI / 2; return <mesh raycast={seenRay} position={[X + l.n[0] * 9, Y + l.n[1] * 9, z]} rotation={[0, 0, a]}><cylinderGeometry args={[on ? 52 : 42, on ? 52 : 42, 18, 28]} /><meshStandardMaterial color={c} roughness={0.45} {...(on ? { emissive: c, emissiveIntensity: 0.5 } : {})} /></mesh>; }
function Floor({ r, id }: { r: Room; id: string }) { const f = floorOf(id), shape = useMemo(() => new Shape(r.pts.map(([x, y]) => new Vector2(x, y))), [r.pts]); return <mesh receiveShadow raycast={noRay}><shapeGeometry args={[shape]} /><meshStandardMaterial key={id} map={floorTexture(f.id, f.kind, f.color, f.joint)} roughness={f.kind === 'karo' ? 0.45 : 0.75} /></mesh>; }
function Extras({ p, evening, origin }: { p: Project; evening: boolean; origin: Origin }) {
  const r = p.room, { leg, t } = p.style, tops = worktops(p), box = (w: Wall, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => block(r, w, x0, x1, y0, y1, z0, z1), led = lights(p);
  const slabs = tops.map((q): Block => ({ ...box(q.wall, q.x0, q.x1, q.y0, q.y1, q.z, q.z + q.t), p: [at(r, q.wall, q.x0, q.y0), at(r, q.wall, q.x1, q.y0), at(r, q.wall, q.f1, q.y1), at(r, q.wall, q.f0, q.y1)] })), base = plinthRuns(p).map((q) => { const y = (q.off ?? 0) + q.D - PLINTH_BACK; return box(q.wall, q.f0, q.f1, y - t, y, 0, leg - 3); });
  const cuts = tops.flatMap((q) => q.cuts.map((c) => ({ ...c, wall: q.wall, cx: q.x0 + c.x, y: q.y1 - 600, z: q.z + q.t }))), sinks = cuts.filter((c) => c.kind === 'sink'), hobs = cuts.filter((c) => c.kind === 'hob');
  const bowls = sinks.map((c) => { const w = Math.min(520, c.W - 100) / 2; return box(c.wall, c.cx - w, c.cx + w, c.y + 130, c.y + 530, c.z, c.z + 3); }), taps = sinks.flatMap((c) => [box(c.wall, c.cx - 14, c.cx + 14, c.y + 70, c.y + 98, c.z, c.z + 260), box(c.wall, c.cx - 11, c.cx + 11, c.y + 80, c.y + 260, c.z + 238, c.z + 260), box(c.wall, c.cx - 11, c.cx + 11, c.y + 238, c.y + 260, c.z + 200, c.z + 240)]);
  const glass = hobs.map((c) => box(c.wall, c.cx - Math.min(290, c.W / 2 - 20), c.cx + Math.min(290, c.W / 2 - 20), c.y + 60, c.y + 550, c.z, c.z + 6)), zones = hobs.flatMap((c) => [[-140, 170, 95], [140, 170, 75], [-140, 420, 75], [140, 420, 95]].map(([x, y, q]) => box(c.wall, c.cx + x! - q!, c.cx + x! + q!, c.y + y! - q!, c.y + y! + q!, c.z + 6, c.z + 7)));
  return <><Solids list={slabs} u={tops.map((q) => line(r, q.wall).u)} lines><Mat id={p.style.worktop} /></Solids><Solids list={base}><Mat id={p.style.front} /></Solids><Solids list={bowls} lines><meshStandardMaterial color="#8b9198" metalness={0.6} roughness={0.3} /></Solids><Solids list={taps}><meshStandardMaterial color="#c3c8cd" metalness={0.8} roughness={0.22} /></Solids><Solids list={glass}><meshStandardMaterial color="#15181c" roughness={0.12} /></Solids><Solids list={zones}><meshStandardMaterial color="#3a3f47" roughness={0.4} /></Solids>
    {[...new Set(led.map((q) => q.front))].map((f) => <Solids key={f} list={led.filter((q) => q.front === f).map((q) => box(q.wall, q.x0, q.x1, q.y - p.style.tFront, q.y, q.z - p.style.light, q.z))} lines><Mat id={f} /></Solids>)}
    <Solids list={led.map((q) => box(q.wall, q.x0 + 20, q.x1 - 20, q.y - 52, q.y - 34, q.z - 8, q.z - 1))} shadow={false}><meshStandardMaterial color="#fff6df" emissive="#ffdf9e" emissiveIntensity={evening ? 3.2 : 0.9} /></Solids>
    {led.slice(0, 8).map((q) => { const [x, y] = at(r, q.wall, (q.x0 + q.x1) / 2, q.y - 60), l = line(r, q.wall); return <rectAreaLight key={q.part.key} color="#ffd9a0" intensity={evening ? 26 : 3} width={(q.x1 - q.x0) / 1000} height={0.05} position={[x, y, q.z - 10]} rotation={[0, 0, Math.atan2(l.u[1], l.u[0])]} />; })}{void origin}</>;
}
/** Plana geçip dönünce kamera kaldığı yerde olsun */
let kept: { id: string; from: Vec3; to: Vec3 } | undefined;
/** Kameranın baktığı yer. Panellerin örttüğü alan düşülür, oda boş alanın ortasında kalır. */
function Rig({ origin, id, onReady }: { origin: Origin; id: string; onReady: () => void }) {
  const drawn = useRef(false);
  const ctl = useRef<ComponentRef<typeof CameraControls>>(null), { camera, gl, size, scene, invalidate } = useThree(), room = () => useStore.getState().project.room, drawer = useStore((s) => s.drawer), panel = useStore((s) => s.panel && !!s.sel);
  const home = (smooth: boolean) => {
    const c = ctl.current; if (!c) return; const p = useStore.getState().project, b = bounds(p.room), m = insets(), W = size.width - m.l - m.r, H = size.height - m.t - m.b, load = new Map<Wall, number>(); for (const i of p.items) if (i.off === undefined) load.set(i.wall, (load.get(i.wall) ?? 0) + i.spec.W); const main = [...load].sort((x, y) => y[1] - x[1])[0]?.[0] ?? 0, n = line(p.room, main).n, side = [...load].filter(([w]) => w !== main).reduce((s, [w, v]) => { const k = line(p.room, w).n; return s + (k[0] * n[1] - k[1] * n[0]) * v; }, 0), a = Math.atan2(n[1], n[0]) + (side > 0 ? -1 : 1) * 0.5, R = Math.hypot(b.w, b.d, p.room.h * 0.7) / 2000, half = Math.tan((38 * Math.PI) / 360) * Math.min(1, W / Math.max(1, H)) * (H / size.height), d = (R * (W < 500 ? 1.1 : 1.02)) / half + 0.2, e = 0.52;
    const t = toWorld(origin, [b.cx, b.cy, p.room.h * 0.36]); void c.setLookAt(t.x + Math.cos(a) * Math.cos(e) * d, t.y + Math.sin(e) * d, t.z - Math.sin(a) * Math.cos(e) * d, t.x, t.y, t.z, smooth);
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
  const { id, project, sel, also, live, open, uppers, evening } = useStore(), group = picked({ sel, also }), p = useShown(), r = p.room, origin = useMemo((): Origin => { const b = bounds(project.room); return { x: b.cx, y: b.cy }; }, [id]), items = uppers ? p.items : p.items.filter((i) => i.spec.mount !== 'wall'), shown = uppers ? p : { ...p, items }, marks = measures(p, sel, 'uc', !!live, also), tiles = useMemo(() => splashes(p), [p]), paint = useMemo(() => paintedColors(p), [p]), b = bounds(r), S = Math.max(b.w, b.d) / 1000 + 1.5, sun = toWorld(origin, [b.cx - 1600, b.cy - 2600, 5600]), aim = toWorld(origin, [b.cx, b.cy, 600]), target = useRef<Group>(null), [, ready] = useState(0); useEffect(() => ready(1), []);
  return (
    <>
      <color attach="background" args={[evening ? '#20252e' : '#e6e8ec']} /><Rig origin={origin} id={id} onReady={onReady} />
      <Environment resolution={128} frames={1} environmentIntensity={evening ? 0.2 : 0.55} key={String(evening)}><color attach="background" args={['#ffffff']} /><Lightformer intensity={2} position={[0, 6, 0]} scale={[9, 9, 1]} rotation-x={Math.PI / 2} /><Lightformer intensity={1.2} position={[-6, 2, 3]} scale={[5, 4, 1]} rotation-y={Math.PI / 2} color="#dfe9ff" /><Lightformer intensity={0.8} position={[6, 2, 3]} scale={[5, 4, 1]} rotation-y={-Math.PI / 2} color="#fff0dc" /></Environment>
      <hemisphereLight args={['#ffffff', '#cfc6b6', evening ? 0.42 : 0.95]} />
      <group ref={target} position={aim} /><directionalLight position={sun} {...(target.current ? { target: target.current } : {})} color={evening ? '#8fa6d8' : '#fff7ea'} intensity={evening ? 0.4 : 1.75} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0003} shadow-normalBias={0.02} shadow-camera-left={-S} shadow-camera-right={S} shadow-camera-top={S} shadow-camera-bottom={-S} />
      <group position={[-origin.x / 1000, 0, origin.y / 1000]} rotation={[-Math.PI / 2, 0, 0]} scale={0.001}>
        <Floor r={r} id={p.style.floor} /><Walls r={r} paint={paintOf(p.style.paint).color} origin={origin} sel={sel} tiles={tiles} splash={p.style.splash} /><Extras p={shown} evening={evening} origin={origin} />
        {r.columns.map((c) => <group key={c.id} onPointerDown={press(c.id, origin)} onClick={tap(c.id)} {...over}><Post c={{ p: columnShape(c), z0: 0, z1: r.h }} on={sel === c.id} paint={paintOf(p.style.paint).color} /></group>)}
        {items.map((i) => <Cabinet key={i.id} item={i} c={cabinetIn(p, i, paint)} style={p.style} pts={r.pts} bad={itemProblems(p, i).length > 0} selected={group.includes(i.id)} glow={also.length > 0 && group.includes(i.id)} open={open} origin={origin} />)}
        {marks.map((m) => m.a && m.b && <Line key={m.k} points={[m.a, m.b]} color="#1f3fd8" lineWidth={1.6} raycast={noRay} depthTest={false} transparent />)}
      </group>
    </>
  );
}
function Post({ c, on, paint }: { c: Pick<Block, 'p' | 'z0' | 'z1'>; on: boolean; paint: string }) { const g = useMemo(() => { const b = new Boxes().prism(c.p, c.z0, c.z1); return { m: b.build(), l: b.lines() }; }, [JSON.stringify(c)]); return <><mesh geometry={g.m} castShadow receiveShadow><meshStandardMaterial color={paint} roughness={0.95} /></mesh><Lines g={g.l} c={on ? '#1f3fd8' : '#20252d'} o={on ? 1 : 0.35} /></>; }
export function Scene({ shown }: { shown: boolean }) {
  const set = useStore((s) => s.set), from = useRef<[number, number]>([0, 0]), [ready, setReady] = useState(false);
  return <div className="tuval" style={shown ? {} : { visibility: 'hidden' }}><Canvas shadows="percentage" frameloop={shown ? 'demand' : 'never'} dpr={[1, 2]} camera={{ fov: 38, near: 0.05, far: 80, position: [0, 3, 6] }} gl={{ toneMapping: NeutralToneMapping, toneMappingExposure: 1 }} aria-label="Mutfağın 3 boyutlu görünümü" onPointerDownCapture={(e) => { from.current = [e.clientX, e.clientY]; }} onPointerMissed={(e) => { if (Math.hypot(e.clientX - from.current[0], e.clientY - from.current[1]) < 5 && !justDragged() && !onObject() && !adds(e)) set({ sel: undefined }); }}>{shown && <Content onReady={() => setReady(true)} />}</Canvas>{!ready && <p className="bekle orta2">3D sahne hazırlanıyor…</p>}</div>;
}
