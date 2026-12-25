import { cev, dil, klasor } from '@acik-dolap/dil';
import { JOINT, derived } from '@acik-dolap/engine';
import { TEMPLATES, produce } from '@acik-dolap/planner';
import { sheetSvg } from '@acik-dolap/exporters';
import { Denetim, ILK, TANITIM } from '../src/site/denetim.tsx';
import { A, REPO, Rich } from './kabuk.tsx';
import { SORULAR } from './sorular.ts';

/** 3D sahne, levha çizimi ve sayılar aynı mutfaktan gelir */
const facts = (() => {
  const p = TEMPLATES.find((t) => t.id === TANITIM)!.make(), r = produce(p), sheets = r.stocks.flatMap((s) => s.result.sheets.map((_, i) => ({ s, i }))), pick = sheets.reduce((a, b) => (b.s.result.sheets[b.i]!.length > a.s.result.sheets[a.i]!.length ? b : a));
  return { bodies: r.cabinets.filter((c) => !c.cabinet.spec.space).length, pieces: r.pieces.size, sheets: sheets.length, screws: r.cabinets.reduce((a, c) => a + c.cabinet.screws.length, 0), svg: sheetSvg(r, pick.s, pick.i).replace(/^<\?xml[^>]*>\s*/, '').replace(/<svg /, `<svg role="img" aria-label="${cev('Bu mutfağın bir levhası: parçalar yerleştirilmiş, işlemler çizilmiş').replace(/"/g, '&quot;')}" `), size: `${pick.s.sheet.w} × ${pick.s.sheet.h} mm` };
})();
const PAKET: [string, string, string][] = [
  [cev('Levhalar ve parçalar'), cev('Yerleştirilmiş levhalar ve tek tek parçalar. Katman adı takımı ve derinliği söyler.'), 'DXF, SVG'], [cev('CNC programı'), cev('GRBL, Mach3 ve LinuxCNC için. Frezenin gerçek çapına göre açılır.'), 'G-code'], [cev('Deneme köşesi'), cev('Asıl levhadan önce kesilen üç küçük parça.'), 'DXF, G-code'],
  [cev('Montaj kılavuzu'), cev('Parça numaralarıyla, adım adım.'), 'PDF'], [cev('Yerleşim planı'), cev('Duvar görünüşleri, tezgâh ölçüleri, kurulum sırası.'), 'PDF, SVG'], [cev('Etiketler'), cev('Her parçaya bir etiket. Kodu okut, kurulumu telefonda izle.'), 'PDF'],
  [cev('Listeler'), cev('Kesim, kenar bandı, satın alma ve artan parçalar.'), cev('Excel, CSV, PDF')], [cev('3D model'), cev('Bütün mutfak, başka programlarda açmak için.'), 'GLB'],
];
const ask = ['cncsiz', 'nerede', 'levha', 'denendi-mi'].map((id) => SORULAR.flatMap((g) => g.list).find((s) => s.id === id)!);
export function Ana() {
  return (
    <main id="icerik" className="ana">
      <div className="kapak"><div className="kapak-ic">
        <div className="soz"><h1>{cev('Mutfağını tasarla, kesim dosyasını al')}</h1><p>{cev('Odanı çiz, dolapları yerine sürükle. CNC çizimleri, kesim listesi ve montaj kılavuzu kendiliğinden hazırlanır. Ücretsiz, üyelik yok.')}</p>
          <div className="dugmeler"><A to="projeler/#yeni" className="ana-dugme">{cev('Yeni mutfak başlat')}</A><A to="projeler/" className="ikinci-dugme">{cev('Projelerim')}</A></div><p className="surdur" id="surdur" hidden>{cev('Kaldığın yerden devam et:')} <A to="planla/">{''}</A></p></div>
        <div className="vitrin" id="vitrin"><div className="sahne"><img src="/img/vitrin.webp" width="1500" height="1125" alt={cev('L biçimli mutfak: pencere önünde evye, adaçayı kapaklar, masif tezgâh')} /></div><div className="denetim" id="denetim"><Denetim v={ILK} root="./" /></div></div>
      </div></div>

      <div className="bant adim"><div>
        <h2>{cev('Oda ölçünle başlar, dolabın duvarda biter')}</h2>
        <article><div><h3>{cev('Tasarla')}</h3><p>{cev('Odayı çiz ya da hazır biçim seç. Dolap, kapı, pencere, priz ve su çıkışını tutup yerine götür. İstersen mutfağı uygulama dizsin, sen düzelt.')}</p><p>{cev('Çakışan dolabı, açılmayan kapağı ve dar geçidi yerinde söyler.')}</p></div><img loading="lazy" src={`/img/${klasor(dil)}tasarla.webp`} width="1280" height="800" alt={cev('Planlayıcı: 3D mutfak, solda sürüklenen dolaplar, seçili dolabın ölçüleri')} /></article>
        <article className="ters"><div><h3>{cev('Kes')}</h3><p>{cev('Parçalar levhaya yerleşir. Yukarıdaki mutfak {bodies} dolap, {pieces} parça ve {sheets} levha.', { bodies: facts.bodies, pieces: facts.pieces, sheets: facts.sheets })}</p><p>{cev('Bütün işlemler düz çizgi, üç takım yeter. Delikler ve kanallar hep parçanın iç yüzünde.')}</p></div><figure className="levha"><div dangerouslySetInnerHTML={{ __html: facts.svg }} /><figcaption>{cev('O mutfağın bir levhası, {size}', { size: facts.size })}</figcaption></figure></article>
        <article><div><h3>{cev('Kur')}</h3><p>{cev('Her parçanın üstünde numarası yazar. Etiketteki kodu telefonla okut, o dolabın kurulumu 3D olarak adım adım açılsın.')}</p><p>{cev('Tek vida, tek tornavida. Tutkal, kavela ve minifix yok.')}</p></div><img loading="lazy" src={`/img/${klasor(dil)}kur.webp`} width="1280" height="800" alt={cev('3D kurulum: takılan parça mavi, numarası üstünde, adımlar yanda')} /></article>
      </div></div>

      <div className="bant birlesim"><div>
        <div><h2>{cev('Bütün dolaplarda aynı birleşim')}</h2><p>{cev('Panel, yan parçadaki 3 mm yuvaya oturur ve yerini kendisi bulur. Vida, panelin iç yüzündeki düz kanala yatar; tornavidayla sıkılır.')}</p><p>{cev('Dolap kapanınca birleşimin hiçbir deliği dışarıdan görünmez.')}</p><A to="rehber/#kur" className="ok">{cev('Kurulum nasıl yapılıyor')}</A></div>
        <Kesit />
      </div></div>

      <div className="bant paket"><div>
        <h2>{cev('İndirdiğin pakette neler var')}</h2>
        <dl>{PAKET.map(([n, t, f]) => <div key={n}><dt>{n}</dt><dd>{t}</dd><dd className="bicim-adi">{f}</dd></div>)}</dl>
        <aside><h3>{cev('CNC’n yoksa')}</h3><p>{cev('Atölye paketini indirip bir CNC atölyesine gönder. İçinde çizimler, listeler ve atölyenin okuyacağı not var. Fiyatların ve oda planın pakete girmez.')}</p></aside>
      </div></div>

      <div className="bant durum-notu"><div><h2>{cev('Henüz gerçek makinede kesilmedi')}</h2><div><p>{cev('Ölçüler, parçaların birbirine girişi, tornavidanın yeri ve takım yolları yazılımla denetleniyor. Gerçek kesim ve yük testi yapılmadı.')}</p><p><Rich t={cev('Bu yüzden önce küçük deneme köşesini kes, sonra asıl levhaya geç. Kesersen sonucunu [bizimle paylaş]({REPO}/issues).', { REPO })} /></p></div></div></div>

      <div className="bant kisa-sss"><div><h2>{cev('Sık sorulanlar')}</h2><div>{ask.map((s) => <details key={s.id}><summary>{s.q}</summary>{s.a.split('\n').map((t) => <p key={t}><Rich t={t} /></p>)}</details>)}<A to="sss/" className="ok">{cev('Bütün sorular')}</A></div></div></div>

      <div className="son-cagri"><div><h2>{cev('Odanın ölçüsünü al, gerisi burada')}</h2><A to="projeler/#yeni" className="ana-dugme">{cev('Yeni mutfak başlat')}</A><A to="projeler/#hazir" className="ikinci-dugme">{cev('Hazır mutfaklara bak')}</A></div></div>
    </main>
  );
}
/** Birleşimin kesiti. Ölçüler motorun sabitlerinden gelir: birleşim değişirse çizim de değişir. Birim mm; x yan parçanın dış yüzünden, y alt panelin iç yüzünden. */
function Kesit() {
  const J = JOINT, t = 18, d = derived(t), x0 = d.xc, end = 74, low = t + J.lip, deg = (d.theta * 180) / Math.PI, head = [x0 + d.ab, d.wh] as const, side = `M0 -25H${t}V${-J.clearance}H${x0}V${t}H${t}V${low}H0Z`, panel = `M${x0} ${J.bodyDepth}H${x0 + J.headFrom}V${J.headDepth}H${x0 + J.headTo}V0H${end}V${t}H${x0}Z`;
  return (
    <svg className="kesit" viewBox="-4 -36 98 70" role="img" aria-label={cev('Kesit: alt panel yan parçadaki 3 mm yuvaya giriyor, vida panelin iç yüzündeki kanalda hafif eğik yatıyor ve yan parçaya giriyor')}>
      <defs><pattern id="tarama" width="1.7" height="1.7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V1.7" /></pattern></defs>
      <path className="yan" d={side} /><path className="tara" d={side} /><path className="pan" d={panel} /><path className="tara" d={panel} />
      <g className="vida" transform={`translate(${head[0]} ${head[1]}) rotate(${180 - deg})`}><path d={`M0 -4V4L2.6 1.7H${J.screw.L - 4}L${J.screw.L} 0L${J.screw.L - 4} -1.7H2.6Z`} />{Array.from({ length: 11 }, (_, i) => <path key={i} className="dis" d={`M${6 + i * 1.9} -2l.7 4`} />)}</g>
      <g className="olcu-cizgi"><path d={`M0 -28H${t}M0 -29.2v2.4M${t} -29.2v2.4M${end + 3} 0V${t}M${end + 1.8} 0h2.4M${end + 1.8} ${t}h2.4M${x0} ${low + 2.5}H${t}M${x0} ${low + 1.3}v2.4M${t} ${low + 1.3}v2.4`} /></g>
      <g className="yazi"><text x="0" y="-31">{cev('18 mm')}</text><text x={end + 5.5} y={t / 2 + 1.2}>{cev('18 mm')}</text><text x={t + 2} y={low + 3.7}>{cev('{groove} mm yuva', { groove: J.groove })}</text><text x={t + 5} y="-17">{cev('Yan parça')}</text><path d={`M${t + 4} -18H9`} /><text x="52" y={low + 3.7}>{cev('Alt panel')}</text><path d={`M57 ${low - .2}V14`} /><text x="38" y="-10.5">{cev('4 × 30 vida, tornavida sağdan girer')}</text><path d={`M37 -11.5L${head[0] - 3} ${head[1] - 2.8}`} /></g>
    </svg>
  );
}
