import { adres, bolge, cev } from '@acik-dolap/dil';
import { TEMPLATES, dress, finish, planSvg, problems, topPlan, type Project } from '@acik-dolap/planner';
import type { DoorModel } from '@acik-dolap/engine';
import { DOOR_NAMES } from '@acik-dolap/engine';
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { version } from '../../package.json';
import { kokten } from '../dil.ts';
import { download, fold, slug } from '../files.ts';
import { KEEP_DAYS, addAll, backup, binned, discard, duplicate, entries, freshName, lastOpen, load, newId, purge, rawOf, readFile, readJson, rename, restore, store, tidy, writeJson, type Entry } from '../library.ts';
import { allLooks, dropLook, putLook, type Look } from '../looks.ts';
import { projectHash } from '../route.ts';
import { linkHash, toLink } from '../share.ts';
import { Icon } from './icons.tsx';
import { PlanView } from './Modal.tsx';
import { StartDialog } from './Start.tsx';

const Shots = lazy(() => import('../scene/Shot.tsx').then((m) => ({ default: m.Shots }))), SHOT = { w: 960, h: 600, background: '#e6e8ec', room: 0.92 }, LAST = 'acik-dolap:yedek';
const openAt = (id: string, at?: 'uretim' | 'ciz') => `../${adres('planla')}${projectHash(id, at)}`, stamp = (e: Entry) => `${e.at}:${version}`;
const area = (p: Project) => Math.abs(p.room.pts.reduce((s, [x, y], i, l) => { const [a, b] = l[(i + 1) % l.length]!; return s + x * b - a * y; }, 0)) / 2e6, tr = (v: number, d = 1) => v.toLocaleString(bolge, { maximumFractionDigits: d });
const sizeOf = (p: Project) => ({ area: area(p), bodies: p.items.filter((i) => !i.spec.space).length }), sumOf = (p: Project) => ({ ...sizeOf(p), errors: problems(p).filter((q) => q.level === 'error').length });
const rel = new Intl.RelativeTimeFormat(bolge, { numeric: 'auto' }), day = new Intl.DateTimeFormat(bolge, { day: 'numeric', month: 'long', year: 'numeric' });
/** "5 dakika önce", bir haftadan eskiyse tarih */
function ago(at: number, now = Date.now()): string { const m = Math.max(0, (now - at) / 6e4); return m < 1 ? cev('az önce') : m < 60 ? rel.format(-Math.round(m), 'minute') : m < 1440 ? rel.format(-Math.round(m / 60), 'hour') : m < 10080 ? rel.format(-Math.round(m / 1440), 'day') : day.format(at); }

/** Kaydeder ve planlayıcıda açar. Tarayıcı kaydetmiyorsa tasarım adresin içinde taşınır. */
function start(p: Project, draw?: boolean) { const id = newId(); location.assign(store(id, { ...p, name: freshName(p.name) }) ? openAt(id, draw ? 'ciz' : undefined) : `../${adres('planla')}${linkHash(p)}`); }
/** #hazir=kimlik,kapak,renk: tanıtım sayfasında seçilen mutfak */
function fromTemplate(key: string): Project | undefined { const [id, door, front] = key.split(','), p = TEMPLATES.find((t) => t.id === id)?.make(); return p && dress(p, { ...(door && door in DOOR_NAMES ? { door: door as DoorModel } : {}), ...(front && finish(front).id === front ? { front } : {}) }); }

