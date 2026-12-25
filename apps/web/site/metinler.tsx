import { A, REPO, Rich } from './kabuk.tsx';
import { SORULAR } from './sorular.ts';
import { SURUMLER } from './surumler.ts';

export function Sss() {
  return (
    <main id="icerik" className="sss">
      <div className="bas"><h1>Sık sorulan sorular</h1><p>Aradığını bulamazsan <A to={`${REPO}/issues`}>bize yaz</A>. Yapım adımları <A to="rehber/">rehberde</A>.</p></div>
      <div className="iki-sutun"><nav aria-label="Konular"><ul>{SORULAR.map((g) => <li key={g.id}><a href={`#${g.id}`}>{g.name}</a></li>)}</ul></nav>
        <div>{SORULAR.map((g) => <div key={g.id} id={g.id} className="konu"><h2>{g.name}</h2>{g.list.map((s) => <details key={s.id} id={s.id}><summary>{s.q}</summary>{s.a.split('\n').map((t) => <p key={t}><Rich t={t} /></p>)}</details>)}</div>)}</div></div>
    </main>
  );
}
const tarih = (d: string) => new Intl.DateTimeFormat('tr', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${d}T00:00Z`));
export function Yenilikler() {
  return (
    <main id="icerik" className="yenilikler">
      <div className="bas"><h1>Yenilikler</h1><p>Eski projeler her sürümde açılır. Ayrıntılı kayıt <A to={`${REPO}/commits/main`}>kaynak kodun sayfasında</A>.</p></div>
      <ol className="surumler">{SURUMLER.map((s) => <li key={s.v} id={`v${s.v.replace('.', '-')}`}><div><b>{s.v}</b><time dateTime={s.date}>{tarih(s.date)}</time></div><div><h2>{s.name}</h2><ul>{s.list.map((t) => <li key={t}>{t}</li>)}</ul></div></li>)}</ol>
    </main>
  );
}
export function Gizlilik() {
  return (
    <main id="icerik" className="metin-sayfa">
      <div className="bas"><h1>Gizlilik ve koşullar</h1><p>Kısacası: hesap açmazsın, tasarımın bize gelmez, reklam ve izleme yok.</p></div>
      <div className="uzun-metin">
        <h2>Neler nerede durur</h2>
        <div className="kaydir"><table><thead><tr><th>Bilgi</th><th>Nerede</th><th>Kim görür</th></tr></thead><tbody>
          <tr><td>Projelerin, yazdığın fiyatlar, makine ayarların</td><td>Bu tarayıcının deposunda</td><td>Yalnız bu cihazı kullanan</td></tr>
          <tr><td>Paylaşım bağlantısındaki tasarım</td><td>Bağlantının içinde, # işaretinden sonra. Tarayıcı bu bölümü sunucuya göndermez</td><td>Bağlantıyı verdiğin kişi</td></tr>
          <tr><td>Etiketteki kod</td><td>Etiketin üstünde. Yalnız o dolabın ölçüsü ve rengi</td><td>Etiketi okutan</td></tr>
          <tr><td>İndirdiğin dosyalar</td><td>Bilgisayarında. Dosyaları tarayıcın hazırlar</td><td>Yalnız sen</td></tr></tbody></table></div>
        <h2>Çerez ve izleme</h2><p>Çerez, reklam, ziyaret sayacı ya da başka siteden yüklenen betik yok. Yazı tipi de bu siteden gelir.</p>
        <h2>Barındırma</h2><p>tahacagrimen.github.io adresindeki site GitHub Pages üzerinde durur. GitHub, her web sunucusu gibi ziyaretçinin IP adresini güvenlik için kaydedebilir; ayrıntısı <A to="https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement">GitHub’ın gizlilik bildiriminde</A>. Site başka bir adreste çalışıyorsa barındırma koşulları o adresin sahibine aittir.</p>
        <h2>Verini silmek</h2><p>Projelerim sayfasında projeyi sil, Silinenler bölümünde kalıcı olarak sil. Tarayıcının ayarlarından bu sitenin verilerini silersen bütün projeler ve ayarlar birlikte gider.</p>
        <h2>Sorumluluk</h2><p>Uygulama olduğu gibi, garanti verilmeden sunulur. Dosyalar henüz gerçek bir makinede denenmedi, dayanım yalnız hesaplandı. Kesmeden önce ölçüleri kontrol etmek, deneme köşesini kesmek, dolabı duvara güvenle sabitlemek ve elektrik ile gaz işini yetkiliye yaptırmak sana aittir.</p>
        <h2>Lisans</h2><p>Kod <A to={`${REPO}/blob/main/LICENSE`}>AGPL-3.0</A> lisanslıdır. Ürettiğin çizimler, listeler ve dolaplar senindir; satabilirsin.</p>
        <h2>İletişim</h2><p>Soru ve bildirimler için <A to={`${REPO}/issues`}>kaynak kodun sayfasını</A> kullan. Orada yazdıkların herkese açıktır, kişisel bilgi ekleme.</p>
      </div>
    </main>
  );
}
export const Kayip = () => <main id="icerik" className="kayip"><div><h1>Bu sayfa yok</h1><p>Adres yanlış yazılmış ya da sayfa taşınmış olabilir. Projelerin bu tarayıcıda duruyor, bir şey kaybolmadı.</p><div className="dugmeler"><A to="projeler/" className="ana-dugme">Projelerim</A><A to="" className="ikinci-dugme">Ana sayfa</A></div></div></main>;
