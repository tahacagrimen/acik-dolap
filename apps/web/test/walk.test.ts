import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { walked, type Walkable } from '../src/scene/walk.ts';

const box: Walkable = { min: new Vector3(-2, 0, -1.7), max: new Vector3(2, 2.6, 1.7), out: 6, near: 0.7 }, v = (x: number, y: number, z: number) => new Vector3(x, y, z);
describe('W A S D Q E ile gezinme', () => {
  const eye = v(0, 1.5, 1), aim = v(0, 1.2, -1.5), go = (r: number, a: number, u: number, e = eye, t = aim) => walked(e, t, r, a, u, box);
  it('ileri baktığı yöne, yana dik, Q ve E düşey gider; bakış yönü değişmez', () => {
    expect(go(0, 0.2, 0).eye.z).toBeCloseTo(0.8, 6); expect(go(0.2, 0, 0).eye.x).toBeCloseTo(0.2, 6); expect(go(0, 0, 0.2).eye.y).toBeCloseTo(1.7, 6); expect(go(0, 0.2, 0).eye.y).toBeCloseTo(1.5, 6);
    const d = aim.clone().sub(eye).normalize(); for (const q of [go(0.3, 0, 0), go(0, 0.4, 0), go(0, 0, -0.3)]) expect(q.aim.clone().sub(q.eye).normalize().distanceTo(d)).toBeLessThan(1e-9);
  });
  it('basılı tutulunca karşı duvarda, yerde ve üst sınırda durur', () => {
    let q = { eye, aim }; for (let i = 0; i < 400; i++) q = go(0, 0.05, 0, q.eye, q.aim); expect(q.eye.z).toBeGreaterThan(-1.7); for (let i = 0; i < 400; i++) q = go(0, 0, -0.05, q.eye, q.aim); expect(q.eye.y).toBeGreaterThan(0.1); for (let i = 0; i < 1000; i++) q = go(0, 0, 0.05, q.eye, q.aim); expect(q.eye.y).toBeLessThanOrEqual(8.7); for (let i = 0; i < 1000; i++) q = go(0.05, 0, 0, q.eye, q.aim); expect(q.eye.x).toBeLessThanOrEqual(8.01);
  });
});
