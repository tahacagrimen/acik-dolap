import { bolge, cev, klasor, type Dil } from '@acik-dolap/dil';
import { A, REPO, Rich } from './kabuk.tsx';
import { SORULAR } from './sorular.ts';
import { SURUMLER } from './surumler.ts';

export function Sss() {
  return (
    <main id="icerik" className="sss">
      <div className="bas"><h1>{cev('Sık sorulan sorular')}</h1><p><Rich t={cev('Aradığını bulamazsan [bize yaz]({REPO}/issues). Yapım adımları [rehberde](rehber/).', { REPO })} /></p></div>
      <div className="iki-sutun"><nav aria-label={cev('Konular')}><ul>{SORULAR.map((g) => <li key={g.id}><a href={`#${g.id}`}>{g.name}</a></li>)}</ul></nav>
        <div>{SORULAR.map((g) => <div key={g.id} id={g.id} className="konu"><h2>{g.name}</h2>{g.list.map((s) => <details key={s.id} id={s.id}><summary>{s.q}</summary>{s.a.split('\n').map((t) => <p key={t}><Rich t={t} /></p>)}</details>)}</div>)}</div></div>
    </main>
  );
}
const tarih = (d: string) => new Intl.DateTimeFormat(bolge, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${d}T00:00Z`));
export function Yenilikler() {
  return (
    <main id="icerik" className="yenilikler">
      <div className="bas"><h1>{cev('Yenilikler')}</h1><p><Rich t={cev('Eski projeler her sürümde açılır. Ayrıntılı kayıt [kaynak kodun sayfasında]({REPO}/commits/main).', { REPO })} /></p></div>
      <ol className="surumler">{SURUMLER.map((s) => <li key={s.v} id={`v${s.v.replace('.', '-')}`}><div><b>{s.v}</b><time dateTime={s.date}>{tarih(s.date)}</time></div><div><h2>{s.name}</h2><ul>{s.list.map((t) => <li key={t}>{t}</li>)}</ul></div></li>)}</ol>
    </main>
  );
}
export function Gizlilik() {
  return (
    <main id="icerik" className="metin-sayfa">
      <div className="bas"><h1>{cev('Gizlilik ve koşullar')}</h1><p>{cev('Kısacası: hesap açmazsın, tasarımın bize gelmez, reklam ve izleme yok.')}</p></div>
      <div className="uzun-metin">
        <h2>{cev('Neler nerede durur')}</h2>
        <div className="kaydir"><table><thead><tr><th>{cev('Bilgi')}</th><th>{cev('Nerede')}</th><th>{cev('Kim görür')}</th></tr></thead><tbody>
          <tr><td>{cev('Projelerin, yazdığın fiyatlar, makine ayarların')}</td><td>{cev('Bu tarayıcının deposunda')}</td><td>{cev('Yalnız bu cihazı kullanan')}</td></tr>
          <tr><td>{cev('Paylaşım bağlantısındaki tasarım')}</td><td>{cev('Bağlantının içinde, # işaretinden sonra. Tarayıcı bu bölümü sunucuya göndermez')}</td><td>{cev('Bağlantıyı verdiğin kişi')}</td></tr>
          <tr><td>{cev('Etiketteki kod')}</td><td>{cev('Etiketin üstünde. Yalnız o dolabın ölçüsü ve rengi')}</td><td>{cev('Etiketi okutan')}</td></tr>
          <tr><td>{cev('İndirdiğin dosyalar')}</td><td>{cev('Bilgisayarında. Dosyaları tarayıcın hazırlar')}</td><td>{cev('Yalnız sen')}</td></tr></tbody></table></div>
        <h2>{cev('Çerez ve izleme')}</h2><p>{cev('Çerez, reklam, ziyaret sayacı ya da başka siteden yüklenen betik yok. Yazı tipi de bu siteden gelir.')}</p>
        <h2>{cev('Barındırma')}</h2><p><Rich t={cev('tahacagrimen.github.io adresindeki site GitHub Pages üzerinde durur. GitHub, her web sunucusu gibi ziyaretçinin IP adresini güvenlik için kaydedebilir; ayrıntısı [GitHub’ın gizlilik bildiriminde](https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement). Site başka bir adreste çalışıyorsa barındırma koşulları o adresin sahibine aittir.')} /></p>
        <h2>{cev('Verini silmek')}</h2><p>{cev('Projelerim sayfasında projeyi sil, Silinenler bölümünde kalıcı olarak sil. Tarayıcının ayarlarından bu sitenin verilerini silersen bütün projeler ve ayarlar birlikte gider.')}</p>
        <h2>{cev('Sorumluluk')}</h2><p>{cev('Uygulama olduğu gibi, garanti verilmeden sunulur. Dosyalar henüz gerçek bir makinede denenmedi, dayanım yalnız hesaplandı. Kesmeden önce ölçüleri kontrol etmek, deneme köşesini kesmek, dolabı duvara güvenle sabitlemek ve elektrik ile gaz işini yetkiliye yaptırmak sana aittir.')}</p>
        <h2>{cev('Lisans')}</h2><p><Rich t={cev('Kod [AGPL-3.0]({REPO}/blob/main/LICENSE) lisanslıdır. Ürettiğin çizimler, listeler ve dolaplar senindir; satabilirsin.', { REPO })} /></p>
        <h2>{cev('İletişim')}</h2><p><Rich t={cev('Soru ve bildirimler için [kaynak kodun sayfasını]({REPO}/issues) kullan. Orada yazdıkların herkese açıktır, kişisel bilgi ekleme.', { REPO })} /></p>
      </div>
    </main>
  );
}
/** Sunucu her yanlış adreste aynı sayfayı verir, ziyaretçinin dilini bilmez */
const YOK: [Dil, string, string][] = [['en', 'This page does not exist.', 'Go to the home page'], ['de', 'Diese Seite gibt es nicht.', 'Zur Startseite'], ['fr', 'Cette page n’existe pas.', 'Aller à l’accueil'], ['es', 'Esta página no existe.', 'Ir a la página de inicio'], ['it', 'Questa pagina non esiste.', 'Vai alla pagina iniziale']];
export const Kayip = () => <main id="icerik" className="kayip"><div><h1>{cev('Bu sayfa yok')}</h1><p>{cev('Adres yanlış yazılmış ya da sayfa taşınmış olabilir. Projelerin bu tarayıcıda duruyor, bir şey kaybolmadı.')}</p><div className="dugmeler"><A to="projeler/" className="ana-dugme">{cev('Projelerim')}</A><A to="" className="ikinci-dugme">{cev('Ana sayfa')}</A></div><ul className="kayip-diller">{YOK.map(([d, t, n]) => <li key={d} lang={d}>{t} <A to={klasor(d)}>{n}</A></li>)}</ul></div></main>;
