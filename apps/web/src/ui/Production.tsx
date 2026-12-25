import { bolge, cev, money, paket, para, ondalik } from '@acik-dolap/dil';
import type { CamOptions, Cutter, Dialect, ShopRow, Single, Table } from '@acik-dolap/exporters';
import { JOINT } from '@acik-dolap/engine';
import { CAM_PRESETS, DEFAULT_CAM, DIA, SINGLES, camOptions, readTrial, shopTotal } from '@acik-dolap/exporters/ayar';
import { DEFAULT_SHEET, type SheetSize } from '@acik-dolap/nesting';
import { PANELS, finish, labels, layoutPlans, planSvg, type Offcut } from '@acik-dolap/planner';
import { useEffect, useMemo, useRef, useState } from 'react';
import { download, slug } from '../files.ts';
import { readJson, writeJson } from '../library.ts';
import { site } from '../share.ts';
import { useStore } from '../store.ts';
import type { Reply, Request, Summary } from '../worker/export.worker.ts';
import { Num, Pick, Segment } from './fields.tsx';
import { Icon } from './icons.tsx';
import { PlanView } from './Modal.tsx';

const tr = (v: number) => v.toLocaleString(bolge, { maximumFractionDigits: 2 });
const tutar = (v: number) => `${tr(v)}${para && ` ${para}`}`;
function Rows({ t, cols }: { t: Table; cols: number[] }) { return <div className="tablo"><table><thead><tr>{cols.map((c) => <th key={c}>{t.rows[0]![c]}</th>)}</tr></thead><tbody>{t.rows.slice(1).map((r, i) => <tr key={i}>{cols.map((c) => <td key={c} className={typeof r[c] === 'number' ? 'sayi' : ''}>{typeof r[c] === 'number' ? String(r[c]).replace('.', ',') : r[c]}</td>)}</tr>)}</tbody></table></div>; }

