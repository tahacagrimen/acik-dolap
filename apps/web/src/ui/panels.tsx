import { HANDLE_NAMES, LIMITS, MODULES, layoutZones, moduleDef, weight, type CabinetSpec, type Handle, type ModuleType, type Zone, type ZoneKind } from '@acik-dolap/engine';
import { PANELS, UTILITY_NAMES, WALL_NAMES, WORKTOPS, cabinetOf, labels, newItem, problems, uid, wallLength, type Finish, type UtilityKind, type Wall } from '@acik-dolap/planner';
import { useEffect, useRef } from 'react';
import { pick } from '../scene/pick.ts';
import { useStore } from '../store.ts';
import { Elevation } from './Elevation.tsx';
import { Num, Pick, Segment, Stepper } from './fields.tsx';

const WALLS = ([0, 1, 2, 3] as Wall[]).map((w) => [w, WALL_NAMES[w]] as const);
export function RoomPanel() {
  const { project: p, edit } = useStore(), r = p.room;
  const addOpening = (kind: 'door' | 'window') => edit((q) => q.room.openings.push(kind === 'door' ? { id: uid('k'), kind, wall: 3, x: 300, w: 900, h: 2100, sill: 0 } : { id: uid('p'), kind, wall: 0, x: Math.max(0, r.w / 2 - 600), w: 1200, h: 1100, sill: 1000 }));
  const addUtility = (kind: UtilityKind) => edit((q) => q.room.utilities.push({ id: uid('t'), kind, wall: 0, x: Math.round(r.w / 2), z: kind === 'power' ? 1100 : 500 }));
  return (
    <>
      <section><h2>Oda ölçüleri</h2><div className="ucl"><Num label="Genişlik" value={r.w} min={1200} max={12000} step={50} onChange={(v) => edit((q) => { q.room.w = v; })} /><Num label="Derinlik" value={r.d} min={1200} max={12000} step={50} onChange={(v) => edit((q) => { q.room.d = v; })} /><Num label="Tavan" value={r.h} min={2000} max={4500} step={50} onChange={(v) => edit((q) => { q.room.h = v; })} /></div><p className="not">Sıva bittikten sonra, duvardan duvara ölç. Duvar eğriyse en dar yeri gir.</p></section>
      <section><h2>Kapı ve pencere</h2>
        {r.openings.map((o, i) => <details key={o.id} className="satir"><summary><b>{o.kind === 'door' ? 'Kapı' : 'Pencere'}</b><span>{WALL_NAMES[o.wall]}, {o.w} mm</span></summary><div className="ikil"><Pick label="Duvar" value={o.wall} options={WALLS} onChange={(v) => edit((q) => { q.room.openings[i]!.wall = v; })} /><Num label="Soldan" value={o.x} max={wallLength(r, o.wall) - o.w} onChange={(v) => edit((q) => { q.room.openings[i]!.x = v; })} /><Num label="Genişlik" value={o.w} min={300} max={wallLength(r, o.wall)} onChange={(v) => edit((q) => { q.room.openings[i]!.w = v; })} /><Num label="Yükseklik" value={o.h} min={300} max={r.h} onChange={(v) => edit((q) => { q.room.openings[i]!.h = v; })} />{o.kind === 'window' && <Num label="Yerden" value={o.sill} max={2200} onChange={(v) => edit((q) => { q.room.openings[i]!.sill = v; })} />}</div><button className="sil" onClick={() => edit((q) => { q.room.openings.splice(i, 1); })}>Sil</button></details>)}
        <div className="ekle"><button onClick={() => addOpening('door')}>Kapı ekle</button><button onClick={() => addOpening('window')}>Pencere ekle</button></div></section>
      <section><h2>Kolon</h2>
        {r.columns.map((c, i) => <details key={c.id} className="satir"><summary><b>Kolon</b><span>{c.w} × {c.d} mm</span></summary><div className="ikil"><Num label="Soldan" value={c.x} max={r.w - c.w} onChange={(v) => edit((q) => { q.room.columns[i]!.x = v; })} /><Num label="Önden" value={c.y} max={r.d - c.d} onChange={(v) => edit((q) => { q.room.columns[i]!.y = v; })} /><Num label="Genişlik" value={c.w} min={50} max={2000} onChange={(v) => edit((q) => { q.room.columns[i]!.w = v; })} /><Num label="Derinlik" value={c.d} min={50} max={2000} onChange={(v) => edit((q) => { q.room.columns[i]!.d = v; })} /></div><button className="sil" onClick={() => edit((q) => { q.room.columns.splice(i, 1); })}>Sil</button></details>)}
        <div className="ekle"><button onClick={() => edit((q) => { q.room.columns.push({ id: uid('c'), x: r.w - 300, y: r.d - 300, w: 300, d: 300 }); })}>Kolon ekle</button></div></section>
      <section><h2>Tesisat</h2>
        {r.utilities.map((u, i) => <details key={u.id} className="satir"><summary><b><i className={`nokta ${u.kind}`} />{UTILITY_NAMES[u.kind]}</b><span>{WALL_NAMES[u.wall]}</span></summary><div className="ikil"><Pick label="Duvar" value={u.wall} options={WALLS} onChange={(v) => edit((q) => { q.room.utilities[i]!.wall = v; })} /><Num label="Soldan" value={u.x} max={wallLength(r, u.wall)} onChange={(v) => edit((q) => { q.room.utilities[i]!.x = v; })} /><Num label="Yerden" value={u.z} max={r.h} onChange={(v) => edit((q) => { q.room.utilities[i]!.z = v; })} /></div><button className="sil" onClick={() => edit((q) => { q.room.utilities.splice(i, 1); })}>Sil</button></details>)}
        <div className="ekle">{(Object.keys(UTILITY_NAMES) as UtilityKind[]).map((k) => <button key={k} onClick={() => addUtility(k)}>{UTILITY_NAMES[k]} ekle</button>)}</div></section>
    </>
  );
}

