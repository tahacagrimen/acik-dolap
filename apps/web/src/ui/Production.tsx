import type { CamOptions, Cutter, Dialect, ShopRow, Single, Table } from '@acik-dolap/exporters';
import { JOINT } from '@acik-dolap/engine';
import { CAM_PRESETS, DEFAULT_CAM, DIA, SINGLES, camOptions, readTrial, shopTotal } from '@acik-dolap/exporters/ayar';
import { DEFAULT_SHEET, type SheetSize } from '@acik-dolap/nesting';
import { PANELS, finish, labels, layoutPlans, planSvg, type Offcut } from '@acik-dolap/planner';
import { useEffect, useMemo, useRef, useState } from 'react';
import { readJson, writeJson } from '../library.ts';
import { site } from '../share.ts';
import { useStore } from '../store.ts';
import type { Reply, Request, Summary } from '../worker/export.worker.ts';
import { PlanView } from './Dialogs.tsx';
import { Num, Pick, Segment } from './fields.tsx';
import { Icon } from './icons.tsx';

export const slug = (s: string) => s.toLocaleLowerCase('tr').replace(/[çğıöşü]/g, (c) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' })[c]!).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'mutfak';
export function download(name: string, data: BlobPart, type: string) { const u = URL.createObjectURL(new Blob([data], { type })), a = document.createElement('a'); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 10_000); }
const tr = (v: number) => v.toLocaleString('tr-TR', { maximumFractionDigits: 2 });
function Rows({ t, cols }: { t: Table; cols: number[] }) { return <div className="tablo"><table><thead><tr>{cols.map((c) => <th key={c}>{t.rows[0]![c]}</th>)}</tr></thead><tbody>{t.rows.slice(1).map((r, i) => <tr key={i}>{cols.map((c) => <td key={c} className={typeof r[c] === 'number' ? 'sayi' : ''}>{typeof r[c] === 'number' ? String(r[c]).replace('.', ',') : r[c]}</td>)}</tr>)}</tbody></table></div>; }

