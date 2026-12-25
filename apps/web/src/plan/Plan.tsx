import { cev } from '@acik-dolap/dil';
import { FRONT_DEPTH, at, block, bounds, columnShape, drawTo, find, finish, frontOf, floorOf, itemBlock, itemProblems, labels, leaves, lights, line, next, outline, redraw, tidyShape, vertical, wallLetter, walls, worktops, yieldTo, type Item, type Project, type Vec2 } from '@acik-dolap/planner';
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { adds, press, tap } from '../drag.ts';
import { measures } from '../measure.ts';
import { picked, useShown, useStore } from '../store.ts';
import { Icon } from '../ui/icons.tsx';
import { follow, insets, view } from '../view.ts';

/** Ekran = (X·k + x, −Y·k + y) */
interface Cam { k: number; x: number; y: number }
const WALL = 120, UTIL = { water: '#2b7de0', drain: '#5d6470', power: '#c98a00', gas: '#c4281c' } as const;
let keep: { id: string; cam: Cam } | undefined;
function fitCam(p: Project, W: number, H: number): Cam {
  const b = bounds(p.room), m = insets(), pad = innerWidth < 700 ? 46 : 84, side = innerWidth < 700 ? 66 : 84, w = Math.max(120, W - m.l - m.r - 2 * side), h = Math.max(120, H - m.t - m.b - 2 * pad), k = Math.min(w / (b.w + 2 * WALL), h / (b.d + 2 * WALL)); return { k, x: m.l + side + w / 2 - b.cx * k, y: m.t + pad + h / 2 + b.cy * k };
}
type S = (v: Vec2) => Vec2;
/** Duvarın kapı ve penceresiz en uzun parçasının ortası: harf ve tutamak burada durur */
function spot(r: Project['room'], w: number): { x: number; len: number } { const L = line(r, w).L; let x = 0, best = { x: L / 2, len: 0 }; for (const o of [...r.openings.filter((q) => q.wall === w).sort((a, b) => a.x - b.x), { x: L, w: 0 }]) { if (o.x - x > best.len + 1) best = { x: (o.x + x) / 2, len: o.x - x }; x = Math.max(x, o.x + o.w); } return best; }
const path = (s: S, q: Vec2[], open = false) => `M${q.map((v) => s(v).map((n) => n.toFixed(1)).join(' ')).join('L')}${open ? '' : 'Z'}`;