const GROUPS = [['base', 'Alt dolaplar'], ['wall', 'Üst dolap'], ['tall', 'Boy dolapları']] as const;
export function ModulePanel() {
  const { project: p, add } = useStore(), drag = useRef<{ t: ModuleType; x: number; y: number; id: string; on: boolean } | undefined>(undefined), skip = useRef(false);
  useEffect(() => {
    const move = (e: PointerEvent) => { const d = drag.current; if (!d || (!d.on && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6)) return; d.on = true; const s = useStore.getState(), h = pick(e.clientX, e.clientY, s.project.room, s.preview?.wall); s.set({ preview: h ? newItem(s.project, d.t, h.wall, h.x, d.id) : undefined }); document.body.style.cursor = h ? 'copy' : 'grabbing'; };
    const up = () => { const d = drag.current; drag.current = undefined; document.body.style.cursor = ''; if (d?.on) { skip.current = true; setTimeout(() => { skip.current = false; }, 0); useStore.getState().drop(); } };
    const cancel = () => { drag.current = undefined; document.body.style.cursor = ''; useStore.getState().set({ preview: undefined }); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', cancel); return () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', cancel); };
  }, []);
  return (
    <><p className="not ust">Dolabı odaya sürükle ya da tıkla, ilk boş yere eklensin.</p>
      {GROUPS.map(([m, n]) => <section key={m}><h2>{n}</h2><div className="moduller">{MODULES.filter((d) => d.mount === m).map((d) => { const s = d.create(); return <button key={d.type} className="modul" onDragStart={(e) => e.preventDefault()} onPointerDown={(e) => { if (e.pointerType === 'touch' || e.button !== 0) return; drag.current = { t: d.type, x: e.clientX, y: e.clientY, id: uid(), on: false }; }} onClick={() => { if (!skip.current) add(d.type); }}><span className="resim"><Elevation cabinet={cabinetOf(p, s)} scale={m === 'tall' ? 0.05 : 0.095} /></span><b>{d.name}</b><small>{d.hint}</small></button>; })}</div></section>)}</>
  );
}

