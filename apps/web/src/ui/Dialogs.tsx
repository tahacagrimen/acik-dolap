import { DEFAULT_AUTO, autoLayout, emptyProject, parseProject, planSvg, sampleProject, topPlan, uid, wallLength, type AutoOptions, type KitchenShape, type Project, type Wall } from '@acik-dolap/planner';
import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { entries, load, newId, store } from '../library.ts';
import { useStore } from '../store.ts';
import { Num, Pick } from './fields.tsx';

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const box = useRef<HTMLDialogElement>(null); useEffect(() => { box.current?.showModal(); }, []);
  return <dialog ref={box} className={`pencere ${wide ? 'gen' : ''}`} aria-label={title} onClose={onClose} onClick={(e) => { if (e.target === box.current) box.current.close(); }}><div><header><h2>{title}</h2><button className="yalin" onClick={() => box.current?.close()}>Kapat</button></header>{children}</div></dialog>;
}
export const PlanView = ({ svg, className = '' }: { svg: string; className?: string }) => <div className={`plan ${className}`} dangerouslySetInnerHTML={{ __html: svg }} />;
const mini = (p: Project) => planSvg(topPlan(p, true));

const SHAPES: [KitchenShape, string, string][] = [['I', 'Tek duvar', 'M6 8h28v9H6z'], ['L', 'L', 'M6 8h28v24h-9V17H6z'], ['U', 'U', 'M6 8h28v24h-9V17H15v15H6z']];
const SIDES: [string, string][] = [['yok', 'Yok'], ['0', 'Arkada'], ['1', 'Sağda'], ['2', 'Önde'], ['3', 'Solda']];
/** Oda ölçüsünden bitmiş mutfağa: seçimler değiştikçe plan yeniden kurulur */
export function StartDialog({ fill }: { fill: boolean }) {
  const { project: cur, set, begin, commit, say } = useStore(), [r, setR] = useState({ w: 3600, d: 3000, h: 2600, door: '3', window: '0', water: '0' }), [o, setO] = useState<AutoOptions>(DEFAULT_AUTO), put = (x: Partial<AutoOptions>) => setO({ ...o, ...x }), close = () => set({ dialog: undefined });
  const base = useMemo((): Project => {
    if (fill) return cur; const p = emptyProject(), at = (w: Wall, n: number) => Math.max(0, Math.round((wallLength(room, w) - n) / 20) * 10), room = { ...p.room, w: r.w, d: r.d, h: r.h };
    const win = r.window === 'yok' ? undefined : (Number(r.window) as Wall), door = r.door === 'yok' ? undefined : (Number(r.door) as Wall), water = r.water === 'yok' ? undefined : (Number(r.water) as Wall);
    if (win !== undefined) { const w = Math.min(1200, wallLength(room, win) - 200); room.openings.push({ id: uid('p'), kind: 'window', wall: win, x: at(win, w), w, h: 1100, sill: 1000 }); }
    // kapı, pencereyle aynı duvardaysa uca; değilse dolap sırasına uzak köşeye
    if (door !== undefined) room.openings.push({ id: uid('k'), kind: 'door', wall: door, x: door === win ? 0 : door === 3 ? 100 : Math.max(0, wallLength(room, door) - 1000), w: 900, h: 2100, sill: 0 });
    if (water !== undefined) room.utilities.push({ id: uid('t'), kind: 'water', wall: water, x: Math.round(wallLength(room, water) / 2), z: 500 });
    return { ...p, room };
  }, [r, fill, cur]);
  const job = useDeferredValue(useMemo(() => ({ base, o }), [base, o])), made = useMemo(() => autoLayout(job.base, job.o), [job]), svg = useMemo(() => mini(made), [made]), bodies = made.items.filter((i) => !i.spec.space).length, sink = made.items.some((i) => i.spec.type === 'sink');
  const N = (k: 'w' | 'd' | 'h', label: string, min: number, max: number) => <Num label={label} value={r[k]} min={min} max={max} step={50} onChange={(v) => setR({ ...r, [k]: v })} />;
  const S = (k: 'door' | 'window' | 'water', label: string) => <Pick label={label} value={r[k]} options={SIDES} onChange={(v) => setR({ ...r, [k]: v })} />;
  return (
    <Modal wide title={fill ? 'Odayı otomatik doldur' : 'Yeni mutfak'} onClose={close}>
      <div className="sihir">
        <div className="secim">
          {!fill && <><section><h3>Oda</h3><div className="ucl">{N('w', 'Genişlik', 1200, 12000)}{N('d', 'Derinlik', 1200, 12000)}{N('h', 'Tavan', 2000, 4500)}</div><div className="ucl">{S('door', 'Kapı')}{S('window', 'Pencere')}{S('water', 'Su çıkışı')}</div><p className="not">Yaklaşık yer yeter. Kesin ölçüleri sonra Oda sekmesinden girersin.</p></section></>}
          <section><h3>Yerleşim</h3><div className="sekiller">{SHAPES.map(([k, n, d]) => <button key={k} type="button" aria-pressed={o.shape === k} onClick={() => put({ shape: k })}><svg viewBox="0 0 40 40" aria-hidden="true"><path d={d} /></svg>{n}</button>)}</div></section>
          <section><h3>Cihazlar</h3><div className="ikil"><Pick label="Buzdolabı" value={o.fridge} options={[['built', 'Ankastre'], ['free', 'Solo'], ['none', 'Bu mutfakta yok']] as const} onChange={(v) => put({ fridge: v })} /><Pick label="Fırın" value={o.oven} options={[['under', 'Tezgâh altında'], ['tall', 'Boy dolabında'], ['range', 'Solo fırınlı ocak']] as const} onChange={(v) => put({ oven: v })} /></div>
            <label className="onay"><input type="checkbox" checked={o.dishwasher} onChange={(e) => put({ dishwasher: e.target.checked })} />Bulaşık makinesi</label><label className="onay"><input type="checkbox" checked={o.uppers} onChange={(e) => put({ uppers: e.target.checked })} />Üst dolaplar ve davlumbaz</label></section>
        </div>
        <div className="onizleme"><PlanView svg={svg} /><p className="not">{!made.items.length ? 'Bu odaya sığan bir yerleşim bulunamadı. Odayı büyüt ya da başka bir yerleşim seç.' : `${bodies} dolap${sink ? '' : '. Evye için yer kalmadı'}. Her şeyi sonra değiştirebilirsin.`}</p>
          <button className="birincil genis" disabled={!made.items.length} onClick={() => { const p = autoLayout(base, o); if (fill) { commit(p); say('Oda yeniden dolduruldu. Geri al düğmesiyle eski hâline dönebilirsin.'); } else begin(p); close(); }}>{fill ? 'Bu yerleşimi kullan' : 'Bu mutfakla başla'}</button>
          {fill ? cur.items.length > 0 && <p className="not">Odadaki dolapların yerine geçer.</p> : <div className="ekle"><button onClick={() => begin({ ...base, items: [] })}>Boş odayla başla</button><button onClick={() => begin(sampleProject())}>Örneği aç</button></div>}</div>
      </div>
    </Modal>
  );
}

