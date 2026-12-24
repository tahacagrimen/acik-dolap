import { CUP_NAMES, HANDLE_NAMES, LIGHT, MODULES, layoutZones, limitsOf, moduleDef, weight, type CabinetSpec, type Handle, type HingeCup, type Zone, type ZoneKind } from '@acik-dolap/engine';
import { DOORS, FLOORS, PAINTS, PANELS, UTILITY_NAMES, WORKTOPS, angleOf, area, cabinetOf, corner, exposed, find, fromIsland, isFree, labels, line, moveToWall, moveWall, problems, redraw, roomForm, bounds, setHeights, setWallLength, toIsland, turn, wallLength, wallLetter, wallName, walls, type Fresh, type Leaf, type Opening, type Project, type Room, type RoomForm, type UtilityKind, type Wall } from '@acik-dolap/planner';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { grab, justDragged } from '../drag.ts';
import { useStore, type Drawer } from '../store.ts';
import { view } from '../view.ts';
import { Elevation } from './Elevation.tsx';
import { Num, Pick, Segment, Stepper } from './fields.tsx';
import { Icon } from './icons.tsx';

const wallList = (r: Room) => walls(r).map((w) => [w, wallName(w)] as const);
/** Odaya sürüklenen ya da tıklanınca ilk uygun yere konan kart */
function Card({ fresh, name, hint, children, small }: { fresh: Fresh; name: string; hint?: string; children: ReactNode; small?: boolean }) {
  const add = useStore((s) => s.add); return <button className={`modul ${small ? 'kucuk' : ''}`} onDragStart={(e) => e.preventDefault()} onPointerDown={(e) => grab(e.nativeEvent, { fresh, label: name })} onClick={() => { if (!justDragged()) add(fresh); }}><span className="resim">{children}</span><b>{name}</b>{hint && <small>{hint}</small>}</button>;
}
const FORMS: [RoomForm, string][] = [['rect', 'Dikdörtgen'], ['L', 'L oda'], ['cut', 'Kesik köşe'], ['T', 'Girintili']];
export const FormIcon = ({ f }: { f: RoomForm }) => { const p = roomForm(f, 4600, 3800); return <svg className="bicim" viewBox="-300 -300 5200 4400" aria-hidden="true"><path d={`M${p.map(([x, y]) => `${x} ${3800 - y}`).join('L')}Z`} /></svg>; };
const Plan = ({ children }: { children: ReactNode }) => <svg className="simge" viewBox="0 0 64 44" aria-hidden="true">{children}</svg>;
const DOOR_ICON: Record<Leaf, ReactNode> = { swing: <><path className="kalin" d="M2 38h12M50 38h12" /><path d="M14 38V4a34 34 0 0 1 34 34" className="yay" /><path d="M14 38V4" /></>, double: <><path className="kalin" d="M2 38h6M56 38h6" /><path d="M8 38V14a24 24 0 0 1 24 24M56 38V14a24 24 0 0 0-24 24" className="yay" /><path d="M8 38V14M56 38V14" /></>, slide: <><path className="kalin" d="M2 26h8M54 26h8" /><path d="M10 23h24M30 29h24" /></>, none: <><path className="kalin" d="M2 26h12M50 26h12" /><path className="yay" d="M14 26h36" /></> };
const Win = ({ w }: { w: number }) => <Plan><path className="kalin" d={`M2 26h${30 - w}M${32 + w} 26h${30 - w}`} /><path d={`M${32 - w} 22h${2 * w}v8h${-2 * w}zM${32 - w} 26h${2 * w}`} /></Plan>;
export function RoomPanel() {
  const { project: p, edit, set, sel, commit, say } = useStore(), r = p.room, m2 = (-area(r.pts) / 1e6).toLocaleString('tr-TR', { maximumFractionDigits: 1 }), start = () => set({ draw: [], mode: 'plan', sel: undefined, ...(innerWidth < 900 ? { drawer: undefined } : {}) });
  const form = (f: RoomForm) => { const b = bounds(r), n = redraw(p, roomForm(f, Math.max(2400, Math.round(b.w / 50) * 50), Math.max(2400, Math.round(b.d / 50) * 50))); commit(n.p); set({ mode: 'plan', sel: undefined }); setTimeout(() => view.now?.fit(), 60); if (n.lost) say(`Oda değişti. ${n.lost} dolap yeni biçime sığmadı; geri al düğmesiyle dönebilirsin.`); };
  return (
    <>
      <section><button className="birincil genis buyuk" onClick={start}><Icon n="kalem" />Odayı kendin çiz</button><div className="bicimler">{FORMS.map(([f, n]) => <button key={f} title={n} aria-label={n.endsWith('oda') ? n : `${n} oda`} onClick={() => form(f)}><FormIcon f={f} /><small>{n}</small></button>)}</div><p className="not">Planda duvarı ya da köşeyi tutup çek. Ölçünün üstüne tıklayıp tam değeri yaz.</p></section>
      <section><h2>Kapılar</h2><div className="moduller">{(Object.keys(DOORS) as Leaf[]).map((l) => <Card key={l} small fresh={{ door: l }} name={DOORS[l][0].replace(' kapı', '')}><Plan>{DOOR_ICON[l]}</Plan></Card>)}</div></section>
      <section><h2>Pencereler</h2><div className="moduller uclu">{([[600, 'Dar'], [1200, 'Orta'], [1800, 'Geniş']] as const).map(([w, n]) => <Card key={w} small fresh={{ window: w }} name={n}><Win w={w / 82} /></Card>)}</div></section>
      <section><h2>Kolon ve tesisat</h2><div className="moduller uclu"><Card small fresh={{ column: true }} name="Kolon"><Plan><path className="dolu" d="M20 10h24v24H20z" /></Plan></Card>{(Object.keys(UTILITY_NAMES) as UtilityKind[]).map((k) => <Card key={k} small fresh={{ utility: k }} name={UTILITY_NAMES[k]}><i className={`nokta iri ${k}`} /></Card>)}</div></section>
      <section><h2>Ölçüler <em>{m2} m²</em></h2><div className="ikil"><Num label="Tavan yüksekliği" value={r.h} min={2000} max={4500} step={50} onChange={(v) => edit((q) => { q.room.h = v; })} />{walls(r).map((w) => <Num key={`${w}/${r.pts.length}`} label={wallName(w)} value={wallLength(r, w)} min={100} max={15000} step={50} onChange={(v) => { const n = setWallLength(p, w, v); if (n) commit(n); else say('Duvar bu boya getirilemiyor. Üstündeki kapı, pencere ya da komşu duvar engelliyor.'); }} />)}</div><p className="not">Sıva bittikten sonra, duvardan duvara ölç. Harfler planda duvarların üstünde yazar.{sel ? '' : ''}</p></section>
    </>
  );
}
const GROUPS = [['base', 'Alt'], ['wall', 'Üst'], ['tall', 'Boy']] as const;
export function ModulePanel({ device }: { device?: boolean }) {
  const { project: p, set } = useStore(), [g, setG] = useState<'base' | 'wall' | 'tall'>('base');
  return (
    <>{!device && <div className="ust"><Segment label="" value={g} options={GROUPS} onChange={setG} /></div>}
      <section><div className="moduller">{MODULES.filter((d) => d.group === (device ? 'device' : g)).map((d) => <Card key={d.type} fresh={{ item: d.type }} name={d.name} hint={d.hint}><Elevation cabinet={cabinetOf(p, d.create())} scale={d.mount === 'tall' || d.type === 'fridgeFree' ? 0.042 : 0.095} /></Card>)}</div><p className="not">Sürükleyip istediğin yere bırak. Dolu sıraya bırakınca komşular yer açar.</p></section>
      {!device && <section><button className="genis" onClick={() => set({ dialog: 'doldur' })}><Icon n="sihir" />Odayı otomatik doldur</button></section>}</>
  );
}

