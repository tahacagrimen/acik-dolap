import { cev } from '@acik-dolap/dil';
import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { TEMPLATES, dress, type Project } from '@acik-dolap/planner';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NeutralToneMapping, type PerspectiveCamera } from 'three';
import { Kitchen, homeView, originOf } from '../scene/Model.tsx';
import { Denetim, ILK, TANITIM, type Pick } from './denetim.tsx';

/** Tanıtım resmiyle aynı bakış: resimden canlıya geçiş fark edilmez */
export const YAKIN = 0.97;
function Stage({ p, evening, onReady }: { p: Project; evening: boolean; onReady: () => void }) {
  const o = useMemo(() => originOf(p), []), n = useRef(0), { camera, invalidate } = useThree(), v = useMemo(() => homeView(p, o, 4 / 3, 1, YAKIN), [o]);
  useLayoutEffect(() => { (camera as PerspectiveCamera).position.copy(v.eye); camera.lookAt(v.aim); invalidate(); }, [camera, v, invalidate]);
  useFrame(() => { n.current++; if (n.current < 6) invalidate(); if (n.current === 6) requestAnimationFrame(onReady); });
  return <><OrbitControls target={v.aim} enableZoom={false} enablePan={false} minPolarAngle={0.5} maxPolarAngle={1.45} rotateSpeed={0.7} /><Kitchen p={p} origin={o} evening={evening} /></>;
}
function Vitrin({ first, box, still }: { first: Partial<Pick>; box: HTMLElement; still: HTMLElement }) {
  const [v, setV] = useState<Pick>({ ...ILK, ...first }), base = useMemo(() => TEMPLATES.find((t) => t.id === TANITIM)!.make(), []), p = useMemo(() => dress(base, v), [base, v.door, v.front]);
  return <><Denetim v={v} root="./" onPick={(x) => setV((s) => ({ ...s, ...x }))} />{createPortal(<div className="canli"><Canvas shadows="percentage" frameloop="demand" dpr={[1, 2]} camera={{ fov: 38, near: 0.05, far: 80 }} gl={{ toneMapping: NeutralToneMapping, toneMappingExposure: 1, alpha: true }} aria-label={cev('Döndürülebilen 3 boyutlu mutfak')}><Stage p={p} evening={v.evening} onReady={() => still.classList.add('gizli')} /></Canvas></div>, box)}</>;
}
export function mount(first: Partial<Pick>) { const box = document.querySelector<HTMLElement>('#vitrin .sahne')!; createRoot(document.getElementById('denetim')!).render(<Vitrin first={first} box={box} still={box.querySelector('img')!} />); }