const day = (t: number) => new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
export function ProjectsDialog() {
  const { id, set, begin, removeProject, project, say } = useStore(), [ask, setAsk] = useState<string>(), [, again] = useState(0), file = useRef<HTMLInputElement>(null);
  useEffect(() => { store(id, project); again((n) => n + 1); }, []);
  const list = entries().flatMap((e) => { const p = load(e.id); return p ? [{ e, p }] : []; });
  return (
    <Modal wide title="Projelerim" onClose={() => set({ dialog: undefined })}>
      <div className="ekle ustte"><button className="birincil" onClick={() => set({ dialog: 'yeni' })}>Yeni mutfak</button><button onClick={() => file.current!.click()}>Dosyadan aç</button></div>
      <ul className="projeler">{list.map(({ e, p }) => <li key={e.id} aria-current={e.id === id}><button className="ac" onClick={() => begin(p, e.id)}><PlanView svg={mini(p)} /><b>{p.name || 'Adsız'}</b><small>{e.id === id ? 'Şu an açık' : day(e.at)}, {p.items.filter((i) => !i.spec.space).length} dolap</small></button>
        {ask === e.id ? <div className="ekle"><button className="tehlike" onClick={() => { setAsk(undefined); removeProject(e.id); again((n) => n + 1); }}>Kalıcı olarak sil</button><button onClick={() => setAsk(undefined)}>Vazgeç</button></div> : <div className="ekle"><button onClick={() => { const n = newId(); store(n, { ...p, name: `${p.name} kopyası`.slice(0, 80) }); store(id, project); again((v) => v + 1); }}>Kopyala</button><button className="tehlike" onClick={() => setAsk(e.id)}>Sil</button></div>}</li>)}</ul>
      <p className="not">Projeler yalnız bu tarayıcıda durur. Tarayıcı verilerini silersen onlar da silinir; önemli projeyi dosyaya kaydet.</p>
      <FileInput input={file} onDone={(m) => say(m)} />
    </Modal>
  );
}
export function FileInput({ input, onDone }: { input: React.RefObject<HTMLInputElement | null>; onDone: (m: string) => void }) {
  return <input ref={input} type="file" accept="application/json,.json" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { useStore.getState().begin(parseProject(JSON.parse(await f.text()))); onDone(`${f.name} ayrı bir proje olarak açıldı.`); } catch (x) { onDone(x instanceof SyntaxError ? 'Bu dosya bir proje dosyası değil.' : (x as Error).message); } }} />;
}