const Unit = memo(function Unit({ p, i, s, k, on, bad, name }: { p: Project; i: Item; s: S; k: number; on: boolean; bad: boolean; name: string }) {
  const r = p.room, sp = i.spec, y0 = i.off ?? 0, y1 = y0 + sp.D, up = sp.mount === 'wall', box = (a: number, b: number, c: number, d: number) => path(s, block(r, i.wall, i.x + a, i.x + b, y0 + c, y0 + d, 0, 1).p), mid = s(at(r, i.wall, i.x + sp.W / 2, up ? y0 + Math.min(sp.D / 2, 150) : y0 + sp.D * (sp.mount === 'tall' ? 0.5 : 0.7))), pt = (x: number, y: number) => s(at(r, i.wall, i.x + x, y0 + y)), W = sp.W, D = sp.D;
  const ring = (x: number, y: number, q: number, key?: number) => { const [X, Y] = pt(x, y); return <circle key={key} cx={X} cy={Y} r={q * k} className="cizgi" />; }, flat = sp.space === 'hood' || sp.space === 'fridge' || sp.space === 'filler', c = W / 2;
  return (
    <g className={`birim ${up ? 'asili' : ''} ${sp.space ? 'cihaz' : ''} ${sp.mount === 'tall' ? 'boy' : ''} ${on ? 'secili' : ''} ${bad ? 'hatali' : ''}`} data-id={i.id} onPointerDown={(e) => { e.stopPropagation(); press(e.nativeEvent, { key: i.id }); }} onClick={(e) => tap(e.nativeEvent, i.id)} onDoubleClick={() => useStore.getState().set({ panel: true })}>
      <title>{name}</title><path className="govde" d={box(0, W, 0, D)} />
      {!flat && <path className="on" style={{ fill: finish(frontOf(p.style, i)).color }} d={path(s, block(r, i.wall, i.x + 2, i.x + W - 2, y1, y1 + FRONT_DEPTH, 0, 1).p)} />}
      {sp.mount === 'tall' && <path className="cizgi" d={`M${pt(0, 0).join(' ')}L${pt(W, D).join(' ')}M${pt(W, 0).join(' ')}L${pt(0, D).join(' ')}`} />}
      {sp.type === 'sink' && <><path className="cizgi" d={box(c - Math.min(260, c - 50), c + Math.min(260, c - 50), D - 470, D - 70)} />{ring(c, D - 270, 25)}{ring(c, D - 520, 18)}</>}
      {(sp.hob || sp.space === 'range') && ([[-130, -170, 85], [130, -170, 65], [-130, -400, 65], [130, -400, 85]] as const).map(([x, y, q], n) => ring(c + x, D + y, q, n))}
      {sp.space === 'washer' && ring(c, D / 2, 170)}{sp.space === 'hood' && <path className="cizgi" d={`M${pt(0, 0).join(' ')}L${pt(W * 0.3, D * 0.6).join(' ')}L${pt(W * 0.7, D * 0.6).join(' ')}L${pt(W, 0).join(' ')}`} />}
      {W * k > 24 && <text x={mid[0]} y={mid[1]}>{sp.space === 'dishwasher' ? 'BM' : name}</text>}
    </g>
  );
});
export function Plan() {
  const { project, sel, also, live, draw, drawer, uppers, set, id } = useStore(), group = picked({ sel, also }), [area, setArea] = useState<{ a: Vec2; b: Vec2 }>(), p = useShown(), r = p.room, box = useRef<HTMLDivElement>(null), svg = useRef<SVGSVGElement>(null), [cam, setCam] = useState<Cam>(keep?.id === id ? keep.cam : { k: 0.1, x: 0, y: 0 }), ref = useRef(cam), pan = useRef(new Map<number, Vec2>()), still = useRef(true), locked = useRef(false), mounted = useRef<string>(undefined); ref.current = cam; keep = { id, cam };
  const s: S = useMemo(() => ([X, Y]) => [X * cam.k + cam.x, -Y * cam.k + cam.y], [cam]), k = cam.k, fit = () => { const e = box.current!; setCam(fitCam(useStore.getState().project, e.clientWidth, e.clientHeight)); }, zoomAt = (f: number, X: number, Y: number) => setCam((c) => { const n = Math.max(0.02, Math.min(1.6, c.k * f)), q = n / c.k; return { k: n, x: X - (X - c.x) * q, y: Y - (Y - c.y) * q }; });
  useLayoutEffect(() => {
    const e = box.current!; view.now = { flat: true, el: e, lock: (on) => { locked.current = on; if (on) pan.current.clear(); }, fit, zoom: (f) => zoomAt(f, e.clientWidth / 2, e.clientHeight / 2), reach: () => Math.max(20, Math.min(160, 11 / ref.current.k)), project: ([X, Y]) => [X * ref.current.k + ref.current.x, -Y * ref.current.k + ref.current.y], ray: (cx, cy) => { const q = e.getBoundingClientRect(), c = ref.current; return vertical([(cx - q.left - c.x) / c.k, (c.y - cy + q.top) / c.k]); } };
    const mine = view.now; return () => { if (view.now === mine) view.now = undefined; };
  }, []);
  // yeni proje açılınca ve çizim bitince oda ekrana sığar; düzenlerken görünüm oynamaz
  useLayoutEffect(() => { if (mounted.current === undefined && keep?.id === id && keep.cam.k !== 0.1) { mounted.current = id; return; } mounted.current = id; fit(); const t = setTimeout(fit, 30); return () => clearTimeout(t); }, [id]);
  useLayoutEffect(follow);
  useEffect(() => { const e = box.current!, w = (v: WheelEvent) => { v.preventDefault(); const q = e.getBoundingClientRect(), wheel = v.ctrlKey || v.metaKey || (v.deltaX === 0 && Math.abs(v.deltaY) >= 40); if (wheel) zoomAt(Math.exp(-v.deltaY * (v.ctrlKey ? 0.012 : 0.0016)), v.clientX - q.left, v.clientY - q.top); else setCam((c) => ({ ...c, x: c.x - v.deltaX, y: c.y - v.deltaY })); }; e.addEventListener('wheel', w, { passive: false }); return () => e.removeEventListener('wheel', w); }, []);
  // açılan bölüm odanın üstüne gelirse plan kalan yere sığar
  const first = useRef(true); useEffect(() => { if (first.current) { first.current = false; return; } if (useStore.getState().draw) return; const t = setTimeout(() => { const b = bounds(useStore.getState().project.room), c = ref.current, m = insets(), W = box.current!.clientWidth; if (innerWidth <= 760 || (b.x0 * c.k + c.x < m.l + 24 && b.w * c.k < W - m.r)) fit(); }, 230); return () => clearTimeout(t); }, [drawer]);
  useEffect(() => { let t: ReturnType<typeof setTimeout>; const f = () => { clearTimeout(t); t = setTimeout(fit, 120); }; addEventListener('resize', f); return () => { clearTimeout(t); removeEventListener('resize', f); }; }, []);
  // ekrana sığan oda, ölçüsü değişince dışarı taşarsa yeniden sığar; yakınlaşmış görünüme dokunulmaz
  const bb = bounds(project.room), size = [bb.cx, bb.cy, bb.w, bb.d].map(Math.round).join(), was = useRef({ id, size, b: bb }); useEffect(() => {
    const old = was.current; was.current = { id, size, b: bb }; if (old.id !== id || old.size === size || draw) return;
    const c = ref.current, m = insets(), e = box.current!, seen = (q: typeof bb) => q.cx * c.k + c.x - (q.w / 2 + WALL) * c.k >= m.l && q.cx * c.k + c.x + (q.w / 2 + WALL) * c.k <= e.clientWidth - m.r && c.y - q.cy * c.k - (q.d / 2 + WALL) * c.k >= m.t && c.y - q.cy * c.k + (q.d / 2 + WALL) * c.k <= e.clientHeight - m.b; if (seen(old.b) && !seen(bb)) fit();
  }, [id, size]);
  // ayarlar açılınca seçili nesne panelin altında kalmasın
  const panel = useStore((q) => q.panel); useEffect(() => { if (!panel) return; const t = setTimeout(() => { const st = useStore.getState(), h = find(st.project, st.sel), m = insets(), W = box.current?.clientWidth ?? 0; if (!h || st.live || h.kind !== 'item') return; const b = itemBlock(st.project, h.v).box, x0 = b[0] * ref.current.k + ref.current.x, x1 = b[2] * ref.current.k + ref.current.x, dx = x1 > W - m.r - 30 ? W - m.r - 30 - x1 : x0 < m.l + 30 ? m.l + 30 - x0 : 0; if (dx) setCam((c) => ({ ...c, x: c.x + dx })); }, 220); return () => clearTimeout(t); }, [panel, sel]);
  // Shift ile boş yerden çekince alanın değdiği dolaplar birlikte seçilir
  const sweep = (q: { a: Vec2; b: Vec2 }) => { const e = box.current!.getBoundingClientRect(), [x0, x1] = [q.a[0], q.b[0]].sort((m, n) => m - n).map((v) => (v - e.left - cam.x) / cam.k) as Vec2, [y1, y0] = [q.a[1], q.b[1]].sort((m, n) => m - n).map((v) => (cam.y - v + e.top) / cam.k) as Vec2, st = useStore.getState(), hit = project.items.filter((i) => (uppers || i.spec.mount !== 'wall') && ((b) => b[0] < x1 && b[2] > x0 && b[1] < y1 && b[3] > y0)(itemBlock(project, i).box)).map((i) => i.id), old = picked(st).filter((v) => project.items.some((i) => i.id === v)); st.choose([...new Set([...old, ...hit])]); };
  const down = (e: React.PointerEvent) => { if (e.button > 1) return; still.current = true; if (e.button === 0 && e.pointerType !== 'touch' && !draw && adds(e)) { setArea({ a: [e.clientX, e.clientY], b: [e.clientX, e.clientY] }); try { box.current!.setPointerCapture(e.pointerId); } catch { /* bırakılmış */ } return; } pan.current.set(e.pointerId, [e.clientX, e.clientY]); try { box.current!.setPointerCapture(e.pointerId); } catch { /* parmak çoktan kalkmış */ } };
  const move = (e: React.PointerEvent) => {
    if (area) return setArea({ a: area.a, b: [e.clientX, e.clientY] });
    const m = pan.current, a = m.get(e.pointerId); if (!a || locked.current) return; const b: Vec2 = [e.clientX, e.clientY], d: Vec2 = [b[0] - a[0], b[1] - a[1]]; if (still.current && Math.hypot(...d) < 4) return; still.current = false;
    const o = [...m].find(([n]) => n !== e.pointerId)?.[1]; if (o) { const q = box.current!.getBoundingClientRect(), f = Math.hypot(b[0] - o[0], b[1] - o[1]) / Math.max(1, Math.hypot(a[0] - o[0], a[1] - o[1])); zoomAt(f, (b[0] + o[0]) / 2 - q.left, (b[1] + o[1]) / 2 - q.top); setCam((c) => ({ ...c, x: c.x + d[0] / 2, y: c.y + d[1] / 2 })); } else setCam((c) => ({ ...c, x: c.x + d[0], y: c.y + d[1] })); m.set(e.pointerId, b);
  };
  const up = (e: React.PointerEvent) => { if (area) { setArea(undefined); if (e.type === 'pointerup' && Math.hypot(area.b[0] - area.a[0], area.b[1] - area.a[1]) > 5) sweep(area); return; } const had = pan.current.delete(e.pointerId); if (had && still.current && e.type === 'pointerup' && !useStore.getState().draw) set({ sel: undefined }); };
  const names = labels(p), q = find(p, sel), out = outline(r, WALL), b = bounds(r), g = floorOf(p.style.floor), roomy = !draw && (drawer === 'oda' || q?.kind === 'wall' || q?.kind === 'corner'), low = p.items.filter((i) => i.spec.mount !== 'wall'), high = uppers ? p.items.filter((i) => i.spec.mount === 'wall') : [], tops = worktops(p), step = k > 0.16 ? 100 : k > 0.05 ? 500 : 1000, one = (key: string, edge?: 'left' | 'right' | 'turn') => (e: React.PointerEvent) => { e.stopPropagation(); press(e.nativeEvent, { key, ...(edge ? { edge } : {}) }); }, tapOn = (key: string) => (e: React.MouseEvent) => tap(e.nativeEvent, key);
  const unit = (i: Item) => <Unit key={i.id} p={p} i={i} s={s} k={k} on={group.includes(i.id)} bad={itemProblems(p, i).length > 0} name={names.get(i.id)!} />, item = q?.kind === 'item' ? q.v : undefined, marks = draw ? [] : measures(p, sel, 'plan', !!live, also);
  return (
    <div className={`tuval plan2 ${draw ? 'cizim' : ''}`} ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <svg ref={svg} width="100%" height="100%" role="img" aria-label={cev('Mutfağın üstten planı')}>
        <defs><pattern id="izgara" patternUnits="userSpaceOnUse" width={step * k} height={step * k} x={cam.x % (step * k)} y={cam.y % (step * k)}><circle cx={step * k} cy={step * k} r={0.9} /><circle cx={0} cy={0} r={0.9} /><circle cx={0} cy={step * k} r={0.9} /><circle cx={step * k} cy={0} r={0.9} /></pattern></defs>
        <rect width="100%" height="100%" fill="url(#izgara)" className="noktalar" />
        <g className={draw ? 'soluk' : ''}>
          <path className="zemin" d={path(s, r.pts)} style={{ fill: g.color }} />
          {walls(r).map((w) => { const n = next(r, w), key = `w:${w}`; return <path key={w} className={`duvar ${sel === key ? 'secili' : ''}`} d={path(s, [r.pts[w]!, r.pts[n]!, out[n]!, out[w]!])} onPointerDown={one(key)} onClick={tapOn(key)} />; })}
          {tops.map((t, n) => <path key={n} className="tezgah" style={{ fill: finish(p.style.worktop).color }} d={path(s, [at(r, t.wall, t.x0, t.y0), at(r, t.wall, t.x1, t.y0), at(r, t.wall, t.f1, t.y1), at(r, t.wall, t.f0, t.y1)])} />)}
          {low.map(unit)}
          {/* kolonun önündeki dolapta kesik çizgi gövdenin arkasıdır; kolon yerden tavana sürdüğü için en üstte çizilir */}
          {r.columns.length > 0 && low.map((i) => { const y = yieldTo(r, i).setback; return y > 0 && <path key={i.id} className="arkasi" d={path(s, [at(r, i.wall, i.x, y), at(r, i.wall, i.x + i.spec.W, y)], true)} />; })}
          {high.map(unit)}
          {r.columns.map((c) => <path key={c.id} className={`kolon ${sel === c.id ? 'secili' : ''}`} d={path(s, columnShape(c))} onPointerDown={one(c.id)} onClick={tapOn(c.id)} />)}
          {uppers && lights(p).map((l) => <path key={l.part.key} className="led" d={path(s, [at(r, l.wall, l.x0, l.y - 30), at(r, l.wall, l.x1, l.y - 30)], true)} />)}
          {r.openings.map((o) => { const bad = false; return (
            <g key={o.id} className={`bosluk ${o.kind} ${sel === o.id ? 'secili' : ''} ${bad ? 'hatali' : ''}`} onPointerDown={one(o.id)} onClick={tapOn(o.id)}>
              <path className="delik" d={path(s, block(r, o.wall, o.x, o.x + o.w, -WALL, 0, 0, 1).p)} />
              {o.kind === 'window' ? <path className="cam" d={path(s, block(r, o.wall, o.x, o.x + o.w, -WALL * 0.7, -WALL * 0.3, 0, 1).p)} /> : o.leaf === 'slide' ? <><path className="kanat" d={path(s, block(r, o.wall, o.x, o.x + o.w / 2 + 30, -WALL * 0.45, -WALL * 0.15, 0, 1).p)} /><path className="kanat" d={path(s, block(r, o.wall, o.x + o.w / 2 - 30, o.x + o.w, -WALL * 0.85, -WALL * 0.55, 0, 1).p)} /></> : leaves(r, o).map((l, n) => <g key={n}><path className="yay" d={path(s, [l.hinge, ...l.arc])} /><path className="kanat ince" d={path(s, [l.hinge, l.arc.at(-1)!], true)} /></g>)}
              <path className="tut" d={path(s, block(r, o.wall, o.x, o.x + o.w, -WALL - 6 / k, 10 / k, 0, 1).p)} /></g>); })}
          {r.utilities.map((u) => { const [x, y] = s(at(r, u.wall, u.x, 0)); return <g key={u.id} className={`tesisat ${sel === u.id ? 'secili' : ''}`} onPointerDown={one(u.id)} onClick={tapOn(u.id)}><circle cx={x} cy={y} r={15} fill="transparent" /><circle cx={x} cy={y} r={7} fill={UTIL[u.kind]} /></g>; })}
          {walls(r).map((w) => { const c = spot(r, w), [x, y] = s(at(r, w, c.x, -WALL / 2)); return !roomy && k * c.len > 24 && <text key={w} className="harf" x={x} y={y}>{wallLetter(w)}</text>; })}
          {marks.map((m) => { if (!m.a || !m.b) return null; const [a, c] = [s([m.a[0], m.a[1]]), s([m.b[0], m.b[1]])]; return <path key={m.k} className="olcucizgi" d={`M${a.join(' ')}L${c.join(' ')}`} />; })}
          {item && !live && !also.length && <><Edges p={p} i={item} s={s} k={k} one={one} /></>}
          {roomy && !live && walls(r).map((w) => { const l = line(r, w), c = spot(r, w), [x, y] = s(at(r, w, c.x, -WALL / 2)), a = (-Math.atan2(l.u[1], l.u[0]) * 180) / Math.PI; return c.len * k > 56 && <g key={`t${w}`} className="tutamak" transform={`translate(${x} ${y}) rotate(${a})`} onPointerDown={one(`w:${w}`)} onClick={tapOn(`w:${w}`)}><rect x={-22} y={-12} width={44} height={24} fill="transparent" /><rect x={-14} y={-7} width={28} height={14} rx={7} /><path d="M-4 -2.5h8M-4 2.5h8" /></g>; })}
          {roomy && r.pts.map((v, n) => { const [x, y] = s(v); return <g key={n} className={`kose ${sel === `c:${n}` ? 'secili' : ''}`} onPointerDown={one(`c:${n}`)} onClick={tapOn(`c:${n}`)}><circle cx={x} cy={y} r={15} fill="transparent" /><circle cx={x} cy={y} r={6.5} /></g>; })}
        </g>
        {draw && <Draw s={s} k={k} />}{area && <rect className="secimalani" x={Math.min(area.a[0], area.b[0]) - (box.current?.getBoundingClientRect().left ?? 0)} y={Math.min(area.a[1], area.b[1]) - (box.current?.getBoundingClientRect().top ?? 0)} width={Math.abs(area.b[0] - area.a[0])} height={Math.abs(area.b[1] - area.a[1])} />}
      </svg>
      {!project.items.length && !draw && !live && <p className="bos" data-panel={undefined} style={{ left: s([b.cx, b.cy])[0], top: s([b.cx, b.cy])[1] }}>{cev('Soldan bir dolabı buraya sürükle')}</p>}
    </div>
  );
}
/** Seçili dolabın genişlik ve döndürme tutamakları */
function Edges({ p, i, s, k, one }: { p: Project; i: Item; s: S; k: number; one: (key: string, e?: 'left' | 'right' | 'turn') => (e: React.PointerEvent) => void }) {
  const r = p.room, y = (i.off ?? 0) + i.spec.D * 0.55, a = (-Math.atan2(line(r, i.wall).u[1], line(r, i.wall).u[0]) * 180) / Math.PI, H = Math.max(14, Math.min(40, i.spec.D * k * 0.5)), b = itemBlock(p, i), rot = i.off !== undefined && s(at(r, i.wall, i.x + i.spec.W / 2, i.off - 26 / k)), c = i.off !== undefined && s(at(r, i.wall, i.x + i.spec.W / 2, i.off)); void b;
  return <>{(['left', 'right'] as const).map((e) => { const [X, Y] = s(at(r, i.wall, e === 'left' ? i.x : i.x + i.spec.W, y)); return <g key={e} className="kenar" transform={`translate(${X} ${Y}) rotate(${a})`} onPointerDown={one(i.id, e)}><rect x={-10} y={-H / 2 - 4} width={20} height={H + 8} fill="transparent" /><rect x={-3.5} y={-H / 2} width={7} height={H} rx={3.5} /></g>; })}
    {rot && c && <g className="cevir" onPointerDown={one(i.id, 'turn')}><path d={`M${c.join(' ')}L${rot.join(' ')}`} /><circle cx={rot[0]} cy={rot[1]} r={15} fill="transparent" /><circle cx={rot[0]} cy={rot[1]} r={6} /></g>}</>;
}
/** Oda çizimi: tıkla, ölçü yaz, ilk köşede kapat */
function Draw({ s, k }: { s: S; k: number }) {
  const pts = useStore((q) => q.draw)!, set = useStore((q) => q.set), [cur, setCur] = useState<Vec2>(), [typed, setTyped] = useState(''), typedRef = useRef(typed), raw = useRef<Vec2>(undefined), alt = useRef(false), from = useRef<Vec2 | undefined>(undefined); typedRef.current = typed;
  const snapTo = (P: Vec2) => drawTo(useStore.getState().draw!, P, { free: alt.current, reach: 12 / k, step: k > 0.12 ? 10 : 50, ...(Number(typedRef.current) > 0 ? { len: Number(typedRef.current) } : {}) });
  const finish = (q: Vec2[]) => { const shape = tidyShape(q); if (!shape) return useStore.getState().say(cev('Bu biçim oda olamıyor. Duvarlar birbirini kesmesin, en az üç köşe olsun.')); const st = useStore.getState(), n = redraw(st.project, shape); st.set({ draw: undefined, drawer: 'oda' }); st.commit(n.p); if (n.lost) st.say(cev('Oda hazır. {lost} dolap yeni biçime sığmadı; geri al düğmesiyle dönebilirsin.', { lost: n.lost })); else st.say(cev('Oda hazır. Şimdi kapıları ve pencereleri duvarlara sürükle.')); setTimeout(() => view.now?.fit(), 60); };
  const near = (P: Vec2) => { const q = useStore.getState().draw!; return q.length > 2 && Math.hypot(P[0] - q[0]![0], P[1] - q[0]![1]) * k < 16; };
  const put = (P: Vec2) => { const q = useStore.getState().draw!; if (!typedRef.current && near(P)) return finish(q); const n = snapTo(P), l = q.at(-1); if (l && Math.hypot(n[0] - l[0], n[1] - l[1]) < 50) return; set({ draw: [...q, n] }); setTyped(''); };
  useEffect(() => {
    const e = view.now!.el, pos = (v: PointerEvent): Vec2 => { const { O } = view.now!.ray(v.clientX, v.clientY)!; return [O[0], O[1]]; };
    const move = (v: PointerEvent) => { alt.current = v.altKey; raw.current = pos(v); setCur(raw.current); }, dn = (v: PointerEvent) => { from.current = [v.clientX, v.clientY]; }, up = (v: PointerEvent) => { const f = from.current; from.current = undefined; if (v.button === 0 && f && Math.hypot(v.clientX - f[0], v.clientY - f[1]) < 6) put(pos(v)); };
    const key = (v: KeyboardEvent) => { const q = useStore.getState().draw; if (!q || (v.target as HTMLElement).closest('input')) return; if (/^\d$/.test(v.key)) { v.preventDefault(); setTyped((t) => (t + v.key).slice(0, 5)); } else if (v.key === 'Enter') { v.preventDefault(); if (typedRef.current && raw.current) put(raw.current); else if (q.length > 2) finish(q); } else if (v.key === 'Backspace') { v.preventDefault(); if (typedRef.current) setTyped((t) => t.slice(0, -1)); else set({ draw: q.slice(0, -1) }); } else if (v.key === 'Escape') { v.preventDefault(); v.stopPropagation(); if (typedRef.current) setTyped(''); else set({ draw: undefined }); } };
    e.addEventListener('pointermove', move as EventListener); e.addEventListener('pointerdown', dn as EventListener); e.addEventListener('pointerup', up as EventListener); addEventListener('keydown', key, true);
    return () => { e.removeEventListener('pointermove', move as EventListener); e.removeEventListener('pointerdown', dn as EventListener); e.removeEventListener('pointerup', up as EventListener); removeEventListener('keydown', key, true); };
  }, [k]);
  const tip = cur && (near(cur) && !typed ? pts[0]! : snapTo(cur)), all = tip && pts.length ? [...pts, tip] : pts, seg = all.slice(1).map((v, i) => ({ a: all[i]!, b: v }));
  return (
    <g className="ciz">{all.length > 2 && <path className="alan2" d={path(s, all)} />}{all.length > 1 && <path className="yol" d={path(s, all, true)} />}
      {tip && pts.length > 1 && (Math.abs(tip[0] - pts[0]![0]) < 1 || Math.abs(tip[1] - pts[0]![1]) < 1) && <path className="hiza" d={path(s, [tip, pts[0]!], true)} />}
      {seg.map(({ a, b }, i) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), A = s(a), B = s(b); if (L * k < 30) return null; const live = tip && i === seg.length - 1, t = live && typed ? `${typed}` : `${Math.round(L)}`; return <g key={i} transform={`translate(${(A[0] + B[0]) / 2} ${(A[1] + B[1]) / 2})`} className={live ? 'canli' : ''}><rect x={-t.length * 4.2 - 8} y={-11} width={t.length * 8.4 + 16} height={22} rx={6} /><text>{t}</text></g>; })}
      {pts.map((v, i) => { const [x, y] = s(v); return <circle key={i} cx={x} cy={y} r={i ? 5 : 8} className={i ? '' : 'ilk'} />; })}{tip && <circle cx={s(tip)[0]} cy={s(tip)[1]} r={5} className="uc" />}</g>
  );
}
/** Çizerken altta duran yönerge */
export function DrawBar() {
  const { draw, set } = useStore(); if (!draw) return null; const n = draw.length;
  return <div className="cizimcubugu" data-panel data-kenar="b"><Icon n="kalem" /><p><b>{!n ? cev('İlk köşeye tıkla') : n < 3 ? cev('Sonraki köşeye tıkla') : cev('İlk köşeye tıklayınca oda kapanır')}</b><span>{cev('Ölçüyü yazıp Enter’a basabilirsin. Alt: serbest açı')}</span></p><button disabled={!n} onClick={() => set({ draw: draw.slice(0, -1) })}>{cev('Son köşeyi sil')}</button><button onClick={() => set({ draw: undefined })}>{cev('Vazgeç')}</button></div>;
}