function Swatches({ label, list, value, onChange }: { label: string; list: Finish[]; value: string; onChange: (id: string) => void }) {
  return <fieldset className="renkler"><legend>{label}<em>{list.find((f) => f.id === value)?.name}</em></legend><div>{list.map((f) => <button key={f.id} type="button" title={f.name} aria-label={f.name} aria-pressed={f.id === value} className={f.wood ? 'ahsap' : ''} style={{ backgroundColor: f.color }} onClick={() => onChange(f.id)} />)}</div></fieldset>;
}
export function StylePanel() {
  const { project: { style: s }, edit } = useStore();
  return (
    <><section><h2>Renkler</h2><Swatches label="Kapak" list={PANELS} value={s.front} onChange={(v) => edit((p) => { p.style.front = v; })} /><Swatches label="Gövde" list={PANELS} value={s.carcass} onChange={(v) => edit((p) => { p.style.carcass = v; })} /><Swatches label="Tezgâh" list={WORKTOPS} value={s.worktop} onChange={(v) => edit((p) => { p.style.worktop = v; })} /></section>
      <section><h2>Kulp</h2><Segment label="Kulp tipi" value={s.handle} options={[['bar', 'Çubuk'], ['knob', 'Düğme'], ['push', 'Kulpsuz']] as const} onChange={(v: Handle) => edit((p) => { p.style.handle = v; })} /><p className="not">{HANDLE_NAMES[s.handle]}. {s.handle === 'push' ? 'Kapağa delik açılmaz.' : 'Delikleri CNC açar.'}</p></section>
      <section><h2>Levha</h2><div className="ikil"><Num label="Gövde kalınlığı" value={s.t} min={17} max={18.6} step={0.1} digits={1} onChange={(v) => edit((p) => { p.style.t = v; })} /><Num label="Kapak kalınlığı" value={s.tFront} min={15} max={22} step={0.1} digits={1} onChange={(v) => edit((p) => { p.style.tFront = v; })} /></div><p className="not">Aldığın levhayı kumpasla ölç, çıkan değeri yaz. Yuvalar bu ölçüye göre açılır.</p><label className="onay"><input type="checkbox" checked={s.grain} onChange={(e) => edit((p) => { p.style.grain = e.target.checked; })} />Düz renklerde de parça yönünü koru</label><p className="not">Ahşap desenli levhada yön her zaman korunur, parçalar döndürülmez.</p></section></>
  );
}

