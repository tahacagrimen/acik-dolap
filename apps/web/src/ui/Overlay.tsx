import { turnable } from '@acik-dolap/engine';
import { bolge, cev } from '@acik-dolap/dil';
import { at, canStand, cutCorner, detach, find, fromIsland, itemBlock, itemProblems, labels, removePoint, seat, newOpening, splitWall, wallLength, wallLetter, wallName, withCover, type Project, type Ref, type Vec3 } from '@acik-dolap/planner';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { measures, type Measure } from '../measure.ts';
import { picked, useShown, useStore } from '../store.ts';
import { follow, view } from '../view.ts';
import { Icon, Tool } from './icons.tsx';

const show = (v: number, whole = false) => (whole ? Math.round(v) : Math.round(v * 10) / 10).toLocaleString(bolge, { useGrouping: false, maximumFractionDigits: 1 });
/** Ölçü kutusu. Tıklayınca yazı alanına döner, Enter ile uygulanır. */
function Chip({ m }: { m: Measure }) {
  const [t, setT] = useState<string>(), done = () => { const v = Number((t ?? '').replace(',', '.')); setT(undefined); if (t?.trim() && Number.isFinite(v) && v >= 0 && t !== show(m.v, m.kind === 'duvar') && Math.abs(v - m.v) > 0.04) m.set!(v); }, pos = { 'data-at': m.at.join(' '), ...(m.kay ? { 'data-kay': m.kay.map((v) => v.toFixed(1)).join(' ') } : {}) };
  const inp = useRef<HTMLInputElement>(null);
  // kutu yerine oturmadan görünmez; odak ancak ondan sonra verilebilir
  useLayoutEffect(() => { follow(); if (t !== undefined && document.activeElement !== inp.current) { inp.current?.focus(); inp.current?.select(); } }, [t]);
  if (t !== undefined) return <span className="olcu yaz" {...pos}><input ref={inp} inputMode="decimal" size={5} aria-label={`${m.name}, mm`} value={t} onChange={(e) => setT(e.target.value)} onBlur={done} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') done(); if (e.key === 'Escape') setT(undefined); }} />{cev('mm')}</span>;
  return m.set ? <button type="button" className={`olcu ${m.kind}`} {...pos} title={cev('{name}: değiştirmek için tıkla', { name: m.name })} aria-label={cev('{name} {v} mm, değiştir', { name: m.name, v: show(m.v, m.kind === 'duvar') })} onClick={() => setT(show(m.v, m.kind === 'duvar'))}>{show(m.v, m.kind === 'duvar')}</button> : <span className={`olcu ${m.kind}`} {...pos}>{show(m.v, m.kind === 'duvar')}</span>;
}
/** Araç çubuğunun yeri: seçimin üst kenarı */
function anchor(p: Project, q: Ref, flat: boolean): Vec3 {
  const r = p.room; if (q.kind === 'item') { const b = itemBlock(p, q.v); return [(b.box[0] + b.box[2]) / 2, flat ? b.box[3] : (b.box[1] + b.box[3]) / 2, b.z1]; }
  if (q.kind === 'opening') { const [x, y] = at(r, q.v.wall, q.v.x + q.v.w / 2, 0); return [x, y, q.v.sill + q.v.h]; } if (q.kind === 'column') return [q.v.x + q.v.w / 2, q.v.y + q.v.d, r.h * 0.7]; if (q.kind === 'utility') { const [x, y] = at(r, q.v.wall, q.v.x, 0); return [x, y, q.v.z]; }
  const [x, y] = q.kind === 'wall' ? at(r, q.v, wallLength(r, q.v) / 2, 0) : r.pts[q.v]!; return [x, y, 0];
}
/** Birlikte seçilenlerin ortası ve üstü */
function middle(p: Project, ids: readonly string[], flat: boolean): Vec3 { const b = p.items.filter((i) => ids.includes(i.id)).map((i) => itemBlock(p, i)), lo = (k: 0 | 1) => Math.min(...b.map((v) => v.box[k])), hi = (k: 2 | 3) => Math.max(...b.map((v) => v.box[k])); return [(lo(0) + hi(2)) / 2, flat ? hi(3) : (lo(1) + hi(3)) / 2, Math.max(...b.map((v) => v.z1))]; }
/** Telefonda ayarlar ve seçim çubuğu aynı yerde açılır: biri açılınca öteki kapanır */
const phone = () => innerWidth <= 760;
/** Birden çok dolap seçiliyken */
function GroupBar({ p, flat }: { p: Project; flat: boolean }) {
  const s = useStore(), all = picked(s), items = p.items.filter((i) => all.includes(i.id)), i = items.find((k) => k.id === s.sel)!, turns = items.some((k) => !k.spec.blind && k.spec.zones.some(turnable)); useLayoutEffect(follow);
  return <div className="aletler" role="toolbar" aria-label={cev('Seçili dolaplar')} data-panel data-at={middle(p, all, flat).join(' ')} data-kay={flat ? '0 -84' : '0 -44'} data-tut=""><b className="ad">{cev('{n} dolap', { n: all.length })}</b><Tool n="ayar" label={cev('Ortak ayarlar')} on={s.panel} text={cev('Ayarlar')} onClick={() => s.set({ panel: !s.panel, ...(phone() ? { multi: false } : {}) })} />
    {i.off !== undefined ? <Tool n="dondur" label={cev('Adayı 90 derece döndür (R)')} onClick={s.spin} /> : turns && <Tool n="yon" label={cev('Kapakların açılma yönünü değiştir (R)')} onClick={s.spin} />}<Tool n="kopya" label={cev('Kopyala (Ctrl D)')} onClick={s.duplicate} /><Tool n="sil" label={cev('Seçilenleri sil (Delete)')} danger onClick={s.remove} /></div>;
}
/** Çoklu seçim açıkken altta duran yönerge */
function PickBar() {
  const s = useStore(), n = picked(s).length, one = find(s.project, s.sel)?.kind === 'item'; return <div className="cizimcubugu secimcubugu" data-panel data-kenar="b"><Icon n="coklu" /><p><b>{one ? cev('{n} dolap seçili', { n }) : cev('Dolaplara tıkla')}</b><span>{cev('Tıkladığın dolap seçime girer, yeniden tıklayınca çıkar')}</span></p><div><button disabled={!one} onClick={s.row}>{cev('Sırayı seç')}</button><button onClick={() => s.choose(s.project.items.map((i) => i.id))}>{cev('Hepsini seç')}</button><button onClick={() => s.set({ multi: false })}>{cev('Bitti')}</button></div></div>;
}
function Toolbar({ p, q, flat }: { p: Project; q: Ref; flat: boolean }) {
  const s = useStore(), box = useRef<HTMLDivElement>(null), done = (n: Project | undefined, fail: string, sel?: string) => { s.apply(n, fail); if (n) s.set({ sel }); }; useLayoutEffect(follow);
  const panel = <Tool n="ayar" label={cev('Ayarlar')} on={s.panel} text={cev('Ayarlar')} onClick={() => s.set({ panel: !s.panel })} />, copy = <Tool n="kopya" label={cev('Kopyala (Ctrl D)')} onClick={s.duplicate} />, del = <Tool n="sil" label={cev('Sil (Delete)')} danger onClick={s.remove} />;
  let body;
  if (q.kind === 'item') {
    const i = q.v, sp = i.spec, single = !sp.blind && sp.zones.some(turnable); body = <>
      <b className="ad">{labels(p).get(i.id)}</b>{panel}
      {i.off !== undefined ? <><Tool n="dondur" label={cev('90 derece döndür (R)')} onClick={s.spin} /><Tool n="ice" label={cev('Duvara yasla')} onClick={() => s.replace(fromIsland(p, i), cev('Duvarlarda bu dolap için yer yok.'))} /></> : single && <Tool n="yon" label={cev('Kapağın açılma yönünü değiştir (R)')} onClick={s.spin} />}
      {i.off === undefined && canStand(i) && <Tool n="disa" label={cev('Duvardan ayır, ada yap')} onClick={() => { const d = detach(p.room, i), off = d.off! + 700, c = sp.space ? { ...d, off } : withCover(p, { ...d, off }, 'back', true)!, rest = { ...p, items: p.items.filter((k) => k.id !== i.id) }; for (const add of [0, 200, 400, 600, 900, 1200]) { const n = { ...c, off: c.off! + add }; if (!itemProblems(rest, n).length) return s.replace(n, ''); } s.say(cev('Önünde ada için yer yok. Dolabı odanın ortasına sürükleyebilirsin.')); }} />}
      {sp.mount === 'wall' && !sp.space && <Tool n="led" label={cev('Altına LED çıtası')} on={!!sp.light} onClick={() => s.light(i.id)} />}<Tool n="coklu" label={cev('Birden çok dolap seç (Shift ile tıkla)')} on={s.multi} onClick={() => s.set({ multi: !s.multi, ...(phone() ? { panel: false } : {}) })} />{copy}{del}</>;
  } else if (q.kind === 'opening') {
    const o = q.v, turns = o.kind === 'door' && o.leaf !== 'slide' && o.leaf !== 'none', set = (f: (k: typeof o) => void) => s.edit((n) => f(n.room.openings.find((k) => k.id === o.id)!));
    body = <>{panel}{turns && <><Tool n="yon" label={cev('Menteşeyi öteki yana al (R)')} onClick={s.spin} /><Tool n={o.out ? 'ice' : 'disa'} label={o.out ? cev('İçeri açılsın') : cev('Dışarı açılsın')} onClick={() => set((k) => { k.out = !k.out; })} /></>}{copy}{del}</>;
  } else if (q.kind === 'column') body = <>{panel}{copy}{del}</>; else if (q.kind === 'utility') body = <>{panel}{del}</>;
  else if (q.kind === 'wall') {
    const w = q.v, put = (f: { door: 'swing' } | { window: number }) => { const n = newOpening(f), v = seat(p.room, n, w, (wallLength(p.room, w) - n.w) / 2); if (!v) return s.say(cev('Bu duvarda yer yok.')); s.edit((k) => k.room.openings.push(v)); s.set({ sel: v.id }); };
    body = <><b className="ad">{wallLetter(w)}</b><Tool n="bol" label={cev('Duvarı ikiye böl')} text={cev('Böl')} onClick={() => done(splitWall(p, w), cev('Bölünecek yerde kapı ya da pencere var. Önce onu kenara çek.'), `w:${w}`)} /><Tool n="kapi" label={cev('Kapı ekle')} onClick={() => put({ door: 'swing' })} /><Tool n="pencere" label={cev('Pencere ekle')} onClick={() => put({ window: 1200 })} /><Tool n="goz" label={cev('{w}: karşıdan bak', { w: wallName(w) })} onClick={() => { s.set({ mode: 'uc', sel: undefined }); setTimeout(() => view.now?.look?.(w), 350); }} /></>;
  } else body = <><Tool n="pah" label={cev('Köşeyi eğik kes')} text={cev('Kes')} onClick={() => done(cutCorner(p, q.v), cev('Bu köşe kesilemiyor. Yakınında kapı, pencere ya da çok kısa duvar var.'))} /><Tool n="sil" label={cev('Köşeyi kaldır')} danger onClick={() => done(removePoint(p, q.v), cev('Bu köşe kaldırılamıyor.'))} /></>;
  return <div ref={box} className="aletler" role="toolbar" aria-label={cev('Seçili nesne')} data-panel data-at={anchor(p, q, flat).join(' ')} data-kay={flat ? '0 -84' : '0 -44'} data-tut="">{body}</div>;
}
/** Çizimin üstünde duran, ona bağlı HTML katmanı */
export function Overlay() {
  const { sel, also, multi, live, bad, mode, draw, carry } = useStore(), p = useShown(), q = find(p, sel), flat = mode === 'plan', list = draw ? [] : measures(p, sel, mode, !!live, also); useLayoutEffect(follow); useEffect(() => { const t = setTimeout(follow, 60); return () => clearTimeout(t); }, [mode]);
  return (
    <>
      <div className={`katman ${flat ? 'duz' : ''}`} ref={(e) => { view.layer = e ?? undefined; }}>{list.map((m) => <Chip key={`${sel}${m.k}`} m={m} />)}
        {bad && q && <span className="engel" data-at={anchor(p, q, flat).join(' ')} data-kay="0 -26" data-tut="">{bad}</span>}
        {q && !live && !draw && (also.length ? <GroupBar p={p} flat={flat} /> : <Toolbar p={p} q={q} flat={flat} />)}</div>
      {multi && !draw && <PickBar />}
      {carry && <div className="tasinan" style={{ transform: `translate(${carry.x + 14}px, ${carry.y + 14}px)` }}>{carry.label}</div>}
    </>
  );
}