const KEYS = [['Ctrl Z / Ctrl Y', 'Geri al, yinele'], ['← →', 'Seçili dolabı 10 mm kaydır. Shift ile 100 mm'], ['Ctrl D', 'Seçili dolabı kopyala'], ['Delete', 'Seçili dolabı sil'], ['Esc', 'Seçimi kaldır']] as const, REPO = 'https://github.com/tahacagrimen/acik-dolap';
export function HelpDialog() {
  return (
    <Modal title="Nasıl kullanılır?" onClose={() => useStore.getState().set({ dialog: undefined })}>
      <ol className="adimlar">
        <li><b>Odanı ölç.</b> Oda sekmesine duvar, kapı, pencere, su ve gider yerlerini gir.</li>
        <li><b>Dolapları yerleştir.</b> Dolabı odaya sürükle ya da otomatik doldurmayı kullan. Tıkladığın dolabın ölçüsü ve içi sağda açılır.</li>
        <li><b>Açık kalan yerleri kapat.</b> “Boşlukları ve yanları tamamla” dolgu parçalarını ve görünen yan panelleri ekler.</li>
        <li><b>Levhanı ve aksesuarını gir.</b> Görünüm sekmesine levhanın kumpasla ölçtüğün kalınlığını, menteşenin ve rayın ölçüsünü yaz.</li>
        <li><b>Önce deneme köşesini kes.</b> Üretim ekranından indir, birleşimi elinde gör. Sonra asıl dosyaları kestir.</li>
      </ol>
      <h3>Klavye</h3><dl className="tuslar">{KEYS.map(([k, t]) => <div key={k}><dt><kbd>{k}</kbd></dt><dd>{t}</dd></div>)}</dl>
      <h3>Verilerin</h3><p>Tasarımın bu tarayıcıdan çıkmaz. Üyelik, reklam ve ölçümleme yoktur. Paylaşım bağlantısı tasarımı kendi içinde taşır.</p>
      <p><a href={`${REPO}#readme`} target="_blank" rel="noreferrer">Ayrıntılı belgeler</a>, <a href={`${REPO}/issues`} target="_blank" rel="noreferrer">sorun bildir</a>, <a href={REPO} target="_blank" rel="noreferrer">kaynak kod (AGPL-3.0)</a></p>
    </Modal>
  );
}
