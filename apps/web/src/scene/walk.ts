import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { Vector3, type PerspectiveCamera } from 'three';

/** Harfin değil tuşun yerine bakılır: klavye düzeni değişse de el aynı yerde kalır. Sıra: sağa, ileri, yukarı */
const KEYS: Record<string, readonly [number, number, number]> = { KeyW: [0, 1, 0], KeyS: [0, -1, 0], KeyA: [-1, 0, 0], KeyD: [1, 0, 0], KeyQ: [0, 0, 1], KeyE: [0, 0, -1] };
/** Basılı tutulan W A S D Q E tuşlarını her karede yere paralel bir adıma çevirir. Yazı yazarken ve başka bir pencere açıkken durur. */
export function useWalk(step: (right: number, ahead: number, up: number) => void, speed: number) {
  const { invalidate, gl } = useThree(), down = useRef(new Set<string>());
  useEffect(() => {
    const keys = down.current, stop = () => keys.clear(), on = (e: KeyboardEvent) => {
      if (!KEYS[e.code] || e.metaKey || e.ctrlKey || e.altKey) return; const t = e.target as HTMLElement, top = document.querySelector('dialog[open]');
      if (t.closest('textarea,select,[contenteditable],input:not([type=checkbox],[type=range],[type=radio])') || (top && !top.contains(gl.domElement))) return; keys.add(e.code); invalidate();
    }, off = (e: KeyboardEvent) => { keys.delete(e.code); if (e.key === 'Meta' || e.key === 'Control') stop(); };
    addEventListener('keydown', on); addEventListener('keyup', off); addEventListener('blur', stop); return () => { stop(); removeEventListener('keydown', on); removeEventListener('keyup', off); removeEventListener('blur', stop); };
  }, [gl, invalidate]);
  const fast = useRef(false); useEffect(() => { const f = (e: KeyboardEvent) => { fast.current = e.shiftKey; }; addEventListener('keydown', f); addEventListener('keyup', f); return () => { removeEventListener('keydown', f); removeEventListener('keyup', f); }; }, []);
  useFrame((_, dt) => {
    if (!down.current.size) return; let x = 0, y = 0, z = 0; for (const k of down.current) { const v = KEYS[k]!; x += v[0]; y += v[1]; z += v[2]; } invalidate();
    const l = Math.hypot(x, y, z); if (!l) return; /* uzun aradan sonraki ilk kare sıçramasın */ const q = (Math.min(dt, 0.05) * speed * (fast.current ? 2.5 : 1)) / l; step(x * q, y * q, z * q);
  });
}
/** Bakış yönü değişmeden kamerayı yürütür. Dönme merkezi bakış çizgisi üstünde kutunun içinde tutulur; böylece duvarın ardına ya da yerin altına kaçmaz. Ölçüler metre, y yukarı. */
export interface Walkable { min: Vector3; max: Vector3; /** kameranın kutudan ne kadar uzaklaşabileceği */ out: number; near: number }
export function walked(eye: Vector3, aim: Vector3, right: number, ahead: number, up: number, b: Walkable): { eye: Vector3; aim: Vector3 } {
  const d = aim.clone().sub(eye), dist = d.length(), h = Math.hypot(d.x, d.z) || 1, fx = d.x / h, fz = d.z / h; d.divideScalar(dist || 1);
  const e = new Vector3(eye.x + fx * ahead - fz * right, eye.y + up, eye.z + fz * ahead + fx * right), lim = (v: number, was: number, lo: number, hi: number) => Math.max(Math.min(lo, was), Math.min(Math.max(hi, was), v));
  e.set(lim(e.x, eye.x, b.min.x - b.out, b.max.x + b.out), lim(e.y, eye.y, b.min.y + 0.12, b.max.y + b.out), lim(e.z, eye.z, b.min.z - b.out, b.max.z + b.out));
  // baktığı yöndeki duvarın içinden geçmez, duvar boyunca kayar; geri geri çıkmak ve dışarıdan girmek serbesttir
  for (const k of ['x', 'z'] as const) if ((e[k] - eye[k]) * d[k] > 0) e[k] = d[k] > 0 ? Math.min(e[k], Math.max(eye[k], b.max[k] - b.near / 2)) : Math.max(e[k], Math.min(eye[k], b.min[k] + b.near / 2));
  let t = Infinity; for (const k of ['x', 'y', 'z'] as const) if (Math.abs(d[k]) > 1e-6) t = Math.min(t, ((d[k] > 0 ? b.max[k] : b.min[k]) - e[k]) / d[k]);
  return { eye: e, aim: e.clone().addScaledVector(d, t > b.near ? Math.min(dist, t) : t > 0 ? b.near : dist) };
}
/** Tek dolabın incelendiği sahnelerde yürüyüş; r: dolabı saran kürenin yarıçapı */
export function Walk({ r }: { r: number }) {
  const { controls, camera } = useThree(), box = { min: new Vector3(-r, -r, -r), max: new Vector3(r, r, r), out: r * 3, near: 0.15 };
  useWalk((x, y, z) => { const o = controls as { target: Vector3; update: () => void } | null; if (!o) return; const q = walked((camera as PerspectiveCamera).position, o.target, x, y, z, box); camera.position.copy(q.eye); o.target.copy(q.aim); o.update(); }, Math.max(0.35, r * 0.9));
  return null;
}