const KINDS: Record<ZoneKind, string> = { door: 'Kapak', drawers: 'Çekmece', open: 'Açık raf', oven: 'Fırın', fridge: 'Buzdolabı', blank: 'Sabit ön' };
export function ItemPanel() {
  const { project: p, selected, updateSpec, moveItem, duplicate, remove, edit, set } = useStore(), i = p.items.find((k) => k.id === selected); if (!i) return null;
  const s = i.spec, l = LIMITS[s.mount], def = moduleDef(s.type), c = cabinetOf(p, s), lab = labels(p).get(i.id)!, up = (f: (q: CabinetSpec) => void) => updateSpec(i.id, f), boxes = layoutZones(s, p.style.t), zone = (k: number, f: (z: Zone) => void) => up((q) => f(q.zones[k]!)), list = problems(p).filter((q) => q.item === i.id), fixed = s.type === 'corner' || s.type === 'oven' || s.type === 'fridge';
  return (
    <aside className="sag" aria-label={`${lab} ayarları`}>
      <header><div><b className="no">{lab}</b><h2>{def.name}</h2></div><button className="yalin" onClick={() => set({ selected: undefined })}>Kapat</button></header>
      {list.map((q, k) => <p key={k} className={`uyari ${q.level}`}>{q.text.replace(`${lab}: `, '')}</p>)}
      <section><h3>Ölçü</h3><div className="cipler">{def.widths.map((w) => <button key={w} aria-pressed={w === s.W} onClick={() => up((q) => { const n = def.create(w); q.W = w; if (n.blind) q.blind = { side: q.blind!.side, w: n.blind.w }; if (n.backCutout) q.backCutout = n.backCutout; })}>{w}</button>)}</div>
        <div className="ucl"><Num label="Genişlik" value={s.W} min={l.W[0]} max={l.W[1]} onChange={(v) => up((q) => { const n = def.create(v); q.W = v; if (n.blind) q.blind = { side: q.blind!.side, w: n.blind.w }; if (n.backCutout && s.type === 'sink') q.backCutout = n.backCutout; })} /><Num label="Derinlik" value={s.D} min={l.D[0]} max={l.D[1]} onChange={(v) => up((q) => { q.D = v; })} /><Num label="Yükseklik" value={s.H} min={l.H[0]} max={l.H[1]} onChange={(v) => up((q) => { q.H = v; })} /></div>
        <div className="ikil"><Num label="Duvarın solundan" value={i.x} max={wallLength(p.room, i.wall) - s.W} onChange={(v) => moveItem(i.id, v)} />{s.mount === 'wall' && <Num label="Yerden" value={i.z} min={900} max={p.room.h - s.H} onChange={(v) => edit((q) => { q.items.find((k) => k.id === i.id)!.z = v; })} />}</div></section>
      <section><h3>İç düzen</h3><div className="duzen"><Elevation cabinet={c} scale={s.mount === 'tall' ? 0.085 : 0.14} />
        <ol>{[...boxes].reverse().map(({ zone: z, i: k, z0, z1 }) => <li key={k}>
          {fixed ? <b>{KINDS[z.kind]}</b> : <Pick label="Bölme" value={z.kind} options={(['door', 'drawers', 'open'] as const).map((q) => [q, KINDS[q]] as const)} onChange={(v) => zone(k, (q) => { q.kind = v; if (v === 'drawers') { q.drawers = Math.max(1, Math.min(4, Math.floor((z1 - z0) / 200))); delete q.shelves; } else { q.shelves ??= 1; q.doors ??= 1; q.hinge ??= 'left'; } })} />}
          {boxes.length > 1 && (z.h === 'auto' ? <div className="alan"><span className="ad">İç yükseklik</span><span className="oto">{Math.round(z1 - z0)} mm, kalan</span></div> : <Num label="İç yükseklik" value={z.h} min={80} max={2000} onChange={(v) => zone(k, (q) => { q.h = v; })} />)}
          {z.kind === 'drawers' && <Stepper label="Çekmece" value={z.drawers ?? 3} min={1} max={6} onChange={(v) => zone(k, (q) => { q.drawers = v; })} />}
          {(z.kind === 'door' || z.kind === 'open') && s.type !== 'fridge' && <Stepper label="Raf" value={z.shelves ?? 0} min={0} max={6} onChange={(v) => zone(k, (q) => { q.shelves = v; })} />}
          {z.kind === 'door' && !s.blind && <Segment label="Kapak" value={z.doors ?? 1} options={[[1, 'Tek'], [2, 'Çift']] as const} onChange={(v) => zone(k, (q) => { q.doors = v; })} />}
          {z.kind === 'door' && !s.blind && (z.doors ?? 1) === 1 && <Segment label="Menteşe" value={z.hinge ?? 'left'} options={[['left', 'Solda'], ['right', 'Sağda']] as const} onChange={(v) => zone(k, (q) => { q.hinge = v; })} />}
          {!fixed && boxes.length > 1 && z.h !== 'auto' && <button className="sil" onClick={() => up((q) => { q.zones.splice(k, 1); })}>Bölmeyi kaldır</button>}
        </li>)}</ol></div>
        {!fixed && s.zones.length < 5 && <button className="genis" onClick={() => up((q) => { q.zones.push({ kind: 'open', h: 180, shelves: 0 }); })}>Üste bölme ekle</button>}</section>
      <section className="ozet"><dl><div><dt>Parça</dt><dd>{c.instances.length}</dd></div><div><dt>Vida</dt><dd>{c.screws.length}</dd></div><div><dt>Ağırlık</dt><dd>{Math.round(weight(c))} kg</dd></div></dl><button className="genis birincil" onClick={() => set({ inspect: i.id })}>Birleşimi 3D incele</button><div className="ikil"><button className="genis" onClick={() => duplicate(i.id)}>Kopyala</button><button className="genis tehlike" onClick={() => remove(i.id)}>Sil</button></div></section>
    </aside>
  );
}
