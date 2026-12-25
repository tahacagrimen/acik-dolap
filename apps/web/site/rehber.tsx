import type { ReactNode } from 'react';
import { JOINT } from '@acik-dolap/engine';
import { A, REPO, Rich } from './kabuk.tsx';

const num = (v: number) => String(v).replace('.', ',');
const ADIM: { id: string; name: string; body: ReactNode }[] = [
  { id: 'olc', name: 'Odayı ölç', body: <>
    <p>Her duvarı yerden, tezgâh hizasından ve üst dolap hizasından ölç. En küçük değeri kullan: duvarlar nadiren tam düzdür.</p>
    <ul><li>Kapı ve pencerenin köşeye uzaklığını, genişliğini ve pencerenin yerden yüksekliğini yaz.</li><li>Su, gider, priz ve gaz çıkışlarının yerini köşeden ve yerden ölç. Arkalıktaki açıklık bu noktaya göre kesilir.</li><li>Zeminin en yüksek yerini su terazisiyle bul.</li><li>Cihazların montaj ölçüsünü kutusundaki kâğıttan ya da üreticinin sayfasından al.</li></ul></> },
  { id: 'tasarla', name: 'Tasarla', body: <>
    <p><A to="projeler/#yeni">Yeni mutfak</A> penceresinde oda ölçüsünü yaz, yerleşimi seç. Uygulama dolapları dizer. Sonra dolapları tutup yerini değiştir, ölçüsünü yaz, kapağını seç.</p>
    <p>Sol alttaki uyarı sayısına tıkla: çakışan dolap, dar geçit ve açık kalan yanlar orada yazar. Kırmızı uyarı bitmeden üretim dosyası hazırlanmaz.</p></> },
  { id: 'levha', name: 'Levhayı al ve kumpasla ölç', body: <>
    <p>Gövde için 18 mm MDFLAM, desenli kapak için 18 mm ham MDF. Kaç levha gerektiği Üretim ekranında yazar.</p>
    <p className="onemli"><b>18 mm levha nadiren tam 18 mm’dir.</b> Kumpasla birkaç yerinden ölç, bulduğun değeri Stil bölümüne yaz ve dosyaları yeniden indir. Yuvanın genişliği ölçtüğün kalınlıktan {num(JOINT.clearance)} mm fazla açılır.</p>
    <p>Ray, menteşe ve ayakları da kesimden önce al. Menteşenin ve rayın ölçüsü üreticiye göre değişir, Stil bölümüne kendi ürününü yaz.</p></> },
  { id: 'deneme', name: 'Deneme köşesini kes', body: <>
    <p>Pakette küçük bir köşe vardır: bir yan, bir alt ve bir arka parça. Asıl levhadan önce, aynı levhadan ve aynı takımlarla bunu kes.</p>
    <ol><li>Alt parça yuvaya elle girmeli ama sallanmamalı.</li><li>Vidayı kanala yatır ve sık. Başı kanalın içine tam gömülmeli.</li><li>Yan parçanın dış yüzüne bak: kabarma ya da vida ucu olmamalı.</li><li>Derinlikleri ölç: geniş kanal {num(JOINT.headDepth)} mm, dar kanal {num(JOINT.bodyDepth)} mm, yuva {num(JOINT.groove)} mm.</li></ol>
    <p>Yuva dar ya da bolsa genişliğini ölç ve Üretim ekranındaki “Freze çapı ve deneme sonucu” bölümüne yaz. G-code düzelir. Derinlik farklıysa Z sıfırını yeniden al.</p></> },
  { id: 'kes', name: 'Kes', body: <>
    <div className="kaydir"><table><thead><tr><th>Takım</th><th>Ne keser</th></tr></thead><tbody><tr><td>Ø10 parmak freze</td><td>Parçaların dış hattı, yuvalar, vida başı kanalı</td></tr><tr><td>Ø4 parmak freze</td><td>Vida gövdesi kanalı, ince çizgiler</td></tr><tr><td>Ø3 matkap</td><td>Pilot delikler</td></tr></tbody></table></div>
    <ul><li>Z sıfırı levhanın üst yüzü, X ve Y sıfırı sol alt köşedir.</li><li>Programı önce levhanın üstünde, havada çalıştır.</li><li>Frezenin gerçek çapını yaz. DXF’teki kanal çizgileri Ø10 ve Ø4 frezenin merkezidir, onlar düzelmez.</li><li>Parçaların etiketini levha masadan kalkmadan yapıştır.</li></ul>
    <p>CNC’n yoksa Üretim ekranından atölye paketini indir ve bir CNC atölyesine gönder. Deneme köşesini onlardan da iste.</p></> },
  { id: 'bantla', name: 'Bantla, boya', body: <>
    <p>Kenar bandı listesinde hangi parçanın hangi kenarına bant geleceği yazar. Kesim ölçüsünden bant payı düşülmüştür.</p>
    <p>Desenli kapak bantlanmaz. Kesildikten sonra çevrilir, dış yüzü işlenir, zımparalanır, astarlanır ve iki yüzü de boyanır. Menteşe ve kulbu boya kuruyunca tak.</p></> },
  { id: 'kur', name: 'Dolapları kur', body: <>
    <p>Bir dolabın parçalarını bir araya getir; etikette dolabın ve parçanın numarası yazar. Etiketteki kodu telefonla okut, adımları 3D izle ya da basılı kılavuzu kullan.</p>
    <ol><li>Yan parçayı iç yüzü yukarı bakacak biçimde yere yatır.</li><li>Arka, alt ve üst paneli yuvalarına oturt.</li><li>Öbür yanı kapat, vidaları kanala yatırıp sık.</li><li>Dolabı ayağa kaldır; rafı, çekmeceyi ve kapağı tak.</li></ol>
    <p className="onemli"><b>Vida 4 × 30 mm olmalı.</b> Daha uzunu yan parçanın dış yüzünü patlatır. Vidaları elle ya da en düşük torkla sık.</p></> },
  { id: 'as', name: 'Yerine koy ve as', body: <>
    <p>Yerleşim planında sıra ve ölçüler yazar: önce üst dolaplar, sonra köşeden başlayarak alt dolaplar, en son tezgâh.</p>
    <ul><li>Üst dolabı iki kişi as. Duvarına uygun dübel ve geniş pullu Ø6 vida kullan.</li><li>Delmeden önce elektrik ve su hattını kontrol et.</li><li>Boy dolabını duvara mutlaka sabitle, yoksa devrilebilir.</li><li>Gaz ve elektrik bağlantısını yetkili kişiye yaptır.</li></ul>
    <p className="onemli"><b>Yük testi yapılmadı.</b> Üst dolap için hesaplanan ilk hedef 60 kg. Asmadan önce kendi levhan ve vidanla dene.</p></> },
];
export function Rehber() {
  return (
    <main id="icerik" className="rehber">
      <div className="bas"><h1>Ölçüden duvara, sırayla</h1><p>Evde ilk dolabını yapacak biri için yazıldı. Bir adımı atlamak çoğu zaman levha israfı demektir, en çok da deneme köşesini.</p></div>
      <div className="iki-sutun"><nav aria-label="Adımlar"><ol>{ADIM.map((a) => <li key={a.id}><a href={`#${a.id}`}>{a.name}</a></li>)}</ol></nav>
        <div className="adimlar-uzun">{ADIM.map((a, i) => <article key={a.id} id={a.id}><h2><i>{i + 1}</i>{a.name}</h2>{a.body}</article>)}
          <article id="takilinca"><h2>Takıldığında</h2><p><Rich t={`[Sık sorulan sorulara](sss/) bak. Yanıtı yoksa [bize yaz](${REPO}/issues): hangi adımda olduğunu ve varsa fotoğrafını ekle.`} /></p></article></div></div>
    </main>
  );
}
