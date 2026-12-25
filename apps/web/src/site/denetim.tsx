import { adres, cev } from '@acik-dolap/dil';
import { DOOR_NAMES, type DoorModel } from '@acik-dolap/engine';
import { finish } from '@acik-dolap/planner';
/** Tanıtımdaki mutfağın düğmeleri. Aynı parça önce düz HTML olarak gelir, dokununca 3D ile birlikte canlanır. */
export interface Pick { door: DoorModel; front: string; evening: boolean }
export const TANITIM = 'l-pencere', ILK: Pick = { door: 'slim', front: 'adacayi', evening: false };
const DOORS: DoorModel[] = ['flat', 'slim', 'cottage', 'flute'], FRONTS = ['adacayi', 'petrol', 'kiremit', 'hardal', 'kemik'];
export function Denetim({ v, root, onPick }: { v: Pick; root: string; onPick?: (p: Partial<Pick>) => void }) {
  return (
    <>
      <div role="group" aria-label={cev('Kapak modeli')}>{DOORS.map((d) => <button key={d} type="button" data-door={d} aria-pressed={v.door === d} onClick={() => onPick?.({ door: d })}>{DOOR_NAMES[d]}</button>)}</div>
      <div role="group" aria-label={cev('Kapak rengi')}>{FRONTS.map((f) => <button key={f} type="button" className="renk" data-front={f} aria-label={finish(f).name} title={finish(f).name} aria-pressed={v.front === f} style={{ '--c': finish(f).color } as React.CSSProperties} onClick={() => onPick?.({ front: f })} />)}</div>
      <div><button type="button" data-evening="1" aria-pressed={v.evening} onClick={() => onPick?.({ evening: !v.evening })}>{cev('Akşam ışığı')}</button><a className="kur-bag" href={`${root}${adres('projeler')}#hazir=${TANITIM},${v.door},${v.front}`}>{cev('Bu mutfakla başla')}</a></div>
    </>
  );
}
