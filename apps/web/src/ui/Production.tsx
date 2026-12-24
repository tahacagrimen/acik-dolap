import type { Dialect, Table } from '@acik-dolap/exporters';
import { DEFAULT_SHEET, type SheetSize } from '@acik-dolap/nesting';
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store.ts';
import type { Reply, Request, Summary } from '../worker/export.worker.ts';
import { Num, Segment } from './fields.tsx';

const slug = (s: string) => s.toLocaleLowerCase('tr').replace(/[çğıöşü]/g, (c) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' })[c]!).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'mutfak';
export function download(name: string, data: Uint8Array<ArrayBuffer> | string, type: string) { const u = URL.createObjectURL(new Blob([data], { type })), a = document.createElement('a'); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 10_000); }
function Rows({ t, cols }: { t: Table; cols: number[] }) { return <div className="tablo"><table><thead><tr>{cols.map((c) => <th key={c}>{t.rows[0]![c]}</th>)}</tr></thead><tbody>{t.rows.slice(1).map((r, i) => <tr key={i}>{cols.map((c) => <td key={c} className={typeof r[c] === 'number' ? 'sayi' : ''}>{typeof r[c] === 'number' ? String(r[c]).replace('.', ',') : r[c]}</td>)}</tr>)}</tbody></table></div>; }

