import { drag, find, hold, take, type Fresh, type Held, type Vec3 } from '@acik-dolap/planner';
import { useStore } from './store.ts';
import { view } from './view.ts';
/** Farede hemen, dokunmatikte basılı tutunca başlayan tek sürükleme düzeni. Katalog, plan ve 3D aynı yolu kullanır. */
export type Grip = { key: string; hit?: Vec3; edge?: 'left' | 'right' | 'turn' } | { fresh: Fresh; label: string };
interface Job { grip: Grip; id: number; touch: boolean; x: number; y: number; held?: Held; on: boolean; wait?: ReturnType<typeof setTimeout>; raf: number; last: PointerEvent }
let job: Job | undefined, done = 0;
/** Sürükleme bittikten hemen sonra gelen tıklamayı yok saymak için */
export const justDragged = () => performance.now() - done < 80;
const st = () => useStore.getState(), overPanel = (x: number, y: number) => !!document.elementFromPoint(x, y)?.closest('[data-panel]');

export function grab(e: PointerEvent, grip: Grip) {
  if (e.button !== 0 || job) return; const touch = e.pointerType === 'touch', mine = 'key' in grip && st().sel === grip.key, now = !touch || (mine && !('fresh' in grip)) || ('key' in grip && !!grip.edge);
  job = { grip, id: e.pointerId, touch, x: e.clientX, y: e.clientY, on: false, raf: 0, last: e }; if (now) { if ('key' in grip) view.now?.lock(true); } else job.wait = setTimeout(() => { if (job) { delete job.wait; begin(); navigator.vibrate?.(12); step(); } }, 240);
}
function begin() {
  const j = job!; j.on = true; document.body.classList.add('tasiyor'); view.now?.lock(true); const v = view.now, p = st().project; if (!v) return;
  if ('fresh' in j.grip) { j.held = take(p, j.grip.fresh, v.flat); st().set({ sel: undefined }); } else { const r = v.ray(j.x, j.y); if (r) { const h = hold(p, j.grip.key, r, v.flat, j.grip.hit, j.grip.edge); if (h) j.held = h; } st().set({ sel: j.grip.key }); }
}
function step() {
  const j = job; if (!j?.on || !j.held) return; const v = view.now, e = j.last, fresh = 'fresh' in j.grip, off = fresh && overPanel(e.clientX, e.clientY), r = off ? undefined : v?.ray(e.clientX, e.clientY), s = r && drag(j.held, r, e.altKey, v!.reach());
  if (s) st().set({ live: s.p, bad: s.bad, sel: s.key, carry: undefined }); else if (fresh) st().set({ live: undefined, bad: undefined, sel: undefined, carry: { x: e.clientX, y: e.clientY, label: (j.grip as { label: string }).label } });
}
function end(drop: boolean) {
  const j = job; job = undefined; if (!j) return; clearTimeout(j.wait); cancelAnimationFrame(j.raf); view.now?.lock(false); document.body.classList.remove('tasiyor'); if (!j.on) return; done = performance.now();
  const s = st(), { live, bad, sel } = s; s.set({ live: undefined, bad: undefined, carry: undefined });
  if (drop && live && !bad) { s.commit(live); return; } if (j.held?.fresh) s.set({ sel: undefined }); if (drop && live && bad) s.say(`Buraya sığmıyor: ${bad}`); if (!find(st().project, sel)) s.set({ sel: undefined });
}
addEventListener('pointermove', (e) => {
  const j = job; if (!j || e.pointerId !== j.id) return; j.last = e; const far = Math.hypot(e.clientX - j.x, e.clientY - j.y);
  if (j.wait) { if (far > 9) { clearTimeout(j.wait); job = undefined; } return; } if (!j.on) { if (far < 4) return; begin(); }
  if (!j.raf) j.raf = requestAnimationFrame(() => { j.raf = 0; step(); });
});
addEventListener('pointerup', (e) => { if (e.pointerId === job?.id) { if (job.on) { job.last = e; step(); } end(true); } });
addEventListener('pointercancel', (e) => { if (e.pointerId === job?.id) end(false); });
// basılı tutmadan sonra sayfa kaymasın
addEventListener('touchmove', (e) => { if (job?.on) e.preventDefault(); }, { passive: false });
addEventListener('contextmenu', (e) => { if (job?.touch) e.preventDefault(); });
/** Esc: sürüklemeyi bırakır, her şey yerine döner */
export const cancelDrag = () => { if (!job?.on) return false; end(false); return true; };
