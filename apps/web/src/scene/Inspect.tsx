import { cev } from '@acik-dolap/dil';
import { OrbitControls } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { apply, screwAxis, type Vec3 } from '@acik-dolap/engine';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { NeutralToneMapping } from 'three';
import { Guide } from './Guide.tsx';
import { Walk } from './walk.ts';
import { Dots, Lights, ORANGE, Pane, colorOf, headOf, mat4, useFit, useParts, type PartGeo, type Shown } from './parts.tsx';

const Fit = ({ r }: { r: number }) => { useFit(r, 0); return null; };
const mul3 = (v: Vec3, q: number): Vec3 => [v[0] * q, v[1] * q, v[2] * q], sum = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
/** Dolabı kesilecek gerçek geometrisiyle gösterir: kanallar, yuvalar, delikler ve vidalar */
function Pieces({ d, geo }: { d: Shown; geo: PartGeo }) {
  const c = d.cabinet, { W, D, H } = c.spec, single = !c.instances.some((i) => i.group === 'carcass'), [e, setE] = useState(single ? 0 : 0.45), [fronts, setFronts] = useState(single);
  const move = useMemo(() => new Map(c.instances.map((i): [string, Vec3] => { const mid = apply(i.m, geo.parts.get(i.part)!.size.map((v) => v / 2) as Vec3); return [i.id, i.id === 'yan_L' ? [-W * 0.55, 0, 0] : i.id === 'yan_R' ? [W * 0.55, 0, 0] : i.id === 'arka' ? [0, D * 0.55, 0] : i.id === 'gorunen_L' ? [-W * 0.85, 0, 0] : i.id === 'gorunen_R' ? [W * 0.85, 0, 0] : i.id === 'gorunen_arka' ? [0, D * 0.95, 0] : i.id === 'kusak_on' ? [0, -D * 0.4, H * 0.12] : i.group === 'front' ? [0, -D * 0.95, 0] : i.group === 'drawer' ? [0, -D * 0.55, 0] : [0, 0, (mid[2] - H / 2) * 0.55]]; })), [c, geo, W, D, H]);
  const screws = useMemo(() => c.screws.map((s) => ({ s, at: sum(mul3(move.get(s.host)!, e), mul3(screwAxis(s.m), Math.min(1, e * 3) * 38)) })), [c, move, e]), dots = useMemo(() => screws.map(({ s, at }) => sum(headOf(s.m), at)), [screws]);
  return (
    <div className="parcalar">
      <div className="sahne"><Canvas dpr={[1, 2]} frameloop="demand" gl={{ toneMapping: NeutralToneMapping }} camera={{ fov: 36, near: 0.02, far: 60 }}><Fit r={(Math.hypot(W, D, H) / 2000) * (single ? 1.05 : 1.45)} /><color attach="background" args={['#e7eaee']} /><Lights /><OrbitControls makeDefault enableDamping={false} minDistance={0.2} maxDistance={12} /><Walk r={Math.hypot(W, D, H) / 2000} />
        <group rotation={[-Math.PI / 2, 0, 0]} scale={0.001}><group position={[-W / 2, -D / 2, -H / 2]}>
          {c.instances.filter((i) => fronts || (i.group !== 'front' && i.group !== 'cover')).map((i) => { const p = geo.parts.get(i.part)!; return <group key={i.id} matrixAutoUpdate={false} matrix={mat4(i.m, mul3(move.get(i.id)!, e))}><mesh geometry={p.g}><meshStandardMaterial color={colorOf(d, p.front)} roughness={0.7} polygonOffset polygonOffsetFactor={1} polygonOffsetUnits={1} /></mesh><lineSegments geometry={p.l}><lineBasicMaterial color="#2a2f37" /></lineSegments><Pane geo={geo} id={i.id} /></group>; })}
          {screws.map(({ s, at }) => <mesh key={s.id} geometry={geo.screw} matrixAutoUpdate={false} matrix={mat4(s.m, at)}><meshStandardMaterial color={ORANGE} roughness={0.4} /></mesh>)}{dots.length > 0 && <Dots at={dots} size={6} />}
        </group></group></Canvas></div>
      <footer>{!single && <><label className="kaydir">{cev('Ayır')}<input type="range" min={0} max={1} step={0.01} value={e} onChange={(v) => setE(Number(v.target.value))} /></label><label className="onay"><input type="checkbox" checked={fronts} onChange={(v) => setFronts(v.target.checked)} />{cev('Kapakları ve görünen panelleri göster')}</label></>}<p>{cev('{n} parça', { n: c.instances.length })}{c.screws.length > 0 && <>, {cev('{n} vida', { n: c.screws.length })}. {cev('Turuncu noktalar 4×30 vidaların yeridir.')}</>}</p></footer>
    </div>
  );
}
/** Dolabın kurulumu ve parçaları. Gövdesi olmayan parçada (dolgu, makine kapağı) kurulum adımı yoktur. */
export function CabinetView({ d, code, head }: { d: Shown; code?: string; head: (tabs: ReactNode) => ReactNode }) {
  const geo = useParts(d.cabinet), steps = !d.cabinet.spec.space, [tab, setTab] = useState<'adim' | 'parca'>(steps ? 'adim' : 'parca');
  return <>{head(steps && <div className="hapgrup gecis" role="group" aria-label={cev('Görünüm')}><button aria-pressed={tab === 'adim'} onClick={() => setTab('adim')}>{cev('Kurulum')}</button><button aria-pressed={tab === 'parca'} onClick={() => setTab('parca')}>{cev('Parçalar')}</button></div>)}
    {!geo || geo === 'hata' ? <p className="bekle">{geo ? cev('Geometri çekirdeği yüklenemedi. Sayfayı yenileyip yeniden dene.') : cev('Parçalar hazırlanıyor…')}</p> : tab === 'adim' ? <Guide d={d} geo={geo} {...(code ? { code } : {})} /> : <Pieces d={d} geo={geo} />}</>;
}
export function Inspect({ d, title, link, say, onClose }: { d: Shown; title: string; link: string; say: (t: string) => void; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null); useEffect(() => { box.current?.showModal(); }, []);
  const copy = () => { navigator.clipboard.writeText(link).then(() => say(cev('Kurulum bağlantısı kopyalandı. Açan kişi yalnız bu dolabı görür.')), () => say(cev('Bağlantı kopyalanamadı. Tarayıcının pano iznini kontrol et.'))); };
  return <dialog ref={box} className="incele" onClose={onClose} aria-label={cev('{title}: kurulum', { title })}><CabinetView d={d} head={(tabs) => <header><h2>{title}</h2>{tabs}<span className="sag"><button className="yalin" onClick={copy}>{cev('Bağlantıyı kopyala')}</button><button className="yalin kare" aria-label={cev('Kapat')} onClick={() => box.current?.close()}>✕</button></span></header>} /></dialog>;
}
