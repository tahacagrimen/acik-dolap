import { cev, kucult } from '@acik-dolap/dil';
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
  const F = PATTERN.frame, long = cev(' {mid} mm’den uzun kapağa orta kayıt girer.', { mid: PATTERN.mid });
  switch (m) {
    case 'flat': return cev('Dış yüzü düzdür, tek işlemde kesilir.');
    case 'line': return cev('Kenardan {F} mm içeride, 4 mm genişliğinde ince bir çizgi döner.', { F });
    case 'shaker': return cev('Çerçeve {F} mm, göbek {pocket} mm içeride.{long}', { F, pocket: PATTERN.pocket, long });
    case 'slim': return cev('Çerçeve {tFront} mm, göbek {depth} mm içeride.{a}', { tFront: slimFrame(tFront), depth: SLIM.depth, a: slimFrame(tFront) === SLIM.wide ? cev(' Daha dar çerçeve menteşe yuvasının üstüne gelir; kapak 20,5 mm ya da daha kalınsa {thin} mm olur.', { thin: SLIM.thin }) : '' });
    case 'step': return cev('Çerçeve {F} mm. Göbeğe {w} mm genişliğinde bir basamakla inilir.{long}', { F, w: STEP.w, long });
    case 'arch': return cev('Göbeğin üstü kemerlidir. Kemer üst dolaplarda ve boy dolabının en üst kapağında olur; öbür kapaklar düz çerçevelidir.');
    case 'lambri': return cev('Boydan boya 4 mm oluklar, en az 70 mm arayla.');
    case 'narrow': return cev('Lambrinin sık olanı: oluklar yaklaşık 50 mm arayla.');
    case 'flute': return cev('10 mm oluk, 11 mm çıta, {m} mm derin.{a}', { m: faceDepth(m), a: tFront < 20.5 ? cev(' Menteşe yuvasına denk gelmesin diye iki yanda düz pay kalır; kapak 20,5 mm ya da daha kalınsa bütün yüzü kaplar.') : '' });
    case 'cottage': return cev('{F} mm çerçevenin içinde dikey tahtalar.{long}', { F, long });
    case 'glass': return cev('Çerçeve {F} mm, ortası cam.', { F });
    case 'grid': return cev('Çerçeve {F} mm. Camı ince kayıtlar böler; arkadaki cam tek parçadır.', { F });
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
  return <figure className="kapak-resmi"><svg viewBox="-8 -8 1220 733" role="img" aria-label={cev('{a} kapak ve çekmece önü', { a: DOOR_NAMES[model] })}><DoorArt {...p} w={397} h={717} /><DoorArt {...p} x={400} w={397} h={717} base />{[0, 240, 480].map((y) => <DoorArt key={y} {...p} x={800} y={y} w={397} h={237} drawer />)}</svg><figcaption><span>{cev('Üst dolap')}</span><span>{cev('Alt dolap')}</span><span>{cev('Çekmece')}</span></figcaption></figure>;
}
/** Seçilen modelin ölçüsü ve üretime etkisi */
export function ModelNote({ model, front, tFront }: { model: DoorModel; front: string; tFront: number }) {
  const f = finish(front), low = kucult(f.name); if (isGlass(model)) return <p className="not">{cev('{model} CNC pencereyi ve arkadaki cam yuvasını açar. 4 mm temperli camın ölçüsü satın alma listesine yazılır. Pencerenin kesik kenarını {low} renkte boyaman gerekir.', { model: doorText(model, tFront), low })}</p>;
  if (isPattern(model) && f.wood) return <p className="uyari warn">{cev('{name} desenli levhaya desen işlenmez, kapaklar düz kesilir. Bu model için düz bir renk seç.', { name: f.name })}</p>;
  return <p className="not">{doorText(model, tFront)}{isPattern(model) && cev(' Ham MDF’den kesilir, CNC dış yüzünü ikinci işlemde açar, sonra {low} renge boyanır. Kenar bandı gerekmez.', { low })}{isFramed(model) && tFront < 17.5 && cev(' Kapak levhan ince: göbekte az malzeme kalır, 18 mm levha daha iyi olur.')}</p>;
}
