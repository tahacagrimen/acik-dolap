import { cev, sayi } from '@acik-dolap/dil';
import type { ReactNode } from 'react';
import { JOINT } from '@acik-dolap/engine';
import { REPO, Rich } from './kabuk.tsx';

const num = (v: number) => sayi(v);
const ADIM: { id: string; name: string; body: ReactNode }[] = [
  { id: 'olc', name: cev('Odayı ölç'), body: <>
    <p>{cev('Her duvarı yerden, tezgâh hizasından ve üst dolap hizasından ölç. En küçük değeri kullan: duvarlar nadiren tam düzdür.')}</p>
    <ul><li>{cev('Kapı ve pencerenin köşeye uzaklığını, genişliğini ve pencerenin yerden yüksekliğini yaz.')}</li><li>{cev('Su, gider, priz ve gaz çıkışlarının yerini köşeden ve yerden ölç. Arkalıktaki açıklık bu noktaya göre kesilir.')}</li><li>{cev('Zeminin en yüksek yerini su terazisiyle bul.')}</li><li>{cev('Cihazların montaj ölçüsünü kutusundaki kâğıttan ya da üreticinin sayfasından al.')}</li></ul></> },
  { id: 'tasarla', name: cev('Tasarla'), body: <>
    <p><Rich t={cev('[Yeni mutfak](projeler/#yeni) penceresinde oda ölçüsünü yaz, yerleşimi seç. Uygulama dolapları dizer. Sonra dolapları tutup yerini değiştir, ölçüsünü yaz, kapağını seç.')} /></p>
    <p>{cev('Sol alttaki uyarı sayısına tıkla: çakışan dolap, dar geçit ve açık kalan yanlar orada yazar. Kırmızı uyarı bitmeden üretim dosyası hazırlanmaz.')}</p></> },
  { id: 'levha', name: cev('Levhayı al ve kumpasla ölç'), body: <>
    <p>{cev('Gövde için 18 mm MDFLAM, desenli kapak için 18 mm ham MDF. Kaç levha gerektiği Üretim ekranında yazar.')}</p>
    <p className="onemli"><b>{cev('18 mm levha nadiren tam 18 mm’dir.')}</b>{' '}{cev('Kumpasla birkaç yerinden ölç, bulduğun değeri Stil bölümüne yaz ve dosyaları yeniden indir. Yuvanın genişliği ölçtüğün kalınlıktan {clearance} mm fazla açılır.', { clearance: num(JOINT.clearance) })}</p>
    <p>{cev('Ray, menteşe ve ayakları da kesimden önce al. Menteşenin ve rayın ölçüsü üreticiye göre değişir, Stil bölümüne kendi ürününü yaz.')}</p></> },
  { id: 'deneme', name: cev('Deneme köşesini kes'), body: <>
    <p>{cev('Pakette küçük bir köşe vardır: bir yan, bir alt ve bir arka parça. Asıl levhadan önce, aynı levhadan ve aynı takımlarla bunu kes.')}</p>
    <ol><li>{cev('Alt parça yuvaya elle girmeli ama sallanmamalı.')}</li><li>{cev('Vidayı kanala yatır ve sık. Başı kanalın içine tam gömülmeli.')}</li><li>{cev('Yan parçanın dış yüzüne bak: kabarma ya da vida ucu olmamalı.')}</li><li>{cev('Derinlikleri ölç: geniş kanal {headDepth} mm, dar kanal {bodyDepth} mm, yuva {groove} mm.', { headDepth: num(JOINT.headDepth), bodyDepth: num(JOINT.bodyDepth), groove: num(JOINT.groove) })}</li></ol>
    <p>{cev('Yuva dar ya da bolsa genişliğini ölç ve Üretim ekranındaki “Freze çapı ve deneme sonucu” bölümüne yaz. G-code düzelir. Derinlik farklıysa Z sıfırını yeniden al.')}</p></> },
  { id: 'kes', name: cev('Kes'), body: <>
    <div className="kaydir"><table><thead><tr><th>{cev('Takım')}</th><th>{cev('Ne keser')}</th></tr></thead><tbody><tr><td>{cev('Ø10 parmak freze')}</td><td>{cev('Parçaların dış hattı, yuvalar, vida başı kanalı')}</td></tr><tr><td>{cev('Ø4 parmak freze')}</td><td>{cev('Vida gövdesi kanalı, ince çizgiler')}</td></tr><tr><td>{cev('Ø3 matkap')}</td><td>{cev('Pilot delikler')}</td></tr></tbody></table></div>
    <ul><li>{cev('Z sıfırı levhanın üst yüzü, X ve Y sıfırı sol alt köşedir.')}</li><li>{cev('Programı önce levhanın üstünde, havada çalıştır.')}</li><li>{cev('Frezenin gerçek çapını yaz. DXF’teki kanal çizgileri Ø10 ve Ø4 frezenin merkezidir, onlar düzelmez.')}</li><li>{cev('Parçaların etiketini levha masadan kalkmadan yapıştır.')}</li></ul>
    <p>{cev('CNC’n yoksa Üretim ekranından atölye paketini indir ve bir CNC atölyesine gönder. Deneme köşesini onlardan da iste.')}</p></> },
  { id: 'bantla', name: cev('Bantla, boya'), body: <>
    <p>{cev('Kenar bandı listesinde hangi parçanın hangi kenarına bant geleceği yazar. Kesim ölçüsünden bant payı düşülmüştür.')}</p>
    <p>{cev('Desenli kapak bantlanmaz. Kesildikten sonra çevrilir, dış yüzü işlenir, zımparalanır, astarlanır ve iki yüzü de boyanır. Menteşe ve kulbu boya kuruyunca tak.')}</p></> },
  { id: 'kur', name: cev('Dolapları kur'), body: <>
    <p>{cev('Bir dolabın parçalarını bir araya getir; etikette dolabın ve parçanın numarası yazar. Etiketteki kodu telefonla okut, adımları 3D izle ya da basılı kılavuzu kullan.')}</p>
    <ol><li>{cev('Yan parçayı iç yüzü yukarı bakacak biçimde yere yatır.')}</li><li>{cev('Arka, alt ve üst paneli yuvalarına oturt.')}</li><li>{cev('Öbür yanı kapat, vidaları kanala yatırıp sık.')}</li><li>{cev('Dolabı ayağa kaldır; rafı, çekmeceyi ve kapağı tak.')}</li></ol>
    <p className="onemli"><b>{cev('Vida 4 × 30 mm olmalı.')}</b>{' '}{cev('Daha uzunu yan parçanın dış yüzünü patlatır. Vidaları elle ya da en düşük torkla sık.')}</p></> },
  { id: 'as', name: cev('Yerine koy ve as'), body: <>
    <p>{cev('Yerleşim planında sıra ve ölçüler yazar: önce üst dolaplar, sonra köşeden başlayarak alt dolaplar, en son tezgâh.')}</p>
    <ul><li>{cev('Üst dolabı iki kişi as. Duvarına uygun dübel ve geniş pullu Ø6 vida kullan.')}</li><li>{cev('Delmeden önce elektrik ve su hattını kontrol et.')}</li><li>{cev('Boy dolabını duvara mutlaka sabitle, yoksa devrilebilir.')}</li><li>{cev('Gaz ve elektrik bağlantısını yetkili kişiye yaptır.')}</li></ul>
    <p className="onemli"><b>{cev('Yük testi yapılmadı.')}</b>{' '}{cev('Üst dolap için hesaplanan ilk hedef 60 kg. Asmadan önce kendi levhan ve vidanla dene.')}</p></> },
];
export function Rehber() {
  return (
    <main id="icerik" className="rehber">
      <div className="bas"><h1>{cev('Ölçüden duvara, sırayla')}</h1><p>{cev('Evde ilk dolabını yapacak biri için yazıldı. Bir adımı atlamak çoğu zaman levha israfı demektir, en çok da deneme köşesini.')}</p></div>
      <div className="iki-sutun"><nav aria-label={cev('Adımlar')}><ol>{ADIM.map((a) => <li key={a.id}><a href={`#${a.id}`}>{a.name}</a></li>)}</ol></nav>
        <div className="adimlar-uzun">{ADIM.map((a, i) => <article key={a.id} id={a.id}><h2><i>{i + 1}</i>{a.name}</h2>{a.body}</article>)}
          <article id="takilinca"><h2>{cev('Takıldığında')}</h2><p><Rich t={cev('[Sık sorulan sorulara](sss/) bak. Yanıtı yoksa [bize yaz]({REPO}/issues): hangi adımda olduğunu ve varsa fotoğrafını ekle.', { REPO })} /></p></article></div></div>
    </main>
  );
}
