import { TEMPLATES, type Project } from '@acik-dolap/planner';
import { createRoot } from 'react-dom/client';
import { Shots, type ShotSize } from '../src/scene/Shot.tsx';
import { TANITIM } from '../src/site/denetim.tsx';
import { YAKIN } from '../src/site/vitrin.tsx';

/** public/img içindeki mutfak resimleri. Konsolda `await cekim('hazir-adali')` resmi Blob olarak verir. */
const of = (id: string) => TEMPLATES.find((t) => t.id === id)!.make(), LIST: Record<string, [() => Project, ShotSize]> = {
  vitrin: [() => of(TANITIM), { w: 1500, h: 1125, type: 'image/webp', room: YAKIN }], paylasim: [() => of(TANITIM), { w: 1200, h: 630, background: '#1f3fd8', room: 0.92 }],
  ...Object.fromEntries(TEMPLATES.map((t): [string, [() => Project, ShotSize]] => [`hazir-${t.id}`, [t.make, { w: 640, h: 400, type: 'image/webp', background: '#e6e8ec', room: 0.94 }]])),
};
const root = createRoot(document.getElementById('kok')!), take = (name: string) => new Promise<Blob | null>((done) => { const [make, size] = LIST[name]!; root.render(<Shots key={name} id={name} p={make()} size={size} onDone={done} onFail={() => done(null)} />); });
Object.assign(window, { cekim: take, cekimler: Object.keys(LIST) });
