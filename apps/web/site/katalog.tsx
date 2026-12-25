import { DOOR_GROUPS, DOOR_NAMES, MODULES, isGlass, isPattern, limitsOf, type ModuleGroup } from '@acik-dolap/engine';
import { FLOORS, PAINTS, PANELS, SPLASHES, TEMPLATES, WORKTOPS, cabinetOf, emptyProject } from '@acik-dolap/planner';
import { DoorArt, doorText } from '../src/ui/DoorArt.tsx';
import { Elevation } from '../src/ui/Elevation.tsx';
import { A } from './kabuk.tsx';

const GROUPS: [ModuleGroup, string, string][] = [['base', 'Alt dolaplar', 'Gövde 720 mm yüksek, 560 mm derin gelir; ayak ve tezgâh ayrı.'], ['wall', 'Üst dolaplar', 'Duvara asılır, 320 mm derin gelir. Altına LED çıtası konabilir.'], ['tall', 'Boy dolapları', '2100 mm yüksek gelir. Duvara mutlaka sabitlenir.'], ['device', 'Cihaz yerleri ve dolgu', 'Gövdesi olmayan yerler: tezgâh ve sıra ona göre kurulur.']];
const base = emptyProject(), num = (v: number) => String(v).replace('.', ',');
const color = (l: { id: string; name: string; color: string }[]) => <ul className="renk-listesi">{l.map((f) => <li key={f.id}><i style={{ background: f.color }} />{f.name}</li>)}</ul>;
export function Katalog() {
  return (
    <main id="icerik" className="katalog">
      <div className="bas"><h1>Katalog</h1><p>Planlayıcıdaki bütün dolaplar, kapak modelleri ve renkler. Çizimlerin hepsi, CNC dosyasını hazırlayan hesabın kendisinden çıkar.</p><nav aria-label="Bu sayfada"><a href="#dolaplar">Dolaplar</a><a href="#kapaklar">Kapaklar</a><a href="#renkler">Renkler</a></nav></div>
      <div className="bant" id="dolaplar"><div>
        <h2>{MODULES.length} hazır modül</h2><p className="giris">Yazılı genişlikler başlangıç içindir. Eni, yüksekliği ve derinliği milimetre olarak değiştirirsin.</p>
        {GROUPS.map(([g, name, text]) => <div key={g} className="modul-kumesi"><header><h3>{name}</h3><p>{text}</p></header><ul className={g === 'tall' ? 'boylar' : ''}>{MODULES.filter((m) => m.group === g).map((m) => { const spec = m.create(), l = limitsOf(spec); return <li key={m.type}><div className="cizim"><Elevation cabinet={cabinetOf(base, spec)} scale={g === 'tall' || m.type === 'fridgeFree' ? 0.105 : 0.17} /></div><b>{m.name}</b><p>{m.hint}</p><small>{m.widths.join(', ')} mm. En az {num(l.W[0])}, en çok {num(l.W[1])}</small></li>; })}</ul></div>)}
      </div></div>
      <div className="bant" id="kapaklar"><div>
        <h2>On iki kapak modeli</h2><p className="giris">Bütün mutfağa, yalnız üst dolaplara ya da tek dolaba seçilir. Çekmece önü kapağın takımı olur. Desenli kapak ham MDF’den kesilip boyanır.</p>
        <div className="kapak-modelleri">{[...DOOR_GROUPS].sort((a, b) => a.models.length - b.models.length).map((g, i) => <div key={g.name} className={g.models.length > 2 ? 'model-kumesi' : 'model-kumesi yarim'}><h3>{g.name}</h3><ul>{g.models.map((m) => <li key={m}><svg viewBox="-8 -8 413 733" aria-hidden="true"><DoorArt model={m} tFront={18} w={397} h={717} color={['#aab79f', '#3f6472', '#e9e4d8', '#c98f6b'][i % 4]!} /></svg><b>{DOOR_NAMES[m]}</b><p>{doorText(m, 18)}</p><small>{isGlass(m) ? 'Tek yüzden işlenir, 4 mm cam takılır' : isPattern(m) ? 'Dış yüzü ikinci işlemde açılır, boyanır' : 'Tek yüzden işlenir'}</small></li>)}</ul></div>)}</div>
      </div></div>
      <div className="bant" id="renkler"><div>
        <h2>Renkler</h2><p className="giris">Ekrandaki renk fikir verir. Levhayı alırken üreticinin numunesine bak.</p>
        <div className="renk-kumeleri">{([['Kapak ve gövde', PANELS], ['Tezgâh', WORKTOPS], ['Tezgâh arası', SPLASHES], ['Zemin', FLOORS], ['Duvar', PAINTS]] as const).map(([n, l]) => <div key={n}><h3>{n}</h3>{color([...l])}</div>)}</div>
      </div></div>
      <div className="son-cagri"><div><h2>Hepsi planlayıcıda, sürüklemeye hazır</h2><A to="projeler/#yeni" className="ana-dugme">Yeni mutfak başlat</A><A to="projeler/#hazir" className="ikinci-dugme">{TEMPLATES.length} hazır mutfağa bak</A></div></div>
    </main>
  );
}