function Picture({ p, look }: { p: Project | undefined; look: Look | undefined }) {
  const [src, setSrc] = useState<string>(), jpg = look?.jpg; useEffect(() => { if (!jpg) return; const u = URL.createObjectURL(jpg); setSrc(u); return () => URL.revokeObjectURL(u); }, [jpg]);
  const plan = useMemo(() => (p ? planSvg(topPlan(p, true)) : ''), [p]);
  return src && jpg ? <img src={src} alt="" /> : plan ? <PlanView svg={plan} /> : <span className="okunmaz">{cev('Bu proje okunamadı')}</span>;
}
interface Acts { change: () => void; say: (t: string, undo?: () => void) => void }
function More({ e, onRename, change, say }: Acts & { e: Entry; onRename: () => void }) {
  const box = useRef<HTMLDetailsElement>(null), run = (f: () => void) => () => { box.current!.open = false; f(); };
  useEffect(() => { const off = (v: PointerEvent) => { if (box.current?.open && !box.current.contains(v.target as Node)) box.current.open = false; }; addEventListener('pointerdown', off); return () => removeEventListener('pointerdown', off); }, []);
  const save = () => { const raw = rawOf(e.id); if (raw) download(`${slug(e.name)}.json`, raw, 'application/json'); };
  const link = async () => { const p = load(e.id); if (!p) return; try { await navigator.clipboard.writeText(toLink(p)); say(cev('Paylaşım bağlantısı kopyalandı.')); } catch { say(cev('Bağlantı kopyalanamadı. Projeyi açıp Paylaş düğmesini kullan.')); } };
  const copy = () => { if (duplicate(e.id)) { change(); say(cev('{name} kopyalandı.', { name: e.name })); } else say(cev('Kopyalanamadı. Tarayıcının deposu dolu olabilir.')); };
  const bin = () => { discard(e.id); change(); say(cev('{name} silindi.', { name: e.name }), () => { restore(e.id); change(); }); };
  return (
    <details className="menu" ref={box} onKeyDown={(v) => { if (v.key === 'Escape') { box.current!.open = false; box.current!.querySelector('summary')!.focus(); } }}><summary aria-label={cev('{name}: işlemler', { name: e.name })} title={cev('İşlemler')}><Icon n="nokta3" /></summary><div>
      <a href={openAt(e.id, 'uretim')}>{cev('Üretim dosyaları')}</a><button onClick={run(onRename)}>{cev('Yeniden adlandır')}</button><button onClick={run(copy)}>{cev('Kopyasını çıkar')}</button><hr />
      <button onClick={run(save)}>{cev('Dosyaya kaydet')}</button><button onClick={run(link)}>{cev('Paylaşım bağlantısını kopyala')}</button><hr /><button className="tehlike" onClick={run(bin)}>{cev('Sil')}</button>
    </div></details>
  );
}
function Card({ e, look, big, ...acts }: Acts & { e: Entry; look: Look | undefined; big?: boolean }) {
  // resmi henüz çekilmemiş projenin planı ve ölçüsü kayıttan gelir
  const p = useMemo(() => (look?.jpg ? undefined : load(e.id)), [e.id, e.at, !look?.jpg]), info = look ?? (p && sizeOf(p)), [edit, setEdit] = useState(false), done = (v: string | undefined) => { setEdit(false); if (v !== undefined && v.trim() && v.trim() !== e.name) { if (rename(e.id, v)) acts.change(); else acts.say(cev('Ad kaydedilemedi.')); } };
  return (
    <article className={big ? 'proje-karti son-proje' : 'proje-karti'}>
      <a className="resim" href={openAt(e.id)} aria-label={cev('{name} projesini aç', { name: e.name })} tabIndex={-1}><Picture p={p} look={look} /></a>
      <div className="yazi">
        {edit ? <input className="ad" aria-label={cev('Proje adı')} defaultValue={e.name} maxLength={80} autoFocus onFocus={(v) => v.target.select()} onBlur={(v) => done(v.target.value)} onKeyDown={(v) => { if (v.key === 'Enter') done(v.currentTarget.value); if (v.key === 'Escape') done(undefined); }} /> : <h3><a href={openAt(e.id)}>{e.name}</a></h3>}
        <p>{info && <>{info.bodies ? cev('{n} dolap', { n: info.bodies }) : cev('Boş oda')}, {tr(info.area)} m²<br /></>}{ago(e.at)}</p>
        {!!look?.errors && <p className="sorun">{cev('{errors} hata düzeltilmeli', { errors: look.errors })}</p>}
        {big && <div className="ekle"><a className="birincil dugme" href={openAt(e.id)}>{cev('Devam et')}</a><a className="dugme" href={openAt(e.id, 'uretim')}>{cev('Üretim dosyaları')}</a></div>}
      </div>
      <More e={e} onRename={() => setEdit(true)} {...acts} />
    </article>
  );
}
type Sort = 'son' | 'ad' | 'dolap';
export function Projects() {
  const [rev, setRev] = useState(() => { tidy(); return 0; }), change = useCallback(() => setRev((n) => n + 1), []), list = useMemo(entries, [rev]), bin = useMemo(binned, [rev]), last = useMemo(() => lastOpen()?.id, [rev]);
  const [fresh, setFresh] = useState(false), [q, setQ] = useState(''), [sort, setSort] = useState<Sort>('son'), [over, setOver] = useState(false), file = useRef<HTMLInputElement>(null);
  const [toast, setToast] = useState<{ t: string; undo?: () => void }>(), timer = useRef<ReturnType<typeof setTimeout>>(undefined), say = useCallback((t: string, undo?: () => void) => { clearTimeout(timer.current); setToast({ t, ...(undo ? { undo } : {}) }); timer.current = setTimeout(() => setToast(undefined), undo ? 9000 : 5000); }, []);
  const acts = { change, say };

  // resim ve özet: kayıtlı olan hemen gelir, değişmiş proje sırayla yeniden çekilir
  const [looks, setLooks] = useState<Map<string, Look>>(), [blind, setBlind] = useState(false); useEffect(() => { void allLooks().then(setLooks); }, []);
  const keep = useCallback((l: Look) => { void putLook(l); setLooks((m) => new Map(m).set(l.id, l)); }, []);
  const job = useMemo(() => { if (!looks) return undefined; for (const e of [...list].sort((a, b) => Number(b.id === last) - Number(a.id === last))) if (looks.get(e.id)?.at !== stamp(e)) { const p = load(e.id); if (p) return { e, p }; } return undefined; }, [looks, list, last]);
  useEffect(() => { if (job && blind) keep({ id: job.e.id, at: stamp(job.e), ...sumOf(job.p) }); }, [job, blind, keep]);

  const take = async (f: File | undefined) => { if (!f) return; try { const { projects, bad } = readFile(await f.text()), ids = addAll(projects); change(); if (!ids.length) say(cev('Kaydedilemedi. Tarayıcının deposu dolu ya da kapalı.')); else if (projects.length === 1) location.assign(openAt(ids[0]!)); else say(cev('{n} proje eklendi.{a}{a2}', { n: ids.length, a: bad ? cev(' {bad} proje okunamadı.', { bad }) : '', a2: ids.length < projects.length ? cev(' Depo dolduğu için kalanı eklenemedi.') : '' })); } catch (x) { say((x as Error).message); } };
  useEffect(() => {
    const at = () => { const h = location.hash, clear = () => history.replaceState(null, '', location.pathname); if (h === '#yeni') { clear(); setFresh(true); } else if (h === '#yok') { clear(); say(cev('Bu proje bu tarayıcıda yok. Silinmiş ya da başka bir cihazda olabilir.')); } else if (h.startsWith('#hazir=')) { const p = fromTemplate(decodeURIComponent(h.slice(7))); clear(); if (p) start(p); } else if (h === '#hazir') document.getElementById('hazir')?.scrollIntoView(); };
    at(); const seen = () => { if (document.visibilityState === 'visible') change(); }, has = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files'), drag = (e: DragEvent) => { if (has(e)) { e.preventDefault(); setOver(true); } }, leave = (e: DragEvent) => { if (!e.relatedTarget) setOver(false); }, drop = (e: DragEvent) => { if (!has(e)) return; e.preventDefault(); setOver(false); void take(e.dataTransfer!.files[0]); };
    addEventListener('hashchange', at); addEventListener('storage', change); addEventListener('pageshow', change); document.addEventListener('visibilitychange', seen); addEventListener('dragover', drag); addEventListener('dragleave', leave); addEventListener('drop', drop);
    return () => { removeEventListener('hashchange', at); removeEventListener('storage', change); removeEventListener('pageshow', change); document.removeEventListener('visibilitychange', seen); removeEventListener('dragover', drag); removeEventListener('dragleave', leave); removeEventListener('drop', drop); };
  }, []);

  const first = list.find((e) => e.id === last), find = fold(q.trim()), rest = (find ? list : list.filter((e) => e !== first)).filter((e) => fold(e.name).includes(find)).sort((a, b) => (sort === 'ad' ? a.name.localeCompare(b.name, bolge, { numeric: true }) : sort === 'dolap' ? b.count - a.count : b.at - a.at));
  return (
    <>
      <div className="proje-ust"><h1>{cev('Projelerim')}</h1><div className="ekle"><button onClick={() => file.current?.click()}><Icon n="dosya" />{cev('Dosyadan aç')}</button><button className="birincil" onClick={() => setFresh(true)}><Icon n="arti" />{cev('Yeni mutfak')}</button></div></div>
      <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void take(f); }} />
      {first ? !find && <Card key={first.id} big e={first} look={looks?.get(first.id)} {...acts} /> : <div className="karsilama"><h2>{cev('İlk mutfağını kur')}</h2><p>{cev('Odanın ölçüsünü yaz, dolaplar kendiliğinden dizilsin. Ya da aşağıdaki hazır mutfaklardan birini aç, istediğin gibi değiştir.')}</p><div className="ekle"><button className="birincil" onClick={() => setFresh(true)}>{cev('Oda ölçüsüyle başla')}</button><button onClick={() => { const p = TEMPLATES[0]!.make(); start({ ...p, name: cev('Mutfağım'), items: [], room: { ...p.room, openings: [], columns: [], utilities: [] } }, true); }}>{cev('Odayı çizerek başla')}</button></div></div>}
      {list.length > 1 && <div className="proje-listesi"><header><h2>{find ? cev('Bulunanlar') : cev('Öbür projeler')}</h2>{list.length > 4 && <div className="suz"><label className="ara"><Icon n="ara" /><input type="search" aria-label={cev('Projelerde ara')} placeholder={cev('Ara')} value={q} onChange={(e) => setQ(e.target.value)} /></label><select aria-label={cev('Sıralama')} value={sort} onChange={(e) => setSort(e.target.value as Sort)}><option value="son">{cev('Son değişen önce')}</option><option value="ad">{cev('Ada göre')}</option><option value="dolap">{cev('Çok dolaplı önce')}</option></select></div>}</header>
        {rest.length ? <div className="izgara">{rest.map((e) => <Card key={e.id} e={e} look={looks?.get(e.id)} {...acts} />)}</div> : <p className="not">{cev('“{q}” adlı proje yok.', { q })}</p>}</div>}
      <div className="hazirlar" id="hazir"><h2>{cev('Hazır mutfaklardan başla')}</h2><div className="izgara">{TEMPLATES.map((t) => <button key={t.id} type="button" className="hazir" onClick={() => start(t.make())}><img loading="lazy" src={kokten(`img/hazir-${t.id}.webp`)} width="640" height="400" alt="" /><b>{t.name}</b><span>{t.about}</span></button>)}</div></div>
      <Safe list={list} say={say} change={change} />
      {bin.length > 0 && <details className="cop"><summary>{cev('Silinenler ({n})', { n: bin.length })}</summary><p className="not">{cev('Silinen proje {KEEP_DAYS} gün burada bekler, sonra kendiliğinden gider.', { KEEP_DAYS })}</p><ul>{bin.map((e) => <li key={e.id}><span><b>{e.name}</b>{cev('{del} silindi', { del: ago(e.del!) })}</span><button onClick={() => { restore(e.id); change(); say(cev('{name} geri geldi.', { name: e.name })); }}>{cev('Geri al')}</button><Gone onGone={() => { purge(e.id); void dropLook(e.id); change(); }} /></li>)}</ul></details>}
      {job && !blind && <Suspense fallback={null}><Shots id={job.e.id + job.e.at} p={job.p} size={SHOT} onFail={() => setBlind(true)} onDone={(jpg) => keep({ id: job.e.id, at: stamp(job.e), ...sumOf(job.p), ...(jpg ? { jpg } : {}) })} /></Suspense>}
      {createPortal(<>{fresh && <StartDialog onClose={() => setFresh(false)} onStart={start} />}{over && <div className="birak"><p>{cev('Proje ya da yedek dosyasını bırak')}</p></div>}<div className="bildirim" role="status">{toast && <p>{toast.t}{toast.undo && <button onClick={() => { toast.undo!(); setToast(undefined); }}>{cev('Geri al')}</button>}</p>}</div></>, document.body)}
    </>
  );
}
/** Kalıcı silme iki dokunuş ister */
function Gone({ onGone }: { onGone: () => void }) { const [sure, setSure] = useState(false); useEffect(() => { if (!sure) return; const t = setTimeout(() => setSure(false), 4000); return () => clearTimeout(t); }, [sure]); return <button className="tehlike" onClick={() => (sure ? onGone() : setSure(true))}>{sure ? cev('Kalıcı silinsin') : cev('Kalıcı sil')}</button>; }
/** Projelerin nerede durduğu, yedek ve kalıcı saklama */
function Safe({ list, say, change }: Acts & { list: Entry[] }) {
  const [kept, setKept] = useState<boolean>(), at = readJson<{ at?: number }>(LAST, {}).at; useEffect(() => { void navigator.storage?.persisted?.().then(setKept, () => undefined); }, []); if (!list.length) return null;
  const save = () => { download(`acik-dolap-${cev('yedek')}-${new Date().toLocaleDateString('sv')}.json`, JSON.stringify(backup()), 'application/json'); writeJson(LAST, { at: Date.now() }); change(); say(cev('Yedek indirildi. Geri yüklemek için “Dosyadan aç” de.')); };
  return (
    <div className="guvende"><div><h2>{cev('Projelerin yalnız bu tarayıcıda durur')}</h2><p>{cev('Tarayıcı verilerini silersen projeler de gider. Yedek dosyası bütün projelerini taşır; başka bir cihazda da açılır.{a}', { a: at ? cev(' Son yedek: {at}.', { at: ago(at) }) : cev(' Henüz yedek almadın.') })}</p></div>
      <div className="ekle"><button className="birincil" onClick={save}><Icon n="indir" />{cev('Hepsini yedekle')}</button>{kept === false && <button title={cev('Tarayıcıdan, yer açmak için bu sitenin verisini silmemesini ister')} onClick={() => void navigator.storage.persist().then((ok) => { setKept(ok); say(ok ? cev('Tarayıcı projelerini kendiliğinden silmeyecek.') : cev('Tarayıcı izin vermedi. Siteyi yer imlerine ekleyip biraz kullandıktan sonra yeniden dene, bu arada yedek al.')); })}>{cev('Kendiliğinden silinmesin')}</button>}</div></div>
  );
}
