import { cev } from '@acik-dolap/dil';
import { DEFAULT_AUTO, autoLayout, emptyProject, newOpening, planSvg, roomForm, sampleProject, seat, topPlan, wallLength, wallName, type AutoOptions, type KitchenShape, type Opening, type Project, type RoomForm, type Utility } from '@acik-dolap/planner';
import { useDeferredValue, useMemo, useState } from 'react';
import { Num, Pick } from './fields.tsx';
import { FormIcon, Icon } from './icons.tsx';
import { Modal, PlanView } from './Modal.tsx';

const SHAPES: [KitchenShape, string, string][] = [['I', cev('Tek duvar'), 'M6 8h28v9H6z'], ['L', 'L', 'M6 8h28v24h-9V17H6z'], ['U', 'U', 'M6 8h28v24h-9V17H15v15H6z']];
/**
 * Oda ölçüsünden bitmiş mutfağa: seçimler değiştikçe plan yeniden kurulur.
 * fill: açık projenin odasını doldurur. draw: oda çizilerek başlanacak.
 */
export function StartDialog({ fill, onStart, onClose }: { fill?: Project; onStart: (p: Project, draw?: boolean) => void; onClose: () => void }) {
  const [name, setName] = useState(''), named = (p: Project): Project => ({ ...p, name: name.trim() || p.name }), [r, setR] = useState({ form: 'rect' as RoomForm, w: 3600, d: 3000, h: 2600, door: '3', window: '0', water: '0' }), [o, setO] = useState<AutoOptions>({ ...DEFAULT_AUTO, light: true }), put = (x: Partial<AutoOptions>) => setO({ ...o, ...x }), pts = useMemo(() => roomForm(r.form, r.w, r.d), [r.form, r.w, r.d]), sides: [string, string][] = [['yok', cev('Yok')], ...pts.map((_, w): [string, string] => [String(w), wallName(w)])];
  const base = useMemo((): Project => {
    if (fill) return fill; const p = emptyProject(), room = { ...p.room, pts, h: r.h, openings: [] as Opening[], columns: [], utilities: [] as Utility[] }, wall = (v: string) => (v === 'yok' ? undefined : Number(v)), win = wall(r.window), door = wall(r.door), water = wall(r.water);
    if (win !== undefined) { const L = wallLength(room, win), q = seat(room, { ...newOpening({ window: Math.min(1200, Math.round(L * 0.6)) }), id: 'p0' }, win, L / 2 - Math.min(1200, L * 0.6) / 2); if (q) room.openings.push(q); }
    // kapı, pencereyle aynı duvardaysa uca; değilse dolap sırasına uzak köşeye
    if (door !== undefined) { const L = wallLength(room, door), n = { ...newOpening({ door: 'swing' }), id: 'k0', w: Math.min(900, L) }, q = seat(room, n, door, door === win ? 0 : door === pts.length - 1 ? 100 : L - 1000); if (q) room.openings.push(q); }
    if (water !== undefined) room.utilities.push({ id: 't0', kind: 'water', wall: water, x: Math.round(wallLength(room, water) / 2), z: 500 });
    return { ...p, items: [], room };
  }, [r, pts, fill]);
  const job = useDeferredValue(useMemo(() => ({ base, o }), [base, o])), made = useMemo(() => autoLayout(job.base, job.o), [job]), svg = useMemo(() => planSvg(topPlan(made, 'harf')), [made]), bodies = made.items.filter((i) => !i.spec.space).length, sink = made.items.some((i) => i.spec.type === 'sink');
  const N = (k: 'w' | 'd' | 'h', label: string, min: number, max: number) => <Num label={label} value={r[k]} min={min} max={max} step={50} onChange={(v) => setR({ ...r, [k]: v })} />;
  const S = (k: 'door' | 'window' | 'water', label: string) => <Pick label={label} value={r[k]} options={sides} onChange={(v) => setR({ ...r, [k]: v })} />;
  return (
    <Modal wide title={fill ? cev('Odayı otomatik doldur') : cev('Yeni mutfak')} onClose={onClose}>
      <div className="sihir">
        <div className="secim">
          {!fill && <><section><div className="alan"><label htmlFor="yeni-ad">{cev('Proje adı')}</label><span className="kutu"><input id="yeni-ad" value={name} maxLength={80} placeholder={cev('Mutfağım')} autoComplete="off" onChange={(e) => setName(e.target.value)} /></span></div></section><section><h3>{cev('Oda')}</h3><div className="bicimler">{(['rect', 'L', 'cut', 'T'] as const).map((f) => <button key={f} type="button" aria-pressed={r.form === f} aria-label={{ rect: cev('Dikdörtgen oda'), L: cev('L biçimli oda'), cut: cev('Köşesi kesik oda'), T: cev('Girintili oda') }[f]} onClick={() => { const n = roomForm(f, r.w, r.d).length; setR({ ...r, form: f, door: r.door === 'yok' ? cev('yok') : String(n - 1), window: r.window === 'yok' ? cev('yok') : '0', water: r.water === 'yok' ? cev('yok') : '0' }); }}><FormIcon f={f} /></button>)}<button type="button" className="cizdir" onClick={() => { const p = emptyProject(); onStart(named({ ...p, items: [], room: { ...p.room, openings: [], columns: [], utilities: [] } }), true); }}><Icon n="kalem" />{cev('Kendin çiz')}</button></div><div className="ucl">{N('w', cev('Genişlik'), 1200, 12000)}{N('d', cev('Derinlik'), 1200, 12000)}{N('h', cev('Tavan'), 2000, 4500)}</div><div className="ucl">{S('door', cev('Kapı'))}{S('window', cev('Pencere'))}{S('water', cev('Su çıkışı'))}</div><p className="not">{cev('Yaklaşık yer yeter. Sonra her duvarı, kapıyı ve pencereyi tutup çekebilirsin.')}</p></section></>}
          <section><h3>{cev('Yerleşim')}</h3><div className="sekiller">{SHAPES.map(([k, n, d]) => <button key={k} type="button" aria-pressed={o.shape === k} onClick={() => put({ shape: k })}><svg viewBox="0 0 40 40" aria-hidden="true"><path d={d} /></svg>{n}</button>)}</div></section>
          <section><h3>{cev('Cihazlar')}</h3><div className="ikil"><Pick label={cev('Buzdolabı')} value={o.fridge} options={[['built', cev('Ankastre')], ['free', cev('Solo')], ['none', cev('Bu mutfakta yok')]] as const} onChange={(v) => put({ fridge: v })} /><Pick label={cev('Fırın')} value={o.oven} options={[['under', cev('Tezgâh altında')], ['tall', cev('Boy dolabında')], ['range', cev('Solo fırınlı ocak')]] as const} onChange={(v) => put({ oven: v })} /></div>
            <label className="onay"><input type="checkbox" checked={o.dishwasher} onChange={(e) => put({ dishwasher: e.target.checked })} />{cev('Bulaşık makinesi')}</label><label className="onay"><input type="checkbox" checked={o.uppers} onChange={(e) => put({ uppers: e.target.checked })} />{cev('Üst dolaplar ve davlumbaz')}</label>{o.uppers && <label className="onay"><input type="checkbox" checked={!!o.light} onChange={(e) => put({ light: e.target.checked })} />{cev('Üst dolapların altına LED çıtası')}</label>}</section>
        </div>
        <div className="onizleme"><PlanView svg={svg} /><p className="not">{!made.items.length ? cev('Bu odaya sığan bir yerleşim bulunamadı. Odayı büyüt ya da başka bir yerleşim seç.') : cev('{bodies} dolap{a}. Her şeyi sonra değiştirebilirsin.', { bodies, a: sink ? '' : cev('. Evye için yer kalmadı') })}</p>
          <button className="birincil genis" disabled={!made.items.length} onClick={() => { const p = autoLayout(base, o); onStart(fill ? p : named(p)); }}>{fill ? cev('Bu yerleşimi kullan') : cev('Bu mutfakla başla')}</button>
          {fill ? fill.items.length > 0 && <p className="not">{cev('Odadaki dolapların yerine geçer.')}</p> : <div className="ekle"><button onClick={() => onStart(named({ ...base, items: [] }))}>{cev('Boş odayla başla')}</button><button onClick={() => onStart(named(sampleProject()))}>{cev('Örneği aç')}</button></div>}</div>
      </div>
    </Modal>
  );
}
