import { cabinetOf, labels, problems, type Problem } from '@acik-dolap/planner';
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Scene } from './scene/Scene.tsx';
import { view } from './scene/pick.ts';
import { toLink } from './share.ts';
import { useStore, type Tab } from './store.ts';
import { FileInput, HelpDialog, ProjectsDialog, StartDialog } from './ui/Dialogs.tsx';
import { Production, download, slug } from './ui/Production.tsx';
import { ItemPanel, ModulePanel, RoomPanel, StylePanel } from './ui/panels.tsx';

const Inspect = lazy(() => import('./scene/Inspect.tsx').then((m) => ({ default: m.Inspect })));
const TABS: [Tab, string][] = [['oda', 'Oda'], ['dolaplar', 'Dolaplar'], ['gorunum', 'Görünüm']];
function Menu() {
  const { project, set, say, begin, screen } = useStore(), file = useRef<HTMLInputElement>(null), box = useRef<HTMLDetailsElement>(null), run = (f: () => void) => () => { box.current!.open = false; f(); }, name = slug(project.name);
  useEffect(() => { const f = (e: PointerEvent) => { if (box.current?.open && !box.current.contains(e.target as Node)) box.current.open = false; }; addEventListener('pointerdown', f); return () => removeEventListener('pointerdown', f); }, []);
  return (
    <details className="menu" ref={box} onKeyDown={(e) => { if (e.key === 'Escape') box.current!.open = false; }}><summary>Proje</summary><div>
      <button onClick={run(() => set({ dialog: 'yeni' }))}>Yeni mutfak</button><button onClick={run(() => set({ dialog: 'projeler' }))}>Projelerim</button><hr />
      <button onClick={run(() => file.current!.click())}>Dosyadan aç</button><button onClick={run(() => download(`${name}.json`, JSON.stringify(project, null, 1), 'application/json'))}>Dosyaya kaydet</button><button onClick={run(() => begin({ ...structuredClone(project), name: `${project.name} kopyası`.slice(0, 80) }))}>Kopyasını aç</button><hr />
      <button onClick={run(() => { navigator.clipboard.writeText(toLink(project)).then(() => say('Bağlantı kopyalandı. Tasarım bağlantının içinde, sunucuya yazılmaz.'), () => say('Bağlantı kopyalanamadı. Tarayıcının pano iznini kontrol et.')); })}>Paylaşım bağlantısını kopyala</button>
      {screen === 'tasarim' && <button onClick={run(async () => { const b = await view.photo?.(); if (b) download(`${name}.png`, b, 'image/png'); else say('Görüntü alınamadı. Sahne yüklenince yeniden dene.'); })}>Görüntüyü indir (PNG)</button>}<hr />
      <button onClick={run(() => set({ dialog: 'yardim' }))}>Nasıl kullanılır?</button>
    </div><FileInput input={file} onDone={say} /></details>
  );
}
/** Yerleşim hataları, uyarılar ve tek tuşla tamamlanabilen öneriler */
function Status({ all, count }: { all: Problem[]; count: number }) {
  const { set, complete } = useStore(), [list, setList] = useState(false), err = all.filter((q) => q.level === 'error'), rest = all.filter((q) => q.level !== 'error' && q.from === 'layout'), hint = rest.some((q) => q.level === 'hint'), show = [...err, ...rest];
  if (!count) return <div className="durum"><span>Soldan bir dolap seç ya da <button className="bag" onClick={() => set({ dialog: 'doldur' })}>odayı otomatik doldur</button></span></div>;
  return (
    <div className="durum">{list && show.length > 0 && <ul>{show.map((q, k) => <li key={k} className={q.level}><button onClick={() => set({ selected: q.item })}>{q.text}</button></li>)}{hint && !err.length && <li><button className="birincil" onClick={complete}>Boşlukları ve yanları tamamla</button></li>}</ul>}
      {show.length ? <button className={err.length ? 'hata' : ''} aria-expanded={list} onClick={() => setList(!list)}>{err.length ? `${err.length} sorun var` : `${rest.length} öneri`}</button> : <span>{count} dolap, sorun yok</span>}</div>
  );
}
export function App() {
  const s = useStore(), { project: p, tab, plan, open, set, past, future, dialog } = s, all = useMemo(() => problems(p), [p]), item = p.items.find((i) => i.id === s.inspect), sel = p.items.find((i) => i.id === s.selected);
  useEffect(() => { const t = useStore.getState().toast; if (t) useStore.getState().say(t); }, []);
  useEffect(() => { document.title = `${p.name || 'Mutfağım'} - Açık Dolap`; }, [p.name]);
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement, st = useStore.getState(); if (t.closest('input,select,textarea,dialog')) return; const m = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
      if (m && k === 'z') { e.preventDefault(); if (e.shiftKey) st.redo(); else st.undo(); return; } if (m && k === 'y') { e.preventDefault(); st.redo(); return; }
      if (st.screen !== 'tasarim' || !st.selected) return; const i = st.project.items.find((q) => q.id === st.selected); if (!i) return; const step = e.shiftKey ? 100 : 10;
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); st.remove(i.id); } else if (e.key === 'Escape') st.set({ selected: undefined }); else if (m && k === 'd') { e.preventDefault(); st.duplicate(i.id); } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); st.moveItem(i.id, i.x + (e.key === 'ArrowLeft' ? -step : step)); } else if (i.off !== undefined && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); st.moveItem(i.id, i.x, i.off + (e.key === 'ArrowUp' ? -step : step)); }
    };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  }, []);
  return (
    <div className={`uyg ekran-${s.screen}`}>
      <header className="bas"><span className="logo"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M8 5v21h18" fill="none" stroke="currentColor" strokeWidth="5" /><path d="M14 20 23 9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>Açık Dolap</span>
        <input className="proje" aria-label="Proje adı" value={p.name} maxLength={80} onChange={(e) => s.patch({ name: e.target.value })} /><Menu />
        <div className="geri"><button aria-label="Geri al" title="Geri al" disabled={!past.length} onClick={s.undo}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5 4 10l5 5M4 10h10a6 6 0 0 1 0 12h-3" /></svg></button><button aria-label="Yinele" title="Yinele" disabled={!future.length} onClick={s.redo}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5 5 5-5 5M20 10H10a6 6 0 0 0 0 12h3" /></svg></button></div>
        {s.unsaved && <span className="kayitsiz" role="alert">Tarayıcı kaydetmiyor. Çıkmadan dosyaya kaydet.</span>}
        {s.screen === 'tasarim' && <button className="birincil" aria-label="Üretim dosyaları" onClick={() => set({ screen: 'uretim' })}>Üretim<span> dosyaları</span></button>}</header>
      {s.screen === 'uretim' ? <Production /> : <main className={`tasarim ${sel ? 'secili' : ''}`}>
        <div className="sol"><nav className="sekme">{TABS.map(([k, n]) => <button key={k} aria-pressed={tab === k} onClick={() => set({ tab: k })}>{n}</button>)}</nav><div className="kay">{tab === 'oda' ? <RoomPanel /> : tab === 'dolaplar' ? <ModulePanel /> : <StylePanel />}</div></div>
        <div className="orta"><Scene />
          <div className="gorunum"><button aria-pressed={!plan} onClick={() => set({ plan: false })}>3D</button><button aria-pressed={plan} onClick={() => set({ plan: true })}>Üstten</button><button aria-pressed={open} onClick={() => set({ open: !open })}>İçini göster</button></div>
          <Status all={all} count={p.items.filter((i) => !i.spec.space).length || p.items.length} />
        </div>
        <ItemPanel /></main>}
      {item && <Suspense><Inspect cabinet={cabinetOf(p, item.spec)} style={p.style} title={labels(p).get(item.id)!} onClose={() => set({ inspect: undefined })} /></Suspense>}
      {dialog === 'yeni' ? <StartDialog key="yeni" fill={false} /> : dialog === 'doldur' ? <StartDialog key="doldur" fill /> : dialog === 'projeler' ? <ProjectsDialog /> : dialog === 'yardim' ? <HelpDialog /> : null}
      <div className="bildirim" role="status">{s.toast && <p>{s.toast}</p>}</div>
    </div>
  );
}