/** Birim fiyatı kullanıcı yazar; hazır fiyat verilmez */
function Shop({ rows }: { rows: ShopRow[] }) {
  const { project, patch } = useStore(), prices = project.prices ?? {}, full = rows.map((r) => { const { price: _p, sum: _s, ...q } = r, p = prices[r.key]; return p === undefined ? q : { ...q, price: p, sum: Math.round(p * r.qty * 100) / 100 }; }), total = shopTotal(full);
  const put = (key: string, t: string) => { const n = { ...prices }, v = Number(t.replace(/\./g, '').replace(',', '.')); if (!t.trim()) delete n[key]; else if (Number.isFinite(v) && v >= 0 && v <= 1e7) n[key] = v; patch({ prices: n }); };
  return (
    <div className="tablo"><p className="not">{cev('Kendi bulduğun birim fiyatı yaz, toplamı çıkaralım. Fiyatlar listeye ve PDF’e eklenir, paylaşım bağlantısına konmaz.')}</p>
      <table className="alisveris"><thead><tr><th>{cev('Ürün')}</th><th>{cev('Miktar')}</th><th>{cev('Birim')}</th><th>{money(cev('Birim fiyat'))}</th><th>{cev('Tutar')}</th><th>{cev('Not')}</th></tr></thead>
        <tbody>{full.map((r) => <tr key={r.key}><td>{r.name}</td><td className="sayi">{tr(r.qty)}</td><td>{r.unit}</td><td><input aria-label={cev('{name}: birim fiyat', { name: r.name })} inputMode="decimal" key={prices[r.key] ?? 'bos'} defaultValue={prices[r.key] === undefined ? '' : String(prices[r.key]).replace('.', ondalik)} onBlur={(e) => put(r.key, e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} /></td><td className="sayi">{'sum' in r ? tutar(r.sum!) : ''}</td><td>{r.note}</td></tr>)}</tbody>
        <tfoot><tr><td colSpan={4}>{cev('Toplam')}{total.missing && total.missing < full.length ? <small>{cev('{missing} kalemin fiyatı eksik', { missing: total.missing })}</small> : null}</td><td className="sayi">{total.missing === full.length ? '' : tutar(total.sum)}</td><td /></tr></tfoot></table></div>
  );
}
const TOOLS = [['t10', cev('Ø{d} freze', { d: 10 })], ['t4', cev('Ø{d} freze', { d: 4 })], ['t3', cev('Ø3 matkap')]] as const;
function Cam({ cam, t, onChange }: { cam: CamOptions; t: number; onChange: (c: CamOptions) => void }) {
  const put = (c: Partial<CamOptions>) => onChange(camOptions({ ...cam, ...c })), tool = (k: 't10' | 't4' | 't3', c: Partial<Cutter>) => put({ [k]: { ...cam[k], ...c } }), key = (c: CamOptions) => JSON.stringify([c.t10, c.t4, c.t3]), preset = CAM_PRESETS.find((q) => key(q.cam) === key(cam));
  return (
    <section><h2>{cev('CNC')}</h2><Segment label="G-code" value={cam.dialect} options={[['grbl', 'GRBL'], ['mach3', 'Mach3, LinuxCNC']] as [Dialect, string][]} onChange={(dialect) => put({ dialect })} />
      <Segment label={cev('Makine')} value={preset?.id ?? 'ozel'} options={[...CAM_PRESETS.map((q) => [q.id, q.name] as const), ...(preset ? [] : [['ozel', cev('Özel')] as const])]} onChange={(id) => { const q = CAM_PRESETS.find((x) => x.id === id); if (q) put({ t10: q.cam.t10, t4: q.cam.t4, t3: q.cam.t3 }); }} />
      <details className="satir"><summary><b>{cev('Hız ve derinlik')}</b><span>{preset?.about ?? cev('Kendi değerlerin')}</span></summary>
        {TOOLS.map(([k, n]) => <fieldset key={k} className="takim"><legend>{n}</legend><div className="ikil">{k !== 't3' && <Num label={cev('İlerleme')} value={cam[k].feed} min={50} max={30000} step={100} unit={cev('mm/dk')} onChange={(feed) => tool(k, { feed })} />}<Num label={cev('Dalma')} value={cam[k].plunge} min={20} max={10000} step={50} unit={cev('mm/dk')} onChange={(plunge) => tool(k, { plunge })} /><Num label={cev('Geçiş derinliği')} value={cam[k].step} min={0.5} max={k === 't10' ? 20 : k === 't4' ? 11 : 14} step={0.5} digits={1} onChange={(step) => tool(k, { step })} /><Num label={cev('Devir')} value={cam[k].rpm} min={1000} max={60000} step={500} unit={cev('dev/dk')} onChange={(rpm) => tool(k, { rpm })} /></div></fieldset>)}
        <div className="ikil"><Num label={cev('Güvenli yükseklik')} value={cam.safe} min={5} max={80} step={1} onChange={(safe) => put({ safe })} /><Num label={cev('Tablaya giriş')} value={cam.through} min={0} max={2} step={0.1} digits={1} onChange={(through) => put({ through })} /></div>
        <label className="onay"><input type="checkbox" checked={cam.tabs} onChange={(e) => put({ tabs: e.target.checked })} />{cev('Parçaları köprüyle levhada tut')}</label><p className="not">{cev('Bunlar başlangıç değeridir. Takımının ve makinenin önerdiği değer önceliklidir.')}</p></details>
      <Fit cam={cam} t={t} onChange={onChange} />
      <p className="not">{cev('Üç takım yeter: Ø10 ve Ø4 parmak freze, Ø3 matkap. Başka makine için DXF dosyalarını kullan.')}</p></section>
  );
}
/** Frezenin gerçek çapı: ya kumpasla ölçülür ya da kesilmiş deneme köşesindeki yuvadan bulunur */
function Fit({ cam, t, onChange }: { cam: CamOptions; t: number; onChange: (c: CamOptions) => void }) {
  const want = Math.round((t + JOINT.clearance) * 100) / 100, [w, setW] = useState(want), [z, setZ] = useState<number>(JOINT.groove), q = readTrial(cam, t, w, z), off = Math.abs(w - want) > 0.04, deep = Math.abs(q.deep) > 0.15;
  useEffect(() => setW(want), [want, cam.dia10]);
  const put = (c: Partial<CamOptions>) => onChange(camOptions({ ...cam, ...c }));
  return (
    <details className="satir"><summary><b>{cev('Freze çapı ve deneme sonucu')}</b><span>{cev('Ø{dia10} ve Ø{dia4}', { dia10: tr(cam.dia10), dia4: tr(cam.dia4) })}</span></summary>
      <div className="ikil"><Num label={cev('Ø10 frezenin çapı')} value={cam.dia10} min={DIA.dia10[0]} max={DIA.dia10[1]} step={0.05} digits={2} onChange={(dia10) => put({ dia10 })} /><Num label={cev('Ø4 frezenin çapı')} value={cam.dia4} min={DIA.dia4[0]} max={DIA.dia4[1]} step={0.05} digits={2} onChange={(dia4) => put({ dia4 })} /></div>
      <p className="not">{cev('Bilenmiş freze ince kalır, yuva dar açılır ve panel girmez. Çapı kumpasla ölçüp yaz, G-code ona göre düzelir. 8 mm ve 3 mm frezeye kadar kullanabilirsin.')}</p>
      <fieldset className="takim"><legend>{cev('Deneme köşesini kestiysen')}</legend><p className="not">{cev('Yan parçadaki uzun yuvayı ölç. Genişliği {want} mm, derinliği {groove} mm olmalı.', { want: tr(want), groove: tr(JOINT.groove) })}</p>
        <div className="ikil"><Num label={cev('Yuvanın genişliği')} value={w} min={10} max={25} step={0.05} digits={2} onChange={setW} /><Num label={cev('Yuvanın derinliği')} value={z} min={0} max={12} step={0.1} digits={1} onChange={setZ} /></div>
        {off && (q.ok ? <div className="kutucuk oneri"><b>{q.play < 0.1 ? cev('Panel bu yuvaya girmez') : w < want ? cev('Yuva dar') : cev('Yuva bol')}</b><p>{cev('Ø10 frezen aslında {dia10} mm kesiyor.', { dia10: tr(q.dia10) })}</p><button onClick={() => { put({ dia10: q.dia10 }); useStore.getState().say(cev('G-code {dia10} mm frezeye göre hazırlanacak. Deneme köşesini bir kez daha kes.', { dia10: tr(q.dia10) })); }}>{cev('{dia10} mm’ye göre düzelt', { dia10: tr(q.dia10) })}</button></div> : <div className="kutucuk error"><b>{cev('Bu fark frezeden değil')}</b><p>{cev('Ölçüyü bir daha al. Aynı çıkarsa makinenin adım ayarına ve levha kalınlığına bak.')}</p></div>)}
        {deep && <div className="kutucuk oneri"><b>{q.deep > 0 ? cev('Takım {deep} mm fazla derine iniyor', { deep: tr(q.deep) }) : cev('Takım {a} mm sığ kalıyor', { a: tr(-q.deep) })}</b><p>{cev('Z sıfırını levhanın üst yüzünden yeniden al. Levha tablaya tam oturmalı.')}</p></div>}
      </fieldset></details>
  );
}
const OWN = 'acik-dolap:artan', num = (v: unknown, a: number, b: number) => typeof v === 'number' && v >= a && v <= b;
const readOwn = () => { const v = readJson<Offcut[]>(OWN, []); return Array.isArray(v) ? v.filter((q) => PANELS.some((f) => f.id === q?.finish) && num(q.t, 10, 30) && num(q.w, 100, 6000) && num(q.h, 100, 3000) && num(q.qty, 1, 50)).slice(0, 40) : []; };
/** Önceki işlerden kalan parçalar. Tarayıcıda durur: atölyenindir, projeyle paylaşılmaz. */
function Own({ own, stocks, onChange }: { own: Offcut[]; stocks: Summary['stocks']; onChange: (v: Offcut[]) => void }) {
  const kinds = new Map([...stocks.map((s) => ({ finish: s.finish, t: s.t })), ...own].map((q) => [`${q.finish}|${q.t}`, `${finish(q.finish).name}, ${tr(q.t)} mm`])), put = (i: number, c: Partial<Offcut>) => onChange(own.map((q, k) => (k === i ? { ...q, ...c } : q))), n = own.reduce((a, q) => a + q.qty, 0), first = stocks[0];
  return (
    <details className="satir"><summary><b>{cev('Elimde kalan parçalar')}</b><span>{n ? cev('{n} parça', { n }) : cev('Varsa önce onlar kullanılır')}</span></summary>
      {own.map((q, i) => <div key={i} className="artan"><Pick label={cev('Levha')} value={`${q.finish}|${q.t}`} options={[...kinds]} onChange={(v) => { const [f, t] = v.split('|') as [string, string]; put(i, { finish: f, t: Number(t) }); }} /><button className="yalin kare" aria-label={cev('Parçayı listeden çıkar')} title={cev('Parçayı listeden çıkar')} onClick={() => onChange(own.filter((_, k) => k !== i))}><Icon n="sil" /></button>
        <div className="ucl"><Num label={cev('Boy')} value={q.w} min={150} max={6000} onChange={(w) => put(i, { w })} /><Num label={cev('En')} value={q.h} min={150} max={3000} onChange={(h) => put(i, { h })} /><Num label={cev('Adet')} unit="" value={q.qty} min={1} max={50} step={1} onChange={(qty) => put(i, { qty })} /></div></div>)}
      <button className="genis" disabled={!first} onClick={() => onChange([...own, { finish: first!.finish, t: first!.t, w: 1200, h: 600, qty: 1 }])}>{cev('Parça ekle')}</button>
      <p className="not">{cev('Kenarları düzgün kesilmiş, dikdörtgen parçaları yaz. Ahşap desende boy, damar yönüdür. Liste bu tarayıcıda durur, projeyle paylaşılmaz.')}</p></details>
  );
}
type View = 'yerlesim' | 'levha' | 'kesim' | 'bant' | 'satin';
const VIEWS: [View, string][] = [['yerlesim', cev('Yerleşim planı')], ['levha', cev('Levhalar')], ['kesim', cev('Kesim listesi')], ['bant', cev('Kenar bandı')], ['satin', cev('Satın alma')]];
export function Production() {
  const { project, set, say } = useStore(), saved = useMemo(() => { const v = readJson<{ sheet: SheetSize; cam: Partial<CamOptions> }>('acik-dolap:cnc', { sheet: DEFAULT_SHEET, cam: DEFAULT_CAM }); return { sheet: Object.values({ ...DEFAULT_SHEET, ...v.sheet }).every((n) => Number.isFinite(n)) ? { ...DEFAULT_SHEET, ...v.sheet } : DEFAULT_SHEET, cam: camOptions(v.cam) }; }, []);
  const [sheet, setSheet] = useState<SheetSize>(saved.sheet), [cam, setCam] = useState<CamOptions>(saved.cam), [own, setOwn] = useState<Offcut[]>(readOwn), [picked, setPicked] = useState<string[]>(), [s, setS] = useState<Summary>(), [step, setStep] = useState<string>(), [err, setErr] = useState<string>(), [tab, setTab] = useState<View>('yerlesim'), w = useRef<Worker>(undefined), sum = useRef(0), job = useRef(0), n = useRef(0);
  // dokunulmamış ayar saklanmaz; varsayılanlar iyileşince kullanıcıya da ulaşır
  useEffect(() => { if (sheet !== saved.sheet || cam !== saved.cam) writeJson('acik-dolap:cnc', { sheet, cam }); }, [sheet, cam]);
  const ask = (r: Request) => w.current!.postMessage(r), common = { project, sheet, cam, own, site: site(), ...(picked ? { only: picked } : {}) };
  useEffect(() => {
    w.current = new Worker(new URL('../worker/export.worker.ts', import.meta.url), { type: 'module' }); w.current.postMessage({ dil: paket });
    w.current.onmessage = ({ data: r }: MessageEvent<Reply>) => {
      if (r.kind === 'adim') return void (r.id === job.current && setStep(r.name)); if (r.id !== sum.current && r.id !== job.current) return;
      if (r.kind === 'ozet') setS(r.summary); if (r.kind === 'hata') { setErr(r.text); setStep(undefined); }
      const name = slug(useStore.getState().project.name);
      if (r.kind === 'paket') { setStep(undefined); download(`${name}-${cev('uretim')}.zip`, r.zip, 'application/zip'); say(cev('{files} dosya hazır. İndirilen pakette önce {dosya} dosyasını oku.', { dosya: `${cev('BENIOKU')}.txt`, files: r.files })); }
      if (r.kind === 'dosya') { setStep(undefined); download(`${name}-${r.name}`, r.data, r.type); }
    };
    w.current.onerror = () => { setErr(cev('Hesaplama başlatılamadı. Sayfayı yenileyip yeniden dene.')); setStep(undefined); };
    return () => w.current?.terminate();
  }, []);
  // ad ve fiyat değişince levhalar yeniden yerleştirilmez
  const design = useMemo(() => JSON.stringify([project.room, project.items, project.style]), [project]);
  useEffect(() => { setErr(undefined); ask({ ...common, id: (sum.current = ++n.current), kind: 'ozet' }); }, [design, sheet, cam, picked, own]);
  const run = (r: { kind: 'paket' } | { kind: 'dosya'; file: Single }) => { setErr(undefined); setStep(cev('Hazırlanıyor')); ask({ ...common, ...r, id: (job.current = ++n.current) }); };
  const lab = useMemo(() => [...labels(project)].map(([id, l]) => ({ id, l })).sort((a, b) => Number(b.l[0] === 'D') - Number(a.l[0] === 'D') || a.l.localeCompare(b.l, bolge, { numeric: true })).filter(({ id }) => { const i = project.items.find((k) => k.id === id)!.spec; return !i.space || i.space === 'filler' || !!i.panel; }), [design]);
  const plans = useMemo(() => { const p = layoutPlans(project); return [...p.views, ...p.tops].map((v) => ({ t: v.title, notes: v.notes, svg: planSvg(v) })); }, [design]);
  const errors = [...(s?.problems.filter((p) => p.level === 'error').map((p) => p.text) ?? []), ...(s?.stocks.flatMap((q) => q.unplaced.map((u) => cev('{u} bu levhaya sığmıyor.', { u }))) ?? [])], hints = s?.problems.some((p) => p.level === 'hint') && !picked;
  const warns = [...(s?.problems.filter((p) => p.level === 'warn') ?? []).reduce((m, p) => { const q = /^([DCK]\d+): (.*)$/s.exec(p.text), k = q ? q[2]! : p.text; return m.set(k, [...(m.get(k) ?? []), ...(q ? [q[1]!] : [])]); }, new Map<string, string[]>())].map(([t, d]) => (d.length ? `${d.sort((x, y) => x.localeCompare(y, bolge, { numeric: true })).join(', ')}: ${t}` : t));
  const sheets = s?.stocks.reduce((a, q) => a + q.sheets.filter((z) => !z.own).length, 0) ?? 0, empty = !project.items.length || picked?.length === 0, stop = !s || !!step || errors.length > 0 || empty, time = s ? Math.round(s.minutes) : 0;
  return (
    <main className="uretim">
      <div className="yan">
        <button className="yalin" onClick={() => set({ screen: 'tasarim' })}>{cev('← Tasarıma dön')}</button>
        <h1>{cev('Üretim dosyaları')}</h1>
        {s && !empty && <dl className="sayilar"><div><dt>{cev('Levha')}</dt><dd>{sheets}</dd></div><div><dt>{cev('Parça')}</dt><dd>{s.pieces}</dd></div><div><dt>{cev('Birleşim vidası')}</dt><dd>{s.screws}</dd></div><div><dt>{cev('Ağırlık')}</dt><dd>{cev('{kg} kg', { kg: Math.round(s.kg) })}</dd></div><div><dt>{cev('Kesim süresi, yaklaşık')}</dt><dd>{time >= 60 ? cev('{sa} sa {dk} dk', { sa: Math.floor(time / 60), dk: time % 60 }) : cev('{dk} dk', { dk: Math.max(1, time) })}</dd></div></dl>}
        {errors.length > 0 && <div className="kutucuk error"><b>{cev('Önce bunları düzelt')}</b><ul>{errors.map((e) => <li key={e}>{e}</li>)}</ul></div>}
        {err && <div className="kutucuk error"><b>{cev('Dosyalar hazırlanamadı')}</b><p>{err}</p></div>}
        {hints && !errors.length && <div className="kutucuk oneri"><b>{cev('Kapatılmamış boşluk ya da açık yan var')}</b><p>{cev('Dolgu parçası ve görünen panel eklemeden de üretebilirsin.')}</p><button onClick={() => useStore.getState().complete()}>{cev('Şimdi tamamla')}</button></div>}
        <button className="indir" disabled={stop} onClick={() => run({ kind: 'paket' })}>{step ? `${step}…` : cev('Hepsini indir (ZIP)')}</button>
        <p className="not">{!project.items.length ? cev('Henüz dolap yok. Tasarıma dönüp en az bir dolap ekle.') : empty ? cev('Listeden en az bir dolap seç.') : cev('DXF, SVG, G-code, CSV, Excel, PDF çizimler, montaj kılavuzu, etiketler, 3D model ve deneme köşesi.')}</p>
        <details className="satir"><summary><b>{cev('CNC’n yok mu?')}</b><span>{cev('Atölye paketi')}</span></summary>
          <p className="not">{cev('İçinde çizimler, kesim ve bant listesi, deneme köşesi ve atölyenin okuyacağı bir not var. Fiyatların ve oda planın girmez.')}</p><button className="genis" disabled={stop} onClick={() => run({ kind: 'dosya', file: 'atolye' })}>{cev('Atölye paketini indir (ZIP)')}</button>
          <p className="not">{cev('Atölyeye şunları sor:')}</p><ul className="sorular"><li>{cev('{t} mm levhada kanal ve kör delik açıyor mu?', { t: tr(project.style.t) })}</li><li>{cev('Ø10 ve Ø4 frezesi, Ø3 matkabı var mı?')}</li><li>{cev('{w} × {h} mm levhayı kendisi mi alıyor?', { w: sheet.w, h: sheet.h })}</li><li>{cev('Kenar bandını da çekiyor mu?')}</li><li>{cev('Önce deneme köşesini keser mi?')}</li></ul></details>
        <details className="satir"><summary><b>{cev('Tek tek indir')}</b></summary><div className="tekil">{(Object.entries(SINGLES) as [Single, string][]).filter(([k]) => k !== 'atolye').map(([k, t]) => <button key={k} className="yalin" disabled={k === 'deneme' ? !!step : stop} onClick={() => run({ kind: 'dosya', file: k })}>{t}</button>)}</div></details>
        <section><h2>{cev('Ne üretilecek?')}</h2><Segment label={cev('Kapsam')} value={picked ? 'sec' : 'hep'} options={[['hep', cev('Bütün mutfak')], ['sec', cev('Seçtiklerim')]] as const} onChange={(v) => setPicked(v === 'sec' ? lab.slice(0, 1).map((q) => q.id) : undefined)} />{picked && <><div className="cipler">{lab.map(({ id, l }) => <button key={id} aria-pressed={picked.includes(id)} onClick={() => setPicked(picked.includes(id) ? picked.filter((q) => q !== id) : [...picked, id])}>{l}</button>)}</div><p className="not">{cev('Tek dolapla başlamak ya da sonradan dolap eklemek için. Baza ve tezgâh bu listeye girmez.')}</p></>}</section>
        <section><h2>{cev('Levha')}</h2><div className="ikil"><Num label={cev('Boy')} value={sheet.w} min={600} max={6000} onChange={(v) => setSheet({ ...sheet, w: v })} /><Num label={cev('En')} value={sheet.h} min={400} max={3000} onChange={(v) => setSheet({ ...sheet, h: v })} /><Num label={cev('Parça arası')} value={sheet.gap} min={12} max={40} step={1} onChange={(v) => setSheet({ ...sheet, gap: v })} /><Num label={cev('Kenar payı')} value={sheet.trim} min={10} max={50} step={1} onChange={(v) => setSheet({ ...sheet, trim: v })} /></div><Own own={own} stocks={s?.stocks ?? []} onChange={(v) => { setOwn(v); writeJson(OWN, v); }} /></section>
        <Cam cam={cam} t={project.style.t} onChange={setCam} />
        <div className="kutucuk"><b>{cev('Kesmeden önce')}</b><ul><li>{cev('G-code gerçek makinede denenmedi. Önce havada çalıştır, sonra deneme köşesini kes.')}</li><li>{cev('Ray ve menteşe deliklerini kendi aksesuarınla karşılaştır.')}</li>{warns.map((x) => <li key={x}>{x}</li>)}</ul></div>
      </div>
      <div className="icerik">
        <nav className="sekme">{VIEWS.map(([k, t]) => <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>{t}</button>)}</nav>
        {empty ? <p className="bekle">{project.items.length ? cev('Soldan en az bir dolap seç.') : cev('Henüz dolap yok.')}</p> : tab === 'yerlesim' ? <div className="planlar">{plans.map((v) => <figure key={v.t}><h2>{v.t}</h2><PlanView svg={v.svg} />{v.notes.map((x) => <figcaption key={x}>{x}</figcaption>)}</figure>)}</div> : !s ? <p className="bekle">{cev('Parçalar levhalara yerleştiriliyor…')}</p> : tab === 'levha' ? <>
          <ul className="lejant"><li><i style={{ background: '#8fb2ff' }} />{cev('3 mm yuva')}</li><li><i style={{ background: '#1f3fd8' }} />{cev('Vida kanalı')}</li><li><i style={{ background: '#d9480f' }} />{cev('Kör delik')}</li><li><i style={{ background: '#14181f' }} />{cev('Boydan boya')}</li></ul>
          {s.stocks.map((q) => { const mine = q.sheets.filter((z) => z.own).length, fresh = q.sheets.length - mine, left = q.sheets.flatMap((z) => z.left).sort((a, b) => b[0] * b[1] - a[0] * a[1]); return <section key={q.key} className="stok"><h2>{cev('{name}, {t} mm', { name: q.name, t: tr(q.t) })}<span>{cev('{a}, %{a2} dolu', { a: [fresh && cev('{n} levha', { n: fresh }), mine && cev('elindeki {mine} parça', { mine })].filter(Boolean).join(cev(' ve ')), a2: Math.round(q.yield * 100) })}</span></h2><div className="levhalar">{q.sheets.map((z, i) => <figure key={i} className={z.own ? 'kendi' : ''}><div dangerouslySetInnerHTML={{ __html: z.svg }} /><figcaption>{i + 1}. {z.own ? cev('Elindeki parça, {w} × {h}', { w: z.w, h: z.h }) : cev('Levha')}</figcaption></figure>)}</div>
            {left.length > 0 && <p className="not">{cev('Kesimden sonra işe yarar parça kalıyor: {a}{a2} mm. Sonraki işte “Elimde kalan parçalar” listesine yaz.', { a: left.slice(0, 6).map(([w, h]) => `${w} × ${h}`).join(', '), a2: left.length > 6 ? cev(' ve {a} küçük parça', { a: left.length - 6 }) : '' })}</p>}</section>; })}
        </> : tab === 'kesim' ? <Rows t={s.tables.cut} cols={[0, 1, 2, 3, 4, 5, 10, 11]} /> : tab === 'bant' ? <Rows t={s.tables.band} cols={[0, 1, 2, 3, 4, 5, 6]} /> : <Shop rows={s.shop} />}
      </div>
    </main>
  );
}
