import '../site.ts';
import type { Pick } from './denetim.tsx';
/** 3D ağırdır: geniş ekranda sayfa oturunca, telefonda ve kısıtlı bağlantıda ancak dokununca yüklenir */
const box = document.getElementById('vitrin')!; let begun = false;
function begin(first: Partial<Pick> = {}) { if (begun) return; begun = true; box.classList.add('yukleniyor'); void import('./vitrin.tsx').then((m) => m.mount(first)).catch(() => { begun = false; }).finally(() => box.classList.remove('yukleniyor')); }
box.addEventListener('click', (e) => { const d = (e.target as Element).closest('button')?.dataset; if (!(e.target as Element).closest('a')) begin({ ...(d?.door ? { door: d.door as Pick['door'] } : {}), ...(d?.front ? { front: d.front } : {}), ...(d?.evening ? { evening: true } : {}) }); });
const light = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData; if (matchMedia('(min-width: 901px) and (pointer: fine)').matches && !light) addEventListener('load', () => setTimeout(() => begin(), 900));
