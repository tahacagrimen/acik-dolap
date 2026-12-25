import { adres, cev } from '@acik-dolap/dil';
import { guideLink } from '@acik-dolap/exporters/kurulum';
import { cabinetIn, find, frontOf, isFree, labels, problems, wallLetter, walls, wallName, type Problem } from '@acik-dolap/planner';
import { moduleDef } from '@acik-dolap/engine';
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { cancelDrag } from './drag.ts';
import { download, slug } from './files.ts';
import { DrawBar, Plan } from './plan/Plan.tsx';
import { site, toLink } from './share.ts';
import { useStore, type Drawer } from './store.ts';
import { FileInput, HelpDialog } from './ui/Dialogs.tsx';
import { Overlay } from './ui/Overlay.tsx';
import { Production } from './ui/Production.tsx';
import { StartDialog } from './ui/Start.tsx';
import { Diller } from './ui/Diller.tsx';
import { Icon, Mark, Tool } from './ui/icons.tsx';
import { DRAWERS, Inspector } from './ui/panels.tsx';
import { view } from './view.ts';

const Inspect = lazy(() => import('./scene/Inspect.tsx').then((m) => ({ default: m.Inspect }))), Scene = lazy(() => import('./scene/Scene.tsx').then((m) => ({ default: m.Scene })));
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const share = () => { const { project, say } = useStore.getState(); navigator.clipboard.writeText(toLink(project)).then(() => say(cev('Bağlantı kopyalandı. Tasarım bağlantının içinde, sunucuya yazılmaz.')), () => say(cev('Bağlantı kopyalanamadı. Tarayıcının pano iznini kontrol et.'))); };
function Menu() {
  const { project, set, say, begin, screen } = useStore(), file = useRef<HTMLInputElement>(null), box = useRef<HTMLDetailsElement>(null), run = (f: () => void) => () => { box.current!.open = false; f(); }, name = slug(project.name);
  useEffect(() => { const f = (e: PointerEvent) => { if (box.current?.open && !box.current.contains(e.target as Node)) box.current.open = false; }; addEventListener('pointerdown', f, true); return () => removeEventListener('pointerdown', f, true); }, []);
  return (
    <details className="menu" ref={box} onKeyDown={(e) => { if (e.key === 'Escape') box.current!.open = false; }}><summary aria-label={cev('Proje menüsü')} title={cev('Proje menüsü')}><Icon n="asagi" /></summary><div>
      <a href={`../${adres('projeler')}`}>{cev('Projelerim')}</a><button onClick={run(() => set({ dialog: 'yeni' }))}>{cev('Yeni mutfak')}</button><hr />
      <button onClick={run(() => file.current!.click())}>{cev('Dosyadan aç')}</button><button onClick={run(() => download(`${name}.json`, JSON.stringify(project, null, 1), 'application/json'))}>{cev('Dosyaya kaydet')}</button><button onClick={run(() => begin({ ...structuredClone(project), name: cev('{name} kopyası', { name: project.name }).slice(0, 80) }))}>{cev('Kopyasını aç')}</button><hr />
      <button onClick={run(share)}>{cev('Paylaşım bağlantısını kopyala')}</button>
      {screen === 'tasarim' && <button onClick={run(async () => { set({ mode: 'uc', sel: undefined }); for (let k = 0; k < 40 && !view.photo; k++) await wait(100); await wait(350); const b = await view.photo?.(); if (b) download(`${name}.png`, b, 'image/png'); else say(cev('Görüntü alınamadı. Sahne yüklenince yeniden dene.')); })}>{cev('3D görüntüyü indir (PNG)')}</button>}<hr />
      <button onClick={run(() => set({ dialog: 'yardim' }))}>{cev('Nasıl kullanılır?')}</button><a href={`../${adres('sss')}`}>{cev('Sık sorulan sorular')}</a><hr />
      <Diller page="planla" />
    </div><FileInput input={file} /></details>
  );
}
/** Yerleşim hataları, uyarılar ve tek tuşla tamamlanabilen öneriler */
function Status({ all, count }: { all: Problem[]; count: number }) {
  const { set, complete } = useStore(), [list, setList] = useState(false), err = all.filter((q) => q.level === 'error'), rest = all.filter((q) => q.level !== 'error' && q.from === 'layout'), hint = rest.some((q) => q.level === 'hint'), show = [...err, ...rest];
  return (
    <div className="durum" data-panel>{list && show.length > 0 && <ul>{show.map((q, k) => <li key={k} className={q.level}><button onClick={() => { set({ sel: q.item }); setList(false); }}>{q.text}</button></li>)}{hint && !err.length && <li><button className="birincil" onClick={() => { complete(); setList(false); }}>{cev('Boşlukları ve yanları tamamla')}</button></li>}</ul>}
      {!count ? <span className="hap">{cev('Oda boş')}</span> : show.length ? <button className={`hap ${err.length ? 'hata' : ''}`} aria-expanded={list} onClick={() => setList(!list)}><i />{err.length ? cev('{n} sorun', { n: err.length }) : cev('{n} öneri', { n: rest.length })}</button> : <span className="hap iyi"><i /><span className="uzun">{cev('{count} dolap, sorun yok', { count })}</span><span className="kisa">{cev('{n} dolap', { n: count })}</span></span>}</div>
  );
}
function Look() {
  const { mode, open, uppers, evening, set, project } = useStore(), uc = mode === 'uc';
  return (
    <div className="bakis" data-panel>
      {uc && <div className="yuzler" role="group" aria-label={cev('Duvara karşıdan bak')}>{walls(project.room).slice(0, 12).map((w) => <button key={w} title={cev('{w}: karşıdan bak', { w: wallName(w) })} aria-label={cev('{w}: karşıdan bak', { w: wallName(w) })} onClick={() => view.now?.look?.(w)}>{wallLetter(w)}</button>)}</div>}
      <div className="grup">{uc && <Tool n="ic" label={cev('Dolapların içini göster')} on={open} onClick={() => set({ open: !open })} />}<Tool n="ust" label={cev('Üst dolapları göster')} on={uppers} onClick={() => set({ uppers: !uppers })} />{uc && <Tool n={evening ? 'ay' : 'gunes'} label={cev('Akşam ışığı')} on={evening} onClick={() => set({ evening: !evening })} />}</div>
      <div className="grup"><Tool n="eksi" label={cev('Uzaklaş')} onClick={() => view.now?.zoom(1 / 1.35)} /><Tool n="sigdir" label={cev('Odayı ekrana sığdır')} onClick={() => view.now?.fit()} /><Tool n="arti" label={cev('Yakınlaş')} onClick={() => view.now?.zoom(1.35)} /></div>
    </div>
  );
}
const RAIL: [Drawer, string][] = [['oda', cev('Oda')], ['dolap', cev('Dolap')], ['cihaz', cev('Cihaz')], ['stil', cev('Stil')]];
function Design() {
  const s = useStore(), { project: p, set, mode, drawer, sel, panel, draw, live } = s, all = useMemo(() => problems(p), [p]), q = find(p, sel), [seen, setSeen] = useState(mode === 'uc'), D = drawer && DRAWERS[drawer]; useEffect(() => { if (mode === 'uc') setSeen(true); }, [mode]);
  return (
    <main className={`tasarim ${live ? 'suruyor' : ''}`}>
      {mode === 'plan' && <Plan />}{(seen || mode === 'uc') && <Suspense fallback={<p className="bekle orta2">{cev('3D sahne yükleniyor…')}</p>}><Scene shown={mode === 'uc'} /></Suspense>}<Overlay />
      {!draw && <><nav className="ray" data-panel data-kenar="l" aria-label={cev('Bölümler')}>{RAIL.map(([k, n]) => <button key={k} aria-pressed={drawer === k} onClick={() => set({ drawer: drawer === k ? undefined : k })}><Icon n={k} /><span>{n}</span></button>)}</nav>
        {D && <aside className="cekmece" data-panel data-kenar="l" aria-label={D[0]}><header className="baslik"><h2>{D[0]}</h2><button className="yalin kare" aria-label={cev('Bölümü kapat')} onClick={() => set({ drawer: undefined })}><Icon n="kapat" /></button></header><div className="kay" key={drawer}>{D[1]()}</div></aside>}
        {q && panel && <aside className="ayarlar" data-panel data-kenar="r" aria-label={cev('Ayarlar')}><Inspector /></aside>}
        <Status all={all} count={p.items.filter((i) => !i.spec.space).length || p.items.length} /><Look /></>}
      <DrawBar />
    </main>
  );
}
export function App() {
  const s = useStore(), { project: p, set, past, future, dialog, mode } = s, item = p.items.find((i) => i.id === s.inspect), design = s.screen === 'tasarim', shut = () => set({ dialog: undefined });
  useEffect(() => { const t = useStore.getState().toast; if (t) useStore.getState().say(t); }, []);
  useEffect(() => { document.title = `${p.name || cev('Mutfağım')} - Açık Dolap`; }, [p.name]);
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement, st = useStore.getState(); if (e.key === 'Escape' && cancelDrag()) { e.preventDefault(); return; } if (t.closest('input,select,textarea,dialog')) return; const m = e.metaKey || e.ctrlKey, k = e.key.toLowerCase(); if (st.live || st.draw) return;
      if (m && k === 'z') { e.preventDefault(); if (e.shiftKey) st.redo(); else st.undo(); return; } if (m && k === 'y') { e.preventDefault(); st.redo(); return; } if (st.screen !== 'tasarim') return;
      if (!m && k === 'p') return st.set({ mode: 'plan' }); if (!m && k === '3') return st.set({ mode: 'uc' }); if (m && k === 'a') { e.preventDefault(); return st.choose(st.project.items.map((i) => i.id)); } if (e.key === 'Escape' && st.multi) return st.set({ multi: false }); const q = find(st.project, st.sel); if (!q) return;
      if (e.key === 'Escape') return st.set({ sel: undefined }); if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); return st.remove(); } if (m && k === 'd') { e.preventDefault(); return st.duplicate(); } if (!m && k === 'r') return st.spin();
      const step = e.shiftKey ? 100 : 10, dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0, dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0; if (!dx && !dy) return; e.preventDefault(); if (st.also.length) return st.nudge(dx, dy);
      if (q.kind === 'item') { const i = q.v; if (isFree(i.wall)) st.moveItem(i.id, i.x + dx, i.off! + dy); else if (dx) st.moveItem(i.id, i.x + dx); else if (i.spec.mount === 'wall') st.edit((n) => { n.items.find((v) => v.id === i.id)!.z = Math.max(0, Math.min(n.room.h - i.spec.H, i.z - dy)); }); }
    };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  }, []);
  const undo = <><Tool n="geri" label={cev('Geri al (Ctrl Z)')} disabled={!past.length} onClick={s.undo} /><Tool n="yinele" label={cev('Yinele (Ctrl Y)')} disabled={!future.length} onClick={s.redo} /></>;
  return (
    <div className={`uyg ekran-${s.screen}`}>
      <header className="ustcubuk">
        <div className="hapgrup" data-panel data-kenar="t"><a className="logo" href={`../${adres('projeler')}`} title={cev('Projelerime dön')} aria-label={cev('Açık Dolap: projelerime dön')}><Mark /><b>Açık Dolap</b></a><input className="proje" aria-label={cev('Proje adı')} value={p.name} maxLength={80} onChange={(e) => s.patch({ name: e.target.value })} /><Menu /></div>
        {design && <div className="hapgrup gecis" data-panel data-kenar="t" role="group" aria-label={cev('Görünüm')}><button aria-pressed={mode === 'plan'} onClick={() => set({ mode: 'plan' })}>{cev('Plan')}</button><button aria-pressed={mode === 'uc'} disabled={!!s.draw} onClick={() => set({ mode: 'uc' })}>3D</button></div>}
        <div className="hapgrup sagda" data-panel data-kenar="t">{s.unsaved && <span className="kayitsiz" role="alert">{cev('Tarayıcı kaydetmiyor. Dosyaya kaydet.')}</span>}{undo}<Tool n="paylas" label={cev('Paylaşım bağlantısını kopyala')} onClick={share} />{design && <button className="birincil" onClick={() => set({ screen: 'uretim' })}>{cev('Üretim')}</button>}</div>
      </header>
      {design ? <Design /> : <Production />}
      {item && <Suspense><Inspect key={item.id} d={{ cabinet: cabinetIn(p, item), label: labels(p).get(item.id)!, carcass: p.style.carcass, front: frontOf(p.style, item) }} title={`${labels(p).get(item.id)!}: ${moduleDef(item.spec.type).name}`} link={guideLink(site(), labels(p).get(item.id)!, '', { cabinet: cabinetIn(p, item), front: frontOf(p.style, item) }, p.style)} say={s.say} onClose={() => set({ inspect: undefined })} /></Suspense>}
      {dialog === 'yeni' ? <StartDialog key="yeni" onClose={shut} onStart={(q, draw) => { s.begin(q); if (draw) set({ mode: 'plan', draw: [], drawer: undefined }); }} /> : dialog === 'doldur' ? <StartDialog key="doldur" fill={p} onClose={shut} onStart={(q) => { set({ sel: undefined, dialog: undefined }); s.commit(q); s.say(cev('Oda yeniden dolduruldu. Geri al düğmesiyle eski hâline dönebilirsin.')); }} /> : dialog === 'yardim' ? <HelpDialog /> : null}
      <div className="bildirim" role="status">{s.toast && <p>{s.toast}</p>}</div>
    </div>
  );
}