/** Birim fiyatı kullanıcı yazar; hazır fiyat verilmez */
function Shop({ rows }: { rows: ShopRow[] }) {
  const { project, patch } = useStore(), prices = project.prices ?? {}, full = rows.map((r) => { const { price: _p, sum: _s, ...q } = r, p = prices[r.key]; return p === undefined ? q : { ...q, price: p, sum: Math.round(p * r.qty * 100) / 100 }; }), total = shopTotal(full);
  const put = (key: string, t: string) => { const n = { ...prices }, v = Number(t.replace(/\./g, '').replace(',', '.')); if (!t.trim()) delete n[key]; else if (Number.isFinite(v) && v >= 0 && v <= 1e7) n[key] = v; patch({ prices: n }); };
  return (
    <div className="tablo"><p className="not">Kendi bulduğun birim fiyatı yaz, toplamı çıkaralım. Fiyatlar listeye ve PDF’e eklenir, paylaşım bağlantısına konmaz.</p>
      <table className="alisveris"><thead><tr><th>Ürün</th><th>Miktar</th><th>Birim</th><th>Birim fiyat (TL)</th><th>Tutar</th><th>Not</th></tr></thead>
        <tbody>{full.map((r) => <tr key={r.key}><td>{r.name}</td><td className="sayi">{tr(r.qty)}</td><td>{r.unit}</td><td><input aria-label={`${r.name}: birim fiyat`} inputMode="decimal" key={prices[r.key] ?? 'bos'} defaultValue={prices[r.key] === undefined ? '' : String(prices[r.key]).replace('.', ',')} onBlur={(e) => put(r.key, e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} /></td><td className="sayi">{'sum' in r ? `${tr(r.sum!)} TL` : ''}</td><td>{r.note}</td></tr>)}</tbody>
        <tfoot><tr><td colSpan={4}>Toplam{total.missing && total.missing < full.length ? <small>{total.missing} kalemin fiyatı eksik</small> : null}</td><td className="sayi">{total.missing === full.length ? '' : `${tr(total.sum)} TL`}</td><td /></tr></tfoot></table></div>
  );
}
const TOOLS = [['t10', 'Ø10 freze'], ['t4', 'Ø4 freze'], ['t3', 'Ø3 matkap']] as const;
function Cam({ cam, t, onChange }: { cam: CamOptions; t: number; onChange: (c: CamOptions) => void }) {
  const put = (c: Partial<CamOptions>) => onChange(camOptions({ ...cam, ...c })), tool = (k: 't10' | 't4' | 't3', c: Partial<Cutter>) => put({ [k]: { ...cam[k], ...c } }), key = (c: CamOptions) => JSON.stringify([c.t10, c.t4, c.t3]), preset = CAM_PRESETS.find((q) => key(q.cam) === key(cam));
  return (
    <section><h2>CNC</h2><Segment label="G-code" value={cam.dialect} options={[['grbl', 'GRBL'], ['mach3', 'Mach3, LinuxCNC']] as [Dialect, string][]} onChange={(dialect) => put({ dialect })} />
      <Segment label="Makine" value={preset?.id ?? 'ozel'} options={[...CAM_PRESETS.map((q) => [q.id, q.name] as const), ...(preset ? [] : [['ozel', 'Özel'] as const])]} onChange={(id) => { const q = CAM_PRESETS.find((x) => x.id === id); if (q) put({ t10: q.cam.t10, t4: q.cam.t4, t3: q.cam.t3 }); }} />
      <details className="satir"><summary><b>Hız ve derinlik</b><span>{preset?.about ?? 'Kendi değerlerin'}</span></summary>
        {TOOLS.map(([k, n]) => <fieldset key={k} className="takim"><legend>{n}</legend><div className="ikil">{k !== 't3' && <Num label="İlerleme" value={cam[k].feed} min={50} max={30000} step={100} unit="mm/dk" onChange={(feed) => tool(k, { feed })} />}<Num label="Dalma" value={cam[k].plunge} min={20} max={10000} step={50} unit="mm/dk" onChange={(plunge) => tool(k, { plunge })} /><Num label="Geçiş derinliği" value={cam[k].step} min={0.5} max={k === 't10' ? 20 : k === 't4' ? 11 : 14} step={0.5} digits={1} onChange={(step) => tool(k, { step })} /><Num label="Devir" value={cam[k].rpm} min={1000} max={60000} step={500} unit="dev/dk" onChange={(rpm) => tool(k, { rpm })} /></div></fieldset>)}
        <div className="ikil"><Num label="Güvenli yükseklik" value={cam.safe} min={5} max={80} step={1} onChange={(safe) => put({ safe })} /><Num label="Tablaya giriş" value={cam.through} min={0} max={2} step={0.1} digits={1} onChange={(through) => put({ through })} /></div>
        <label className="onay"><input type="checkbox" checked={cam.tabs} onChange={(e) => put({ tabs: e.target.checked })} />Parçaları köprüyle levhada tut</label><p className="not">Bunlar başlangıç değeridir. Takımının ve makinenin önerdiği değer önceliklidir.</p></details>
      <Fit cam={cam} t={t} onChange={onChange} />
      <p className="not">Üç takım yeter: Ø10 ve Ø4 parmak freze, Ø3 matkap. Başka makine için DXF dosyalarını kullan.</p></section>
  );
}
/** Frezenin gerçek çapı: ya kumpasla ölçülür ya da kesilmiş deneme köşesindeki yuvadan bulunur */
function Fit({ cam, t, onChange }: { cam: CamOptions; t: number; onChange: (c: CamOptions) => void }) {
  const want = Math.round((t + JOINT.clearance) * 100) / 100, [w, setW] = useState(want), [z, setZ] = useState<number>(JOINT.groove), q = readTrial(cam, t, w, z), off = Math.abs(w - want) > 0.04, deep = Math.abs(q.deep) > 0.15;
  useEffect(() => setW(want), [want, cam.dia10]);
  const put = (c: Partial<CamOptions>) => onChange(camOptions({ ...cam, ...c }));
  return (
    <details className="satir"><summary><b>Freze çapı ve deneme sonucu</b><span>Ø{tr(cam.dia10)} ve Ø{tr(cam.dia4)}</span></summary>
      <div className="ikil"><Num label="Ø10 frezenin çapı" value={cam.dia10} min={DIA.dia10[0]} max={DIA.dia10[1]} step={0.05} digits={2} onChange={(dia10) => put({ dia10 })} /><Num label="Ø4 frezenin çapı" value={cam.dia4} min={DIA.dia4[0]} max={DIA.dia4[1]} step={0.05} digits={2} onChange={(dia4) => put({ dia4 })} /></div>
      <p className="not">Bilenmiş freze ince kalır, yuva dar açılır ve panel girmez. Çapı kumpasla ölçüp yaz, G-code ona göre düzelir. 8 mm ve 3 mm frezeye kadar kullanabilirsin.</p>
      <fieldset className="takim"><legend>Deneme köşesini kestiysen</legend><p className="not">Yan parçadaki uzun yuvayı ölç. Genişliği {tr(want)} mm, derinliği {tr(JOINT.groove)} mm olmalı.</p>
        <div className="ikil"><Num label="Yuvanın genişliği" value={w} min={10} max={25} step={0.05} digits={2} onChange={setW} /><Num label="Yuvanın derinliği" value={z} min={0} max={12} step={0.1} digits={1} onChange={setZ} /></div>
        {off && (q.ok ? <div className="kutucuk oneri"><b>{q.play < 0.1 ? 'Panel bu yuvaya girmez' : w < want ? 'Yuva dar' : 'Yuva bol'}</b><p>Ø10 frezen aslında {tr(q.dia10)} mm kesiyor.</p><button onClick={() => { put({ dia10: q.dia10 }); useStore.getState().say(`G-code ${tr(q.dia10)} mm frezeye göre hazırlanacak. Deneme köşesini bir kez daha kes.`); }}>{tr(q.dia10)} mm’ye göre düzelt</button></div> : <div className="kutucuk error"><b>Bu fark frezeden değil</b><p>Ölçüyü bir daha al. Aynı çıkarsa makinenin adım ayarına ve levha kalınlığına bak.</p></div>)}
        {deep && <div className="kutucuk oneri"><b>{q.deep > 0 ? `Takım ${tr(q.deep)} mm fazla derine iniyor` : `Takım ${tr(-q.deep)} mm sığ kalıyor`}</b><p>Z sıfırını levhanın üst yüzünden yeniden al. Levha tablaya tam oturmalı.</p></div>}
      </fieldset></details>
  );
}
const OWN = 'acik-dolap:artan', num = (v: unknown, a: number, b: number) => typeof v === 'number' && v >= a && v <= b;
const readOwn = () => { const v = readJson<Offcut[]>(OWN, []); return Array.isArray(v) ? v.filter((q) => PANELS.some((f) => f.id === q?.finish) && num(q.t, 10, 30) && num(q.w, 100, 6000) && num(q.h, 100, 3000) && num(q.qty, 1, 50)).slice(0, 40) : []; };
/** Önceki işlerden kalan parçalar. Tarayıcıda durur: atölyenindir, projeyle paylaşılmaz. */
function Own({ own, stocks, onChange }: { own: Offcut[]; stocks: Summary['stocks']; onChange: (v: Offcut[]) => void }) {
  const kinds = new Map([...stocks.map((s) => ({ finish: s.finish, t: s.t })), ...own].map((q) => [`${q.finish}|${q.t}`, `${finish(q.finish).name}, ${tr(q.t)} mm`])), put = (i: number, c: Partial<Offcut>) => onChange(own.map((q, k) => (k === i ? { ...q, ...c } : q))), n = own.reduce((a, q) => a + q.qty, 0), first = stocks[0];
  return (
    <details className="satir"><summary><b>Elimde kalan parçalar</b><span>{n ? `${n} parça` : 'Varsa önce onlar kullanılır'}</span></summary>
      {own.map((q, i) => <div key={i} className="artan"><Pick label="Levha" value={`${q.finish}|${q.t}`} options={[...kinds]} onChange={(v) => { const [f, t] = v.split('|') as [string, string]; put(i, { finish: f, t: Number(t) }); }} /><button className="yalin kare" aria-label="Parçayı listeden çıkar" title="Parçayı listeden çıkar" onClick={() => onChange(own.filter((_, k) => k !== i))}><Icon n="sil" /></button>
        <div className="ucl"><Num label="Boy" value={q.w} min={150} max={6000} onChange={(w) => put(i, { w })} /><Num label="En" value={q.h} min={150} max={3000} onChange={(h) => put(i, { h })} /><Num label="Adet" unit="" value={q.qty} min={1} max={50} step={1} onChange={(qty) => put(i, { qty })} /></div></div>)}
      <button className="genis" disabled={!first} onClick={() => onChange([...own, { finish: first!.finish, t: first!.t, w: 1200, h: 600, qty: 1 }])}>Parça ekle</button>
      <p className="not">Kenarları düzgün kesilmiş, dikdörtgen parçaları yaz. Ahşap desende boy, damar yönüdür. Liste bu tarayıcıda durur, projeyle paylaşılmaz.</p></details>
  );
}
type View = 'yerlesim' | 'levha' | 'kesim' | 'bant' | 'satin';
const VIEWS: [View, string][] = [['yerlesim', 'Yerleşim planı'], ['levha', 'Levhalar'], ['kesim', 'Kesim listesi'], ['bant', 'Kenar bandı'], ['satin', 'Satın alma']];
export function Production() {
  const { project, set, say } = useStore(), saved = useMemo(() => { const v = readJson<{ sheet: SheetSize; cam: Partial<CamOptions> }>('acik-dolap:cnc', { sheet: DEFAULT_SHEET, cam: DEFAULT_CAM }); return { sheet: Object.values({ ...DEFAULT_SHEET, ...v.sheet }).every((n) => Number.isFinite(n)) ? { ...DEFAULT_SHEET, ...v.sheet } : DEFAULT_SHEET, cam: camOptions(v.cam) }; }, []);
  const [sheet, setSheet] = useState<SheetSize>(saved.sheet), [cam, setCam] = useState<CamOptions>(saved.cam), [own, setOwn] = useState<Offcut[]>(readOwn), [picked, setPicked] = useState<string[]>(), [s, setS] = useState<Summary>(), [step, setStep] = useState<string>(), [err, setErr] = useState<string>(), [tab, setTab] = useState<View>('yerlesim'), w = useRef<Worker>(undefined), sum = useRef(0), job = useRef(0), n = useRef(0);
  // dokunulmamış ayar saklanmaz; varsayılanlar iyileşince kullanıcıya da ulaşır
  useEffect(() => { if (sheet !== saved.sheet || cam !== saved.cam) writeJson('acik-dolap:cnc', { sheet, cam }); }, [sheet, cam]);
  const ask = (r: Request) => w.current!.postMessage(r), common = { project, sheet, cam, own, site: site(), ...(picked ? { only: picked } : {}) };
  useEffect(() => {
    w.current = new Worker(new URL('../worker/export.worker.ts', import.meta.url), { type: 'module' });
    w.current.onmessage = ({ data: r }: MessageEvent<Reply>) => {
      if (r.kind === 'adim') return void (r.id === job.current && setStep(r.name)); if (r.id !== sum.current && r.id !== job.current) return;
      if (r.kind === 'ozet') setS(r.summary); if (r.kind === 'hata') { setErr(r.text); setStep(undefined); }
      const name = slug(useStore.getState().project.name);
      if (r.kind === 'paket') { setStep(undefined); download(`${name}-uretim.zip`, r.zip, 'application/zip'); say(`${r.files} dosya hazır. İndirilen pakette önce BENIOKU.txt dosyasını oku.`); }
      if (r.kind === 'dosya') { setStep(undefined); download(`${name}-${r.name}`, r.data, r.type); }
    };
    w.current.onerror = () => { setErr('Hesaplama başlatılamadı. Sayfayı yenileyip yeniden dene.'); setStep(undefined); };
    return () => w.current?.terminate();
  }, []);
  // ad ve fiyat değişince levhalar yeniden yerleştirilmez
  const design = useMemo(() => JSON.stringify([project.room, project.items, project.style]), [project]);
  useEffect(() => { setErr(undefined); ask({ ...common, id: (sum.current = ++n.current), kind: 'ozet' }); }, [design, sheet, cam, picked, own]);
  const run = (r: { kind: 'paket' } | { kind: 'dosya'; file: Single }) => { setErr(undefined); setStep('Hazırlanıyor'); ask({ ...common, ...r, id: (job.current = ++n.current) }); };
  const lab = useMemo(() => [...labels(project)].map(([id, l]) => ({ id, l })).sort((a, b) => Number(b.l[0] === 'D') - Number(a.l[0] === 'D') || a.l.localeCompare(b.l, 'tr', { numeric: true })).filter(({ id }) => { const i = project.items.find((k) => k.id === id)!.spec; return !i.space || i.space === 'filler' || !!i.panel; }), [design]);
  const plans = useMemo(() => { const p = layoutPlans(project); return [...p.views, ...p.tops].map((v) => ({ t: v.title, notes: v.notes, svg: planSvg(v) })); }, [design]);
  const errors = [...(s?.problems.filter((p) => p.level === 'error').map((p) => p.text) ?? []), ...(s?.stocks.flatMap((q) => q.unplaced.map((u) => `${u} bu levhaya sığmıyor.`)) ?? [])], hints = s?.problems.some((p) => p.level === 'hint') && !picked;
  const warns = [...(s?.problems.filter((p) => p.level === 'warn') ?? []).reduce((m, p) => { const q = /^([DCK]\d+): (.*)$/s.exec(p.text), k = q ? q[2]! : p.text; return m.set(k, [...(m.get(k) ?? []), ...(q ? [q[1]!] : [])]); }, new Map<string, string[]>())].map(([t, d]) => (d.length ? `${d.sort((x, y) => x.localeCompare(y, 'tr', { numeric: true })).join(', ')}: ${t}` : t));
  const sheets = s?.stocks.reduce((a, q) => a + q.sheets.filter((z) => !z.own).length, 0) ?? 0, empty = !project.items.length || picked?.length === 0, stop = !s || !!step || errors.length > 0 || empty, time = s ? Math.round(s.minutes) : 0;
  return (
    <main className="uretim">
      <div className="yan">
        <button className="yalin" onClick={() => set({ screen: 'tasarim' })}>← Tasarıma dön</button>
        <h1>Üretim dosyaları</h1>
        {s && !empty && <dl className="sayilar"><div><dt>Levha</dt><dd>{sheets}</dd></div><div><dt>Parça</dt><dd>{s.pieces}</dd></div><div><dt>Birleşim vidası</dt><dd>{s.screws}</dd></div><div><dt>Ağırlık</dt><dd>{Math.round(s.kg)} kg</dd></div><div><dt>Kesim süresi, yaklaşık</dt><dd>{time >= 60 ? `${Math.floor(time / 60)} sa ${time % 60} dk` : `${Math.max(1, time)} dk`}</dd></div></dl>}
        {errors.length > 0 && <div className="kutucuk error"><b>Önce bunları düzelt</b><ul>{errors.map((e) => <li key={e}>{e}</li>)}</ul></div>}
        {err && <div className="kutucuk error"><b>Dosyalar hazırlanamadı</b><p>{err}</p></div>}
        {hints && !errors.length && <div className="kutucuk oneri"><b>Kapatılmamış boşluk ya da açık yan var</b><p>Dolgu parçası ve görünen panel eklemeden de üretebilirsin.</p><button onClick={() => useStore.getState().complete()}>Şimdi tamamla</button></div>}
        <button className="indir" disabled={stop} onClick={() => run({ kind: 'paket' })}>{step ? `${step}…` : 'Hepsini indir (ZIP)'}</button>
        <p className="not">{!project.items.length ? 'Henüz dolap yok. Tasarıma dönüp en az bir dolap ekle.' : empty ? 'Listeden en az bir dolap seç.' : 'DXF, SVG, G-code, CSV, Excel, PDF çizimler, montaj kılavuzu, etiketler, 3D model ve deneme köşesi.'}</p>
        <details className="satir"><summary><b>CNC’n yok mu?</b><span>Atölye paketi</span></summary>
          <p className="not">İçinde çizimler, kesim ve bant listesi, deneme köşesi ve atölyenin okuyacağı bir not var. Fiyatların ve oda planın girmez.</p><button className="genis" disabled={stop} onClick={() => run({ kind: 'dosya', file: 'atolye' })}>Atölye paketini indir (ZIP)</button>
          <p className="not">Atölyeye şunları sor:</p><ul className="sorular"><li>{tr(project.style.t)} mm levhada kanal ve kör delik açıyor mu?</li><li>Ø10 ve Ø4 frezesi, Ø3 matkabı var mı?</li><li>{sheet.w} × {sheet.h} mm levhayı kendisi mi alıyor?</li><li>Kenar bandını da çekiyor mu?</li><li>Önce deneme köşesini keser mi?</li></ul></details>
        <details className="satir"><summary><b>Tek tek indir</b></summary><div className="tekil">{(Object.entries(SINGLES) as [Single, string][]).filter(([k]) => k !== 'atolye').map(([k, t]) => <button key={k} className="yalin" disabled={k === 'deneme' ? !!step : stop} onClick={() => run({ kind: 'dosya', file: k })}>{t}</button>)}</div></details>
        <section><h2>Ne üretilecek?</h2><Segment label="Kapsam" value={picked ? 'sec' : 'hep'} options={[['hep', 'Bütün mutfak'], ['sec', 'Seçtiklerim']] as const} onChange={(v) => setPicked(v === 'sec' ? lab.slice(0, 1).map((q) => q.id) : undefined)} />{picked && <><div className="cipler">{lab.map(({ id, l }) => <button key={id} aria-pressed={picked.includes(id)} onClick={() => setPicked(picked.includes(id) ? picked.filter((q) => q !== id) : [...picked, id])}>{l}</button>)}</div><p className="not">Tek dolapla başlamak ya da sonradan dolap eklemek için. Baza ve tezgâh bu listeye girmez.</p></>}</section>
        <section><h2>Levha</h2><div className="ikil"><Num label="Boy" value={sheet.w} min={600} max={6000} onChange={(v) => setSheet({ ...sheet, w: v })} /><Num label="En" value={sheet.h} min={400} max={3000} onChange={(v) => setSheet({ ...sheet, h: v })} /><Num label="Parça arası" value={sheet.gap} min={12} max={40} step={1} onChange={(v) => setSheet({ ...sheet, gap: v })} /><Num label="Kenar payı" value={sheet.trim} min={10} max={50} step={1} onChange={(v) => setSheet({ ...sheet, trim: v })} /></div><Own own={own} stocks={s?.stocks ?? []} onChange={(v) => { setOwn(v); writeJson(OWN, v); }} /></section>
        <Cam cam={cam} t={project.style.t} onChange={setCam} />
        <div className="kutucuk"><b>Kesmeden önce</b><ul><li>G-code gerçek makinede denenmedi. Önce havada çalıştır, sonra deneme köşesini kes.</li><li>Ray ve menteşe deliklerini kendi aksesuarınla karşılaştır.</li>{warns.map((x) => <li key={x}>{x}</li>)}</ul></div>
      </div>
      <div className="icerik">
        <nav className="sekme">{VIEWS.map(([k, t]) => <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>{t}</button>)}</nav>
        {empty ? <p className="bekle">{project.items.length ? 'Soldan en az bir dolap seç.' : 'Henüz dolap yok.'}</p> : tab === 'yerlesim' ? <div className="planlar">{plans.map((v) => <figure key={v.t}><h2>{v.t}</h2><PlanView svg={v.svg} />{v.notes.map((x) => <figcaption key={x}>{x}</figcaption>)}</figure>)}</div> : !s ? <p className="bekle">Parçalar levhalara yerleştiriliyor…</p> : tab === 'levha' ? <>
          <ul className="lejant"><li><i style={{ background: '#8fb2ff' }} />3 mm yuva</li><li><i style={{ background: '#1f3fd8' }} />Vida kanalı</li><li><i style={{ background: '#d9480f' }} />Kör delik</li><li><i style={{ background: '#14181f' }} />Boydan boya</li></ul>
          {s.stocks.map((q) => { const mine = q.sheets.filter((z) => z.own).length, fresh = q.sheets.length - mine, left = q.sheets.flatMap((z) => z.left).sort((a, b) => b[0] * b[1] - a[0] * a[1]); return <section key={q.key} className="stok"><h2>{q.name}, {tr(q.t)} mm<span>{[fresh && `${fresh} levha`, mine && `elindeki ${mine} parça`].filter(Boolean).join(' ve ')}, %{Math.round(q.yield * 100)} dolu</span></h2><div className="levhalar">{q.sheets.map((z, i) => <figure key={i} className={z.own ? 'kendi' : ''}><div dangerouslySetInnerHTML={{ __html: z.svg }} /><figcaption>{i + 1}. {z.own ? `Elindeki parça, ${z.w} × ${z.h}` : 'Levha'}</figcaption></figure>)}</div>
            {left.length > 0 && <p className="not">Kesimden sonra işe yarar parça kalıyor: {left.slice(0, 6).map(([w, h]) => `${w} × ${h}`).join(', ')}{left.length > 6 ? ` ve ${left.length - 6} küçük parça` : ''} mm. Sonraki işte “Elimde kalan parçalar” listesine yaz.</p>}</section>; })}
        </> : tab === 'kesim' ? <Rows t={s.tables.cut} cols={[0, 1, 2, 3, 4, 5, 10, 11]} /> : tab === 'bant' ? <Rows t={s.tables.band} cols={[0, 1, 2, 3, 4, 5, 6]} /> : <Shop rows={s.shop} />}
      </div>
    </main>
  );
}