function Swatches({ label, list, value, onChange }: { label: string; list: readonly { id: string; name: string; color: string; wood?: boolean }[]; value: string; onChange: (id: string) => void }) {
  return <fieldset className="renkler"><legend>{label}<em>{list.find((f) => f.id === value)?.name}</em></legend><div>{list.map((f) => <button key={f.id} type="button" title={f.name} aria-label={f.name} aria-pressed={f.id === value} className={f.wood ? 'ahsap' : ''} style={{ backgroundColor: f.color }} onClick={() => onChange(f.id)} />)}</div></fieldset>;
}
/** Ray deliklerinin gövde önünden uzaklıkları; boş bırakılırsa delik açılmaz */
function Holes({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) {
  const show = value.join(', '), [t, setT] = useState(show), id = useId(); useEffect(() => setT(show), [show]);
  const done = () => { const v = [...new Set(t.split(/[\s,;]+/).filter(Boolean).map(Number))].sort((a, b) => a - b); if (v.length <= 12 && v.every((n) => n >= 20 && n <= 600)) { if (v.join() !== value.join()) onChange(v); setT(v.join(', ')); } else setT(show); };
  return <div className="alan"><label htmlFor={id}>Ray deliklerinin önden uzaklığı</label><span className="kutu"><input id={id} inputMode="decimal" value={t} placeholder="Boş: delik açılmaz" onChange={(e) => setT(e.target.value)} onBlur={done} onKeyDown={(e) => { if (e.key === 'Enter') done(); if (e.key === 'Escape') setT(show); }} /><i>mm</i></span></div>;
}
export function StylePanel() {
  const { project, edit, commit } = useStore(), s = project.style, ups = project.items.filter((i) => i.spec.mount === 'wall' && !i.spec.space);
  return (
    <><section><h2>Mobilya</h2><Swatches label="Kapak" list={PANELS} value={s.front} onChange={(v) => edit((p) => { p.style.front = v; })} /><Swatches label="Gövde" list={PANELS} value={s.carcass} onChange={(v) => edit((p) => { p.style.carcass = v; })} /><Swatches label="Tezgâh" list={WORKTOPS} value={s.worktop} onChange={(v) => edit((p) => { p.style.worktop = v; })} /></section>
      <section><h2>LED çıtası</h2><label className="onay"><input type="checkbox" checked={ups.length > 0 && ups.every((i) => i.spec.light)} disabled={!ups.length} onChange={(e) => edit((p) => { for (const i of p.items) if (i.spec.mount === 'wall' && !i.spec.space) i.spec.light = e.target.checked; })} />Bütün üst dolapların altına koy</label><Num label="Çıta yüksekliği" value={s.light} min={LIGHT.min} max={LIGHT.max} step={5} onChange={(v) => edit((p) => { p.style.light = v; })} /><p className="not">Kapak renginde kesilir, LED şeridini gözden saklar. Köşebentle dolabın altından bağlanır; dışarıdan vida görünmez.</p></section>
      <section><h2>Oda görünümü</h2><Swatches label="Zemin" list={FLOORS} value={s.floor} onChange={(v) => edit((p) => { p.style.floor = v; })} /><Swatches label="Duvar" list={PAINTS} value={s.paint} onChange={(v) => edit((p) => { p.style.paint = v; })} /><p className="not">Üretimi etkilemez.</p></section>
      <section><h2>Kulp</h2><Segment label="Kulp tipi" value={s.handle} options={[['bar', 'Çubuk'], ['knob', 'Düğme'], ['push', 'Kulpsuz']] as const} onChange={(v: Handle) => edit((p) => { p.style.handle = v; })} /><p className="not">{HANDLE_NAMES[s.handle]}. {s.handle === 'push' ? 'Kapağa delik açılmaz.' : 'Delikleri CNC açar.'}</p></section>
      <section><h2>Levha</h2><div className="ikil"><Num label="Gövde kalınlığı" value={s.t} min={17} max={18.6} step={0.1} digits={1} onChange={(v) => edit((p) => { p.style.t = v; })} /><Num label="Kapak kalınlığı" value={s.tFront} min={15} max={22} step={0.1} digits={1} onChange={(v) => edit((p) => { p.style.tFront = v; })} /></div><p className="not">Aldığın levhayı kumpasla ölç, çıkan değeri yaz. Yuvalar bu ölçüye göre açılır.</p><label className="onay"><input type="checkbox" checked={s.grain} onChange={(e) => edit((p) => { p.style.grain = e.target.checked; })} />Düz renklerde de parça yönünü koru</label><p className="not">Ahşap desenli levhada yön her zaman korunur, parçalar döndürülmez.</p></section>
      <section><h2>Yükseklik</h2><div className="ikil"><Num label="Ayak" value={s.leg} min={60} max={200} step={5} onChange={(leg) => commit(setHeights(project, { leg }))} /><Num label="Tezgâh kalınlığı" value={s.top} min={12} max={60} step={1} onChange={(top) => commit(setHeights(project, { top }))} /></div><p className="not">Tezgâhın üstü yerden {s.leg + 720 + s.top} mm (720 mm yüksek alt dolapta).</p></section>
      <section><h2>Menteşe ve ray</h2><Pick label="Menteşe tasının vida düzeni" value={s.fit.hingeCup} options={(Object.keys(CUP_NAMES) as HingeCup[]).map((k) => [k, CUP_NAMES[k]] as const)} onChange={(v) => edit((p) => { p.style.fit.hingeCup = v; })} /><Num label="Rayın kalınlığı (tek yan)" value={s.fit.slideSide} min={10} max={20} step={0.1} digits={1} onChange={(v) => edit((p) => { p.style.fit.slideSide = v; })} /><Holes value={s.fit.slideHoles} onChange={(v) => edit((p) => { p.style.fit.slideHoles = v; })} /><p className="not">Kendi menteşeni ve rayını ölç. Ölçüsünü bilmiyorsan delikleri kapat: parçalar deliksiz kesilir, yerinde işaretlersin.</p></section></>
  );
}

const KINDS: Record<ZoneKind, string> = { door: 'Kapak', drawers: 'Çekmece', open: 'Açık raf', oven: 'Fırın', fridge: 'Buzdolabı', blank: 'Sabit ön' };
export function ItemPanel() {
  const { project: p, sel, updateSpec, setW, moveItem, edit, set, replace, cover } = useStore(), i = p.items.find((k) => k.id === sel); if (!i) return null;
  const s = i.spec, l = limitsOf(s), def = moduleDef(s.type), c = cabinetOf(p, s), lab = labels(p).get(i.id)!, tF = p.style.tFront, up = (f: (q: CabinetSpec) => void) => updateSpec(i.id, f), boxes = layoutZones(s, p.style.t), zone = (k: number, f: (z: Zone) => void) => up((q) => f(q.zones[k]!)), list = problems(p).filter((q) => q.item === i.id), fixed = ['corner', 'wallCorner', 'oven', 'fridge', 'tallOven'].includes(s.type);
  const free = isFree(i.wall), pad = (s.covers?.left ? tF : 0) + (s.covers?.right ? tF : 0), padD = s.covers?.back ? tF : 0, bare = exposed(p, i), kin = p.items.filter((k) => k.id !== i.id && !k.spec.space && !s.space && k.spec.mount === s.mount && (k.spec.H !== s.H || k.spec.D - (k.spec.covers?.back ? tF : 0) !== s.D - padD)), self = (q: typeof p) => q.items.find((k) => k.id === i.id)!;
  return (
    <><Head no={lab} name={def.name} />
      {list.map((q, k) => <p key={k} className={`uyari ${q.level}`}>{q.text.replace(/^(?:[DCK]\d+(?:, )?)+: /, '')}</p>)}
      <section><h3>Ölçü</h3><div className="cipler">{def.widths.map((w) => <button key={w} aria-pressed={w === s.W - pad} onClick={() => setW(i.id, w + pad)}>{w}</button>)}</div>
        <div className="ucl"><Num label="Genişlik" value={s.W} min={l.W[0] + pad} max={l.W[1] + pad} digits={1} onChange={(v) => setW(i.id, v)} /><Num label="Derinlik" value={s.D} min={l.D[0] + padD} max={l.D[1] + padD} onChange={(v) => up((q) => { q.D = v; })} /><Num label="Yükseklik" value={s.H} min={l.H[0]} max={l.H[1]} onChange={(v) => up((q) => { q.H = v; })} /></div>
        {pad > 0 && <p className="not">Genişliğin {pad} mm’si görünen panel.</p>}
        {kin.length > 0 && <button className="genis" onClick={() => edit((q) => { for (const k of q.items) if (kin.some((n) => n.id === k.id)) { k.spec.H = s.H; k.spec.D = s.D - padD + (k.spec.covers?.back ? tF : 0); } })}>Yükseklik ve derinliği {{ base: 'alt dolapların', wall: 'üst dolapların', tall: 'boy dolaplarının' }[s.mount]} hepsine uygula</button>}</section>
      <section><h3>Yer</h3><div className="ikil">{free ? <Num label="Açı" unit="°" value={(Math.round(angleOf(p.room, i.wall)) + 360) % 360} max={359} step={15} onChange={(v) => { const n = turn(p.room, i, v - angleOf(p.room, i.wall)); replace(n, ''); }} /> : <><Pick label="Duvar" value={i.wall} options={wallList(p.room)} onChange={(w: Wall) => replace(moveToWall(p, i, w), 'Bu duvarda yer yok.')} /><Num label="Duvarın solundan" value={i.x} max={wallLength(p.room, i.wall) - s.W} onChange={(v) => moveItem(i.id, v)} /></>}{s.mount === 'wall' && <Num label="Yerden" value={i.z} min={0} max={p.room.h - s.H} onChange={(v) => edit((q) => { self(q).z = v; })} />}</div>
        {s.mount === 'base' && !s.space && !s.blind && <label className="onay"><input type="checkbox" checked={free} onChange={(e) => (e.target.checked ? replace(toIsland(p, i), 'Ada için odada yer yok.') : replace(fromIsland(p, i), 'Duvarlarda bu dolap için yer yok.'))} />Ada: odanın ortasında dursun</label>}
        {s.mount === 'wall' && !s.space && <label className="onay"><input type="checkbox" checked={!!s.light} onChange={(e) => up((q) => { q.light = e.target.checked; })} />Altında LED çıtası olsun</label>}</section>
      {!s.space && <section><h3>Görünen paneller</h3><div className="ekle">{([['left', 'Sol yan'], ['right', 'Sağ yan'], ...(i.off !== undefined || s.covers?.back ? [['back', 'Arka']] : [])] as ['left' | 'right' | 'back', string][]).map(([k, n]) => <button key={k} aria-pressed={!!s.covers?.[k]} onClick={() => cover(i.id, k, !s.covers?.[k])}>{n}</button>)}</div><p className="not">{bare.length ? `${bare.length > 1 ? 'İki yan da' : bare[0] === 'left' ? 'Sol yan' : 'Sağ yan'} odadan görünüyor. ` : ''}Panel kapak rengindedir, vidası içeriden takılır.</p></section>}
      {s.space === 'dishwasher' && <section><h3>Kapak</h3><label className="onay"><input type="checkbox" checked={!!s.panel} onChange={(e) => up((q) => { q.panel = e.target.checked; })} />Önüne kapak renginde panel kes</label></section>}
      {s.space && !c.instances.length ? <section className="ozet"><p className="not">Bu yer için parça kesilmez, yalnız boşluk ayrılır. Ölçüyü cihazının kılavuzundan gir.</p></section> : <>
        {!s.space && <section><h3>İç düzen</h3><div className="duzen"><Elevation cabinet={c} scale={s.mount === 'tall' ? 0.085 : 0.14} />
          <ol>{[...boxes].reverse().map(({ zone: z, i: k, z0, z1 }) => <li key={k}>
            {fixed ? <b>{KINDS[z.kind]}</b> : <Pick label="Bölme" value={z.kind} options={(['door', 'drawers', 'open'] as const).map((q) => [q, KINDS[q]] as const)} onChange={(v) => zone(k, (q) => { q.kind = v; if (v === 'drawers') { q.drawers = Math.max(1, Math.min(4, Math.floor((z1 - z0) / 200))); delete q.shelves; } else { q.shelves ??= 1; q.doors ??= 1; q.hinge ??= 'left'; } })} />}
            {boxes.length > 1 && (z.h === 'auto' ? <div className="alan"><span className="ad">İç yükseklik</span><span className="oto">{Math.round(z1 - z0)} mm, kalan</span></div> : <Num label="İç yükseklik" value={z.h} min={80} max={2000} onChange={(v) => zone(k, (q) => { q.h = v; })} />)}
            {z.kind === 'drawers' && <Stepper label="Çekmece" value={z.drawers ?? 3} min={1} max={6} onChange={(v) => zone(k, (q) => { q.drawers = v; })} />}
            {z.kind === 'drawers' && (z.drawers ?? 3) > 1 && <Segment label="Çekmece yüksekliği" value={z.split ?? 'equal'} options={[['equal', 'Eşit'], ['topSmall', 'Üstteki alçak']] as const} onChange={(v) => zone(k, (q) => { q.split = v; })} />}
            {(z.kind === 'door' || z.kind === 'open') && s.type !== 'fridge' && <Stepper label="Raf" value={z.shelves ?? 0} min={0} max={6} onChange={(v) => zone(k, (q) => { q.shelves = v; })} />}
            {z.kind === 'door' && !s.blind && <Segment label="Kapak" value={z.doors ?? 1} options={[[1, 'Tek'], [2, 'Çift']] as const} onChange={(v) => zone(k, (q) => { q.doors = v; })} />}
            {z.kind === 'door' && !s.blind && (z.doors ?? 1) === 1 && <Segment label="Menteşe" value={z.hinge ?? 'left'} options={[['left', 'Solda'], ['right', 'Sağda']] as const} onChange={(v) => zone(k, (q) => { q.hinge = v; })} />}
            {!fixed && boxes.length > 1 && z.h !== 'auto' && <button className="sil" onClick={() => up((q) => { q.zones.splice(k, 1); })}>Bölmeyi kaldır</button>}
          </li>)}</ol></div>
          {!fixed && s.zones.length < 5 && <button className="genis" onClick={() => up((q) => { q.zones.push({ kind: 'open', h: 180, shelves: 0 }); })}>Üste bölme ekle</button>}
          {s.mount === 'base' && s.type !== 'sink' && !s.blind && <label className="onay"><input type="checkbox" checked={!!s.hob} onChange={(e) => up((q) => { q.hob = e.target.checked; })} />Tezgâhta bu dolabın üstünde ocak var</label>}</section>}
        <section className="ozet"><dl><div><dt>Parça</dt><dd>{c.instances.length}</dd></div>{c.screws.length > 0 && <div><dt>Vida</dt><dd>{c.screws.length}</dd></div>}<div><dt>Ağırlık</dt><dd>{Math.max(0.1, Math.round(weight(c) * (weight(c) < 5 ? 10 : 1)) / (weight(c) < 5 ? 10 : 1)).toString().replace('.', ',')} kg</dd></div></dl><button className="genis birincil" onClick={() => set({ inspect: i.id })}>{s.space ? 'Parçayı 3D incele' : 'Birleşimi 3D incele'}</button></section></>}
    </>
  );
}
function Head({ no, name }: { no?: string; name: string }) { const set = useStore((s) => s.set); return <header className="baslik"><h2>{no && <b className="no">{no}</b>}{name}</h2><button className="yalin kare" aria-label="Ayarları kapat" onClick={() => set({ panel: false })}><Icon n="kapat" /></button></header>; }
function OpeningPanel({ o, p }: { o: Opening; p: Project }) {
  const { edit } = useStore(), r = p.room, L = wallLength(r, o.wall), put = (f: (k: Opening) => void) => edit((q) => f(q.room.openings.find((k) => k.id === o.id)!)), door = o.kind === 'door', leaf = o.leaf ?? 'swing', turns = door && (leaf === 'swing' || leaf === 'double');
  return <><Head name={door ? DOORS[leaf][0] : 'Pencere'} />
    <section><div className="ikil"><Num label="Genişlik" value={o.w} min={300} max={L} onChange={(v) => put((k) => { k.w = v; k.x = Math.min(k.x, L - v); })} /><Num label="Yükseklik" value={o.h} min={300} max={r.h - o.sill} onChange={(v) => put((k) => { k.h = v; })} />{!door && <Num label="Yerden" value={o.sill} max={r.h - o.h} onChange={(v) => put((k) => { k.sill = v; })} />}<Num label="Duvarın solundan" value={o.x} max={L - o.w} onChange={(v) => put((k) => { k.x = v; })} /><Pick label="Duvar" value={o.wall} options={wallList(r)} onChange={(w: Wall) => put((k) => { const l = wallLength(r, w); k.wall = w; k.w = Math.min(k.w, l); k.x = Math.min(k.x, l - k.w); })} /></div></section>
    {door && <section><Pick label="Kapı türü" value={leaf} options={(Object.keys(DOORS) as Leaf[]).map((k) => [k, DOORS[k][0]] as const)} onChange={(v) => put((k) => { k.leaf = v; })} />{leaf === 'swing' && <Segment label="Menteşe, odadan bakınca" value={o.hinge ?? 'left'} options={[['left', 'Solda'], ['right', 'Sağda']] as const} onChange={(v) => put((k) => { k.hinge = v; })} />}{turns && <Segment label="Açılış" value={!!o.out} options={[[false, 'Odanın içine'], [true, 'Dışarıya']] as const} onChange={(v) => put((k) => { k.out = v; })} />}</section>}</>;
}
function WallPanel({ w, p }: { w: Wall; p: Project }) {
  const { apply } = useStore(), r = p.room, bad = 'Duvar bu ölçüye getirilemiyor. Üstündeki kapı, pencere ya da komşu duvar engelliyor.', n = p.items.filter((i) => i.wall === w).length, l = line(r, w); void l;
  return <><Head no={wallLetter(w)} name="Duvar" /><section><div className="ikil"><Num label="Boy" value={wallLength(r, w)} min={100} max={15000} step={50} onChange={(v) => apply(setWallLength(p, w, v), bad)} /><Num label="Tavan" value={r.h} min={2000} max={4500} step={50} onChange={(v) => apply({ ...p, room: { ...r, h: v } }, bad)} /></div>
    <div className="ekle"><button onClick={() => apply(moveWall(p, w, -100), bad)}>100 mm dışarı</button><button onClick={() => apply(moveWall(p, w, 100), bad)}>100 mm içeri</button></div><p className="not">Bu duvarda {n ? `${n} dolap` : 'dolap yok'}. “Böl” düğmesi duvarı ikiye ayırır; bir parçasını çekince girinti ya da çıkıntı oluşur.</p></section></>;
}
/** Seçilen nesnenin ayarları */
export function Inspector() {
  const { project: p, sel } = useStore(), q = find(p, sel), edit = useStore((s) => s.edit); if (!q) return null; if (q.kind === 'item') return <ItemPanel />; if (q.kind === 'opening') return <OpeningPanel o={q.v} p={p} />; if (q.kind === 'wall') return <WallPanel w={q.v} p={p} />;
  if (q.kind === 'corner') return <><Head name="Köşe" /><section><p>İç açı {Math.round(corner(p.room, q.v))}°</p><p className="not">Köşeyi tutup çek; öteki köşelerin hizasına yapışır. “Kes” düğmesi köşeye eğik bir duvar koyar.</p></section></>;
  if (q.kind === 'column') { const c = q.v, put = (k: 'w' | 'd') => (v: number) => edit((n) => { n.room.columns.find((x) => x.id === c.id)![k] = v; }); return <><Head name="Kolon" /><section><div className="ikil"><Num label="Genişlik" value={c.w} min={50} max={3000} onChange={put('w')} /><Num label="Derinlik" value={c.d} min={50} max={3000} onChange={put('d')} /></div></section></>; }
  const u = q.v; return <><Head name={UTILITY_NAMES[u.kind]} /><section><div className="ikil"><Num label="Duvarın solundan" value={u.x} max={wallLength(p.room, u.wall)} onChange={(v) => edit((n) => { n.room.utilities.find((x) => x.id === u.id)!.x = v; })} /><Num label="Yerden" value={u.z} max={p.room.h} onChange={(v) => edit((n) => { n.room.utilities.find((x) => x.id === u.id)!.z = v; })} /></div></section></>;
}
export const DRAWERS: Record<Drawer, [string, () => ReactNode]> = { oda: ['Oda', () => <RoomPanel />], dolap: ['Dolaplar', () => <ModulePanel />], cihaz: ['Cihaz yerleri', () => <ModulePanel device />], stil: ['Stil ve ölçü', () => <StylePanel />] };
