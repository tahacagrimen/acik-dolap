import { cabinetOf, labels, parseProject, problems } from '@acik-dolap/planner';
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Scene } from './scene/Scene.tsx';
import { toLink } from './share.ts';
import { newProject, restoreBackup, useStore, type Tab } from './store.ts';
import { Production, download } from './ui/Production.tsx';
import { ItemPanel, ModulePanel, RoomPanel, StylePanel } from './ui/panels.tsx';

const Inspect = lazy(() => import('./scene/Inspect.tsx').then((m) => ({ default: m.Inspect })));
const TABS: [Tab, string][] = [['oda', 'Oda'], ['dolaplar', 'Dolaplar'], ['gorunum', 'Görünüm']];
function Menu() {
  const { project, commit, say } = useStore(), file = useRef<HTMLInputElement>(null), box = useRef<HTMLDetailsElement>(null), back = restoreBackup(), run = (f: () => void) => () => { box.current!.open = false; f(); };
  useEffect(() => { const f = (e: PointerEvent) => { if (box.current?.open && !box.current.contains(e.target as Node)) box.current.open = false; }; addEventListener('pointerdown', f); return () => removeEventListener('pointerdown', f); }, []);
  return (
    <details className="menu" ref={box}><summary>Proje</summary><div>
      <button onClick={run(() => newProject(false))}>Boş oda</button><button onClick={run(() => newProject(true))}>Örnek mutfak</button><hr />
      <button onClick={run(() => file.current!.click())}>Dosyadan aç</button><button onClick={run(() => download(`${project.name || 'mutfak'}.json`, JSON.stringify(project, null, 1), 'application/json'))}>Dosyaya kaydet</button>
      <button onClick={run(() => { navigator.clipboard.writeText(toLink(project)).then(() => say('Bağlantı kopyalandı. Tasarım bağlantının içinde, sunucuya yazılmaz.'), () => say('Bağlantı kopyalanamadı. Tarayıcının pano iznini kontrol et.')); })}>Paylaşım bağlantısını kopyala</button>
      {back && <button onClick={run(() => commit(back))}>Önceki tasarımıma dön</button>}
    </div><input ref={file} type="file" accept="application/json,.json" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { commit(parseProject(JSON.parse(await f.text()))); say(`${f.name} açıldı.`); } catch (x) { say(x instanceof SyntaxError ? 'Bu dosya bir proje dosyası değil.' : (x as Error).message); } }} /></details>
  );
}
export function App() {
  const s = useStore(), { project: p, tab, plan, open, set, past, future } = s, [list, setList] = useState(false), all = useMemo(() => problems(p), [p]), err = all.filter((q) => q.level === 'error'), item = p.items.find((i) => i.id === s.inspect), sel = p.items.find((i) => i.id === s.selected);
  useEffect(() => { const t = useStore.getState().toast; if (t) useStore.getState().say(t); }, []);
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement, st = useStore.getState(); if (t.closest('input,select,textarea,dialog')) return; const m = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
      if (m && k === 'z') { e.preventDefault(); if (e.shiftKey) st.redo(); else st.undo(); return; } if (m && k === 'y') { e.preventDefault(); st.redo(); return; }
      if (st.screen !== 'tasarim' || !st.selected) return; const i = st.project.items.find((q) => q.id === st.selected); if (!i) return;
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); st.remove(i.id); } else if (e.key === 'Escape') st.set({ selected: undefined }); else if (m && k === 'd') { e.preventDefault(); st.duplicate(i.id); } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); st.moveItem(i.id, i.x + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 100 : 10)); }
    };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  }, []);
  return (
    <div className={`uyg ekran-${s.screen}`}>
      <header className="bas"><span className="logo"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M8 5v21h18" fill="none" stroke="currentColor" strokeWidth="5" /><path d="M14 20 23 9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>Açık Dolap</span>
        <input className="proje" aria-label="Proje adı" value={p.name} maxLength={80} onChange={(e) => s.rename(e.target.value)} /><Menu />
        <div className="geri"><button aria-label="Geri al" title="Geri al" disabled={!past.length} onClick={s.undo}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5 4 10l5 5M4 10h10a6 6 0 0 1 0 12h-3" /></svg></button><button aria-label="Yinele" title="Yinele" disabled={!future.length} onClick={s.redo}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5 5 5-5 5M20 10H10a6 6 0 0 0 0 12h3" /></svg></button></div>
        {s.screen === 'tasarim' && <button className="birincil" aria-label="Üretim dosyaları" onClick={() => set({ screen: 'uretim' })}>Üretim<span> dosyaları</span></button>}</header>
      {s.screen === 'uretim' ? <Production /> : <main className={`tasarim ${sel ? 'secili' : ''}`}>
        <div className="sol"><nav className="sekme">{TABS.map(([k, n]) => <button key={k} aria-pressed={tab === k} onClick={() => set({ tab: k })}>{n}</button>)}</nav><div className="kay">{tab === 'oda' ? <RoomPanel /> : tab === 'dolaplar' ? <ModulePanel /> : <StylePanel />}</div></div>
        <div className="orta"><Scene />
          <div className="gorunum"><button aria-pressed={!plan} onClick={() => set({ plan: false })}>3D</button><button aria-pressed={plan} onClick={() => set({ plan: true })}>Üstten</button><button aria-pressed={open} onClick={() => set({ open: !open })}>İçini göster</button></div>
          <div className="durum">{list && err.length > 0 && <ul>{err.map((q, k) => <li key={k}><button onClick={() => set({ selected: q.item })}>{q.text}</button></li>)}</ul>}{err.length ? <button className="hata" aria-expanded={list} onClick={() => setList(!list)}>{err.length} sorun var</button> : <span>{p.items.length ? `${p.items.length} dolap, sorun yok` : 'Soldan bir dolap seçerek başla'}</span>}</div>
        </div>
        <ItemPanel /></main>}
      {item && <Suspense><Inspect cabinet={cabinetOf(p, item.spec)} style={p.style} title={labels(p).get(item.id)!} onClose={() => set({ inspect: undefined })} /></Suspense>}
      <div className="bildirim" role="status">{s.toast && <p>{s.toast}</p>}</div>
    </div>
  );
}
