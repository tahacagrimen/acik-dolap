import { dilOner } from './dil.ts';
// Metin sayfalarının küçük betiği: 3D, React ve proje kodu yüklemez.
dilOner();
/** #kimlik ile gelinen soru açık gelsin */
function openAt() { const e = location.hash.length > 1 && document.getElementById(location.hash.slice(1)); if (e instanceof HTMLDetailsElement) { e.open = true; e.scrollIntoView({ behavior: 'instant' }); } }
openAt(); addEventListener('hashchange', openAt);
// menülerin dışına dokununca kapanırlar
const menus = document.querySelectorAll<HTMLDetailsElement>('.tepe details'); addEventListener('click', (e) => { for (const m of menus) if (m.open && !m.contains(e.target as Node)) m.open = false; }); addEventListener('keydown', (e) => { if (e.key === 'Escape') for (const m of menus) m.open = false; });
/** Bu tarayıcıda proje varsa tanıtım sayfası son projeye götürür */
const go = document.getElementById('surdur'); if (go) try {
  const list = (JSON.parse(localStorage.getItem('acik-dolap:projeler') ?? '[]') as { id: string; name: string; at: number; del?: number }[]).filter((e) => !e.del).sort((a, b) => b.at - a.at), last = list.find((e) => e.id === localStorage.getItem('acik-dolap:acik')) ?? list[0];
  const a = go.querySelector('a'); if (last && a) { a.hash = `proje=${last.id}`; a.textContent = last.name; go.hidden = false; }
} catch { /* depo okunamıyorsa bağlantı görünmez */ }
