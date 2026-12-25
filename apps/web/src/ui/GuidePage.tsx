import { cev, sayi } from '@acik-dolap/dil';
import { moduleDef } from '@acik-dolap/engine';
import { pieceNote, type GuideCard } from '@acik-dolap/exporters/kurulum';
import { cabinetOf, frontOf } from '@acik-dolap/planner';
import { Suspense, lazy, useEffect, useMemo } from 'react';
import { DilMenusu } from './Diller.tsx';
import { Mark } from './icons.tsx';

const View = lazy(() => import('../scene/Inspect.tsx').then((m) => ({ default: m.CabinetView })));
/** Kurarken eller doluyken telefonun ekranı kararmasın; tarayıcı izin vermezse sorun değil */
function useAwake() { useEffect(() => { let on = true, lock: WakeLockSentinel | undefined; const ask = () => { if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').then((l) => { if (on) lock = l; else void l.release(); }, () => undefined); }; ask(); document.addEventListener('visibilitychange', ask); return () => { on = false; document.removeEventListener('visibilitychange', ask); void lock?.release(); }; }, []); }
/** Etiketteki QR okutulunca açılan sayfa. Planlayıcıdan bağımsızdır, tarayıcıda proje oluşturmaz. */
export function GuidePage({ card }: { card: GuideCard | undefined }) {
  useAwake(); const item = card?.item, style = card?.style, d = useMemo(() => (item && style && card ? { cabinet: cabinetOf({ style }, item.spec), label: card.label, carcass: style.carcass, front: frontOf(style, item) } : undefined), [card, item, style]), home = <a className="logo" href="../" title={cev('Açık Dolap ana sayfası')} aria-label={cev('Açık Dolap ana sayfası')}><Mark /></a>;
  useEffect(() => { document.title = card ? cev('{label} kurulumu - Açık Dolap', { label: card.label }) : 'Açık Dolap'; }, [card]);
  if (!card) return <main className="etiket-sayfa metin"><header>{home}<h1>{cev('Etiket okunamadı')}</h1><DilMenusu page="planla" /></header><section><p>{cev('Bağlantı eksik ya da bozuk. Etiketi düz tutup yeniden okut. Olmazsa basılı montaj kılavuzundaki kodu kullan.')}</p></section></main>;
  const [name, text] = pieceNote(card.label);
  if (!item || !d) return <main className="etiket-sayfa metin"><header>{home}<h1>{card.label}{card.code && `-${card.code}`}</h1><DilMenusu page="planla" /></header><section><h2>{name}</h2><p>{text}</p></section></main>;
  const { spec } = item, title = <div><h1>{card.label}</h1><p>{cev('{name}, {a} mm', { name: moduleDef(spec.type).name, a: [spec.W, spec.D, spec.H].map((v) => sayi(v)).join(' × ') })}</p></div>;
  return <main className="etiket-sayfa"><Suspense fallback={<p className="bekle">{cev('Kurulum yükleniyor…')}</p>}><View d={d} code={card.code} head={(tabs) => <><header>{home}{title}{tabs}<DilMenusu page="planla" /></header>{spec.space && <p className="not"><b>{card.label}-{card.code || 1}</b>: {text}</p>}</>} /></Suspense></main>;
}
