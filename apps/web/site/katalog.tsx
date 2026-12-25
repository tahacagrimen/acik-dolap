import { cev, sayi } from '@acik-dolap/dil';
import { DOOR_GROUPS, DOOR_NAMES, MODULES, isGlass, isPattern, limitsOf, type ModuleGroup } from '@acik-dolap/engine';
import { FLOORS, PAINTS, PANELS, SPLASHES, TEMPLATES, WORKTOPS, cabinetOf, emptyProject } from '@acik-dolap/planner';
import { DoorArt, doorText } from '../src/ui/DoorArt.tsx';
import { Elevation } from '../src/ui/Elevation.tsx';
import { A } from './kabuk.tsx';

const GROUPS: [ModuleGroup, string, string][] = [['base', cev('Alt dolaplar'), cev('Gövde 720 mm yüksek, 560 mm derin gelir; ayak ve tezgâh ayrı.')], ['wall', cev('Üst dolaplar'), cev('Duvara asılır, 320 mm derin gelir. Altına LED çıtası konabilir.')], ['tall', cev('Boy dolapları'), cev('2100 mm yüksek gelir. Duvara mutlaka sabitlenir.')], ['device', cev('Cihaz yerleri ve dolgu'), cev('Gövdesi olmayan yerler: tezgâh ve sıra ona göre kurulur.')]];
const base = emptyProject(), num = (v: number) => sayi(v);
const color = (l: { id: string; name: string; color: string }[]) => <ul className="renk-listesi">{l.map((f) => <li key={f.id}><i style={{ background: f.color }} />{f.name}</li>)}</ul>;
export function Katalog() {
  return (
    <main id="icerik" className="katalog">
      <div className="bas"><h1>{cev('Katalog')}</h1><p>{cev('Planlayıcıdaki bütün dolaplar, kapak modelleri ve renkler. Çizimlerin hepsi, CNC dosyasını hazırlayan hesabın kendisinden çıkar.')}</p><nav aria-label={cev('Bu sayfada')}><a href="#dolaplar">{cev('Dolaplar')}</a><a href="#kapaklar">{cev('Kapaklar')}</a><a href="#renkler">{cev('Renkler')}</a></nav></div>
      <div className="bant" id="dolaplar"><div>
        <h2>{cev('{n} hazır modül', { n: MODULES.length })}</h2><p className="giris">{cev('Yazılı genişlikler başlangıç içindir. Eni, yüksekliği ve derinliği milimetre olarak değiştirirsin.')}</p>
        {GROUPS.map(([g, name, text]) => <div key={g} className="modul-kumesi"><header><h3>{name}</h3><p>{text}</p></header><ul className={g === 'tall' ? 'boylar' : ''}>{MODULES.filter((m) => m.group === g).map((m) => { const spec = m.create(), l = limitsOf(spec); return <li key={m.type}><div className="cizim"><Elevation cabinet={cabinetOf(base, spec)} scale={g === 'tall' || m.type === 'fridgeFree' ? 0.105 : 0.17} /></div><b>{m.name}</b><p>{m.hint}</p><small>{cev('{a} mm. En az {a2}, en çok {a3}', { a: m.widths.join(', '), a2: num(l.W[0]), a3: num(l.W[1]) })}</small></li>; })}</ul></div>)}
      </div></div>
      <div className="bant" id="kapaklar"><div>
        <h2>{cev('On iki kapak modeli')}</h2><p className="giris">{cev('Bütün mutfağa, yalnız üst dolaplara ya da tek dolaba seçilir. Çekmece önü kapağın takımı olur. Desenli kapak ham MDF’den kesilip boyanır.')}</p>
        <div className="kapak-modelleri">{[...DOOR_GROUPS].sort((a, b) => a.models.length - b.models.length).map((g, i) => <div key={g.name} className={g.models.length > 2 ? 'model-kumesi' : 'model-kumesi yarim'}><h3>{g.name}</h3><ul>{g.models.map((m) => <li key={m}><svg viewBox="-8 -8 413 733" aria-hidden="true"><DoorArt model={m} tFront={18} w={397} h={717} color={['#aab79f', '#3f6472', '#e9e4d8', '#c98f6b'][i % 4]!} /></svg><b>{DOOR_NAMES[m]}</b><p>{doorText(m, 18)}</p><small>{isGlass(m) ? cev('Tek yüzden işlenir, 4 mm cam takılır') : isPattern(m) ? cev('Dış yüzü ikinci işlemde açılır, boyanır') : cev('Tek yüzden işlenir')}</small></li>)}</ul></div>)}</div>
      </div></div>
      <div className="bant" id="renkler"><div>
        <h2>{cev('Renkler')}</h2><p className="giris">{cev('Ekrandaki renk fikir verir. Levhayı alırken üreticinin numunesine bak.')}</p>
        <div className="renk-kumeleri">{([[cev('Kapak ve gövde'), PANELS], [cev('Tezgâh'), WORKTOPS], [cev('Tezgâh arası'), SPLASHES], [cev('Zemin'), FLOORS], [cev('Duvar'), PAINTS]] as const).map(([n, l]) => <div key={n}><h3>{n}</h3>{color([...l])}</div>)}</div>
      </div></div>
      <div className="son-cagri"><div><h2>{cev('Hepsi planlayıcıda, sürüklemeye hazır')}</h2><A to="projeler/#yeni" className="ana-dugme">{cev('Yeni mutfak başlat')}</A><A to="projeler/#hazir" className="ikinci-dugme">{cev('{n} hazır mutfağa bak', { n: TEMPLATES.length })}</A></div></div>
    </main>
  );
}
