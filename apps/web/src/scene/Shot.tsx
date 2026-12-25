import { Canvas, useFrame, useThree } from '@react-three/fiber';
import type { Project } from '@acik-dolap/planner';
import { Component, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import { NeutralToneMapping, type PerspectiveCamera } from 'three';
import { Kitchen, homeView, originOf } from './Model.tsx';

export interface ShotSize { w: number; h: number; type?: 'image/jpeg' | 'image/webp'; background?: string; evening?: boolean; /** 1: oda tam sığar, küçüldükçe yakından */ room?: number }
/** Işık ve gölge oturana kadar birkaç kare çizilir, sonra resim alınır */
function Take({ p, size: s, onDone }: { p: Project; size: ShotSize; onDone: (b: Blob | null) => void }) {
  const { camera, gl, scene, invalidate } = useThree(), n = useRef(0), o = useMemo(() => originOf(p), [p]);
  useLayoutEffect(() => { const c = camera as PerspectiveCamera, v = homeView(p, o, s.w / s.h, 1, s.room); c.aspect = s.w / s.h; c.position.copy(v.eye); c.lookAt(v.aim); c.updateProjectionMatrix(); n.current = 0; invalidate(); }, [p, o, camera, s, invalidate]);
  useFrame(() => { if (++n.current < 6) invalidate(); else if (n.current === 6) requestAnimationFrame(() => { gl.render(scene, camera); gl.domElement.toBlob(onDone, s.type ?? 'image/jpeg', 0.86); }); });
  return <Kitchen p={p} origin={o} evening={!!s.evening} {...(s.background ? { background: s.background } : {})} />;
}
/** 3D açılamayan cihazda resim yerine plan görünür, sayfa çalışmaya devam eder */
class Quiet extends Component<{ children: ReactNode; onFail: () => void }, { off?: boolean }> { override state: { off?: boolean } = {}; static getDerivedStateFromError() { return { off: true }; } override componentDidCatch() { this.props.onFail(); } override render() { return this.state.off ? null : this.props.children; } }
/** Ekranın dışında tek bir tuval: projelerin resmini sırayla çeker */
export function Shots({ id, p, size, onDone, onFail }: { id: string; p: Project; size: ShotSize; onDone: (b: Blob | null) => void; onFail: () => void }) {
  return <div aria-hidden="true" style={{ position: 'fixed', left: -9999, top: 0, width: size.w, height: size.h, pointerEvents: 'none' }}><Quiet onFail={onFail}><Canvas shadows="percentage" frameloop="demand" dpr={1} camera={{ fov: 38, near: 0.05, far: 80 }} gl={{ toneMapping: NeutralToneMapping, toneMappingExposure: 1 }}><Take key={id} p={p} size={size} onDone={onDone} /></Canvas></Quiet></div>;
}