export function Production() {
  const { project, set, say } = useStore(), [sheet, setSheet] = useState<SheetSize>(DEFAULT_SHEET), [s, setS] = useState<Summary>(), [dialect, setDialect] = useState<Dialect>('grbl'), [step, setStep] = useState<string>(), [err, setErr] = useState<string>(), [tab, setTab] = useState<'levha' | 'kesim' | 'bant' | 'satin'>('levha'), w = useRef<Worker>(undefined), id = useRef(0);
  const ask = (r: Request) => w.current!.postMessage(r);
  useEffect(() => {
    w.current = new Worker(new URL('../worker/export.worker.ts', import.meta.url), { type: 'module' });
    w.current.onmessage = ({ data: r }: MessageEvent<Reply>) => {
      if (r.kind === 'adim') return setStep(r.name); if (r.id !== id.current) return;
      if (r.kind === 'ozet') setS(r.summary); if (r.kind === 'hata') { setErr(r.text); setStep(undefined); }
      if (r.kind === 'paket') { setStep(undefined); download(`${slug(useStore.getState().project.name)}-uretim.zip`, r.zip, 'application/zip'); say(`${r.files} dosya hazır. İndirilen pakette önce BENIOKU.txt dosyasını oku.`); }
    };
    w.current.onerror = () => { setErr('Hesaplama başlatılamadı. Sayfayı yenileyip yeniden dene.'); setStep(undefined); };
    return () => w.current?.terminate();
  }, []);
  useEffect(() => { setErr(undefined); ask({ id: ++id.current, kind: 'ozet', project, sheet }); }, [project, sheet]);
  const errors = [...(s?.problems.filter((p) => p.level === 'error').map((p) => p.text) ?? []), ...(s?.stocks.flatMap((q) => q.unplaced.map((u) => `${u} bu levhaya sığmıyor.`)) ?? [])], warns = [...(s?.problems.filter((p) => p.level === 'warn') ?? []).reduce((m, p) => { const q = /^(D\d+): (.*)$/s.exec(p.text); return m.set(q ? q[2]! : p.text, [...(m.get(q ? q[2]! : p.text) ?? []), ...(q ? [q[1]!] : [])]); }, new Map<string, string[]>())].map(([t, d]) => (d.length ? `${d.join(', ')}: ${t}` : t)), sheets = s?.stocks.reduce((a, q) => a + q.sheets.length, 0) ?? 0, empty = !project.items.length;
  return (
    <main className="uretim">
      <div className="yan">
        <button className="yalin" onClick={() => set({ screen: 'tasarim' })}>← Tasarıma dön</button>
        <h1>Üretim dosyaları</h1>
        {s && <dl className="sayilar"><div><dt>Levha</dt><dd>{sheets}</dd></div><div><dt>Parça</dt><dd>{s.pieces}</dd></div><div><dt>Birleşim vidası</dt><dd>{s.screws}</dd></div><div><dt>Ağırlık</dt><dd>{Math.round(s.kg)} kg</dd></div></dl>}
        <section><h2>Levha</h2><div className="ikil"><Num label="Boy" value={sheet.w} min={600} max={6000} onChange={(v) => setSheet({ ...sheet, w: v })} /><Num label="En" value={sheet.h} min={400} max={3000} onChange={(v) => setSheet({ ...sheet, h: v })} /><Num label="Parça arası" value={sheet.gap} min={12} max={40} step={1} onChange={(v) => setSheet({ ...sheet, gap: v })} /><Num label="Kenar payı" value={sheet.trim} min={10} max={50} step={1} onChange={(v) => setSheet({ ...sheet, trim: v })} /></div></section>
        <section><h2>CNC</h2><Segment label="G-code" value={dialect} options={[['grbl', 'GRBL'], ['mach3', 'Mach3, LinuxCNC']] as const} onChange={setDialect} /><p className="not">Üç takım yeter: Ø10 ve Ø4 parmak freze, Ø3 matkap. Başka makine için DXF dosyalarını kullan.</p></section>
        {errors.length > 0 && <div className="kutucuk error"><b>Önce bunları düzelt</b><ul>{errors.map((e) => <li key={e}>{e}</li>)}</ul></div>}
        {err && <div className="kutucuk error"><b>Dosyalar hazırlanamadı</b><p>{err}</p></div>}
        <button className="indir" disabled={!s || !!step || errors.length > 0 || empty} onClick={() => { setErr(undefined); setStep('Başlıyor'); ask({ id: ++id.current, kind: 'paket', project, sheet, dialects: [dialect] }); }}>{step ? `${step}…` : 'Dosyaları indir (ZIP)'}</button>
        <p className="not">{empty ? 'Henüz dolap yok. Tasarıma dönüp en az bir dolap ekle.' : 'DXF, SVG, G-code, CSV, Excel, PDF çizimler, montaj kılavuzu, QR etiketler ve 3D model.'}</p>
        <div className="kutucuk"><b>Kesmeden önce</b><ul><li>G-code gerçek makinede denenmedi. Önce havada, sonra atık levhada çalıştır.</li><li>Ray ve menteşe deliklerini kendi aksesuarınla karşılaştır.</li>{warns.map((x) => <li key={x}>{x}</li>)}</ul></div>
      </div>
      <div className="icerik">
        <nav className="sekme">{([['levha', 'Levhalar'], ['kesim', 'Kesim listesi'], ['bant', 'Kenar bandı'], ['satin', 'Satın alma']] as const).map(([k, n]) => <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>{n}</button>)}</nav>
        {!s ? <p className="bekle">Parçalar levhalara yerleştiriliyor…</p> : tab === 'levha' ? <>
          <ul className="lejant"><li><i style={{ background: '#8fb2ff' }} />3 mm yuva</li><li><i style={{ background: '#1f3fd8' }} />Vida kanalı</li><li><i style={{ background: '#d9480f' }} />Kör delik</li><li><i style={{ background: '#14181f' }} />Boydan boya</li></ul>
          {s.stocks.map((q) => <section key={q.key} className="stok"><h2>{q.name}, {String(q.t).replace('.', ',')} mm<span>{q.sheets.length} levha, %{Math.round(q.yield * 100)} dolu</span></h2><div className="levhalar">{q.sheets.map((x, i) => <figure key={i}><div dangerouslySetInnerHTML={{ __html: x }} /><figcaption>Levha {i + 1}</figcaption></figure>)}</div></section>)}
        </> : tab === 'kesim' ? <Rows t={s.tables.cut} cols={[0, 1, 2, 3, 4, 5, 10, 11]} /> : tab === 'bant' ? <Rows t={s.tables.band} cols={[0, 1, 2, 3, 4, 5, 6]} /> : <Rows t={s.tables.shop} cols={[0, 1, 2, 3]} />}
      </div>
    </main>
  );
}
