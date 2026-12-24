import { DOOR_GROUPS, DOOR_NAMES, PATTERN, SLIM, STEP, faceDepth, faceOps, glassOps, isFramed, isGlass, isPattern, pocketPath, slimFrame, type DoorModel } from '@acik-dolap/engine';
import { finish } from '@acik-dolap/planner';
import { useMemo } from 'react';

/** Bir ön yüzün çizimi. Resim elle çizilmez: CNC'nin açacağı desenin kendisidir. Işık sol üstten gelir. */
export function DoorArt({ model, w = 397, h = 597, x = 0, y = 0, tFront, color, drawer, base }: { model: DoorModel; w?: number; h?: number; x?: number; y?: number; tFront: number; color: string; drawer?: boolean; /** alt dolap kapağı: kemer gelmez */ base?: boolean }) {
  const s = useMemo(() => {
    const g = isGlass(model) && !drawer ? glassOps(w, h, model === 'grid') : undefined, face = faceOps(model, [w, h, tFront], { drawer: !!drawer, stile: drawer ? PATTERN.frame : 0, top: !base }, []), out: string[] = [];
    const P = (p: readonly (readonly [number, number])[], z = false) => `M${p.map(([a, b]) => `${a.toFixed(1)} ${(h - b).toFixed(1)}`).join('L')}${z ? 'Z' : ''}`;
    for (const o of face) if (o.kind === 'pocket') { const c = pocketPath(o, 0, 12), k = c.length > 4 ? 2 + Math.floor((c.length - 2) / 2) : 3; out.push(`<path d="${P(c, true)}" class="dip"/><path d="${P([c[0]!, c[1]!, ...c.slice(2, k + (c.length > 4 ? 1 : 0))])}" class="isik"/><path d="${P([...c.slice(c.length > 4 ? k : 2), c[0]!])}" class="golge"/>`); }
    for (const o of face) if (o.kind === 'line') { const r = o.tool / 2, a = Math.max(0, Math.min(o.a[0], o.b[0]) - r), b = Math.min(w, Math.max(o.a[0], o.b[0]) + r), c = Math.max(0, Math.min(o.a[1], o.b[1]) - r), d = Math.min(h, Math.max(o.a[1], o.b[1]) + r), up = d - c > b - a; out.push(`<path d="${P([[a, c], [b, c], [b, d], [a, d]], true)}" class="oluk"/><path d="${P(up ? [[a, c], [a, d]] : [[a, d], [b, d]])}" class="golge"/><path d="${P(up ? [[b, c], [b, d]] : [[a, c], [b, c]])}" class="isik"/>`); }
    for (const o of g?.ops ?? []) if (o.kind === 'cutout') { const [a, b] = o.at, [c, d] = [a + o.size[0], b + o.size[1]]; out.push(`<path d="${P([[a, b], [c, b], [c, d], [a, d]], true)}" class="cam"/><path d="${P([[a, b], [a, d], [c, d]])}" class="golge"/><path d="${P([[a + (c - a) * 0.22, b + (d - b) * 0.42], [a + (c - a) * 0.62, b + (d - b) * 0.82]])}" class="isik"/>`); }
    return out.join('');
  }, [model, w, h, tFront, drawer, base]);
  return <g transform={`translate(${x} ${y})`}><rect width={w} height={h} style={{ fill: color }} className="yuz" /><g dangerouslySetInnerHTML={{ __html: s }} /></g>;
}
/** Modelin ölçüleri, seçen kişinin anlayacağı dille */
export function doorText(m: DoorModel, tFront: number): string {
  const F = PATTERN.frame, long = ` ${PATTERN.mid} mm’den uzun kapağa orta kayıt girer.`;
  switch (m) {
    case 'flat': return 'Dış yüzü düzdür, tek işlemde kesilir.';
    case 'line': return `Kenardan ${F} mm içeride, 4 mm genişliğinde ince bir çizgi döner.`;
    case 'shaker': return `Çerçeve ${F} mm, göbek ${PATTERN.pocket} mm içeride.${long}`;
    case 'slim': return `Çerçeve ${slimFrame(tFront)} mm, göbek ${SLIM.depth} mm içeride.${slimFrame(tFront) === SLIM.wide ? ` Daha dar çerçeve menteşe yuvasının üstüne gelir; kapak 20,5 mm ya da daha kalınsa ${SLIM.thin} mm olur.` : ''}`;
    case 'step': return `Çerçeve ${F} mm. Göbeğe ${STEP.w} mm genişliğinde bir basamakla inilir.${long}`;
    case 'arch': return `Göbeğin üstü kemerlidir. Kemer üst dolaplarda ve boy dolabının en üst kapağında olur; öbür kapaklar düz çerçevelidir.`;
    case 'lambri': return 'Boydan boya 4 mm oluklar, en az 70 mm arayla.';
    case 'narrow': return 'Lambrinin sık olanı: oluklar yaklaşık 50 mm arayla.';
    case 'flute': return `10 mm oluk, 11 mm çıta, ${faceDepth(m)} mm derin.${tFront < 20.5 ? ' Menteşe yuvasına denk gelmesin diye iki yanda düz pay kalır; kapak 20,5 mm ya da daha kalınsa bütün yüzü kaplar.' : ''}`;
    case 'cottage': return `${F} mm çerçevenin içinde dikey tahtalar.${long}`;
    case 'glass': return `Çerçeve ${F} mm, ortası cam.`;
    case 'grid': return `Çerçeve ${F} mm. Camı ince kayıtlar böler; arkadaki cam tek parçadır.`;
  }
}
/** Kapak modeli seçimi: kümeler hâlinde, seçili renkte */
export function Models({ label, value, glass, front, tFront, onChange }: { label: string; value: DoorModel | undefined; /** camlı modeller de seçilebilir */ glass?: boolean; front: string; tFront: number; onChange: (m: DoorModel) => void }) {
  const { color } = finish(front);
  return <fieldset className="modeller">{label && <legend>{label}</legend>}{DOOR_GROUPS.filter((g) => glass || !g.models.some(isGlass)).map((g) => <div key={g.name} role="group" aria-label={g.name}><b>{g.name}</b><div>{g.models.map((m) => <button key={m} type="button" aria-pressed={m === value} onClick={() => onChange(m)}><svg viewBox="-6 -6 409 609" aria-hidden="true"><DoorArt model={m} tFront={tFront} color={color} /></svg>{DOOR_NAMES[m]}</button>)}</div></div>)}</fieldset>;
}
/** Seçilen modelin büyük resmi: üst dolap kapağı, alt dolap kapağı ve çekmeceler */
export function DoorPreview({ model, front, tFront }: { model: DoorModel; front: string; tFront: number }) {
  const { color } = finish(front), p = { model, tFront, color };
  return <figure className="kapak-resmi"><svg viewBox="-8 -8 1220 733" role="img" aria-label={`${DOOR_NAMES[model]} kapak ve çekmece önü`}><DoorArt {...p} w={397} h={717} /><DoorArt {...p} x={400} w={397} h={717} base />{[0, 240, 480].map((y) => <DoorArt key={y} {...p} x={800} y={y} w={397} h={237} drawer />)}</svg><figcaption><span>Üst dolap</span><span>Alt dolap</span><span>Çekmece</span></figcaption></figure>;
}
/** Seçilen modelin ölçüsü ve üretime etkisi */
export function ModelNote({ model, front, tFront }: { model: DoorModel; front: string; tFront: number }) {
  const f = finish(front), low = f.name.toLocaleLowerCase('tr'); if (isGlass(model)) return <p className="not">{doorText(model, tFront)} CNC pencereyi ve arkadaki cam yuvasını açar. 4 mm temperli camın ölçüsü satın alma listesine yazılır. Pencerenin kesik kenarını {low} renkte boyaman gerekir.</p>;
  if (isPattern(model) && f.wood) return <p className="uyari warn">{f.name} desenli levhaya desen işlenmez, kapaklar düz kesilir. Bu model için düz bir renk seç.</p>;
  return <p className="not">{doorText(model, tFront)}{isPattern(model) && ` Ham MDF’den kesilir, CNC dış yüzünü ikinci işlemde açar, sonra ${low} renge boyanır. Kenar bandı gerekmez.`}{isFramed(model) && tFront < 17.5 && ' Kapak levhan ince: göbekte az malzeme kalır, 18 mm levha daha iyi olur.'}</p>;
}
