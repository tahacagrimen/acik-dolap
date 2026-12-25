// Metin sayfalarının küçük betiği: 3D, React ve proje kodu yüklemez.
/** #kimlik ile gelinen soru açık gelsin */
function openAt() { const e = location.hash.length > 1 && document.getElementById(location.hash.slice(1)); if (e instanceof HTMLDetailsElement) { e.open = true; e.scrollIntoView({ behavior: 'instant' }); } }
openAt(); addEventListener('hashchange', openAt);
// telefondaki menü dışına dokununca kapanır
const menu = document.querySelector<HTMLDetailsElement>('.telefon'); addEventListener('click', (e) => { if (menu?.open && !menu.contains(e.target as Node)) menu.open = false; }); addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu) menu.open = false; });
/** Bu tarayıcıda proje varsa tanıtım sayfası son projeye götürür */
const go = document.getElementById('surdur'); if (go) try {
  const list = (JSON.parse(localStorage.getItem('acik-dolap:projeler') ?? '[]') as { id: string; name: string; at: number; del?: number }[]).filter((e) => !e.del).sort((a, b) => b.at - a.at), last = list.find((e) => e.id === localStorage.getItem('acik-dolap:acik')) ?? list[0];
  if (last) { const a = document.createElement('a'); a.href = `./planla/#proje=${last.id}`; a.textContent = last.name; go.append('Kaldığın yerden devam et: ', a); go.hidden = false; }
} catch { /* depo okunamıyorsa bağlantı görünmez */ }
