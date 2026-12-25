import { cev } from '@acik-dolap/dil';
import { drag, find, hold, holdTeam, take, type Fresh, type Held, type Vec3 } from '@acik-dolap/planner';
import { picked, useStore } from './store.ts';
import { view } from './view.ts';
/** Farede hemen, dokunmatikte basılı tutunca başlayan tek sürükleme düzeni. Katalog, plan ve 3D aynı yolu kullanır. */
export type Grip = { key: string; hit?: Vec3; edge?: 'left' | 'right' | 'turn' } | { fresh: Fresh; label: string };
interface Job { grip: Grip; id: number; touch: boolean; x: number; y: number; held?: Held; on: boolean; wait?: ReturnType<typeof setTimeout>; raf: number; last: PointerEvent }
let job: Job | undefined, done = 0, down = false, solid = false, up = 0;
addEventListener('pointerdown', () => { down = true; solid = false; }, true);
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { down = false; up = performance.now(); }, true);
/** Basış bir nesnenin üstünde başladı: arada görüntü kaysa da bu tıklama seçimi kaldırmaz */
export const onObject = () => solid;
/** Fare basılıyken ve çift tıklama süresince görüntü kaydırılmaz; yoksa tıklama başka yere düşer */
export const settled = () => !down && performance.now() - up > 280;
/** Sürükleme bittikten hemen sonra gelen tıklamayı yok saymak için */
export const justDragged = () => performance.now() - done < 80;
const st = () => useStore.getState(), chosen = (key: string) => picked(st()).includes(key), overPanel = (x: number, y: number) => !!document.elementFromPoint(x, y)?.closest('[data-panel]');

/** Seçime ekleyen tıklama */
export const adds = (e: { shiftKey: boolean; metaKey: boolean; ctrlKey: boolean }) => e.shiftKey || e.metaKey || e.ctrlKey || st().multi;
/** Farede basınca seçer. Birlikte seçilenlerden birine basmak seçimi bozmaz: hepsi sürüklenebilir. */
export function press(e: PointerEvent, grip: { key: string; hit?: Vec3; edge?: 'left' | 'right' | 'turn' }) { if (e.button !== 0) return; solid = true; grab(e, grip); if (e.pointerType !== 'touch' && !adds(e) && !chosen(grip.key)) st().pick(grip.key); }
export const tap = (e: MouseEvent, key: string) => { if (!justDragged()) st().pick(key, adds(e)); };

export function grab(e: PointerEvent, grip: Grip) {
  if (e.button !== 0 || job) return; const touch = e.pointerType === 'touch', mine = 'key' in grip && chosen(grip.key), now = !touch || (mine && !('fresh' in grip)) || ('key' in grip && !!grip.edge);
  job = { grip, id: e.pointerId, touch, x: e.clientX, y: e.clientY, on: false, raf: 0, last: e }; if (now) { if ('key' in grip) view.now?.lock(true); } else job.wait = setTimeout(() => { if (job) { delete job.wait; begin(); navigator.vibrate?.(12); step(); } }, 240);
}
function begin() {
  const j = job!; j.on = true; document.body.classList.add('tasiyor'); view.now?.lock(true); const v = view.now, p = st().project; if (!v) return;
  if ('fresh' in j.grip) { j.held = take(p, j.grip.fresh, v.flat); st().set({ sel: undefined }); } else { const key = j.grip.key, r = v.ray(j.x, j.y); if (!chosen(key)) st().pick(key, st().multi); const all = j.grip.edge ? [key] : picked(st()); if (r) { const h = all.length > 1 ? holdTeam(p, all, key, r, v.flat, j.grip.hit) : hold(p, key, r, v.flat, j.grip.hit, j.grip.edge); if (h) j.held = h; } st().set({ sel: key, also: all.filter((k) => k !== key) }); }
}
function step() {
  const j = job; if (!j?.on || !j.held) return; const v = view.now, e = j.last, fresh = 'fresh' in j.grip, off = fresh && overPanel(e.clientX, e.clientY), r = off ? undefined : v?.ray(e.clientX, e.clientY), s = r && drag(j.held, r, e.altKey, v!.reach());
  if (s) st().set({ live: s.p, bad: s.bad, sel: s.key, carry: undefined }); else if (fresh) st().set({ live: undefined, bad: undefined, sel: undefined, carry: { x: e.clientX, y: e.clientY, label: (j.grip as { label: string }).label } });
}
function end(drop: boolean) {
  const j = job; job = undefined; if (!j) return; clearTimeout(j.wait); cancelAnimationFrame(j.raf); view.now?.lock(false); document.body.classList.remove('tasiyor'); if (!j.on) return; done = performance.now();
  const s = st(), { live, bad, sel } = s; s.set({ live: undefined, bad: undefined, carry: undefined });
  if (drop && live && !bad) { s.commit(live); return; } if (j.held?.fresh) s.set({ sel: undefined }); if (drop && live && bad) s.say(cev('Buraya sığmıyor: {bad}', { bad })); if (!find(st().project, sel)) s.set({ sel: undefined });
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
